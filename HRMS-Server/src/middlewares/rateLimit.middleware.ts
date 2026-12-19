import type { NextFunction, Request, Response } from 'express'

interface RateLimitOptions {
  windowMs: number
  max: number
  keyGenerator?: (req: Request) => string
  maxTrackedClients?: number
}

export const createRateLimiter = ({
  windowMs,
  max,
  maxTrackedClients = 50_000,
  keyGenerator = req => req.ip || req.socket.remoteAddress || 'unknown'
}: RateLimitOptions) => {
  const requests = new Map<string, { count: number; resetAt: number }>()
  const cleanupInterval = setInterval(() => {
    const now = Date.now()
    for (const [client, record] of requests) {
      if (record.resetAt <= now) requests.delete(client)
    }
  }, Math.max(windowMs, 60_000))
  cleanupInterval.unref()

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now()
    const key = keyGenerator(req)
    let entry = requests.get(key)

    if (!entry || entry.resetAt <= now) {
      if (!entry && requests.size >= maxTrackedClients) {
        for (const [client, record] of requests) {
          if (record.resetAt <= now) requests.delete(client)
        }
        if (requests.size >= maxTrackedClients) {
          return res.status(503).json({
            success: false,
            message: 'Request limiting capacity is temporarily exhausted.'
          })
        }
      }
      entry = { count: 0, resetAt: now + windowMs }
      requests.set(key, entry)
    }

    if (entry.count >= max) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000))
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again later.'
      })
    }

    entry.count += 1

    next()
  }
}
