import {
  DEFAULT_LEAVE_TYPES,
  LeaveBalanceEntry,
  LeavePolicy,
  LeaveRequest
} from './leave.model.js';
import type { HydratedDocument } from 'mongoose';
import User from '../auth/user.model.js';
import type {
  ILeaveBalanceEntry,
  ILeavePolicy,
  ILeavePeriodDays,
  ILeaveRequest,
  ILeaveTypePolicy,
  LeaveTypePeriod
} from './leave.interface.js';
import { getDateKey } from '../../utils/date.util.js';
import auditLogService from '../auditLog/auditLog.service.js';

type CreateLeaveRequestInput = Omit<
  ILeaveRequest,
  | '_id'
  | 'status'
  | 'createdAt'
  | 'updatedAt'
  | 'employeeEmail'
  | 'employeeName'
  | 'workingDays'
  | 'leaveType'
  | 'leaveTypeId'
  | 'periodUsage'
  | 'balanceReservations'
  | 'reviewerNote'
  | 'reviewedBy'
  | 'reviewedAt'
  | 'balanceDeductedDays'
> & { leaveTypeId: string };

const ACTIVE_LEAVE_STATUSES = ['PENDING', 'pending', 'APPROVED', 'approved'];

export const getLeaveBalanceField = (leaveType: string) => {
  switch (leaveType) {
    case 'Casual leave':
      return 'casualRemaining';
    case 'Medical leave':
      return 'medicalRemaining';
    case 'Earned leave':
      return 'earnedRemaining';
    default:
      return null;
  }
};

const getPeriodKey = (date: string, period: LeaveTypePeriod) => {
  if (period === 'yearly') return date.slice(0, 4);
  if (period === 'monthly') return date.slice(0, 7);
  return null;
};

const groupDaysByPeriod = (
  daysByMonth: ReadonlyMap<string, number>,
  period: LeaveTypePeriod,
): ILeavePeriodDays[] => {
  if (period === 'unlimited') return [];
  const grouped = new Map<string, number>();
  for (const [month, days] of daysByMonth) {
    const key = period === 'yearly' ? month.slice(0, 4) : month;
    grouped.set(key, (grouped.get(key) || 0) + days);
  }
  return [...grouped].map(([periodKey, days]) => ({ periodKey, days }));
};

const getCurrentPeriodStart = () => getDateKey().slice(0, 7);

const getDaysByMonthForRequest = (
  request: Pick<ILeaveRequest, 'startDate' | 'endDate' | 'durationType' | 'workingDays' | 'periodUsage'>,
  offDay: number | null,
) => {
  if (request.periodUsage?.length) {
    return new Map(request.periodUsage.map(({ periodKey, days }) => [periodKey, days]));
  }
  if (
    request.startDate.slice(0, 7) === request.endDate.slice(0, 7) &&
    typeof request.workingDays === 'number'
  ) {
    return new Map([[request.startDate.slice(0, 7), request.workingDays]]);
  }
  return getWorkingDaysByMonth(
    request.startDate,
    request.endDate,
    request.durationType,
    offDay,
  );
};

const getEmployeeOffDay = async (employeeEmail: string) => {
  const user = await User.findOne({ email: employeeEmail })
    .select('shift')
    .populate({ path: 'shift', select: 'offDay' });
  const shift = user?.shift as { offDay?: number } | null | undefined;
  return shift?.offDay ?? null;
};

const getUsageForPeriod = async (
  employeeEmail: string,
  leaveType: ILeaveTypePolicy,
  periodKey: string,
  offDay: number | null,
) => {
  const requests = await LeaveRequest.find({
    employeeEmail,
    status: { $in: ACTIVE_LEAVE_STATUSES },
    $or: [
      { leaveTypeId: leaveType.id },
      { leaveTypeId: { $exists: false }, leaveType: leaveType.name }
    ]
  })
    .select('startDate endDate durationType workingDays periodUsage')
    .lean();
  let used = 0;
  for (const request of requests) {
    const usageByMonth = getDaysByMonthForRequest(
      request as Pick<ILeaveRequest, 'startDate' | 'endDate' | 'durationType' | 'workingDays' | 'periodUsage'>,
      offDay,
    );
    for (const usage of groupDaysByPeriod(usageByMonth, leaveType.period)) {
      if (usage.periodKey === periodKey) used += usage.days;
    }
  }
  return used;
};

