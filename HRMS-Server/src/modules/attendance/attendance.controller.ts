import type { Request, Response, NextFunction } from 'express'
import { attendanceService } from './attendance.service.js'
import { asString, parsePagination } from '../../utils/query.util.js'
import { getDateKey } from '../../utils/date.util.js'

export const attendanceController = {
  /**
   * Hardware Ingestion Webhook / Terminal Push Endpoint
   * Devices (ZKTeco, Hikvision, IoT RFID scanners) send punch events here
   */
  async handleHardwarePunch(req: Request, res: Response, next: NextFunction) {
    try {
      const body = req.body
      const deviceId = body?.deviceId
      const punchTime = body?.punchTime
      const punchType = body?.punchType
      const employeeCode = body?.employeeCode || body?.biometricUserId
      const verifyMode = body?.verifyMode || 'FINGERPRINT'
      const apiKey = req.get('x-device-api-key')
      const validPunchTypes = ['CHECK_IN', 'CHECK_OUT', 'BREAK_START', 'BREAK_END']
      const validVerifyModes = ['FINGERPRINT', 'FACE', 'RFID_CARD', 'PASSWORD']

      if (
        typeof deviceId !== 'string' ||
        !deviceId.trim() ||
        deviceId.length > 100 ||
        typeof employeeCode !== 'string' ||
        !employeeCode.trim() ||
        employeeCode.length > 200 ||
        typeof punchTime !== 'string' ||
        !Number.isFinite(Date.parse(punchTime)) ||
        !validPunchTypes.includes(punchType) ||
        !validVerifyModes.includes(verifyMode) ||
        !apiKey ||
        apiKey.length > 512
      ) {
        return res.status(400).json({
          success: false,
          message: 'A valid device, employee code, punch time, punch type, verification mode, and device key are required.'
        })
      }

      const updatedRecord = await attendanceService.recordHardwarePunch({
        deviceId,
        employeeCode: employeeCode.trim(),
        apiKey,
        punchTime,
        punchType,
        verifyMode
      })

      res.status(200).json({
        success: true,
        message: 'Hardware punch processed and attendance updated successfully.',
        data: {
          attendanceId: updatedRecord._id.toString(),
          employeeCode: employeeCode.trim(),
          date: updatedRecord.date,
          punchType,
          processed: true
        }
      })
    } catch (error) {
      next(error)
    }
  },

  async submitCorrection(req: Request, res: Response, next: NextFunction) {
    try {
      const { date, requestedCheckIn, requestedCheckOut, reason } = req.body || {}
      const parsedDate =
        typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? new Date(`${date}T00:00:00.000Z`)
          : null
      const validDate =
        parsedDate !== null &&
        Number.isFinite(parsedDate.getTime()) &&
        parsedDate.toISOString().slice(0, 10) === date &&
        date <= getDateKey()
      const isValidTime = (value: unknown) =>
        value === undefined ||
        value === null ||
        value === '' ||
        (typeof value === 'string' &&
          /^([01]\d|2[0-3]):[0-5]\d$/.test(value))
      const hasCheckIn = typeof requestedCheckIn === 'string' && requestedCheckIn !== ''
      const hasCheckOut = typeof requestedCheckOut === 'string' && requestedCheckOut !== ''

      if (
        !req.userId ||
        !validDate ||
        !isValidTime(requestedCheckIn) ||
        !isValidTime(requestedCheckOut) ||
        (!hasCheckIn && !hasCheckOut) ||
        (typeof reason !== 'string' || !reason.trim() || reason.length > 1000)
      ) {
        return res.status(400).json({
          success: false,
          message: 'A past or current date, at least one valid time, and a reason of at most 1000 characters are required.'
        })
      }

      if (
        hasCheckIn &&
        hasCheckOut &&
        requestedCheckOut <= requestedCheckIn
      ) {
        return res.status(400).json({
          success: false,
          message: 'Requested check-out must be later than requested check-in.'
        })
      }

      const request = await attendanceService.requestCorrection(
        req.userId,
        date,
        hasCheckIn ? requestedCheckIn : undefined,
        hasCheckOut ? requestedCheckOut : undefined,
        reason.trim()
      )
      return res.status(201).json({
        success: true,
        message: 'Time correction request submitted for review.',
        data: {
          id: request._id.toString(),
          date: request.date,
          status: request.status
        }
      })
    } catch (error) {
      next(error)
    }
  },

  /**
   * Get authenticated user's attendance status for today
   */
  async getTodayAttendance(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!
      const dateQuery = asString(req.query.date, 11)
      if (dateQuery && !/^\d{4}-\d{2}-\d{2}$/.test(dateQuery)) {
        return res.status(400).json({
          success: false,
          message: 'Date must be in YYYY-MM-DD format.'
        })
      }
      const date = dateQuery || getDateKey()
      const attendance = await attendanceService.getDailyAttendance(userId, date)

      res.status(200).json({
        success: true,
        data: attendance
      })
    } catch (error) {
      next(error)
    }
  },

  /**
   * Get authenticated user's attendance history
   */
  async getAttendanceHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.userId!
      const month = asString(req.query.month, 7)
      if (month !== undefined) {
        if (
          typeof month !== 'string' ||
          !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)
        ) {
          return res.status(400).json({
            success: false,
            message: 'Month must be in YYYY-MM format'
          })
        }

        const history = await attendanceService.getMonthHistory(userId, month)
        return res.status(200).json({
          success: true,
          data: history
        })
      }

      const { limit } = parsePagination(1, req.query.limit, {
        defaultLimit: 30
      })
      const history = await attendanceService.getHistory(userId, limit)

      res.status(200).json({
        success: true,
        data: history
      })
    } catch (error) {
      next(error)
    }
  },

  /**
   * List connected attendance hardware devices
   */
  async listDevices(req: Request, res: Response, next: NextFunction) {
    try {
      const devices = await attendanceService.getDevices()
      res.status(200).json({
        success: true,
        data: devices.map(({ deviceId, name, location, protocol, status, lastHeartbeat }) => ({
          deviceId,
          name,
          location,
          protocol,
          status,
          lastHeartbeat
        }))
      })
    } catch (error) {
      next(error)
    }
  }
}

export default attendanceController
