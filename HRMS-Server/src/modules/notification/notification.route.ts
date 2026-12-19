import { Router } from 'express'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import {
  getNotificationsController,
  markNotificationsReadController
} from './notification.controller.js'

const router = Router()

router.get('/', verifyUser, getNotificationsController)
router.patch('/read', verifyUser, markNotificationsReadController)
router.patch('/read/:notificationId', verifyUser, markNotificationsReadController)

export default router
