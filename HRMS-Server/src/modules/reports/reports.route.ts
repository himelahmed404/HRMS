import { Router } from 'express'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import { getReportsSummaryController } from './reports.controller.js'

const router: Router = Router()

router.get('/summary', verifyUser, getReportsSummaryController)

export const reportsRoutes = router
export default router
