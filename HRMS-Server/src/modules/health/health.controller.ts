import type { Request, Response } from 'express'
import mongoose from 'mongoose'

const DB_STATES: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
}

export const healthCheckController = (_req: Request, res: Response) => {
  const readyState = mongoose.connection.readyState
  const isConnected = readyState === 1

  res.status(isConnected ? 200 : 503).json({
    success: isConnected,
    message: isConnected
      ? 'HRMS Server and Database are running'
      : 'HRMS Server is running, but Database is not connected',
    database: DB_STATES[readyState] ?? 'unknown'
  })
}

export default healthCheckController
