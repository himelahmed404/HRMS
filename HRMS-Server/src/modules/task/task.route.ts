import { Router } from 'express';
import { taskController } from './task.controller.js';
import { verifyUser } from '../../middlewares/verifyUser.middleware.js';

const router = Router();

router.get('/metrics', verifyUser, taskController.getMetrics);
router.get('/', verifyUser, taskController.getTasks);
router.post('/', verifyUser, taskController.createTask);
router.patch('/:id/toggle', verifyUser, taskController.toggleTask);
router.delete('/:id', verifyUser, taskController.deleteTask);

export const taskRoutes = router;
export default router;
