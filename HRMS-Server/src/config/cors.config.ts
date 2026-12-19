import type { CorsOptions } from 'cors'
import { envConfig } from './env.config.js'

export const corsOptions: CorsOptions = {
  origin: (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void
  ) => {
    if (!origin) return callback(null, true)

    if (envConfig.allowedOrigins.includes(origin)) {
      callback(null, true)
    } else {
      const error = new Error('Origin is not allowed.') as Error & { statusCode: number }
      error.statusCode = 403
      callback(error)
    }
  },
  credentials: true
}

export default corsOptions
