import { Router } from 'express'
import { attendanceController } from './attendance.controller.js'
import { verifyUser } from '../../middlewares/verifyUser.middleware.js'
import Attendance from './attendance.model.js'
import User from '../auth/user.model.js'
import { LeaveRequest } from '../leave/leave.model.js'
import DepartmentAssign from '../departmentAssign/departmentAssign.model.js'
import { requireRoles } from '../../middlewares/requireRoles.middleware.js'
import { createRateLimiter } from '../../middlewares/rateLimit.middleware.js'
import { ATTENDANCE_LATE_GRACE_MINUTES } from './attendance.interface.js'
import { getDateKey, getTimeOfDayMinutes, getWeekdayNumber } from '../../utils/date.util.js'

const router = Router()
const devicePunchRateLimit = createRateLimiter({ windowMs: 60 * 1000, max: 60 })

router.post('/device-punch', devicePunchRateLimit, attendanceController.handleHardwarePunch)
router.post('/hardware-webhook', devicePunchRateLimit, attendanceController.handleHardwarePunch)

// Authenticated user endpoints (requires user session)
router.get('/today', verifyUser, attendanceController.getTodayAttendance)
router.get('/history', verifyUser, attendanceController.getAttendanceHistory)
router.get('/devices', verifyUser, requireRoles('Admin', 'HR'), attendanceController.listDevices)

// Company Attendance Roster (Admin & HR)
router.get('/roster', verifyUser, async (req, res, next) => {
  try {
    if (!['Admin', 'HR'].includes(req.userRole || '')) {
      return res.status(403).json({ success: false, message: 'Forbidden' })
    }
    const now = new Date()
    const today = getDateKey(now)
    const weekday = getWeekdayNumber(now)
    const employees = await User.find({
      role: 'Employee',
      status: { $ne: 'disabled' },
      isDeleted: { $ne: true }
    })
      .select('name email shift')
      .populate('shift', 'shiftTitle startAt endAt offDay')
      .lean()
    const userIds = employees.map((employee: any) => employee._id)
    const [records, approvedLeaves, assignments] = await Promise.all([
      Attendance.find({ date: today, userId: { $in: userIds } }).lean(),
      LeaveRequest.find({
        status: 'APPROVED',
        startDate: { $lte: today },
        endDate: { $gte: today }
      }).select('employeeEmail').lean(),
      DepartmentAssign.find({ user: { $in: userIds }, status: 'active' })
        .populate('department', 'name')
        .lean()
    ])

    const recordsByUser = new Map(records.map((record: any) => [String(record.userId), record]))
    const leaveEmails = new Set(approvedLeaves.map((leave: any) => leave.employeeEmail.toLowerCase()))
    const departmentByUser = new Map(
      assignments.map((assignment: any) => [
        String(assignment.user),
        assignment.department?.name || ''
      ])
    )
    const roster = employees.map((employee: any) => {
      const attendance = recordsByUser.get(String(employee._id)) as any
      const onLeave = leaveEmails.has(String(employee.email || '').toLowerCase())
      const shift = employee.shift
      const weeklyOff = shift?.offDay === weekday
      const status = onLeave
        ? 'on_leave'
        : weeklyOff
          ? 'weekly_off'
          : attendance?.status || (attendance?.firstCheckIn ? 'present' : 'absent')

      return {
        id: String(employee._id),
        name: employee.name || employee.email,
        email: employee.email,
        department: departmentByUser.get(String(employee._id)) || '',
        shiftName: shift?.shiftTitle || '',
        checkIn: attendance?.firstCheckIn || null,
        checkOut: attendance?.lastCheckOut || null,
        breakMinutes: attendance?.totalBreakMinutes ?? null,
        effectiveWorkedMinutes: attendance?.effectiveWorkedMinutes ?? null,
        deviceName: attendance?.lastDeviceName || '',
        verifyMode: attendance?.punches?.find((punch: any) => punch.punchType === 'CHECK_IN')?.verifyMode || '',
        status
      }
    })

    res.status(200).json({ success: true, data: roster })
  } catch (error) {
    next(error)
  }
})

