import Attendance from '../attendance/attendance.model.js'
import { LeaveRequest } from '../leave/leave.model.js'
import { Task } from '../task/task.model.js'
import User from '../auth/user.model.js'
import { escapeRegex } from '../../utils/query.util.js'

export type GlobalSearchResultType = 'employee' | 'leave' | 'task' | 'attendance'

export interface GlobalSearchResult {
  id: string
  type: GlobalSearchResultType
  title: string
  description: string
  href: string
}

interface SearchActor {
  userId: string
  email: string
  role: string
}

export const searchRecords = async (query: string, actor: SearchActor) => {
  const search = new RegExp(escapeRegex(query), 'i')
  const isManager = ['Admin', 'HR'].includes(actor.role)

  const matchingEmployees = isManager
    ? await User.find({
        role: { $in: ['Employee', 'HR', 'Admin'] },
        status: { $ne: 'disabled' },
        isDeleted: { $ne: true },
        $or: [{ name: search }, { email: search }]
      })
        .select('name email role')
        .limit(6)
        .lean()
    : []

  const leaveFilter = {
    ...(isManager ? {} : { employeeEmail: actor.email }),
    $or: [
      { employeeName: search },
      { employeeEmail: search },
      { leaveType: search },
      { status: search },
      { startDate: search },
      { endDate: search },
      { reason: search }
    ]
  }
  const taskFilter = {
    employeeEmail: actor.email,
    $or: [
      { title: search },
      { category: search },
      { priority: search },
      { dueDateLabel: search }
    ]
  }
  const attendanceSearch = [
    { date: search },
    { status: search },
    { shiftName: search }
  ]
  const today = getDateKey()
  const attendanceFilter = isManager
    ? {
        date: today,
        $or: [
          { date: search },
          { status: search },
          { shiftName: search },
          ...(matchingEmployees.length
            ? [{ userId: { $in: matchingEmployees.map((employee) => employee._id) } }]
            : [])
        ]
      }
    : { userId: actor.userId, $or: attendanceSearch }

  const [leaves, tasks, attendance] = await Promise.all([
    LeaveRequest.find(leaveFilter)
      .select('employeeName employeeEmail leaveType startDate endDate status workingDays')
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
    Task.find(taskFilter)
      .select('title category priority dueDateLabel isCompleted')
      .sort({ updatedAt: -1 })
      .limit(6)
      .lean(),
    Attendance.find(attendanceFilter)
      .select('userId date status')
      .sort({ date: -1 })
      .limit(6)
      .lean()
  ])

  const [leaveOwners, attendanceUsers] = await Promise.all([
    isManager && leaves.length
      ? User.find({ email: { $in: leaves.map((leave) => leave.employeeEmail) } })
          .select('name email')
          .lean()
      : [],
    isManager && attendance.length
      ? User.find({ _id: { $in: attendance.map((record) => record.userId) } })
        .select('name email')
        .lean()
      : []
  ])
  const leaveOwnerIdByEmail = new Map(
    leaveOwners.map((employee) => [employee.email.toLowerCase(), String(employee._id)])
  )
  const attendanceUsersById = new Map(
    attendanceUsers.map((employee) => [String(employee._id), employee])
  )

  const results: GlobalSearchResult[] = [
    ...matchingEmployees.map((employee) => ({
      id: String(employee._id),
      type: 'employee' as const,
      title: employee.name || employee.email,
      description: `${employee.email} Â· ${employee.role}`,
      href: `/employees?search=${encodeURIComponent(employee.name || employee.email)}`
    })),
    ...leaves.map((leave) => {
      const ownerId = leaveOwnerIdByEmail.get(leave.employeeEmail.toLowerCase())
      return {
        id: String(leave._id),
        type: 'leave' as const,
        title: `${leave.leaveType} Â· ${leave.status}`,
        description: `${leave.employeeName} Â· ${leave.startDate} â€“ ${leave.endDate} Â· ${leave.workingDays} days`,
        href: isManager
          ? ownerId
            ? `/employees?employeeId=${encodeURIComponent(ownerId)}&leaveId=${encodeURIComponent(String(leave._id))}`
            : `/employees?search=${encodeURIComponent(leave.employeeEmail)}`
          : `/leave-request?requestId=${encodeURIComponent(String(leave._id))}`
      }
    }),
    ...tasks.map((task) => ({
      id: String(task._id),
      type: 'task' as const,
      title: task.title,
      description: `${task.isCompleted ? 'Completed' : 'Active'} Â· ${task.category} Â· ${task.dueDateLabel}`,
      href: `/tasks?search=${encodeURIComponent(task.title)}`
    })),
    ...attendance.map((record) => {
      const employee = attendanceUsersById.get(String(record.userId))
      return {
        id: String(record._id),
        type: 'attendance' as const,
        title: `Attendance Â· ${record.status}`,
        description: `${record.date}${employee ? ` Â· ${employee.name || employee.email}` : ''}`,
        href: isManager
          ? `/attendance?search=${encodeURIComponent(employee?.email || '')}`
          : `/attendance?date=${encodeURIComponent(record.date)}`
      }
    })
  ]

  return results
}
import { getDateKey } from '../../utils/date.util.js'
