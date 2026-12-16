// server/src/models/LibraryConfig.js
import mongoose from 'mongoose';

const libraryConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    mode: {
      type: String,
      enum: ['normal', 'exam'],
      default: 'normal',
    },
    holdDurationMinutes: { type: Number, default: 5, min: 1, max: 30 },
    awayMaxMinutes: { type: Number, default: 20, min: 5, max: 60 },
    defaultSessionHours: { type: Number, default: 2, min: 1, max: 8 },
    reservationGraceMinutes: { type: Number, default: 15, min: 5, max: 60 },
    updatedByName: { type: String, default: 'Hệ thống' },
  },
  { timestamps: true }
);

export const LibraryConfig = mongoose.model('LibraryConfig', libraryConfigSchema);