const ensureBalanceEntry = async (
  employeeEmail: string,
  leaveType: ILeaveTypePolicy,
  periodKey: string,
  offDay: number | null,
  attempt = 0,
): Promise<ILeaveBalanceEntry> => {
  if (attempt >= 3) {
    return failRequest('Leave balance changed while being synchronized. Please retry.', 409);
  }
  const currentEntry = await LeaveBalanceEntry.findOne({
    employeeEmail,
    leaveTypeId: leaveType.id,
    periodKey
  });
  if (currentEntry) {
    const used = currentEntry.total - currentEntry.remaining;
    if (used > leaveType.allowance) {
      failRequest(
        `The ${leaveType.name} allowance is below leave already used or reserved for ${periodKey}.`,
        409,
      );
    }
    if (currentEntry.total !== leaveType.allowance) {
      const updated = await LeaveBalanceEntry.findOneAndUpdate(
        {
          _id: currentEntry._id,
          total: currentEntry.total,
          remaining: currentEntry.remaining
        },
        {
          $set: {
            total: leaveType.allowance,
            remaining: leaveType.allowance - used
          }
        },
        { new: true, runValidators: true },
      );
      if (updated) return updated;
      return ensureBalanceEntry(employeeEmail, leaveType, periodKey, offDay, attempt + 1);
    }
    return currentEntry;
  }

  const used = await getUsageForPeriod(employeeEmail, leaveType, periodKey, offDay);
  if (used > leaveType.allowance) {
    failRequest(
      `The ${leaveType.name} allowance is below leave already used or reserved for ${periodKey}.`,
      409,
    );
  }
  try {
    const created = await LeaveBalanceEntry.findOneAndUpdate(
      { employeeEmail, leaveTypeId: leaveType.id, periodKey },
      {
        $setOnInsert: {
          employeeEmail,
          leaveTypeId: leaveType.id,
          periodKey,
          total: leaveType.allowance,
          remaining: leaveType.allowance - used
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
    );
    if (!created) throw new Error('Leave balance entry was not created.');
    return created;
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    const concurrentEntry = await LeaveBalanceEntry.findOne({
      employeeEmail,
      leaveTypeId: leaveType.id,
      periodKey
    });
    if (!concurrentEntry) throw error;
    return concurrentEntry;
  }
};

export const reserveLeaveBalances = async (
  employeeEmail: string,
  leaveType: ILeaveTypePolicy,
  periodUsage: ILeavePeriodDays[],
  offDay: number | null,
) => {
  const reserved: ILeavePeriodDays[] = [];
  try {
    for (const usage of periodUsage) {
      const entry = await ensureBalanceEntry(employeeEmail, leaveType, usage.periodKey, offDay);
      const result = await LeaveBalanceEntry.updateOne(
        {
          _id: entry._id,
          remaining: { $gte: usage.days }
        },
        { $inc: { remaining: -usage.days } },
      );
      if (result.modifiedCount !== 1) {
        failRequest(
          `Insufficient ${leaveType.name} balance for ${usage.periodKey}.`,
          409,
        );
      }
      reserved.push(usage);
    }
  } catch (error) {
    await releaseLeaveBalances(employeeEmail, leaveType.id, reserved);
    throw error;
  }
  return reserved;
};

export const releaseLeaveBalances = async (
  employeeEmail: string,
  leaveTypeId: string,
  reservations: ILeavePeriodDays[],
) => {
  const released: ILeavePeriodDays[] = [];
  for (const reservation of reservations) {
    const result = await LeaveBalanceEntry.updateOne(
      { employeeEmail, leaveTypeId, periodKey: reservation.periodKey },
      { $inc: { remaining: reservation.days } },
    );
    if (result.modifiedCount !== 1) {
      for (const previous of released) {
        const rollback = await LeaveBalanceEntry.updateOne(
          { employeeEmail, leaveTypeId, periodKey: previous.periodKey },
          { $inc: { remaining: -previous.days } },
        );
        if (rollback.modifiedCount !== 1) {
          throw new Error('Leave balance refund failed and could not be rolled back.');
        }
      }
      throw new Error('Unable to restore the reserved leave balance.');
    }
    released.push(reservation);
  }
};

export const restoreLeaveBalances = async (
  employeeEmail: string,
  leaveTypeId: string,
  reservations: ILeavePeriodDays[],
) => {
  const restored: ILeavePeriodDays[] = [];
  try {
    for (const reservation of reservations) {
      const result = await LeaveBalanceEntry.updateOne(
        {
          employeeEmail,
          leaveTypeId,
          periodKey: reservation.periodKey,
          remaining: { $gte: reservation.days }
        },
        { $inc: { remaining: -reservation.days } },
      );
      if (result.modifiedCount !== 1) {
        failRequest('Unable to restore the reserved leave balance.', 409);
      }
      restored.push(reservation);
    }
  } catch (error) {
    await releaseLeaveBalances(employeeEmail, leaveTypeId, restored);
    throw error;
  }
};

const failRequest = (message: string, statusCode: number): never => {
  const error = new Error(message);
  Object.assign(error, { statusCode });
  throw error;
};

const parseDateOnly = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return failRequest('Leave dates must use YYYY-MM-DD format.', 400);

  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (date.toISOString().slice(0, 10) !== value) {
    failRequest('Leave date is invalid.', 400);
  }
  return date;
};

const getEmployeeSchedule = async (userId: string) => {
  const user = await User.findOne({ _id: userId })
    .select('name email shift')
    .populate({ path: 'shift', select: 'shiftTitle offDay' });

  if (!user) return failRequest('Employee not found.', 404);

  const shift = user.shift as { shiftTitle?: string; offDay?: number } | null;
  return {
    user,
    offDay: shift?.offDay ?? null,
    shiftTitle: shift?.shiftTitle ?? null,
  };
};

const getWorkingDaysByMonth = (
  startDate: string,
  endDate: string,
  durationType: ILeaveRequest['durationType'],
  offDay: number | null,
) => {
  if (!['Full Day', 'First Half', 'Second Half'].includes(durationType)) {
    failRequest('Duration type is invalid.', 400);
  }

  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);

  if (start > end) failRequest('End date must be on or after start date.', 400);
  if (durationType !== 'Full Day' && startDate !== endDate) {
    failRequest('Half-day leave must be requested for a single date.', 400);
  }

  const workingDaysByMonth = new Map<string, number>();
  for (
    let timestamp = start.getTime();
    timestamp <= end.getTime();
    timestamp += 86400000
  ) {
    const date = new Date(timestamp);
    const weekday = date.getUTCDay() || 7;
    if (weekday !== offDay) {
      const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      workingDaysByMonth.set(month, (workingDaysByMonth.get(month) || 0) + 1);
    }
  }

  if (durationType !== 'Full Day' && workingDaysByMonth.size > 0) {
    const month = startDate.slice(0, 7);
    workingDaysByMonth.clear();
    workingDaysByMonth.set(month, 0.5);
  }
  if (workingDaysByMonth.size === 0) {
    failRequest('Selected dates contain no working days for your assigned shift.', 400);
  }

  return workingDaysByMonth;
};

