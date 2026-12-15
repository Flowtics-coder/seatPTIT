// server/src/controllers/receptionist.controller.js
import { Booking } from '../models/Booking.js';
import { Seat } from '../models/Seat.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  expireOverdueBookings,
  calculateUsageFee,
  serializeBooking,
} from '../services/booking.service.js';
import {
  syncUserPenaltyState,
  buildPenaltySummary,
  formatVietnamDateTime,
} from '../services/penalty.service.js';
import { emitSeatsUpdated } from '../config/socket.js';

export const getReceptionistDashboard = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const q = String(req.query.q || '').trim();
  const searchFilter = q
    ? {
        $or: [
          { seatCode: { $regex: q, $options: 'i' } },
          { studentId: { $regex: q, $options: 'i' } },
          { checkoutCode: { $regex: q, $options: 'i' } },
          { userFullName: { $regex: q, $options: 'i' } },
          { paymentCode: { $regex: q, $options: 'i' } },
        ],
      }
    : {};

  const [activeDocs, pendingDocs, completedDocs, penaltyUsers] = await Promise.all([
    Booking.find({ status: 'active', ...searchFilter }).sort({ paidAt: 1 }).lean(),
    Booking.find({ status: 'pending_payment', ...searchFilter }).sort({ holdExpiresAt: 1 }).lean(),
    Booking.find({ status: 'completed', ...searchFilter }).sort({ checkedOutAt: -1 }).limit(30).lean(),
    User.find({
      $or: [{ bannedUntil: { $gt: now } }, { banLevel: { $gt: 0 } }, { unpaidHoldCount: { $gt: 0 } }],
    }).sort({ bannedUntil: -1, banLevel: -1 }),
  ]);

  const syncedPenalties = [];
  for (const u of penaltyUsers) {
    await syncUserPenaltyState(u, now);
    const summary = buildPenaltySummary(u, now);
    if (summary.isBanned || summary.banLevel > 0 || summary.unpaidHoldCount > 0) {
      syncedPenalties.push({
        user: u.toSafeJSON(),
        penalty: summary,
      });
    }
  }

  const vnStartOfToday = new Date(
    new Date(now.getTime() + 7 * 60 * 60 * 1000).setUTCHours(0, 0, 0, 0) - 7 * 60 * 60 * 1000
  );
  const completedTodayCount = await Booking.countDocuments({
    status: 'completed',
    checkedOutAt: { $gte: vnStartOfToday },
  });

  res.json({
    data: {
      activeBookings: activeDocs.map((d) => serializeBooking(d, now)),
      pendingBookings: pendingDocs.map((d) => serializeBooking(d, now)),
      recentCompleted: completedDocs.map((d) => serializeBooking(d, now)),
      flaggedUsers: syncedPenalties,
      summary: {
        activeCount: activeDocs.length,
        pendingCount: pendingDocs.length,
        completedTodayCount,
        bannedCount: syncedPenalties.filter((x) => x.penalty.isBanned).length,
      },
      serverTime: now.toISOString(),
    },
  });
});

async function executeCheckout(booking, staffUser, now) {
  const paidTime = booking.paidAt ? new Date(booking.paidAt) : new Date(booking.createdAt);
  const durationSeconds = Math.max(1, Math.floor((now.getTime() - paidTime.getTime()) / 1000));
  const totalFee = calculateUsageFee(durationSeconds, booking.pricePerHour);

  const completed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'active' },
    {
      $set: {
        status: 'completed',
        checkedOutAt: now,
        checkedOutBy: staffUser._id,
        checkedOutByName: `${staffUser.fullName} (${staffUser.studentId})`,
        durationSeconds,
        totalFee,
      },
    },
    { new: true }
  );

  if (!completed) {
    throw new HttpError(409, 'ALREADY_CHECKED_OUT', 'Phiên ngồi này đã được Checkout trước đó');
  }

  await Seat.updateOne(
    { _id: completed.seatId, currentBookingId: completed._id },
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
  emitSeatsUpdated({ reason: 'receptionist_checkout', seatCode: completed.seatCode });

  return completed;
}

export const checkoutBookingById = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const staffUser = await User.findById(req.user.id);
  if (!staffUser) throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản nhân viên không hợp lệ');

  const booking = await Booking.findOne({ _id: req.params.bookingId, status: 'active' });
  if (!booking) {
    throw new HttpError(404, 'ACTIVE_BOOKING_NOT_FOUND', 'Không tìm thấy phiên đang ngồi tương ứng để Checkout');
  }

  const completed = await executeCheckout(booking, staffUser, now);

  res.json({
    data: {
      booking: serializeBooking(completed, now),
      message: `Checkout thành công ghế ${completed.seatCode} cho ${completed.userFullName} (${completed.studentId}) lúc ${formatVietnamDateTime(now)}.`,
      serverTime: now.toISOString(),
    },
  });
});

export const checkoutByLookupCode = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!code) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Vui lòng nhập Mã ghế, Mã SV hoặc Mã Checkout');
  }

  const staffUser = await User.findById(req.user.id);
  if (!staffUser) throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản nhân viên không hợp lệ');

  const booking = await Booking.findOne({
    status: 'active',
    $or: [{ seatCode: code }, { checkoutCode: code }, { studentId: code }],
  });

  if (!booking) {
    throw new HttpError(
      404,
      'ACTIVE_BOOKING_NOT_FOUND',
      `Không tìm thấy phiên đang sử dụng nào khớp với mã "${code}"`
    );
  }

  const completed = await executeCheckout(booking, staffUser, now);

  res.json({
    data: {
      booking: serializeBooking(completed, now),
      message: `Checkout thành công ghế ${completed.seatCode} cho ${completed.userFullName} (${completed.studentId}).`,
      serverTime: now.toISOString(),
    },
  });
});

export const clearUserBan = asyncHandler(async (req, res) => {
  const now = new Date();
  const targetUser = await User.findById(req.params.userId);
  if (!targetUser) {
    throw new HttpError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản người dùng');
  }

  targetUser.unpaidHoldCount = 0;
  targetUser.totalUnpaidHoldsInCycle = 0;
  targetUser.banLevel = 0;
  targetUser.firstBanAt = null;
  targetUser.penaltyResetAt = null;
  targetUser.bannedUntil = null;
  targetUser.lastBanReason = '';
  await targetUser.save();

  res.json({
    data: {
      user: targetUser.toSafeJSON(),
      penalty: buildPenaltySummary(targetUser, now),
      message: `Đã gỡ cấm và đặt lại bộ đếm vi phạm cho ${targetUser.fullName} (${targetUser.studentId}).`,
    },
  });
});
