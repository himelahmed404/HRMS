import { Router } from 'express';
import { dashboardController } from './dashboard.controller.js';
import { verifyUser } from '../../middlewares/verifyUser.middleware.js';

const router = Router();

router.get('/employee-metrics', verifyUser, dashboardController.getEmployeeMetrics);

export const dashboardRoutes = router;
export default router;
