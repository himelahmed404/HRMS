import { Router } from 'express'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import {
  createTicketController,
  getAllTicketsController,
  getMyTicketsController,
  updateTicketStatusController
} from './helpCenter.controller.js'

const router: Router = Router()

router.post('/tickets', verifyUser, createTicketController)
router.get('/tickets/my', verifyUser, getMyTicketsController)
router.get('/tickets', verifyUser, getAllTicketsController)
router.patch('/tickets/:id/status', verifyUser, updateTicketStatusController)

export const helpCenterRoutes = router
export default router