const validateLeavePolicy = (input: unknown): ILeaveTypePolicy[] => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    failRequest('A leave policy object is required.', 400);
  }

  const rawTypes = (input as Record<string, unknown>).leaveTypes;
  if (!Array.isArray(rawTypes) || rawTypes.length === 0 || rawTypes.length > 100) {
    failRequest('Add between 1 and 100 leave types.', 400);
  }
  const typeList = rawTypes as unknown[];

  const types = typeList.map((rawType, index): ILeaveTypePolicy => {
    if (!rawType || typeof rawType !== 'object' || Array.isArray(rawType)) {
      failRequest(`Leave type ${index + 1} is invalid.`, 400);
    }
    const source = rawType as Record<string, unknown>;
    const id = source.id;
    const name = source.name;
    const period = source.period;
    if (
      typeof id !== 'string' ||
      !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(id) ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 60 ||
      !['yearly', 'monthly', 'unlimited'].includes(String(period)) ||
      typeof source.isPaid !== 'boolean' ||
      typeof source.noRequestRestrictions !== 'boolean' ||
      typeof source.active !== 'boolean'
    ) {
      return failRequest(`Leave type ${index + 1} has invalid settings.`, 400);
    }
    const typeId = id;
    const typeName = name.trim();
    const typePeriod = period as LeaveTypePeriod;
    const isPaid = source.isPaid;
    const noRequestRestrictions = source.noRequestRestrictions;
    const active = source.active;
    const getNumber = (field: 'allowance' | 'requestDaysBefore' | 'requestDaysAfter') => {
      const value = source[field];
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 3650) {
        return value;
      }
      return failRequest(`${typeName}: ${field} must be a non-negative number.`, 400);
    };
    const allowance = getNumber('allowance');
    const requestDaysBefore = getNumber('requestDaysBefore');
    const requestDaysAfter = getNumber('requestDaysAfter');
    if (!Number.isInteger(requestDaysBefore) || !Number.isInteger(requestDaysAfter)) {
      return failRequest(`${typeName}: request date rules must use whole days.`, 400);
    }
    if (typePeriod === 'unlimited' && allowance !== 0) {
      return failRequest(`${typeName}: unlimited leave must have an allowance of zero.`, 400);
    }
    return {
      id: typeId,
      name: typeName,
      isPaid,
      allowance,
      period: typePeriod,
      requestDaysBefore,
      requestDaysAfter,
      noRequestRestrictions,
      active
    };
  });

  const ids = new Set<string>();
  const names = new Set<string>();
  for (const type of types) {
    if (ids.has(type.id)) {
      failRequest('Leave type IDs must be unique.', 400);
    }
    ids.add(type.id);
    if (type.active) {
      const normalizedName = type.name.toLocaleLowerCase();
      if (names.has(normalizedName)) {
        failRequest('Active leave type names must be unique.', 400);
      }
      names.add(normalizedName);
    }
  }
  if (!types.some((type) => type.active)) {
    failRequest('At least one leave type must be active.', 400);
  }
  return types;
};

