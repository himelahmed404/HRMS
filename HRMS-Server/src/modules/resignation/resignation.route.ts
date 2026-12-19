import { Router } from 'express'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import {
  createResignationController,
  getAllResignationsController,
  getMyResignationsController,
  updateResignationStatusController,
  withdrawResignationController
} from './resignation.controller.js'

const router: Router = Router()

router.post('/', verifyUser, createResignationController)
router.get('/my', verifyUser, getMyResignationsController)
router.get('/', verifyUser, getAllResignationsController)
router.patch('/:id/status', verifyUser, updateResignationStatusController)
router.patch('/:id/withdraw', verifyUser, withdrawResignationController)

export const resignationRoutes = router
export default router