// Live portal punches use the employee's assigned shift when one exists.
router.post('/live-punch', verifyUser, async (req, res, next) => {
  try {
    const userId = req.userId
    const { punchType } = req.body
    if (!['CHECK_IN', 'CHECK_OUT', 'BREAK_START', 'BREAK_END'].includes(punchType)) {
      return res.status(400).json({ success: false, message: 'A valid punchType is required.' })
    }

    const user = await User.findById(userId).populate('shift', 'shiftTitle startAt endAt')
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authenticated user was not found.' })
    }
    const shift = user.shift as { shiftTitle?: string; startAt?: string; endAt?: string } | null
    const now = new Date()
    const today = getDateKey(now)

    let record: any = await Attendance.findOne({ userId, date: today })
    const existingPunches = record?.punches || []
    const lastPunch = existingPunches[existingPunches.length - 1]

    if (punchType === 'CHECK_IN' && record?.firstCheckIn) {
      return res.status(409).json({ success: false, message: 'You are already checked in.' })
    }
    if (punchType === 'CHECK_OUT' && (!record?.firstCheckIn || record.lastCheckOut)) {
      return res.status(409).json({ success: false, message: 'A check-in is required before checking out.' })
    }
    if (punchType === 'BREAK_START' && (!record?.firstCheckIn || record.lastCheckOut || lastPunch?.punchType === 'BREAK_START')) {
      return res.status(409).json({ success: false, message: 'A break cannot be started in the current attendance state.' })
    }
    if (punchType === 'BREAK_END' && lastPunch?.punchType !== 'BREAK_START') {
      return res.status(409).json({ success: false, message: 'There is no active break to end.' })
    }

    if (!record) {
      record = new Attendance({
        userId,
        date: today,
        punches: [],
        breaks: [],
        status: 'present',
        shiftName: shift?.shiftTitle,
        scheduledStart: shift?.startAt,
        scheduledEnd: shift?.endAt
      })
    }

    record.punches.push({
      punchTime: now,
      punchType,
      deviceId: 'WEB_PORTAL',
      deviceName: 'Web Portal',
      verifyMode: 'PASSWORD'
    })

    const checkIns = record.punches.filter((punch: any) => punch.punchType === 'CHECK_IN')
    const checkOuts = record.punches.filter((punch: any) => punch.punchType === 'CHECK_OUT')
    record.firstCheckIn = checkIns[0]?.punchTime
    record.lastCheckOut = checkOuts[checkOuts.length - 1]?.punchTime
    record.lastDeviceName = 'Web Portal'

    let breakStart: Date | null = null
    let totalBreakMinutes = 0
    record.breaks = []
    for (const punch of record.punches) {
      if (punch.punchType === 'BREAK_START') {
        breakStart = punch.punchTime
      } else if (punch.punchType === 'BREAK_END' && breakStart) {
        const durationMinutes = Math.max(0, Math.round((punch.punchTime.getTime() - breakStart.getTime()) / 60000))
        record.breaks.push({ startTime: breakStart, endTime: punch.punchTime, durationMinutes, isPaid: false })
        totalBreakMinutes += durationMinutes
        breakStart = null
      }
    }
    if (breakStart) {
      const durationMinutes = Math.max(0, Math.round((now.getTime() - breakStart.getTime()) / 60000))
      record.breaks.push({ startTime: breakStart, durationMinutes, isPaid: false })
      totalBreakMinutes += durationMinutes
    }

    record.totalBreakMinutes = totalBreakMinutes
    if (record.firstCheckIn) {
      const endTime = record.lastCheckOut || now
      record.elapsedSpanMinutes = Math.max(0, Math.round((endTime.getTime() - record.firstCheckIn.getTime()) / 60000))
      record.effectiveWorkedMinutes = Math.max(0, record.elapsedSpanMinutes - totalBreakMinutes)
      record.differenceMinutes = record.effectiveWorkedMinutes - record.targetWorkMinutes
      record.isOvertime = record.differenceMinutes > 0
      record.isUndertime = record.differenceMinutes < 0

      if (punchType === 'CHECK_IN' && shift?.startAt) {
        const [startHourText, startMinuteText] = shift.startAt.split(':')
        const startHour = Number(startHourText)
        const startMinute = Number(startMinuteText)
        const scheduledStart = startHour * 60 + startMinute
        const actualStart = getTimeOfDayMinutes(now)
        if (Number.isFinite(scheduledStart)) {
          record.status = actualStart > scheduledStart + ATTENDANCE_LATE_GRACE_MINUTES ? 'late' : 'present'
        }
      } else if (record.lastCheckOut) {
        record.status = record.differenceMinutes > 0
          ? 'overtime'
          : record.differenceMinutes < 0
            ? 'undertime'
            : 'on_target'
      }
    }

    await record.save()
    res.status(200).json({ success: true, data: record })
  } catch (error) {
    next(error)
  }
})

router.post('/correction-request', verifyUser, attendanceController.submitCorrection)

export const attendanceRoutes = router
export default attendanceRoutes
