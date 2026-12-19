import dotenv from 'dotenv'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { MongoClient } from 'mongodb'
import { hashPassword } from 'better-auth/crypto'

const scriptDir = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(scriptDir, '../../.env') })

function parseArguments(args) {
  const values = {
    email: process.env.npm_config_email?.trim() || '',
    password: process.env.npm_config_password || ''
  }

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--help' || arg === '-h') {
      return { help: true, ...values }
    }

    const [flag, inlineValue] = arg.split('=', 2)
    const key = flag === '-e' || flag === '--email'
      ? 'email'
      : flag === '-p' || flag === '--password'
        ? 'password'
        : undefined
    if (!key) throw new Error(`Unknown option: ${flag}`)

    const value = inlineValue ?? args[index + 1]
    if (!value || value.startsWith('-')) throw new Error(`Missing value for ${flag}`)
    values[key] = value
    if (inlineValue === undefined) index += 1
  }

  return { help: false, ...values }
}

const isValidEmail = email =>
  email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const isValidPassword = password =>
  password.length >= 12 &&
  password.length <= 128 &&
  /[a-z]/.test(password) &&
  /[A-Z]/.test(password) &&
  /[0-9]/.test(password) &&
  /[^A-Za-z0-9]/.test(password)

function promptHidden(prompt) {
  const input = process.stdin
  if (!input.isTTY) {
    throw new Error('Provide --password when running without an interactive terminal.')
  }

  return new Promise((resolvePrompt, rejectPrompt) => {
    const wasRaw = input.isRaw
    const chars = []
    const cleanup = () => {
      input.off('data', onData)
      input.setRawMode(wasRaw ?? false)
      input.pause()
      process.stdout.write('\n')
    }
    const onData = chunk => {
      for (const char of chunk) {
        if (char === '\u0003') {
          cleanup()
          rejectPrompt(new Error('Input cancelled.'))
          return
        }
        if (char === '\r' || char === '\n') {
          cleanup()
          resolvePrompt(chars.join(''))
          return
        }
        if (char === '\u007f' || char === '\b') {
          if (chars.pop() !== undefined) process.stdout.write('\b \b')
        } else if (char >= ' ') {
          chars.push(char)
          process.stdout.write('*')
        }
      }
    }

    process.stdout.write(prompt)
    input.setRawMode(true)
    input.setEncoding('utf8')
    input.resume()
    input.on('data', onData)
  })
}

async function promptForValues(values) {
  if (!process.stdin.isTTY && (!values.email || !values.password)) {
    throw new Error('Provide both --email and --password when running without an interactive terminal.')
  }

  if (!values.email) {
    const readline = createInterface({ input: process.stdin, output: process.stdout })
    try {
      values.email = (await readline.question('Admin email: ')).trim()
    } finally {
      readline.close()
    }
  }
  values.email = values.email.trim().toLowerCase()

  if (!isValidEmail(values.email)) throw new Error('Please provide a valid email address.')

  if (!values.password) values.password = await promptHidden('New password: ')
  if (!isValidPassword(values.password)) {
    throw new Error('Password must be 12-128 characters and include uppercase, lowercase, a number, and a symbol.')
  }

  return values
}

const usage = `Usage:
  npm run resetAdmin
  npm run resetAdmin -- --email "admin@example.com" --password "NewStrongPassword!123"

Options:
  -e, --email       Existing Admin email
  -p, --password    New password (prefer the hidden interactive prompt)
  -h, --help        Show this help`

async function main() {
  const args = parseArguments(process.argv.slice(2))
  if (args.help) {
    console.log(usage)
    return
  }

  const { email, password } = await promptForValues(args)
  const mongoURI = process.env.MONGO_URI?.trim()
  if (!mongoURI) throw new Error('MONGO_URI is not defined in the project-root .env file.')

  const client = new MongoClient(mongoURI)
  try {
    await client.connect()
    const db = client.db()
    const user = await db.collection('user').findOne({ email })
    if (!user || user.role !== 'Admin' || user.status === 'disabled' || user.isDeleted === true) {
      throw new Error(`No active Admin account was found for ${email}.`)
    }

    const userIdValues = [user._id, user._id.toString()]
    const accounts = await db.collection('account').find({
      userId: { $in: userIdValues },
      providerId: 'credential'
    }).toArray()
    if (accounts.length !== 1) {
      throw new Error(`Expected one credential account for ${email}; found ${accounts.length}. Password was not changed.`)
    }

    const passwordHash = await hashPassword(password)
    const sessions = db.collection('session')
    await sessions.deleteMany({ userId: { $in: userIdValues } })
    const userUpdate = await db.collection('user').updateOne(
      { _id: user._id },
      { $set: { mustChangePassword: true } }
    )
    if (userUpdate.matchedCount !== 1) {
      throw new Error('Admin account changed during reset. Existing sessions were revoked; password was not changed.')
    }

    const updateResult = await db.collection('account').updateOne(
      { _id: accounts[0]._id, providerId: 'credential' },
      { $set: { password: passwordHash } }
    )
    if (updateResult.matchedCount !== 1) {
      throw new Error('Credential account changed during reset. Existing sessions were revoked; password was not changed.')
    }

    console.log(`Password reset for ${email}. All sessions were revoked; the user must change the password after signing in.`)
  } finally {
    await client.close()
  }
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
