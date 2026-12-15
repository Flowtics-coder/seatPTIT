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
    pricePerHour: { type: Number, default: 10000 },

    holdStartedAt: { type: Date, default: Date.now },
    holdExpiresAt: { type: Date, required: true, index: true },
    paidAt: { type: Date, default: null },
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