const isDuplicateKeyError = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 11000;

const getLegacyTypes = (policy: ILeavePolicy): ILeaveTypePolicy[] =>
  DEFAULT_LEAVE_TYPES.map((type) => {
    if (type.id === 'casual') {
      return {
        ...type,
        allowance: policy.casualTotal ?? type.allowance,
        requestDaysBefore: policy.paidLeaveNoticeDays ?? type.requestDaysBefore
      };
    }
    if (type.id === 'medical') {
      return { ...type, allowance: policy.medicalTotal ?? type.allowance };
    }
    if (type.id === 'earned') {
      return {
        ...type,
        allowance: policy.earnedTotal ?? type.allowance,
        requestDaysBefore: policy.paidLeaveNoticeDays ?? type.requestDaysBefore
      };
    }
    return type;
  });

const backfillLegacyLeaveTypeIds = async (types: ILeaveTypePolicy[]) => {
  for (const type of types) {
    await LeaveRequest.updateMany(
      { leaveTypeId: { $exists: false }, leaveType: type.name },
      { $set: { leaveTypeId: type.id } },
    );
  }
};

const isFutureOrCurrentPeriod = (periodKey: string, period: LeaveTypePeriod) => {
  const keyLength = period === 'yearly' ? 4 : 7;
  const currentKey = period === 'yearly' ? getDateKey().slice(0, 4) : getCurrentPeriodStart();
  return periodKey.length === keyLength && periodKey >= currentKey;
};

