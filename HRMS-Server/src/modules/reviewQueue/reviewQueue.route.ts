import { Router } from 'express'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import {
  deleteReviewQueueItemController,
  getReviewQueueController,
  processReviewQueueItemController
} from './reviewQueue.controller.js'

const router: Router = Router()

router.get('/', verifyUser, getReviewQueueController)
router.post('/:type/:id/process', verifyUser, processReviewQueueItemController)
router.delete('/:type/:id', verifyUser, deleteReviewQueueItemController)

export const reviewQueueRoutes = router
export default router
