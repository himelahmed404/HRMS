import mongoose, { Schema } from 'mongoose'
import { SYSTEM_ROLES } from '../../constants/roles.constant.js'

const userSchema = new Schema(
  {
    name: { type: String },
    email: { type: String, required: true },
    emailVerified: { type: Boolean, default: false },
    image: { type: String },
    role: {
      type: String,
      default: 'Employee'
    },
    mustChangePassword: {
      type: Boolean,
      default: true
    },
    status: {
      type: String,
      enum: ['active', 'disabled'],
      default: 'active'
    },
    shift: {
      type: Schema.Types.ObjectId,
      ref: 'Shift',
      default: null
    },
    isDeleted: {
      type: Boolean,
      default: false
    },
    deletedAt: {
      type: Date,
      default: null
    }
  },
  {
    collection: 'user', // Points to Better-Auth's user collection in MongoDB
    strict: false,
    timestamps: true
  }
)

export const User = (mongoose.models.User as mongoose.Model<any>) || mongoose.model('User', userSchema)
export default User