const migrateLegacyLeavePolicy = async (
  policy: HydratedDocument<ILeavePolicy>,
  backfill = false,
) => {
  const needsMigration = !policy.leaveTypes?.length;
  if (needsMigration) {
    policy.leaveTypes = getLegacyTypes(policy);
    await policy.save();
  }
  if (needsMigration || backfill) {
    await backfillLegacyLeaveTypeIds(policy.leaveTypes);
  }
  return policy;
};

const migrateLegacyBalanceReservations = async (
  employeeEmail: string,
  policy: ILeavePolicy,
  offDay: number | null,
) => {
  const requests = await LeaveRequest.find({
    employeeEmail,
    status: { $in: ACTIVE_LEAVE_STATUSES },
    balanceReservations: { $exists: false },
    leaveTypeId: { $exists: true }
  })
    .select('_id leaveType leaveTypeId startDate endDate durationType workingDays periodUsage')
    .lean();
  for (const request of requests) {
    const leaveType = policy.leaveTypes.find((type) => type.id === request.leaveTypeId);
    if (!leaveType || leaveType.period === 'unlimited') continue;
    const daysByMonth = getDaysByMonthForRequest(
      request as Pick<ILeaveRequest, 'startDate' | 'endDate' | 'durationType' | 'workingDays' | 'periodUsage'>,
      offDay,
    );
    const periodUsage = [...daysByMonth].map(([periodKey, days]) => ({ periodKey, days }));
    const reservations = groupDaysByPeriod(daysByMonth, leaveType.period);
    for (const reservation of reservations) {
      await ensureBalanceEntry(employeeEmail, leaveType, reservation.periodKey, offDay);
    }
    await LeaveRequest.updateOne(
      {
        _id: request._id,
        status: { $in: ACTIVE_LEAVE_STATUSES },
        balanceReservations: { $exists: false }
      },
      {
        $set: {
          periodUsage,
          balanceReservations: reservations
        }
      },
    );
  }
};

