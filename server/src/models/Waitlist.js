// server/src/models/Waitlist.js
import mongoose from 'mongoose';

const waitlistSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    studentId: { type: String, required: true },
    userFullName: { type: String, required: true },
    zone: {
      type: String,
      enum: ['ALL', 'PTIT_PC', 'PC_12', 'GHE_DON', 'CUA_SO'],
      default: 'ALL',
      index: true,
    },
    zoneLabel: { type: String, default: 'Tất cả khu vực' },
    status: {
      type: String,
      enum: ['waiting', 'notified', 'cancelled'],
      default: 'waiting',
      index: true,
    },
    notifiedSeatCode: { type: String, default: '' },
    notifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Waitlist = mongoose.model('Waitlist', waitlistSchema);
