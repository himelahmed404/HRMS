import { Router } from 'express'
import { assetRoutes } from '../modules/asset/asset.route.js'
import { departmentRoutes } from '../modules/department/department.route.js'
import { departmentAssignRoutes } from '../modules/departmentAssign/departmentAssign.route.js'
import { authRoutes } from '../modules/auth/auth.route.js'
import { healthRoutes } from '../modules/health/health.route.js'
import { attendanceRoutes } from '../modules/attendance/attendance.route.js'
import { taskRoutes } from '../modules/task/task.route.js'
import { payrollRoutes } from '../modules/payroll/payroll.route.js'
import { dashboardRoutes } from '../modules/dashboard/dashboard.route.js'
import { leaveRoutes } from '../modules/leave/leave.route.js'
import { roleRoutes } from '../modules/role/role.route.js'
import holidayRoute from '../modules/holiday/holiday.route.js'
import shiftRouter from '../modules/shift/shift.route.js'
import { employeeRoutes } from '../modules/employee/employee.route.js'
import { auditLogRoutes } from '../modules/auditLog/auditLog.route.js'
import { settingsRoutes } from '../modules/settings/settings.route.js'
import { recycleBinRoutes } from '../modules/recycleBin/recycleBin.route.js'
import { resignationRoutes } from '../modules/resignation/resignation.route.js'
import { reviewQueueRoutes } from '../modules/reviewQueue/reviewQueue.route.js'
import { offboardingRoutes } from '../modules/offboarding/offboarding.route.js'
import { reportsRoutes } from '../modules/reports/reports.route.js'
import { helpCenterRoutes } from '../modules/helpCenter/helpCenter.route.js'
import { searchRoutes } from '../modules/search/search.route.js'
import notificationRoutes from '../modules/notification/notification.route.js'

const router: Router = Router()

// Register module routes
router.use('/employees', employeeRoutes)
router.use('/audit-logs', auditLogRoutes)
router.use('/attendance', attendanceRoutes)
router.use('/tasks', taskRoutes)
router.use('/payslip', payrollRoutes)
router.use('/payroll', payrollRoutes)
router.use('/dashboard', dashboardRoutes)
router.use('/leave', leaveRoutes)
router.use('/roles', roleRoutes)
router.use('/assets', assetRoutes)
router.use('/holidays', holidayRoute)
router.use('/shifts', shiftRouter)

router.use('/departments', departmentRoutes)
router.use('/department-assign', departmentAssignRoutes)
router.use('/settings', settingsRoutes)
router.use('/recycle-bin', recycleBinRoutes)
router.use('/resignations', resignationRoutes)
router.use('/review-queue', reviewQueueRoutes)
router.use('/offboarding', offboardingRoutes)
router.use('/reports', reportsRoutes)
router.use('/help-center', helpCenterRoutes)
router.use('/search', searchRoutes)
router.use('/notifications', notificationRoutes)
router.use('/health', healthRoutes)
router.use('/', authRoutes)

export const rootRouter = router
export default router
