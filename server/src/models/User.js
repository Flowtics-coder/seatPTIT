// server/src/models/User.js
import mongoose from 'mongoose';

const banHistorySchema = new mongoose.Schema(
  {
    level: { type: Number, required: true },
    durationLabel: { type: String, required: true },
    durationMs: { type: Number, required: true },
    bannedAt: { type: Date, required: true },
    bannedUntil: { type: Date, required: true },
    reason: { type: String, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Họ và tên là bắt buộc'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    studentId: {
      type: String,
      required: [true, 'Mã sinh viên / nhân viên là bắt buộc'],
      trim: true,
      uppercase: true,
      unique: true,
      index: true,
    },
    email: {
      type: String,
      required: [true, 'Email là bắt buộc'],
      trim: true,
      lowercase: true,
      unique: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['student', 'receptionist', 'admin'],
      default: 'student',
    },

    // Hệ thống phạt chống giữ chỗ không thanh toán (Reset sau 1 ngày giờ VN từ lần đầu bị ban 5p)
    unpaidHoldCount: { type: Number, default: 0 },
    totalUnpaidHoldsInCycle: { type: Number, default: 0 },
    banLevel: { type: Number, default: 0 }, // 0..9
    firstBanAt: { type: Date, default: null },
    penaltyResetAt: { type: Date, default: null },
    bannedUntil: { type: Date, default: null },
    lastBanReason: { type: String, default: '' },
    banHistory: { type: [banHistorySchema], default: [] },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: String(this._id),
    fullName: this.fullName,
    studentId: this.studentId,
    email: this.email,
    role: this.role,
    unpaidHoldCount: this.unpaidHoldCount,
    totalUnpaidHoldsInCycle: this.totalUnpaidHoldsInCycle,
    banLevel: this.banLevel,
    firstBanAt: this.firstBanAt,
    penaltyResetAt: this.penaltyResetAt,
    bannedUntil: this.bannedUntil,
    lastBanReason: this.lastBanReason,
    banHistory: this.banHistory,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
