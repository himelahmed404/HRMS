import { Router } from 'express'
import {
  getMeController,
  betterAuthHandler,
  changePasswordController,
  setupFirstAdminController
} from './auth.controller.js'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import { createRateLimiter } from '../../middlewares/rateLimit.middleware.js'

const router = Router()
const setupAdminRateLimit = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 })

router.get('/me', getMeController)
router.post('/profile/password', verifyUser, changePasswordController)
router.post('/setup-admin', setupAdminRateLimit, setupFirstAdminController)

export const authRoutes = router
export { betterAuthHandler }
export default router
