// server/src/models/Reservation.js
import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema(
  {
    seatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seat',
      required: true,
      index: true,
    },
    seatCode: { type: String, required: true, uppercase: true, trim: true, index: true },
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
    dateStr: { type: String, required: true }, // YYYY-MM-DD (Giờ VN)
    startTime: { type: String, required: true }, // HH:mm
    endTime: { type: String, required: true }, // HH:mm
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, required: true, index: true },
    pricePerHour: { type: Number, default: 5000 },
    status: {
      type: String,
      enum: ['confirmed', 'checked_in', 'cancelled', 'no_show', 'completed'],
      default: 'confirmed',
      index: true,
    },
    note: { type: String, default: '', maxlength: 200 },
    checkedInBookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
  },
  { timestamps: true }
);

reservationSchema.index({ seatCode: 1, status: 1, startAt: 1, endAt: 1 });

export const Reservation = mongoose.model('Reservation', reservationSchema);
