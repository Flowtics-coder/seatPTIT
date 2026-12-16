// server/src/models/SeatReport.js
import mongoose from 'mongoose';

const seatReportSchema = new mongoose.Schema(
  {
    seatCode: { type: String, required: true, uppercase: true, trim: true, index: true },
    seatZone: { type: String, default: '' },
    seatZoneName: { type: String, default: '' },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reporterStudentId: { type: String, required: true },
    reporterName: { type: String, required: true },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    imageUrl: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'resolved', 'dismissed'],
      default: 'pending',
      index: true,
    },
    handledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    handledByName: { type: String, default: '' },
    resolutionNote: { type: String, default: '' },
    handledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const SeatReport = mongoose.model('SeatReport', seatReportSchema);
