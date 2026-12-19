import mongoose from 'mongoose'
import { Attendance } from './attendance.model.js'
import { AttendanceCorrection, type IAttendanceCorrection } from './attendanceCorrection.model.js'
import { AttendanceDevice } from './device/device.model.js'
import {
  hashAttendanceDeviceApiKey,
  verifyAttendanceDeviceApiKey
} from './device/device-key.util.js'
import { User } from '../auth/user.model.js'
import {
  ATTENDANCE_LATE_GRACE_MINUTES,
  type IHardwarePunchDTO,
  type IPunchLog
} from './attendance.interface.js'
import { getDateKey, getDateTimeFromKey, getTimeOfDayMinutes } from '../../utils/date.util.js'

export const attendanceService = {
  async requestCorrection(
    userId: string,
    date: string,
    requestedCheckIn: string | undefined,
    requestedCheckOut: string | undefined,
    reason: string
  ) {
    return AttendanceCorrection.create({
      userId: new mongoose.Types.ObjectId(userId),
      date,
      requestedCheckIn,
      requestedCheckOut,
      reason,
      status: 'pending'
    })
  },

  async applyApprovedCorrection(correction: IAttendanceCorrection & { _id: mongoose.Types.ObjectId }) {
    const user = await User.findById(correction.userId)
      .select('employeeCode status isDeleted shift')
      .populate('shift', 'shiftTitle startAt endAt')
    if (!user || user.status !== 'active' || user.isDeleted === true) {
      const error = new Error('Only active employees can have attendance corrections applied.') as Error & { statusCode: number }
      error.statusCode = 409
      throw error
    }

    const shift = user.shift as { shiftTitle?: string; startAt?: string; endAt?: string } | null
    const userId = correction.userId.toString()
    const record = await Attendance.findOne({ userId, date: correction.date }) ||
      new Attendance({
        userId,
        employeeCode: user.employeeCode,
        date: correction.date,
        punches: [],
        breaks: [],
        shiftName: shift?.shiftTitle,
        scheduledStart: shift?.startAt,
        scheduledEnd: shift?.endAt,
        targetWorkMinutes: 480
      })

    const correctionId = correction._id.toString()
    if (correction.requestedCheckIn) {
      record.punches.push({
        punchTime: getDateTimeFromKey(correction.date, correction.requestedCheckIn),
        punchType: 'CHECK_IN',
        deviceId: 'CORRECTION',
        deviceName: 'Approved time correction',
        verifyMode: 'MANUAL_CORRECTION',
        note: `Approved correction request ${correctionId}`
      })
    }
    if (correction.requestedCheckOut) {
      record.punches.push({
        punchTime: getDateTimeFromKey(correction.date, correction.requestedCheckOut),
        punchType: 'CHECK_OUT',
        deviceId: 'CORRECTION',
        deviceName: 'Approved time correction',
        verifyMode: 'MANUAL_CORRECTION',
        note: `Approved correction request ${correctionId}`
      })
    }

    record.punches.sort((first, second) => first.punchTime.getTime() - second.punchTime.getTime())
    const checkIns = record.punches.filter(punch => punch.punchType === 'CHECK_IN')
    const checkOuts = record.punches.filter(punch => punch.punchType === 'CHECK_OUT')
    const firstCheckIn = checkIns[0]?.punchTime
    const lastCheckOut = checkOuts[checkOuts.length - 1]?.punchTime
    if (firstCheckIn) record.firstCheckIn = firstCheckIn
    if (lastCheckOut) record.lastCheckOut = lastCheckOut
    if (
      record.lastCheckOut &&
      (!record.firstCheckIn || record.lastCheckOut < record.firstCheckIn)
    ) {
      const error = new Error('A check-out correction requires a matching earlier check-in.') as Error & { statusCode: number }
      error.statusCode = 409
      throw error
    }
    record.lastDeviceName = 'Approved time correction'
    record.lastSyncedAt = new Date()

    const breakStarts = record.punches.filter(punch => punch.punchType === 'BREAK_START')
    const breakEnds = record.punches.filter(punch => punch.punchType === 'BREAK_END')
    record.breaks = breakStarts.map((start, index) => {
      const end = breakEnds[index]
      const durationMinutes = end
        ? Math.max(0, Math.round((end.punchTime.getTime() - start.punchTime.getTime()) / 60000))
        : 0
      return {
        startTime: start.punchTime,
        endTime: end?.punchTime,
        durationMinutes,
        isPaid: false
      }
    })
    record.totalBreakMinutes = record.breaks.reduce(
      (total, pause) => total + pause.durationMinutes,
      0
    )

    if (record.firstCheckIn) {
      const endTime = record.lastCheckOut || new Date()
      record.elapsedSpanMinutes = Math.max(
        0,
        Math.round((endTime.getTime() - record.firstCheckIn.getTime()) / 60000)
      )
      record.effectiveWorkedMinutes = Math.max(
        0,
        record.elapsedSpanMinutes - record.totalBreakMinutes
      )
      record.differenceMinutes = record.effectiveWorkedMinutes - record.targetWorkMinutes
      record.isOvertime = record.differenceMinutes > 0
      record.isUndertime = record.differenceMinutes < 0
      record.status = record.differenceMinutes > 0
        ? 'overtime'
        : record.differenceMinutes < 0
          ? 'undertime'
          : 'on_target'
    }

    return record.save()
  },

  /**
   * Process a punch pushed from biometric / RFID attendance hardware
   */
  async recordHardwarePunch(payload: IHardwarePunchDTO) {
    const punchDate = new Date(payload.punchTime)
    if (!Number.isFinite(punchDate.getTime())) {
      const error = new Error('Invalid punch timestamp.') as Error & { statusCode: number }
      error.statusCode = 400
      throw error
    }
    const dateStr = getDateKey(punchDate)
    const registeredDevice = await AttendanceDevice.findOne({ deviceId: payload.deviceId })
      .select('+apiKey')
    const invalidDevice = new Error('Device authentication failed.') as Error & { statusCode: number }
    invalidDevice.statusCode = 401
    if (!registeredDevice || registeredDevice.status === 'inactive') {
      throw invalidDevice
    }
    if (!verifyAttendanceDeviceApiKey(registeredDevice.apiKey, payload.apiKey)) {
      throw invalidDevice
    }

    if (!payload.employeeCode) {
      const error = new Error('Employee code is required.') as Error & { statusCode: number }
      error.statusCode = 400
      throw error
    }

    const user = await User.findOne({
      $or: [{ employeeCode: payload.employeeCode }, { email: payload.employeeCode }],
      status: 'active',
      isDeleted: { $ne: true }
    }).populate('shift', 'shiftTitle startAt endAt')
    const userId = user?._id.toString()
    if (!user || !userId) {
      const error = new Error('Unable to resolve an active employee for this device.') as Error & { statusCode: number }
      error.statusCode = 404
      throw error
    }
    const shift = user?.shift as { shiftTitle?: string; startAt?: string; endAt?: string } | null

    // 2. Fetch or initialize today's attendance document
    let record = await Attendance.findOne({ userId, date: dateStr })
    if (!record) {
      record = new Attendance({
        userId,
        employeeCode: payload.employeeCode,
        date: dateStr,
        punches: [],
        breaks: [],
        shiftName: shift?.shiftTitle,
        scheduledStart: shift?.startAt,
        scheduledEnd: shift?.endAt,
        targetWorkMinutes: 480
      })
    }

    // 3. Append Punch Log
    const newPunch: IPunchLog = {
      punchTime: punchDate,
      punchType: payload.punchType,
      deviceId: payload.deviceId,
      deviceName: registeredDevice.name,
      verifyMode: payload.verifyMode || 'FINGERPRINT',
      note: `${payload.punchType} recorded via ${payload.verifyMode}`
    }

    record.punches.push(newPunch)
    record.lastSyncedAt = new Date()
    record.lastDeviceName = payload.deviceName || registeredDevice?.name || payload.deviceId

    // 4. Update check-in and check-out timestamps
    const checkIns = record.punches
      .filter((p: IPunchLog) => p.punchType === 'CHECK_IN')
      .sort((a: IPunchLog, b: IPunchLog) => a.punchTime.getTime() - b.punchTime.getTime())

    const checkOuts = record.punches
      .filter((p: IPunchLog) => p.punchType === 'CHECK_OUT')
      .sort((a: IPunchLog, b: IPunchLog) => b.punchTime.getTime() - a.punchTime.getTime())

    const firstPunch = checkIns[0]
    if (firstPunch) {
      record.firstCheckIn = firstPunch.punchTime
    }

    const lastPunch = checkOuts[0]
    if (lastPunch) {
      record.lastCheckOut = lastPunch.punchTime
    }

    // 5. Compute Breaks
    const breakStarts = record.punches
      .filter((p: IPunchLog) => p.punchType === 'BREAK_START')
      .sort((a: IPunchLog, b: IPunchLog) => a.punchTime.getTime() - b.punchTime.getTime())

    const breakEnds = record.punches
      .filter((p: IPunchLog) => p.punchType === 'BREAK_END')
      .sort((a: IPunchLog, b: IPunchLog) => a.punchTime.getTime() - b.punchTime.getTime())

    let totalBreakMinutes = 0
    record.breaks = []

    for (let i = 0; i < breakStarts.length; i++) {
      const bStartItem = breakStarts[i]
      if (!bStartItem) continue
      const bStart = bStartItem.punchTime
      const bEndItem = breakEnds[i]
      const bEnd = bEndItem ? bEndItem.punchTime : undefined
      const duration = bEnd ? Math.max(0, Math.round((bEnd.getTime() - bStart.getTime()) / 60000)) : 0
      totalBreakMinutes += duration
      record.breaks.push({
        startTime: bStart,
        endTime: bEnd,
        durationMinutes: duration,
        isPaid: false
      })
    }

    record.totalBreakMinutes = totalBreakMinutes

    // 6. Compute Elapsed and Effective Time
    if (record.firstCheckIn) {
      const endTime = record.lastCheckOut ? record.lastCheckOut : new Date()
      const totalElapsed = Math.max(0, Math.round((endTime.getTime() - record.firstCheckIn.getTime()) / 60000))
      record.elapsedSpanMinutes = totalElapsed

      const effectiveMinutes = Math.max(0, totalElapsed - record.totalBreakMinutes)
      record.effectiveWorkedMinutes = effectiveMinutes

      const target = record.targetWorkMinutes || 480
      const diff = effectiveMinutes - target
      record.differenceMinutes = diff

      if (diff >= 0) {
        record.isOvertime = diff > 0
        record.isUndertime = false
        record.status = diff > 0 ? 'overtime' : 'on_target'
      } else {
        record.isOvertime = false
        record.isUndertime = true
        record.status = 'undertime'
      }
    }

    await record.save()
    registeredDevice.lastHeartbeat = new Date()
    registeredDevice.status = 'online'
    await registeredDevice.save()
    return record
  },

  /**
   * Get attendance for a user for a specific date (defaults to today)
   */
  async getDailyAttendance(userId: string, dateStr?: string) {
    const today = dateStr || getDateKey()
    const [record, user] = await Promise.all([
      Attendance.findOne({ userId, date: today }).lean(),
      User.findById(userId)
        .select('shift')
        .populate('shift', 'shiftTitle startAt endAt')
        .lean()
    ])
    if (!record) return null

    const shift = user?.shift as { shiftTitle?: string; startAt?: string; endAt?: string } | null
    const shiftName = record.shiftName || shift?.shiftTitle || ''
    const scheduledStart = record.scheduledStart || shift?.startAt || ''
    const scheduledEnd = record.scheduledEnd || shift?.endAt || ''
    const scheduledStartMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(scheduledStart)
    const actualCheckIn = record.firstCheckIn ? new Date(record.firstCheckIn) : null
    const lateByMinutes = scheduledStartMatch && actualCheckIn && Number.isFinite(actualCheckIn.getTime())
      ? Math.max(
          0,
          getTimeOfDayMinutes(actualCheckIn) -
            Number(scheduledStartMatch[1]) * 60 -
            Number(scheduledStartMatch[2])
        )
      : null

    return {
      ...record,
      shiftName,
      scheduledStart,
      scheduledEnd,
      lateByMinutes,
      isLate: lateByMinutes !== null && lateByMinutes > ATTENDANCE_LATE_GRACE_MINUTES
    }
  },

  /**
   * Get historical records
   */
  async getHistory(userId: string, limit = 30) {
    return await Attendance.find({ userId })
      .sort({ date: -1 })
      .limit(limit)
  },

  /**
   * Get an authenticated user's attendance records for a calendar month
   */
  async getMonthHistory(userId: string, month: string) {
    const [yearText, monthText] = month.split('-')
    if (!yearText || !monthText || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new Error('Month must be in YYYY-MM format')
    }

    const year = Number(yearText)
    const monthNumber = Number(monthText)
    const nextMonth = new Date(Date.UTC(year, monthNumber, 1))
      .toISOString()
      .slice(0, 7)

    return Attendance.find({
      userId,
      date: { $gte: `${month}-01`, $lt: `${nextMonth}-01` }
    }).sort({ date: -1 })
  },

  /**
   * Register or update an attendance terminal
   */
  async registerDevice(deviceData: any) {
    if (typeof deviceData.apiKey !== 'string' || !deviceData.apiKey) {
      const error = new Error('A device API key is required.') as Error & { statusCode: number }
      error.statusCode = 400
      throw error
    }

    const { apiKey, ...deviceFields } = deviceData
    return await AttendanceDevice.findOneAndUpdate(
      { deviceId: deviceData.deviceId },
      {
        $set: {
          ...deviceFields,
          apiKey: hashAttendanceDeviceApiKey(apiKey),
          lastHeartbeat: new Date()
        }
      },
      { upsert: true, new: true }
    )
  },

  /**
   * List all registered hardware devices
   */
  async getDevices() {
    return await AttendanceDevice.find()
      .select('deviceId name location protocol status lastHeartbeat')
      .sort({ name: 1 })
      .limit(100)
      .lean()
  }
}

export default attendanceService
