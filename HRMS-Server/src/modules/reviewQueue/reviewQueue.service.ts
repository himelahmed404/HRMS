import { Types } from 'mongoose'
import { LeaveBalance, LeaveRequest } from '../leave/leave.model.js'
import {
  getLeaveBalanceField,
  leaveService,
  releaseLeaveBalances,
  restoreLeaveBalances
} from '../leave/leave.service.js'
import { Resignation } from '../resignation/resignation.model.js'
import { AttendanceCorrection } from '../attendance/attendanceCorrection.model.js'
import { attendanceService } from '../attendance/attendance.service.js'
import { getDateKey } from '../../utils/date.util.js'

export type ReviewQueueItemType = 'leave' | 'resignation' | 'attendance-correction'

export interface ReviewQueueItem {
  id: string
  type: ReviewQueueItemType
  title: string
  requesterName: string
  requesterEmail: string
  details: string
  submittedAt: Date | null
  status: string
}

export const getReviewQueueService = async (
  type?: ReviewQueueItemType,
  page = 1,
  limit = 50
): Promise<ReviewQueueItem[]> => {
  const items: ReviewQueueItem[] = []
  const fetchLimit = page * limit

  const [leaves, resignations, corrections] = await Promise.all([
    !type || type === 'leave'
      ? LeaveRequest.find({ status: { $in: ['PENDING', 'pending'] } })
          .select('employeeName employeeEmail leaveType reason status createdAt')
          .sort({ createdAt: -1 })
          .limit(fetchLimit)
          .lean()
      : Promise.resolve([]),
    !type || type === 'resignation'
      ? Resignation.find({ status: 'pending' })
          .select('userId reason status createdAt')
          .populate('userId', 'name email')
          .sort({ createdAt: -1 })
          .limit(fetchLimit)
          .lean()
      : Promise.resolve([]),
    !type || type === 'attendance-correction'
      ? AttendanceCorrection.find({ status: 'pending' })
          .select('userId date requestedCheckIn requestedCheckOut reason status createdAt')
          .populate('userId', 'name email')
          .sort({ createdAt: -1 })
          .limit(fetchLimit)
          .lean()
      : Promise.resolve([])
  ])

  for (const l of leaves as any[]) {
      items.push({
        id: String(l._id),
        type: 'leave',
        title: `Leave Request (${l.leaveType || 'Leave'})`,
        requesterName: l.employeeName || l.employeeEmail || 'Employee',
        requesterEmail: l.employeeEmail || '',
        details: l.reason || 'Pending leave approval',
        submittedAt: l.createdAt ?? null,
        status: l.status
      })
  }

  for (const r of resignations as any[]) {
      const usr = r.userId || {}
      items.push({
        id: String(r._id),
        type: 'resignation',
        title: 'Resignation Request',
        requesterName: usr.name || 'Employee',
        requesterEmail: usr.email || '',
        details: r.reason || 'Pending resignation approval',
        submittedAt: r.createdAt ?? null,
        status: r.status
      })
  }

  for (const correction of corrections as any[]) {
      const requester = correction.userId || {}
      const requestedTimes = [
        `Date: ${correction.date}`,
        correction.requestedCheckIn
          ? `Check in: ${correction.requestedCheckIn}`
          : null,
        correction.requestedCheckOut
          ? `Check out: ${correction.requestedCheckOut}`
          : null,
        `Reason: ${correction.reason}`
      ].filter(Boolean)

      items.push({
        id: String(correction._id),
        type: 'attendance-correction',
        title: 'Attendance Correction Request',
        requesterName: requester.name || 'Employee',
        requesterEmail: requester.email || '',
        details: requestedTimes.join(' | '),
        submittedAt: correction.createdAt ?? null,
        status: correction.status
      })
  }

  return items.sort((a, b) => {
    const timeA = a.submittedAt ? new Date(a.submittedAt).getTime() : 0
    const timeB = b.submittedAt ? new Date(b.submittedAt).getTime() : 0
    return timeB - timeA
  }).slice((page - 1) * limit, page * limit)
}

