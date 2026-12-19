import { Router } from 'express';
import { leaveController } from './leave.controller.js';
import { verifyUser } from '../../middlewares/verifyUser.middleware.js';
import verifyPermissions from '../../middlewares/verifyPermissions.middleware.js';

const router = Router();

router.get('/policy', verifyUser, leaveController.getPolicy);
router.put(
  '/policy',
  verifyUser,
  verifyPermissions(['manageLeaveBalance']),
  leaveController.updatePolicy
);
router.get('/balances', verifyUser, leaveController.getBalances);
router.get('/my-requests', verifyUser, leaveController.getMyRequests);
router.get('/work-schedule', verifyUser, leaveController.getWorkSchedule);
router.post('/apply', verifyUser, leaveController.applyLeave);
router.get('/all', verifyUser, leaveController.getAllRequests);

export const leaveRoutes = router;
export default router;
