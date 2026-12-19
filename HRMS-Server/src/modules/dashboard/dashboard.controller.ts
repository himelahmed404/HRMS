import type { Request, Response, NextFunction } from 'express';
import { dashboardService } from './dashboard.service.js';

export const dashboardController = {
  /**
   * Get dynamic employee dashboard metrics
   */
  async getEmployeeMetrics(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.userId || !req.userEmail) {
        return res.status(401).json({ success: false, message: 'Authentication required.' });
      }
      const metrics = await dashboardService.getEmployeeDashboardMetrics(req.userId, req.userEmail);

      res.status(200).json({
        success: true,
        message: 'Employee metrics computed successfully.',
        data: metrics,
      });
    } catch (error) {
      next(error);
    }
  },
};

export default dashboardController;