const getDeductedDays = (leave: {
  balanceDeductedDays?: number | undefined
  workingDays?: number | undefined
  startDate: string
  endDate: string
  get?: (path: string) => unknown
}) => {
  if (leave.balanceDeductedDays !== undefined) return leave.balanceDeductedDays
  if (typeof leave.workingDays === 'number' && leave.workingDays > 0) {
    return leave.workingDays
  }

  const legacyDays = leave.get?.('days')
  if (typeof legacyDays === 'number' && legacyDays > 0) return legacyDays

  return Math.max(
    1,
    Math.ceil(
      (new Date(leave.endDate).getTime() - new Date(leave.startDate).getTime()) /
        86400000
    ) + 1
  )
}

export const cancelApprovedLeaveService = async (
  id: string,
  reviewerId: string
) => {
  const today = getDateKey()
  const updated = await LeaveRequest.findOneAndUpdate(
    { _id: id, status: 'APPROVED', startDate: { $gt: today } },
    {
      $set: {
        status: 'CANCELLED',
        reviewedBy: new Types.ObjectId(reviewerId),
        reviewedAt: new Date()
      }
    },
    { new: true }
  )

  if (!updated) {
    const existing = await LeaveRequest.findById(id)
    if (!existing) return null

    const message =
      existing.status !== 'APPROVED'
        ? 'Only approved leave requests can be cancelled'
        : 'Approved leave can only be cancelled before its start date'
    const error = new Error(message)
    Object.assign(error, { statusCode: 409 })
    throw error
  }

  const reservations = updated.balanceReservations ?? []
  const balanceField = getLeaveBalanceField(updated.leaveType)
  try {
    if (updated.employeeEmail && updated.leaveTypeId && reservations.length > 0) {
      await releaseLeaveBalances(
        updated.employeeEmail,
        updated.leaveTypeId,
        reservations
      )
    } else if (updated.employeeEmail && balanceField) {
      const days = getDeductedDays(updated)
      await LeaveBalance.findOneAndUpdate(
        { employeeEmail: updated.employeeEmail },
        { $inc: { [balanceField]: days } },
        { upsert: true }
      )
    }
  } catch (error) {
    const restored = await LeaveRequest.updateOne(
      {
        _id: id,
        status: 'CANCELLED',
        reviewedBy: new Types.ObjectId(reviewerId)
      },
      {
        $set: { status: 'APPROVED' },
        $unset: { reviewedBy: 1, reviewedAt: 1 }
      }
    )
    if (restored.modifiedCount !== 1) {
      throw new Error('Leave balance refund failed and approved leave could not be restored.')
    }
    throw error
  }

  return updated
}

