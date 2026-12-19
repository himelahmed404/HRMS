import { User } from '../auth/user.model.js'
import Department from '../department/department.model.js'
import { LeaveRequest } from '../leave/leave.model.js'
import { Resignation } from '../resignation/resignation.model.js'

export const getReportsSummaryService = async () => {
  const [
    totalUsers,
    activeUsers,
    totalDepartments,
    pendingLeaves,
    approvedLeaves,
    totalResignations,
    approvedResignations
  ] = await Promise.all([
    User.countDocuments({ isDeleted: { $ne: true } }),
    User.countDocuments({ isDeleted: { $ne: true }, status: 'active' }).catch(
      () => 0
    ),
    Department.countDocuments({ isDeleted: { $ne: true } }),
    LeaveRequest.countDocuments({ status: 'pending' }),
    LeaveRequest.countDocuments({ status: 'approved' }),
    Resignation.countDocuments(),
    Resignation.countDocuments({ status: 'approved' })
  ])

  const turnoverRate =
    totalUsers > 0
      ? Number(((approvedResignations / totalUsers) * 100).toFixed(2))
      : 0

  return {
    headcount: {
      totalEmployees: totalUsers,
      activeEmployees: activeUsers || totalUsers,
      totalDepartments
    },
    leave: {
      pendingRequests: pendingLeaves,
      approvedRequests: approvedLeaves
    },
    turnover: {
      totalResignations,
      approvedResignations,
      turnoverRatePercent: turnoverRate
    },
    generatedAt: new Date().toISOString()
  }
}
