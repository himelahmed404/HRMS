import mongoose, { Schema } from 'mongoose';
import type {
  ILeaveRequest,
  ILeaveBalance,
  ILeavePolicy,
  ILeaveTypePolicy,
  ILeaveBalanceEntry
} from './leave.interface.js';

export const DEFAULT_LEAVE_TYPES: ILeaveTypePolicy[] = [
  {
    id: 'casual',
    name: 'Casual leave',
    isPaid: true,
    allowance: 12,
    period: 'yearly',
    requestDaysBefore: 2,
    requestDaysAfter: 0,
    noRequestRestrictions: false,
    active: true
  },
  {
    id: 'medical',
    name: 'Medical leave',
    isPaid: true,
    allowance: 10,
    period: 'yearly',
    requestDaysBefore: 0,
    requestDaysAfter: 0,
    noRequestRestrictions: true,
    active: true
  },
  {
    id: 'earned',
    name: 'Earned leave',
    isPaid: true,
    allowance: 18,
    period: 'yearly',
    requestDaysBefore: 2,
    requestDaysAfter: 0,
    noRequestRestrictions: false,
    active: true
  },
  {
    id: 'unpaid',
    name: 'Unpaid leave',
    isPaid: false,
    allowance: 0,
    period: 'unlimited',
    requestDaysBefore: 0,
    requestDaysAfter: 0,
    noRequestRestrictions: true,
    active: true
  }
];

const leaveRequestSchema = new Schema<ILeaveRequest>(
  {
    employeeEmail: { type: String, required: true, trim: true, index: true },
    employeeName: { type: String, required: true, trim: true },
    leaveType: { type: String, required: true, trim: true },
    leaveTypeId: { type: String, trim: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    durationType: {
      type: String,
      enum: ['Full Day', 'First Half', 'Second Half'],
      default: 'Full Day',
      required: true,
    },
    workingDays: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    attachmentName: { type: String },
    attachmentUrl: { type: String },
    handoverPeer: { type: String },
    emergencyContact: { type: String },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING',
    },
    reviewerNote: { type: String },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    balanceDeductedDays: { type: Number },
    periodUsage: {
      type: [{ periodKey: { type: String, required: true }, days: { type: Number, required: true } }],
      default: undefined
    },
    balanceReservations: {
      type: [{ periodKey: { type: String, required: true }, days: { type: Number, required: true } }],
      default: undefined
    },
  },
  {
    timestamps: true,
  }
);

leaveRequestSchema.index({ employeeEmail: 1, createdAt: -1 });
leaveRequestSchema.index({ status: 1, createdAt: -1 });

const leaveBalanceSchema = new Schema<ILeaveBalance>(
  {
    employeeEmail: { type: String, required: true, unique: true, trim: true },
    casualRemaining: { type: Number, default: 12 },
    casualTotal: { type: Number, default: 12 },
    medicalRemaining: { type: Number, default: 10 },
    medicalTotal: { type: Number, default: 10 },
    earnedRemaining: { type: Number, default: 18 },
    earnedTotal: { type: Number, default: 18 },
  },
  {
    timestamps: true,
  }
);

export const LeaveRequest =
  (mongoose.models.LeaveRequest as mongoose.Model<ILeaveRequest>) ||
  mongoose.model<ILeaveRequest>('LeaveRequest', leaveRequestSchema);

export const LeaveBalance =
  (mongoose.models.LeaveBalance as mongoose.Model<ILeaveBalance>) ||
  mongoose.model<ILeaveBalance>('LeaveBalance', leaveBalanceSchema);

const leaveTypePolicySchema = new Schema<ILeaveTypePolicy>(
  {
    id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    isPaid: { type: Boolean, required: true },
    allowance: { type: Number, min: 0, required: true },
    period: { type: String, enum: ['yearly', 'monthly', 'unlimited'], required: true },
    requestDaysBefore: { type: Number, min: 0, required: true },
    requestDaysAfter: { type: Number, min: 0, required: true },
    noRequestRestrictions: { type: Boolean, required: true },
    active: { type: Boolean, required: true, default: true }
  },
  { _id: false }
);

const leavePolicySchema = new Schema<ILeavePolicy>(
  {
    key: { type: String, enum: ['organization'], default: 'organization', unique: true },
    leaveTypes: { type: [leaveTypePolicySchema], default: undefined },
    casualTotal: { type: Number, min: 0, default: 12 },
    medicalTotal: { type: Number, min: 0, default: 10 },
    earnedTotal: { type: Number, min: 0, default: 18 },
    paidLeaveNoticeDays: {
      type: Number,
      min: 0,
      default: 2
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

export const LeavePolicy =
  (mongoose.models.LeavePolicy as mongoose.Model<ILeavePolicy>) ||
  mongoose.model<ILeavePolicy>('LeavePolicy', leavePolicySchema);

const leaveBalanceEntrySchema = new Schema<ILeaveBalanceEntry>(
  {
    employeeEmail: { type: String, required: true, trim: true },
    leaveTypeId: { type: String, required: true, trim: true },
    periodKey: { type: String, required: true, trim: true },
    total: { type: Number, min: 0, required: true },
    remaining: { type: Number, min: 0, required: true }
  },
  { timestamps: true }
);

leaveBalanceEntrySchema.index(
  { employeeEmail: 1, leaveTypeId: 1, periodKey: 1 },
  { unique: true }
);

export const LeaveBalanceEntry =
  (mongoose.models.LeaveBalanceEntry as mongoose.Model<ILeaveBalanceEntry>) ||
  mongoose.model<ILeaveBalanceEntry>('LeaveBalanceEntry', leaveBalanceEntrySchema);

export default LeaveRequest;