export const processReviewQueueItemService = async (
  type: ReviewQueueItemType,
  id: string,
  action: 'approved' | 'rejected' | 'cancelled',
  reviewerId: string,
  reviewNotes?: string
) => {
  if (type === 'attendance-correction') {
    if (action === 'cancelled') {
      const error = new Error('Attendance correction requests cannot be cancelled by reviewers')
      Object.assign(error, { statusCode: 400 })
      throw error
    }

    if (action === 'approved') {
      const correction = await AttendanceCorrection.findOneAndUpdate(
        { _id: id, status: 'pending' },
        {
          $set: {
            status: 'approved',
            reviewedBy: new Types.ObjectId(reviewerId),
            reviewedAt: new Date(),
            ...(reviewNotes !== undefined ? { reviewNotes } : {})
          }
        },
        { new: true }
      )
      if (!correction) return null

      try {
        await attendanceService.applyApprovedCorrection(
          correction as typeof correction & { _id: Types.ObjectId }
        )
      } catch (error) {
        await AttendanceCorrection.updateOne(
          {
            _id: id,
            status: 'approved',
            reviewedBy: new Types.ObjectId(reviewerId)
          },
          {
            $set: { status: 'pending' },
            $unset: { reviewedBy: 1, reviewedAt: 1, reviewNotes: 1 }
          }
        )
        throw error
      }

      return correction
    }

    return AttendanceCorrection.findOneAndUpdate(
      { _id: id, status: 'pending' },
      {
        $set: {
          status: 'rejected',
          reviewedBy: new Types.ObjectId(reviewerId),
          reviewedAt: new Date(),
          ...(reviewNotes !== undefined ? { reviewNotes } : {})
        }
      },
      { new: true }
    )
  }

  if (type === 'leave') {
    if (action === 'cancelled') {
      return cancelApprovedLeaveService(id, reviewerId)
    }

    if (action === 'approved') {
      const pendingRequest = await LeaveRequest.findOne({
        _id: id,
        status: { $in: ['PENDING', 'pending'] }
      })
        .select('employeeEmail leaveType leaveTypeId startDate endDate durationType workingDays balanceDeductedDays balanceReservations')
        .lean()
      if (!pendingRequest) return null

      const balanceField = getLeaveBalanceField(pendingRequest.leaveType)
      const days = getDeductedDays(pendingRequest)
      const deductOnApproval =
        Boolean(balanceField) &&
        pendingRequest.balanceDeductedDays === undefined &&
        !pendingRequest.balanceReservations?.length
      if (balanceField && deductOnApproval) {
        await leaveService.getBalances(pendingRequest.employeeEmail)
        const deduction = await LeaveBalance.updateOne(
          {
            employeeEmail: pendingRequest.employeeEmail,
            [balanceField]: { $gte: days }
          },
          { $inc: { [balanceField]: -days } }
        )
        if (deduction.modifiedCount !== 1) {
          const error = new Error('Insufficient leave balance for this request')
          Object.assign(error, { statusCode: 409 })
          throw error
        }
      }

      try {
        const updated = await LeaveRequest.findOneAndUpdate(
          { _id: id, status: { $in: ['PENDING', 'pending'] } },
          {
            $set: {
              status: 'APPROVED',
              reviewedBy: new Types.ObjectId(reviewerId),
              reviewedAt: new Date(),
              ...(deductOnApproval ? { balanceDeductedDays: days } : {}),
              ...(reviewNotes !== undefined ? { reviewerNote: reviewNotes } : {})
            }
          },
          { new: true }
        )
        if (!updated) {
          if (balanceField && deductOnApproval) {
            await LeaveBalance.updateOne(
              { employeeEmail: pendingRequest.employeeEmail },
              { $inc: { [balanceField]: days } }
            )
          }
          return null
        }
        return updated
      } catch (error) {
        if (balanceField && deductOnApproval) {
          await LeaveBalance.updateOne(
            { employeeEmail: pendingRequest.employeeEmail },
            { $inc: { [balanceField]: days } }
          )
        }
        throw error
      }
    }

    if (action === 'rejected') {
      const pendingRequest = await LeaveRequest.findOne({
        _id: id,
        status: { $in: ['PENDING', 'pending'] }
      })
        .select('employeeEmail leaveType leaveTypeId balanceDeductedDays balanceReservations')
        .lean()
      if (!pendingRequest) return null

      const balanceField = getLeaveBalanceField(pendingRequest.leaveType)
      const reservations = pendingRequest.balanceReservations ?? []
      const reservedDays =
        typeof pendingRequest.balanceDeductedDays === 'number' &&
        pendingRequest.balanceDeductedDays > 0
          ? pendingRequest.balanceDeductedDays
          : 0
      const rejected = await LeaveRequest.findOneAndUpdate(
        { _id: id, status: { $in: ['PENDING', 'pending'] } },
        {
          $set: {
            status: 'REJECTED',
            reviewedBy: new Types.ObjectId(reviewerId),
            reviewedAt: new Date(),
            ...(reviewNotes !== undefined ? { reviewerNote: reviewNotes } : {})
          },
          $unset: { balanceDeductedDays: 1 }
        },
        { new: true }
      )
      if (!rejected) return null

      if (pendingRequest.leaveTypeId && reservations.length > 0) {
        try {
          await releaseLeaveBalances(
            pendingRequest.employeeEmail,
            pendingRequest.leaveTypeId,
            reservations
          )
        } catch (error) {
          const rollback = await LeaveRequest.updateOne(
            {
              _id: id,
              status: 'REJECTED',
              reviewedBy: new Types.ObjectId(reviewerId)
            },
            {
              $set: {
                status: 'PENDING',
                ...(reservedDays > 0 ? { balanceDeductedDays: reservedDays } : {}),
                ...(reservations.length > 0 ? { balanceReservations: reservations } : {})
              },
              $unset: { reviewedBy: 1, reviewedAt: 1, reviewerNote: 1 }
            }
          )
          if (rollback.modifiedCount !== 1) {
            throw new Error('Leave balance refund failed and the pending request could not be restored.')
          }
          throw error
        }
      } else if (balanceField && reservedDays > 0) {
        try {
          const refund = await LeaveBalance.updateOne(
            { employeeEmail: pendingRequest.employeeEmail },
            { $inc: { [balanceField]: reservedDays } }
          )
          if (refund.modifiedCount !== 1) {
            throw new Error('Unable to restore the reserved leave balance.')
          }
        } catch (error) {
          const rollback = await LeaveRequest.updateOne(
            {
              _id: id,
              status: 'REJECTED',
              reviewedBy: new Types.ObjectId(reviewerId)
            },
            {
              $set: { status: 'PENDING', balanceDeductedDays: reservedDays },
              $unset: { reviewedBy: 1, reviewedAt: 1, reviewerNote: 1 }
            }
          )
          if (rollback.modifiedCount !== 1) {
            throw new Error('Leave balance refund failed and the pending request could not be restored.')
          }
          throw error
        }
      }
      return rejected
    }

  }

  if (action === 'cancelled') {
    const error = new Error('Resignation requests cannot be cancelled from the leave queue')
    Object.assign(error, { statusCode: 400 })
    throw error
  }

  return await Resignation.findOneAndUpdate(
    { _id: id, status: 'pending' },
    {
      $set: {
        status: action,
        reviewedBy: new Types.ObjectId(reviewerId),
        reviewedAt: new Date(),
        ...(reviewNotes !== undefined ? { reviewNotes } : {})
      }
    },
    { new: true }
  )
}

