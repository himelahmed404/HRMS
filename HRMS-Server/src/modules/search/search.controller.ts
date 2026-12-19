import type { NextFunction, Request, Response } from 'express'
import { searchRecords } from './search.service.js'
import { asString } from '../../utils/query.util.js'

export const searchController = {
  async search(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.userId || !req.userEmail) {
        return res.status(401).json({ success: false, message: 'Authentication required.' })
      }

      const query = asString(req.query.q, 81) || ''
      if (query.length < 2) {
        return res.status(200).json({ success: true, data: [] })
      }
      if (query.length > 80) {
        return res.status(400).json({ success: false, message: 'Search query must be 80 characters or fewer.' })
      }

      const results = await searchRecords(query, {
        userId: req.userId,
        email: req.userEmail,
        role: req.userRole || ''
      })
      res.status(200).json({ success: true, data: results })
    } catch (error) {
      next(error)
    }
  }
}

export default searchController
