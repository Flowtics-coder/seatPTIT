// server/src/services/booking.service.js
import crypto from 'node:crypto';
import { Booking } from '../models/Booking.js';
import { Seat } from '../models/Seat.js';
import { Locker } from '../models/Locker.js';
import { LibraryConfig } from '../models/LibraryConfig.js';
import { Reservation } from '../models/Reservation.js';
import { Waitlist } from '../models/Waitlist.js';
import { recordUnpaidHoldPenalty, formatVietnamDateTime } from './penalty.service.js';
import {
  emitSeatsUpdated,
  emitLockersUpdated,
  emitWaitlistAvailable,
} from '../config/socket.js';

export const HOLD_DURATION_MS = 5 * 60 * 1000; // mặc định 5 phút để thanh toán
export const AWAY_DURATION_MS = 20 * 60 * 1000; // mặc định 20 phút tạm rời chỗ

export async function getLibraryConfig() {
  let cfg = await LibraryConfig.findOne({ key: 'default' });
  if (!cfg) {
    cfg = await LibraryConfig.create({ key: 'default' });
  }
  return cfg;
}

export function generatePaymentCode(seatCode) {
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SEATPTIT-${seatCode}-${rand}`;
}

export function generateCheckoutCode() {
  const num = crypto.randomInt(1000, 9999);
  return `CK-${num}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
}

export function generateLockerPin() {
  return String(crypto.randomInt(1000, 9999));
}

export function calculateUsageFee(durationSeconds, pricePerHour = 5000) {
  const minutes = Math.max(1, Math.ceil(durationSeconds / 60));
  const raw = (minutes / 60) * pricePerHour;
  return Math.max(2000, Math.ceil(raw / 1000) * 1000);
}

export async function releaseLockerForBooking(bookingId) {
  if (!bookingId) return null;
  const released = await Locker.findOneAndUpdate(
    { assignedBookingId: bookingId, status: 'occupied' },
    {
      $set: {
        status: 'available',
        assignedBookingId: null,
        assignedUserId: null,
        assignedStudentId: '',
        assignedUserName: '',
        seatCode: '',
        pinCode: '',
        assignedAt: null,
      },
    },
    { new: true }
  );
  if (released) {
    emitLockersUpdated({ reason: 'released', lockerCode: released.code });
  }
  return released;
}

export async function notifyWaitlistForSeat(seat, now = new Date()) {
  if (!seat || seat.isMaintenance) return;
  const waitingDocs = await Waitlist.find({
    status: 'waiting',
    zone: { $in: [seat.zone, 'ALL'] },
  }).lean();

  if (waitingDocs.length === 0) return;

  const ids = waitingDocs.map((w) => w._id);
  await Waitlist.updateMany(
    { _id: { $in: ids }, status: 'waiting' },
    {
      $set: {
        status: 'notified',
        notifiedSeatCode: seat.code,
        notifiedAt: now,
      },
    }
  );

  emitWaitlistAvailable({
    seatCode: seat.code,
    zone: seat.zone,
    zoneName: seat.zoneName,
    targetUserIds: waitingDocs.map((w) => String(w.userId)),
  });
}

export function clearSeatPayload() {
  return {
    status: 'available',
    currentBookingId: null,
    occupiedByUserId: null,
    holdExpiresAt: null,
    paidAt: null,
    plannedEndAt: null,
    awayStartedAt: null,
    awayExpiresAt: null,
    studyBuddyEnabled: false,
    studyBuddyCourse: '',
    studyBuddyUserName: '',
  };
}

/**
 * Quét & giải phóng:
 * 1) Đơn giữ chỗ quá hạn thanh toán (pending_payment)
 * 2) Phiên tạm rời chỗ quá 20 phút (isAway && awayExpiresAt <= now)
 * 3) Đánh dấu Overstay cho phiên đã quá plannedEndAt
 * 4) Đánh dấu No-show cho lịch đặt trước quá giờ nhận ghế (reservationGraceMinutes)
 */
let sweepPromise = null;

