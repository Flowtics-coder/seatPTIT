// server/src/models/Locker.js
import mongoose from 'mongoose';

const lockerSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true, unique: true, min: 1, max: 16 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    status: {
      type: String,
      enum: ['available', 'occupied', 'maintenance'],
      default: 'available',
      index: true,
    },
    assignedBookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    assignedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedStudentId: { type: String, default: '' },
    assignedUserName: { type: String, default: '' },
    seatCode: { type: String, default: '' },
    pinCode: { type: String, default: '' },
    assignedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Locker = mongoose.model('Locker', lockerSchema);
