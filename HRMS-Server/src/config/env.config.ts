import './loadEnv.js'
import { MongoClient } from 'mongodb'

const requiredEnv = (name: string) => {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

const portValue = Number(requiredEnv('PORT'))
if (!Number.isInteger(portValue) || portValue < 1 || portValue > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.')
}

const nodeEnv = requiredEnv('NODE_ENV')
if (nodeEnv !== 'development' && nodeEnv !== 'production') {
  throw new Error('NODE_ENV must be development or production.')
}

const productionValue = requiredEnv('PRODUCTION')
if (productionValue !== 'true' && productionValue !== 'false') {
  throw new Error('PRODUCTION must be true or false.')
}

const logLevel = requiredEnv('LOG_LEVEL')
if (!['debug', 'info', 'warn', 'error'].includes(logLevel)) {
  throw new Error('LOG_LEVEL must be debug, info, warn, or error.')
}

const timezone = requiredEnv('TIMEZONE')
const mongoUri = requiredEnv('MONGO_URI')
if (!/^mongodb(?:\+srv)?:\/\//.test(mongoUri)) {
  throw new Error('MONGO_URI must be a mongodb:// or mongodb+srv:// connection string.')
}
try {
  new MongoClient(mongoUri)
} catch {
  throw new Error('MONGO_URI must be a valid MongoDB connection string.')
}

const betterAuthSecret = requiredEnv('BETTER_AUTH_SECRET')
if (betterAuthSecret.length < 32 || betterAuthSecret.startsWith('replace-with-')) {
  throw new Error('BETTER_AUTH_SECRET must be at least 32 characters and must not be a placeholder.')
}

const bootstrapToken = requiredEnv('BOOTSTRAP_TOKEN')
if (bootstrapToken.length < 32 || bootstrapToken.startsWith('replace-with-')) {
  throw new Error('BOOTSTRAP_TOKEN must be at least 32 characters and must not be a placeholder.')
}

const parseOrigin = (name: string, value: string) => {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error(`${name} must contain valid HTTP or HTTPS origins.`)
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error(`${name} must contain valid HTTP or HTTPS origins without paths.`)
  }
  return url.origin
}

const allowedOrigins = requiredEnv('ALLOW_ORIGIN')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean)
  .map(origin => parseOrigin('ALLOW_ORIGIN', origin))
if (allowedOrigins.length === 0) {
  throw new Error('ALLOW_ORIGIN must contain at least one HTTP or HTTPS origin.')
}

const betterAuthUrl = parseOrigin('BETTER_AUTH_URL', requiredEnv('BETTER_AUTH_URL'))
const configuredTrustProxy = requiredEnv('TRUST_PROXY')
if (configuredTrustProxy === 'true') {
  throw new Error('TRUST_PROXY must be a trusted hop count or subnet, not true.')
}
if (
  configuredTrustProxy !== 'false' &&
  !/^\d+$/.test(configuredTrustProxy) &&
  configuredTrustProxy.split(',').some(value => !value.trim())
) {
  throw new Error('TRUST_PROXY must be false, a hop count, or a comma-separated trusted subnet list.')
}
// Forwarded IP headers are untrusted unless the deployment topology is explicit.
const trustProxy = !configuredTrustProxy || configuredTrustProxy === 'false'
  ? false
  : /^\d+$/.test(configuredTrustProxy)
    ? Number(configuredTrustProxy)
    : configuredTrustProxy.split(',').map(value => value.trim()).filter(Boolean)
const mongoMaxPoolSize = Number(requiredEnv('MONGO_MAX_POOL_SIZE'))
if (
  !Number.isInteger(mongoMaxPoolSize) ||
  mongoMaxPoolSize < 5 ||
  mongoMaxPoolSize > 100
) {
  throw new Error('MONGO_MAX_POOL_SIZE must be an integer between 5 and 100.')
}

try {
  new Intl.DateTimeFormat('en-US', { timeZone: timezone })
} catch (error) {
  if (!(error instanceof RangeError)) throw error
  throw new Error('TIMEZONE must be a valid IANA timezone.')
}

export const envConfig = {
  port: portValue,
  nodeEnv,
  logLevel,
  allowOrigin: allowedOrigins.join(','),
  allowedOrigins,
  mongoUri,
  betterAuthSecret,
  betterAuthUrl,
  trustProxy,
  mongoMaxPoolSize,
  timezone,
  isProduction: productionValue === 'true' || nodeEnv === 'production'
}

export default envConfig
