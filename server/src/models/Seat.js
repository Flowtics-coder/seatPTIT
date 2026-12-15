// server/src/models/Seat.js
import mongoose from 'mongoose';

const seatSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    zone: {
      type: String,
      enum: ['PTIT_PC', 'PC_12', 'GHE_DON', 'CUA_SO'],
      required: true,
      index: true,
    },
    zoneName: { type: String, required: true },
    row: { type: Number, required: true },
    col: { type: Number, required: true },
    tableGroup: { type: String, default: '' },
    hasPC: { type: Boolean, default: false },
    hasOutlet: { type: Boolean, default: false },
    nearWindow: { type: Boolean, default: false },
    quietLevel: { type: String, default: 'Yên tĩnh' },
    pricePerHour: { type: Number, default: 10000 },
    position: {
      x: { type: Number, required: true },
      z: { type: Number, required: true },
      rotationY: { type: Number, default: 0 },
    },
    // available (xanh lá) | pending_payment (vàng) | occupied (đỏ)
    status: {
      type: String,
      enum: ['available', 'pending_payment', 'occupied'],
      default: 'available',
      index: true,
    },
    currentBookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    occupiedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    holdExpiresAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    isDemoLocked: { type: Boolean, default: false },
    isMaintenance: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Seat = mongoose.model('Seat', seatSchema);