export async function expireOverdueBookings(now = new Date()) {
  if (sweepPromise) return sweepPromise;

  sweepPromise = (async () => {
    let changedCount = 0;
    const changedSeatCodes = [];

    // 1. Quét giữ chỗ quá hạn thanh toán
    const overdueList = await Booking.find({
      status: 'pending_payment',
      isDemoLocked: { $ne: true },
      holdExpiresAt: { $lte: now },
    }).select('_id seatId seatCode seatZone seatZoneName userId');

    for (const item of overdueList) {
      const updatedBooking = await Booking.findOneAndUpdate(
        { _id: item._id, status: 'pending_payment', penaltyApplied: false },
        {
          $set: {
            status: 'expired',
            penaltyApplied: true,
            endReason: 'hold_timeout',
          },
        },
        { new: true }
      );

      if (!updatedBooking) continue;

      const updatedSeat = await Seat.findOneAndUpdate(
        { _id: updatedBooking.seatId, currentBookingId: updatedBooking._id },
        { $set: clearSeatPayload() },
        { new: true }
      );

      await recordUnpaidHoldPenalty(
        updatedBooking.userId,
        `Quá hạn thanh toán giữ chỗ ghế ${updatedBooking.seatCode}`,
        now
      );

      if (updatedSeat) {
        await notifyWaitlistForSeat(updatedSeat, now);
      }

      changedCount += 1;
      changedSeatCodes.push(updatedBooking.seatCode);
    }

    // 2. Quét phiên Tạm rời chỗ (Away) quá hạn 20 phút -> Tự động Checkout & giải phóng ghế
    const awayExpiredList = await Booking.find({
      status: 'active',
      isAway: true,
      awayExpiresAt: { $lte: now },
    });

    for (const b of awayExpiredList) {
      const paidTime = b.paidAt ? new Date(b.paidAt) : new Date(b.createdAt);
      const durationSeconds = Math.max(1, Math.floor((now.getTime() - paidTime.getTime()) / 1000));
      const totalFee = calculateUsageFee(durationSeconds, b.pricePerHour);

      const completed = await Booking.findOneAndUpdate(
        { _id: b._id, status: 'active', isAway: true },
        {
          $set: {
            status: 'completed',
            isAway: false,
            isOverstay: true,
            endReason: 'away_timeout',
            checkedOutAt: now,
            checkedOutByName: 'Hệ thống (Quá 20p Tạm nghỉ)',
            durationSeconds,
            totalFee,
          },
        },
        { new: true }
      );

      if (!completed) continue;

      await releaseLockerForBooking(completed._id);
      const updatedSeat = await Seat.findOneAndUpdate(
        { _id: completed.seatId, currentBookingId: completed._id },
        { $set: clearSeatPayload() },
        { new: true }
      );
      if (updatedSeat) {
        await notifyWaitlistForSeat(updatedSeat, now);
      }

      changedCount += 1;
      changedSeatCodes.push(completed.seatCode);
    }

    // 3. Đánh dấu Overstay cho phiên đang ngồi quá giờ dự kiến (plannedEndAt)
    await Booking.updateMany(
      {
        status: 'active',
        isOverstay: false,
        plannedEndAt: { $ne: null, $lt: now },
      },
      { $set: { isOverstay: true } }
    );

    // 4. Đánh dấu No-show cho lịch đặt trước quá 15 phút không đến nhận ghế
    const cfg = await getLibraryConfig();
    const graceMs = (cfg.reservationGraceMinutes || 15) * 60 * 1000;
    const cutoff = new Date(now.getTime() - graceMs);
    await Reservation.updateMany(
      {
        status: 'confirmed',
        startAt: { $lte: cutoff },
      },
      { $set: { status: 'no_show' } }
    );

    if (changedCount > 0) {
      emitSeatsUpdated({ reason: 'expired', seatCodes: changedSeatCodes });
    }

    return changedCount;
  })();

  try {
    return await sweepPromise;
  } finally {
    sweepPromise = null;
  }
}

export function serializeBooking(booking, now = new Date()) {
  if (!booking) return null;
  const obj = typeof booking.toObject === 'function' ? booking.toObject() : booking;

  const holdRemainingSeconds =
    obj.status === 'pending_payment' && obj.holdExpiresAt
      ? Math.max(0, Math.ceil((new Date(obj.holdExpiresAt).getTime() - now.getTime()) / 1000))
      : 0;

  const elapsedSeconds =
    obj.status === 'active' && obj.paidAt
      ? Math.max(0, Math.floor((now.getTime() - new Date(obj.paidAt).getTime()) / 1000))
      : obj.durationSeconds || 0;

  const awayRemainingSeconds =
    obj.status === 'active' && obj.isAway && obj.awayExpiresAt
      ? Math.max(0, Math.ceil((new Date(obj.awayExpiresAt).getTime() - now.getTime()) / 1000))
      : 0;

  const plannedRemainingSeconds =
    obj.status === 'active' && obj.plannedEndAt
      ? Math.floor((new Date(obj.plannedEndAt).getTime() - now.getTime()) / 1000)
      : 0;

  const estimatedFee =
    obj.status === 'active'
      ? calculateUsageFee(elapsedSeconds, obj.pricePerHour)
      : obj.totalFee || 0;

  return {
    id: String(obj._id),
    seatId: String(obj.seatId),
    seatCode: obj.seatCode,
    seatZone: obj.seatZone,
    seatZoneName: obj.seatZoneName,
    userId: String(obj.userId),
    studentId: obj.studentId,
    userFullName: obj.userFullName,
    status: obj.status,
    paymentCode: obj.paymentCode,
    checkoutCode: obj.checkoutCode,
    pricePerHour: obj.pricePerHour,
    holdStartedAt: obj.holdStartedAt,
    holdStartedAtVn: formatVietnamDateTime(obj.holdStartedAt),
    holdExpiresAt: obj.holdExpiresAt,
    holdExpiresAtVn: formatVietnamDateTime(obj.holdExpiresAt),
    holdRemainingSeconds,
    paidAt: obj.paidAt,
    paidAtVn: formatVietnamDateTime(obj.paidAt),
    plannedEndAt: obj.plannedEndAt || null,
    plannedEndAtVn: obj.plannedEndAt ? formatVietnamDateTime(obj.plannedEndAt) : '',
    plannedRemainingSeconds,
    extendedCount: obj.extendedCount || 0,
    isAway: Boolean(obj.isAway),
    awayStartedAt: obj.awayStartedAt || null,
    awayExpiresAt: obj.awayExpiresAt || null,
    awayExpiresAtVn: obj.awayExpiresAt ? formatVietnamDateTime(obj.awayExpiresAt) : '',
    awayRemainingSeconds,
    awayCount: obj.awayCount || 0,
    studyBuddyEnabled: Boolean(obj.studyBuddyEnabled),
    studyBuddyCourse: obj.studyBuddyCourse || '',
    lockerCode: obj.lockerCode || '',
    lockerPin: obj.lockerPin || '',
    isOverstay: Boolean(obj.isOverstay),
    endReason: obj.endReason || '',
    elapsedSeconds,
    estimatedFee,
    checkedOutAt: obj.checkedOutAt,
    checkedOutAtVn: formatVietnamDateTime(obj.checkedOutAt),
    checkedOutByName: obj.checkedOutByName || '',
    durationSeconds: obj.durationSeconds || 0,
    totalFee: obj.totalFee || 0,
    createdAt: obj.createdAt,
  };
}
