// server/src/services/booking.service.js
import crypto from 'node:crypto';
import { Booking } from '../models/Booking.js';
import { Seat } from '../models/Seat.js';
import { recordUnpaidHoldPenalty, formatVietnamDateTime } from './penalty.service.js';
import { emitSeatsUpdated } from '../config/socket.js';

export const HOLD_DURATION_MS = 5 * 60 * 1000; // 5 phút để thanh toán

export function generatePaymentCode(seatCode) {
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SEATPTIT-${seatCode}-${rand}`;
}

export function generateCheckoutCode() {
  const num = crypto.randomInt(1000, 9999);
  return `CK-${num}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
}

export function calculateUsageFee(durationSeconds, pricePerHour = 10000) {
  // Tính theo phút thực tế, tối thiểu tính tròn lên 15 phút đầu hoặc tối thiểu 2.000đ
  const minutes = Math.max(1, Math.ceil(durationSeconds / 60));
  const raw = (minutes / 60) * pricePerHour;
  return Math.max(2000, Math.ceil(raw / 1000) * 1000);
}

/**
 * Quét & giải phóng tất cả các đơn giữ chỗ quá 5 phút chưa thanh toán.
 * Đảm bảo atomic để không bị trừ điểm phạt 2 lần khi nhiều request chạy song song.
 */
let sweepPromise = null;

export async function expireOverdueBookings(now = new Date()) {
  if (sweepPromise) return sweepPromise;

  sweepPromise = (async () => {
    const overdueList = await Booking.find({
      status: 'pending_payment',
      isDemoLocked: { $ne: true },
      holdExpiresAt: { $lte: now },
    }).select('_id seatId seatCode userId');

    let expiredCount = 0;
    const expiredSeatCodes = [];

    for (const item of overdueList) {
      // Atomic update chỉ thành công đúng 1 lần
      const updatedBooking = await Booking.findOneAndUpdate(
        { _id: item._id, status: 'pending_payment', penaltyApplied: false },
        {
          $set: {
            status: 'expired',
            penaltyApplied: true,
          },
        },
        { new: true }
      );

      if (!updatedBooking) continue;

      // Trả ghế về trạng thái trống (chỉ khi ghế vẫn đang trỏ vào booking này)
      await Seat.updateOne(
        { _id: updatedBooking.seatId, currentBookingId: updatedBooking._id },
        {
          $set: {
            status: 'available',
            currentBookingId: null,
            occupiedByUserId: null,
            holdExpiresAt: null,
            paidAt: null,
          },
        }
      );

      // Cộng 1 lần giữ chỗ không thanh toán và kiểm tra mức phạt
      await recordUnpaidHoldPenalty(
        updatedBooking.userId,
        `Quá hạn 5 phút thanh toán giữ chỗ ghế ${updatedBooking.seatCode}`,
        now
      );

      expiredCount += 1;
      expiredSeatCodes.push(updatedBooking.seatCode);
    }

    if (expiredCount > 0) {
      emitSeatsUpdated({ reason: 'expired', seatCodes: expiredSeatCodes });
    }

    return expiredCount;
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
