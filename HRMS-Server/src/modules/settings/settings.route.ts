import { Router } from 'express'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import {
  getSystemSettingsController,
  getUserSettingsController,
  updateSystemSettingsController,
  updateUserSettingsController
} from './settings.controller.js'

const router: Router = Router()

router.get('/system', verifyUser, getSystemSettingsController)
router.put('/system', verifyUser, updateSystemSettingsController)

router.get('/user', verifyUser, getUserSettingsController)
router.put('/user', verifyUser, updateUserSettingsController)

export const settingsRoutes = router
export default router
