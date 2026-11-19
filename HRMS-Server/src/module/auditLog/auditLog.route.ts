import { Router } from 'express'
import { auditLogController } from './auditLog.controller.js'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'

const router = Router()

// Audit logs are restricted to authenticated Super Admins
router.get('/', verifyUser, auditLogController.getAuditLogs)
router.get('/:id', verifyUser, auditLogController.getAuditLogById)

export const auditLogRoutes = router
export default router

