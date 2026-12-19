import type { NextFunction, Request, Response } from 'express'
import { logger } from '../utils/logger.js'

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const requestedStatus = Number(err?.statusCode)
  const statusCode =
    Number.isInteger(requestedStatus) && requestedStatus >= 400 && requestedStatus <= 599
      ? requestedStatus
      : 500
  const message =
    statusCode < 500 && typeof err?.message === 'string'
      ? err.message
      : 'Internal Server Error'

  logger.error({
    statusCode,
    path: req.path,
    errorName: typeof err?.name === 'string' ? err.name : 'Error'
  })

  res.status(statusCode).json({
    success: false,
    status: statusCode,
    message: message
  })
}

export default errorHandler
