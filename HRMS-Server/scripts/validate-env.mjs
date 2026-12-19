import dotenv from 'dotenv'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MongoClient } from 'mongodb'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const envPath = process.argv[2] || process.env.HRMS_ENV_FILE ||
  resolve(scriptDirectory, '../../.env')

let fileValues = {}
try {
  fileValues = dotenv.parse(readFileSync(envPath))
} catch (error) {
  if (error?.code !== 'ENOENT') throw error
}

const values = { ...fileValues, ...process.env }

const requiredKeys = [
  'PORT',
  'NODE_ENV',
  'PRODUCTION',
  'ALLOW_ORIGIN',
  'LOG_LEVEL',
  'TIMEZONE',
  'TRUST_PROXY',
  'MONGO_MAX_POOL_SIZE',
  'MONGO_URI',
  'BETTER_AUTH_SECRET',
  'BETTER_AUTH_URL',
  'BOOTSTRAP_TOKEN'
]
const missingKeys = requiredKeys.filter(key => !values[key]?.trim())
if (missingKeys.length > 0) {
  console.error(`Missing required environment variable(s): ${missingKeys.join(', ')}`)
  process.exit(1)
}

const errors = []
const port = Number(values.PORT)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  errors.push('PORT must be an integer between 1 and 65535.')
}
if (!['development', 'production'].includes(values.NODE_ENV)) {
  errors.push('NODE_ENV must be development or production.')
}
if (!['true', 'false'].includes(values.PRODUCTION)) {
  errors.push('PRODUCTION must be true or false.')
}
if (!['debug', 'info', 'warn', 'error'].includes(values.LOG_LEVEL)) {
  errors.push('LOG_LEVEL must be debug, info, warn, or error.')
}
if (!/^mongodb(?:\+srv)?:\/\//.test(values.MONGO_URI)) {
  errors.push('MONGO_URI must be a mongodb:// or mongodb+srv:// connection string.')
}
try {
  new MongoClient(values.MONGO_URI)
} catch {
  errors.push('MONGO_URI must be a valid MongoDB connection string.')
}
if (
  values.BETTER_AUTH_SECRET.length < 32 ||
  values.BETTER_AUTH_SECRET.startsWith('replace-with-')
) {
  errors.push('BETTER_AUTH_SECRET must be at least 32 characters and must not be a placeholder.')
}
if (
  values.BOOTSTRAP_TOKEN.length < 32 ||
  values.BOOTSTRAP_TOKEN.startsWith('replace-with-')
) {
  errors.push('BOOTSTRAP_TOKEN must be at least 32 characters and must not be a placeholder.')
}
if (
  values.TRUST_PROXY === 'true' ||
  (
    values.TRUST_PROXY !== 'false' &&
    !/^\d+$/.test(values.TRUST_PROXY) &&
    values.TRUST_PROXY.split(',').some(value => !value.trim())
  )
) {
  errors.push('TRUST_PROXY must be false, a hop count, or a comma-separated trusted subnet list.')
}

const validateOrigin = (name, value) => {
  try {
    const url = new URL(value)
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    ) {
      errors.push(`${name} must be an HTTP or HTTPS origin without a path.`)
    }
  } catch {
    errors.push(`${name} must be a valid HTTP or HTTPS origin.`)
  }
}

const origins = values.ALLOW_ORIGIN.split(',').map(value => value.trim()).filter(Boolean)
if (origins.length === 0) {
  errors.push('ALLOW_ORIGIN must contain at least one origin.')
} else {
  origins.forEach(origin => validateOrigin('ALLOW_ORIGIN', origin))
}
validateOrigin('BETTER_AUTH_URL', values.BETTER_AUTH_URL)

const poolSize = Number(values.MONGO_MAX_POOL_SIZE)
if (!Number.isInteger(poolSize) || poolSize < 5 || poolSize > 100) {
  errors.push('MONGO_MAX_POOL_SIZE must be an integer between 5 and 100.')
}
try {
  new Intl.DateTimeFormat('en-US', { timeZone: values.TIMEZONE })
} catch {
  errors.push('TIMEZONE must be a valid IANA timezone.')
}

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exit(1)
}

console.log(`Required server environment is valid (environment variables and/or ${resolve(envPath)}).`)
