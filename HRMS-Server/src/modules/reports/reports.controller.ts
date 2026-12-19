import type { NextFunction, Request, Response } from 'express'
import { getReportsSummaryService } from './reports.service.js'

export const getReportsSummaryController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!['Admin', 'HR'].includes(req.userRole || '')) {
      return res.status(403).json({
        success: false,
        message: 'Only Admin or HR can access reports'
      })
    }
    const data = await getReportsSummaryService()
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}
