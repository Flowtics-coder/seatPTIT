// server/src/models/Booking.js
import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    seatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seat',
      required: true,
      index: true,
    },
    seatCode: { type: String, required: true, index: true },
    seatZone: { type: String, required: true },
    seatZoneName: { type: String, required: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    studentId: { type: String, required: true },
    userFullName: { type: String, required: true },

    // pending_payment: đang giữ chỗ 5p chờ thanh toán
    // active: đã thanh toán, đang tính giờ sử dụng đến khi receptionist checkout
    // completed: đã checkout tại receptionist
    // expired: hết 5p không thanh toán
    // cancelled: người dùng tự hủy khi chưa thanh toán
    status: {
      type: String,
      enum: ['pending_payment', 'active', 'completed', 'expired', 'cancelled'],
      default: 'pending_payment',
      index: true,
    },

    paymentCode: { type: String, required: true, unique: true },
    checkoutCode: { type: String, required: true, index: true },
    pricePerHour: { type: Number, default: 5000 },

    holdStartedAt: { type: Date, default: Date.now },
    holdExpiresAt: { type: Date, required: true, index: true },
    paidAt: { type: Date, default: null },
    plannedEndAt: { type: Date, default: null },
    extendedCount: { type: Number, default: 0 },

    // Chế độ tạm rời chỗ (tối đa 20 phút)
    isAway: { type: Boolean, default: false },
    awayStartedAt: { type: Date, default: null },
    awayExpiresAt: { type: Date, default: null },
    awayCount: { type: Number, default: 0 },

    // Chế độ ngồi ghép Study Buddy (khu bàn đôi PC_12)
    studyBuddyEnabled: { type: Boolean, default: false },
    studyBuddyCourse: { type: String, default: '' },

    // Tủ đồ được gán (L01..L16)
    lockerCode: { type: String, default: '' },
    lockerPin: { type: String, default: '' },

    // Thống kê hành vi
    isOverstay: { type: Boolean, default: false },
    endReason: { type: String, default: '' }, // manual_checkout | receptionist_checkout | away_timeout | force_release

    checkedOutAt: { type: Date, default: null },
    checkedOutBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    checkedOutByName: { type: String, default: '' },

    durationSeconds: { type: Number, default: 0 },
    totalFee: { type: Number, default: 0 },
    penaltyApplied: { type: Boolean, default: false },
    isDemoLocked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

bookingSchema.index({ userId: 1, status: 1 });

export const Booking = mongoose.model('Booking', bookingSchema);
