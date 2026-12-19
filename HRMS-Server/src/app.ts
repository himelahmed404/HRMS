import express from 'express'
import type { Application } from 'express'
import cors from 'cors'
import { corsOptions } from './config/cors.config.js'
import { betterAuthHandler } from './modules/auth/auth.controller.js'
import './modules/auth/user.model.js'
import { rootRouter } from './routes/index.js'
import { auditLoggerMiddleware } from './middlewares/auditLogger.middleware.js'
import { notFound } from './middlewares/notFound.middleware.js'
import { errorHandler } from './middlewares/errorHandler.middleware.js'
import { createRateLimiter } from './middlewares/rateLimit.middleware.js'
import helmet from 'helmet'
import compression from 'compression'
import { envConfig } from './config/env.config.js'
import { authSignInAuditMiddleware } from './middlewares/auditLogger.middleware.js'

const app: Application = express()
const apiRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 300 })
app.disable('x-powered-by')
app.set('trust proxy', envConfig.trustProxy)
app.set('query parser', 'simple')

// ==========================================
// 1. GLOBAL MIDDLEWARE
// ==========================================

app.use(helmet({
  contentSecurityPolicy: false,
  hsts: envConfig.isProduction
    ? { maxAge: 31536000, includeSubDomains: true }
    : false
}))

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  next()
})

// CORS Configuration
app.use(cors(corsOptions))
app.use(compression())
app.use('/api', apiRateLimit)

app.use('/api/auth/sign-up', (req, res, next) => {
  if (req.method === 'POST') {
    return res.status(403).json({
      success: false,
      message: 'Public account registration is disabled.'
    })
  }
  next()
})

// Better Auth Handler (MUST BE BEFORE express.json())
app.use('/api/auth/sign-in', authSignInAuditMiddleware)
app.all('/api/auth/*', betterAuthHandler)

// Body Parser
app.use(express.json({ limit: '1mb' }))

// ==========================================
// 2. CENTRAL ROUTES
// ==========================================
app.use('/api', auditLoggerMiddleware, rootRouter)

// ==========================================
// 3. ERROR HANDLING MIDDLEWARE
// ==========================================

// 404 Handler (Catch-all for unhandled routes)
app.use(notFound)

// Global Error Handler
app.use(errorHandler)

export { app }
export default app
