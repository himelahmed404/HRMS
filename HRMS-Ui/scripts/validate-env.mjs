import nextEnv from '@next/env'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
nextEnv.loadEnvConfig(projectRoot)

const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim()
if (!apiUrl) {
  console.error('Missing required client environment variable: NEXT_PUBLIC_API_URL')
  process.exit(1)
}

try {
  const url = new URL(apiUrl)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error()
  }
} catch {
  console.error('NEXT_PUBLIC_API_URL must be an HTTP or HTTPS origin without a path.')
  process.exit(1)
}

console.log('Required client environment is valid.')