export const leaveService = {
  async getPolicy() {
    let policy = await LeavePolicy.findOne({ key: 'organization' });
    let created = false;
    if (!policy) {
      try {
        policy = await LeavePolicy.create({
          key: 'organization',
          leaveTypes: DEFAULT_LEAVE_TYPES
        });
        created = true;
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;
        policy = await LeavePolicy.findOne({ key: 'organization' });
      }
    }
    if (!policy) return failRequest('Organization leave policy is unavailable.', 500);
    return migrateLegacyLeavePolicy(policy, created);
  },

  async updatePolicy(
    input: unknown,
    updater: { id: string; email: string; role: string }
  ) {
    const leaveTypes = validateLeavePolicy(input);
    const currentPolicy = await this.getPolicy();
    await backfillLegacyLeaveTypeIds(currentPolicy.leaveTypes);
    const newTypesById = new Map(leaveTypes.map((type) => [type.id, type]));
    const cycleChangedIds = currentPolicy.leaveTypes
      .filter((type) => newTypesById.get(type.id)?.period !== type.period)
      .map((type) => type.id);
    if (cycleChangedIds.length) {
      const unresolvedRequest = await LeaveRequest.exists({
        leaveTypeId: { $in: cycleChangedIds },
        $or: [
          { status: { $in: ['PENDING', 'pending'] } },
          {
            status: { $in: ['APPROVED', 'approved'] },
            startDate: { $gt: getDateKey() }
          }
        ]
      });
      if (unresolvedRequest) {
        failRequest(
          'Resolve pending and future-approved requests before changing a leave type allocation cycle.',
          409,
        );
      }
    }
    const newTypeIds = new Set(leaveTypes.map((type) => type.id));
    const removedTypes = currentPolicy.leaveTypes.filter((type) => !newTypeIds.has(type.id));
    if (removedTypes.length) {
      const activeReference = await LeaveRequest.exists({
        $or: [
          {
            status: { $in: ['PENDING', 'pending'] },
            leaveTypeId: { $in: removedTypes.map((type) => type.id) }
          },
          {
            status: { $in: ['PENDING', 'pending'] },
            leaveTypeId: { $exists: false },
            leaveType: { $in: removedTypes.map((type) => type.name) }
          },
          {
            status: { $in: ['APPROVED', 'approved'] },
            startDate: { $gt: getDateKey() },
            leaveTypeId: { $in: removedTypes.map((type) => type.id) }
          },
          {
            status: { $in: ['APPROVED', 'approved'] },
            startDate: { $gt: getDateKey() },
            leaveTypeId: { $exists: false },
            leaveType: { $in: removedTypes.map((type) => type.name) }
          }
        ]
      });
      if (activeReference) {
        failRequest('A leave type with active requests cannot be removed; archive it instead.', 409);
      }
    }

    const entries = await LeaveBalanceEntry.find({
      leaveTypeId: { $in: leaveTypes.map((type) => type.id) }
    }).lean();
    for (const entry of entries) {
      const type = newTypesById.get(entry.leaveTypeId);
      if (!type || type.period === 'unlimited' ||
          !isFutureOrCurrentPeriod(entry.periodKey, type.period)) continue;
      const used = entry.total - entry.remaining;
      if (used > type.allowance) {
        failRequest(
          `The ${type.name} allowance cannot be lower than leave already used or reserved for ${entry.periodKey}.`,
          409,
        );
      }
    }

    const activeRequests = await LeaveRequest.find({
      status: { $in: ACTIVE_LEAVE_STATUSES }
    })
      .select('employeeEmail leaveType leaveTypeId startDate endDate durationType workingDays periodUsage')
      .lean();
    const employeeEmails = [...new Set(activeRequests.map((request) => request.employeeEmail))];
    const employeeOffDays = new Map<string, number | null>();
    const employees = await User.find({ email: { $in: employeeEmails } })
      .select('email shift')
      .populate({ path: 'shift', select: 'offDay' });
    for (const employee of employees) {
      const shift = employee.shift as { offDay?: number } | null;
      employeeOffDays.set(employee.email, shift?.offDay ?? null);
    }
    const requestUsage = new Map<string, number>();
    for (const request of activeRequests) {
      const type = request.leaveTypeId
        ? newTypesById.get(request.leaveTypeId)
        : leaveTypes.find((candidate) => candidate.name === request.leaveType);
      if (!type || type.period === 'unlimited') continue;
      const monthUsage = getDaysByMonthForRequest(
        request as Pick<ILeaveRequest, 'startDate' | 'endDate' | 'durationType' | 'workingDays' | 'periodUsage'>,
        employeeOffDays.get(request.employeeEmail) ?? null,
      );
      for (const usage of groupDaysByPeriod(monthUsage, type.period)) {
        if (!isFutureOrCurrentPeriod(usage.periodKey, type.period)) continue;
        const key = `${request.employeeEmail}\u0000${type.id}\u0000${usage.periodKey}`;
        requestUsage.set(key, (requestUsage.get(key) || 0) + usage.days);
      }
    }
    for (const [key, used] of requestUsage) {
      const [, typeId, periodKey] = key.split('\u0000');
      if (!typeId || !periodKey) throw new Error('Leave period usage key is malformed.');
      const type = newTypesById.get(typeId);
      if (type && used > type.allowance) {
        failRequest(
          `The ${type.name} allowance cannot be lower than leave already used or reserved for ${periodKey}.`,
          409,
        );
      }
    }

    const updatedPolicy = await LeavePolicy.findOneAndUpdate(
      { key: 'organization', updatedAt: currentPolicy.updatedAt },
      {
        $set: {
          leaveTypes,
          updatedBy: updater.id
        }
      },
      { new: true, runValidators: true }
    );
    if (!updatedPolicy) {
      failRequest('Leave policy changed while you were editing it. Reload and try again.', 409);
    }
    if (removedTypes.length) {
      await LeaveBalanceEntry.deleteMany({
        leaveTypeId: { $in: removedTypes.map((type) => type.id) }
      });
    }

    await auditLogService.logEvent({
      actorId: updater.id,
      actorEmail: updater.email,
      actorRole: updater.role,
      action: 'LEAVE_POLICY_UPDATED',
      targetResource: 'LeavePolicy',
      targetId: 'organization',
      details: {
        before: currentPolicy.leaveTypes,
        after: leaveTypes
      }
    });

    return updatedPolicy;
  },

  /**
   * Get an employee's assigned shift schedule
   */
  async getWorkSchedule(userId: string) {
    const { offDay, shiftTitle } = await getEmployeeSchedule(userId);
    return { offDay, shiftTitle };
  },

  /**
   * Get an employee's usage against the organization-wide leave policy.
   */
  async getBalances(employeeEmail: string) {
    const policy = await this.getPolicy();
    const offDay = await getEmployeeOffDay(employeeEmail);
    const today = getDateKey();
    const entries = await Promise.all(
      policy.leaveTypes
        .filter((type) => type.active)
        .map(async (type) => {
          if (type.period === 'unlimited') {
            return {
              leaveTypeId: type.id,
              name: type.name,
              isPaid: type.isPaid,
              period: type.period,
              periodKey: null,
              total: null,
              remaining: null
            };
          }
          const periodKey = getPeriodKey(today, type.period);
          if (!periodKey) throw new Error('A limited leave type must have an allocation period.');
          const entry = await ensureBalanceEntry(employeeEmail, type, periodKey, offDay);
          return {
            leaveTypeId: type.id,
            name: type.name,
            isPaid: type.isPaid,
            period: type.period,
            periodKey,
            total: entry.total,
            remaining: entry.remaining
          };
        }),
    );
    await migrateLegacyBalanceReservations(employeeEmail, policy, offDay);
    const byId = new Map(entries.map((entry) => [entry.leaveTypeId, entry]));
    const getLegacyBalance = (id: string, field: 'total' | 'remaining') =>
      byId.get(id)?.[field] ?? 0;
    return {
      employeeEmail,
      entries,
      casualTotal: getLegacyBalance('casual', 'total'),
      casualRemaining: getLegacyBalance('casual', 'remaining'),
      medicalTotal: getLegacyBalance('medical', 'total'),
      medicalRemaining: getLegacyBalance('medical', 'remaining'),
      earnedTotal: getLegacyBalance('earned', 'total'),
      earnedRemaining: getLegacyBalance('earned', 'remaining')
    };
  },

  /**
   * Create a new leave request in MongoDB
   */
  async createRequest(data: CreateLeaveRequestInput, userId: string) {
    if (
      typeof data.reason !== 'string' ||
      !data.reason.trim() ||
      data.reason.length > 2000 ||
      typeof data.startDate !== 'string' ||
      typeof data.endDate !== 'string' ||
      data.attachmentName !== undefined &&
        (typeof data.attachmentName !== 'string' || data.attachmentName.length > 255) ||
      data.attachmentUrl !== undefined &&
        (typeof data.attachmentUrl !== 'string' || data.attachmentUrl.length > 2048) ||
      data.handoverPeer !== undefined &&
        (typeof data.handoverPeer !== 'string' || data.handoverPeer.length > 200) ||
      data.emergencyContact !== undefined &&
        (typeof data.emergencyContact !== 'string' || data.emergencyContact.length > 100)
    ) {
      failRequest('Leave dates and a reason of at most 2000 characters are required.', 400);
    }
    const { user, offDay } = await getEmployeeSchedule(userId);
    const policy = await this.getPolicy();
    const leaveType = policy.leaveTypes.find(
      (type) => type.active && (type.id === data.leaveTypeId || type.name === data.leaveTypeId),
    );
    if (!leaveType) return failRequest('Selected leave type is unavailable.', 400);

    const daysByMonth = getWorkingDaysByMonth(
      data.startDate,
      data.endDate,
      data.durationType,
      offDay,
    );
    if (!leaveType.noRequestRestrictions) {
      const today = parseDateOnly(getDateKey());
      const earliestAllowedDate = new Date(today);
      earliestAllowedDate.setUTCDate(earliestAllowedDate.getUTCDate() + leaveType.requestDaysBefore);
      const latestAllowedPastDate = new Date(today);
      latestAllowedPastDate.setUTCDate(latestAllowedPastDate.getUTCDate() - leaveType.requestDaysAfter);
      const earliestKey = earliestAllowedDate.toISOString().slice(0, 10);
      const latestPastKey = latestAllowedPastDate.toISOString().slice(0, 10);
      const futureDateAllowed = data.startDate >= earliestKey;
      const pastDateAllowed =
        data.startDate <= getDateKey() && data.startDate >= latestPastKey;
      if (!futureDateAllowed && !pastDateAllowed) {
        failRequest(
          `${leaveType.name} requests must be made at least ${leaveType.requestDaysBefore} day(s) before leave, or within ${leaveType.requestDaysAfter} day(s) after it.`,
          400,
        );
      }
    }

    const overlappingRequest = await LeaveRequest.exists({
      employeeEmail: user.email,
      status: {
        $in: [...ACTIVE_LEAVE_STATUSES, 'REJECTED', 'rejected'],
      },
      startDate: { $lte: data.endDate },
      endDate: { $gte: data.startDate },
    });
    if (overlappingRequest) {
      failRequest('You already have a pending, approved, or rejected leave request for these dates.', 409);
    }

    const workingDays = Array.from(daysByMonth.values()).reduce(
      (total, days) => total + days,
      0,
    );
    const periodUsage = [...daysByMonth].map(([periodKey, days]) => ({ periodKey, days }));
    const balanceReservations = await reserveLeaveBalances(
      user.email,
      leaveType,
      groupDaysByPeriod(daysByMonth, leaveType.period),
      offDay,
    );

    const request = new LeaveRequest({
      leaveType: leaveType.name,
      leaveTypeId: leaveType.id,
      startDate: data.startDate,
      endDate: data.endDate,
      durationType: data.durationType,
      reason: data.reason.trim(),
      attachmentName: data.attachmentName,
      attachmentUrl: data.attachmentUrl,
      handoverPeer: data.handoverPeer,
      emergencyContact: data.emergencyContact,
      employeeEmail: user.email,
      employeeName: user.name || user.email,
      workingDays,
      status: 'PENDING',
      periodUsage,
      ...(balanceReservations.length > 0 ? { balanceReservations } : {}),
    });

    let saved: ILeaveRequest;
    try {
      saved = await request.save();
    } catch (error) {
      await releaseLeaveBalances(user.email, leaveType.id, balanceReservations);
      throw error;
    }

    return {
      request: saved,
      balance: await this.getBalances(user.email),
    };
  },

  /**
   * Get employee's submitted leave requests
   */
  async getMyRequests(employeeEmail: string, page = 1, limit = 50) {
    return LeaveRequest.find({ employeeEmail })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
  },

  /**
   * Get all organization leave requests (for HR / Admin)
   */
  async getAllRequests(page = 1, limit = 50) {
    return LeaveRequest.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
  },
};

export default leaveService;
