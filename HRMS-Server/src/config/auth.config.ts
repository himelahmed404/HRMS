import './loadEnv.js'
import { betterAuth } from 'better-auth'
import { APIError } from 'better-auth/api'
import { MongoClient } from 'mongodb'
import { mongodbAdapter } from '@better-auth/mongo-adapter'
import { envConfig } from './env.config.js'
import User from '../modules/auth/user.model.js'

const mongoURI = process.env.MONGO_URI || envConfig.mongoUri
if (!mongoURI) {
  throw new Error('MONGO_URI is not defined in the environment variables.')
}

// Create native MongoDB client instance for Better Auth
const client = new MongoClient(mongoURI)
export const authMongoClient = client
const db = client.db()

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client
  }),
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'Employee',
        input: false
      },
      mustChangePassword: {
        type: 'boolean',
        required: false,
        defaultValue: true,
        input: false
      },
      status: {
        type: 'string',
        required: false,
        defaultValue: 'active',
        input: false
      },
      isDeleted: {
        type: 'boolean',
        required: false,
        defaultValue: false,
        input: false
      }
    }
  },
  secret: envConfig.betterAuthSecret,
  baseURL: envConfig.betterAuthUrl,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    maxPasswordLength: 128
  },
  rateLimit: {
    enabled: true,
    window: 900,
    max: 100,
    customRules: {
      '/sign-in/email': {
        window: 900,
        max: 5
      }
    }
  },
  session: {
    expiresIn: 7 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
    cookieCache: {
      enabled: true,
      maxAge: 60
    }
  },
  advanced: {
    useSecureCookies: envConfig.isProduction
  },
  databaseHooks: {
    user: {
      create: {
        before: async user => {
          const existingCount = await db.collection('user').countDocuments()
          const userData = { ...user, status: 'active', isDeleted: false }
          if (existingCount === 0) {
            return { data: { ...userData, role: 'Admin' } }
          }
          return { data: userData }
        }
      }
    },
    session: {
      create: {
        before: async session => {
          const user = await User.findById(session.userId)
            .select('status isDeleted')
            .lean<{ status?: string; isDeleted?: boolean }>()
          if (user?.status === 'disabled' || user?.isDeleted === true) {
            throw APIError.from('FORBIDDEN', {
              code: 'ACCOUNT_DISABLED',
              message: 'This account is disabled.'
            })
          }
          if (user?.status === undefined) {
            await User.updateOne(
              { _id: session.userId, status: { $exists: false }, isDeleted: { $ne: true } },
              { $set: { status: 'active' } }
            )
          }
          if (user?.isDeleted === undefined) {
            await User.updateOne(
              { _id: session.userId, isDeleted: { $exists: false } },
              { $set: { isDeleted: false } }
            )
          }
          return { data: session }
        }
      }
    }
  },
  trustedOrigins: process.env.ALLOW_ORIGIN
    ? process.env.ALLOW_ORIGIN.split(',').map(origin => origin.trim()).filter(Boolean)
    : ['http://localhost:5000', 'http://localhost:3000']
})

export default auth
