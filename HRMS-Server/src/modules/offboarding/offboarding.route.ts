import { Router } from 'express'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import {
  createOffboardingController,
  getAllOffboardingsController,
  updateOffboardingChecklistController
} from './offboarding.controller.js'

const router: Router = Router()

router.get('/', verifyUser, getAllOffboardingsController)
router.post('/', verifyUser, createOffboardingController)
router.patch('/:id/checklist', verifyUser, updateOffboardingChecklistController)

export const offboardingRoutes = router
export default router