export const deleteReviewQueueItemService = async (
  type: ReviewQueueItemType,
  id: string
) => {
  if (type === 'attendance-correction') {
    return AttendanceCorrection.findOneAndDelete({
      _id: id,
      status: 'pending'
    })
  }

  if (type === 'leave') {
    const filter = {
      _id: id,
      status: { $in: ['PENDING', 'pending'] }
    }
    const pendingRequest = await LeaveRequest.findOne(filter)
      .select('employeeEmail leaveType leaveTypeId balanceDeductedDays balanceReservations')
      .lean()
    if (!pendingRequest) return null

    const balanceField = getLeaveBalanceField(pendingRequest.leaveType)
    const reservations = pendingRequest.balanceReservations ?? []
    const reservedDays =
      typeof pendingRequest.balanceDeductedDays === 'number' &&
      pendingRequest.balanceDeductedDays > 0
        ? pendingRequest.balanceDeductedDays
        : 0
    const refunded = Boolean((pendingRequest.leaveTypeId && reservations.length > 0) || (balanceField && reservedDays > 0))
    if (pendingRequest.leaveTypeId && reservations.length > 0) {
      await releaseLeaveBalances(
        pendingRequest.employeeEmail,
        pendingRequest.leaveTypeId,
        reservations
      )
    } else if (balanceField && reservedDays > 0) {
      const refund = await LeaveBalance.updateOne(
        { employeeEmail: pendingRequest.employeeEmail },
        { $inc: { [balanceField]: reservedDays } }
      )
      if (refund.modifiedCount !== 1) {
        throw new Error('Unable to restore the reserved leave balance.')
      }
    }
    const reverseRefund = async () => {
      if (!refunded) return
      if (pendingRequest.leaveTypeId && reservations.length > 0) {
        await restoreLeaveBalances(
          pendingRequest.employeeEmail,
          pendingRequest.leaveTypeId,
          reservations
        )
      } else if (balanceField) {
        const reversal = await LeaveBalance.updateOne(
          { employeeEmail: pendingRequest.employeeEmail },
          { $inc: { [balanceField]: -reservedDays } }
        )
        if (reversal.modifiedCount !== 1) {
          throw new Error('Unable to roll back the leave balance refund.')
        }
      }
    }

    const removePendingRequest = async () => {
      try {
        return await LeaveRequest.findOneAndDelete(filter)
      } catch (error) {
        await reverseRefund()
        throw error
      }
    }
    const removed = await removePendingRequest()
    if (!removed) await reverseRefund()
    return removed
  }

  return Resignation.findOneAndDelete({ _id: id, status: 'pending' })
}
