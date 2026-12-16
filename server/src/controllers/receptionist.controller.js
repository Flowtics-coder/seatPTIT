// server/src/controllers/receptionist.controller.js
import { Booking } from '../models/Booking.js';
import { Seat } from '../models/Seat.js';
import { User } from '../models/User.js';
import { Locker } from '../models/Locker.js';
import { SeatReport } from '../models/SeatReport.js';
import { Reservation } from '../models/Reservation.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  expireOverdueBookings,
  calculateUsageFee,
  serializeBooking,
  releaseLockerForBooking,
  notifyWaitlistForSeat,
  clearSeatPayload,
} from '../services/booking.service.js';
import {
  syncUserPenaltyState,
  buildPenaltySummary,
  formatVietnamDateTime,
} from '../services/penalty.service.js';
import {
  emitSeatsUpdated,
  emitLockersUpdated,
  emitReportUpdated,
} from '../config/socket.js';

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

  const [activeDocs, pendingDocs, completedDocs, penaltyUsers, reportDocs, lockerDocs, reservationDocs] =
    await Promise.all([
      Booking.find({ status: 'active', ...searchFilter }).sort({ paidAt: 1 }).lean(),
      Booking.find({ status: 'pending_payment', ...searchFilter }).sort({ holdExpiresAt: 1 }).lean(),
      Booking.find({ status: 'completed', ...searchFilter }).sort({ checkedOutAt: -1 }).limit(30).lean(),
      User.find({
        $or: [{ bannedUntil: { $gt: now } }, { banLevel: { $gt: 0 } }, { unpaidHoldCount: { $gt: 0 } }],
      }).sort({ bannedUntil: -1, banLevel: -1 }),
      SeatReport.find(q ? { seatCode: { $regex: q, $options: 'i' } } : {})
        .sort({ status: 1, createdAt: -1 })
        .limit(40)
        .lean(),
      Locker.find({}).sort({ number: 1 }).lean(),
      Reservation.find({ status: { $in: ['confirmed', 'no_show'] }, endAt: { $gt: new Date(now.getTime() - 24 * 3600 * 1000) } })
        .sort({ startAt: 1 })
        .limit(40)
        .lean(),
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

  const reports = reportDocs.map((r) => ({
    id: String(r._id),
    seatCode: r.seatCode,
    seatZone: r.seatZone,
    seatZoneName: r.seatZoneName,
    reporterStudentId: r.reporterStudentId,
    reporterName: r.reporterName,
    description: r.description,
    imageUrl: r.imageUrl || '',
    status: r.status,
    handledByName: r.handledByName || '',
    resolutionNote: r.resolutionNote || '',
    handledAtVn: r.handledAt ? formatVietnamDateTime(r.handledAt) : '',
    createdAt: r.createdAt,
    createdAtVn: formatVietnamDateTime(r.createdAt),
  }));

  const lockers = lockerDocs.map((l) => ({
    id: String(l._id),
    number: l.number,
    code: l.code,
    status: l.status,
    seatCode: l.seatCode || '',
    assignedStudentId: l.assignedStudentId || '',
    assignedUserName: l.assignedUserName || '',
    pinCode: l.pinCode || '',
    assignedAtVn: l.assignedAt ? formatVietnamDateTime(l.assignedAt) : '',
  }));

  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;
  const occupiedLockersCount = lockers.filter((l) => l.status === 'occupied').length;

  res.json({
    data: {
      activeBookings: activeDocs.map((d) => serializeBooking(d, now)),
      pendingBookings: pendingDocs.map((d) => serializeBooking(d, now)),
      recentCompleted: completedDocs.map((d) => serializeBooking(d, now)),
      flaggedUsers: syncedPenalties,
      reports,
      lockers,
      reservations: reservationDocs.map((r) => ({
        id: String(r._id),
        seatCode: r.seatCode,
        seatZoneName: r.seatZoneName,
        studentId: r.studentId,
        userFullName: r.userFullName,
        dateStr: r.dateStr,
        startTime: r.startTime,
        endTime: r.endTime,
        status: r.status,
      })),
      summary: {
        activeCount: activeDocs.length,
        pendingCount: pendingDocs.length,
        completedTodayCount,
        bannedCount: syncedPenalties.filter((x) => x.penalty.isBanned).length,
        pendingReportsCount,
        occupiedLockersCount,
      },
      serverTime: now.toISOString(),
    },
  });
});

async function executeCheckout(booking, staffUser, now, endReason = 'receptionist_checkout') {
  const paidTime = booking.paidAt ? new Date(booking.paidAt) : new Date(booking.createdAt);
  const durationSeconds = Math.max(1, Math.floor((now.getTime() - paidTime.getTime()) / 1000));
  const totalFee = calculateUsageFee(durationSeconds, booking.pricePerHour);
  const overstay = Boolean(
    booking.isOverstay || (booking.plannedEndAt && now.getTime() > new Date(booking.plannedEndAt).getTime())
  );

  const completed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'active' },
    {
      $set: {
        status: 'completed',
        isAway: false,
        awayExpiresAt: null,
        isOverstay: overstay,
        endReason,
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

  await releaseLockerForBooking(completed._id);
  const releasedSeat = await Seat.findOneAndUpdate(
    { _id: completed.seatId, currentBookingId: completed._id },
    { $set: clearSeatPayload() },
    { new: true }
  );
  if (releasedSeat) {
    await notifyWaitlistForSeat(releasedSeat, now);
  }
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

// ========== XỬ LÝ BÁO CÁO CHIẾM CHỖ TRÁI PHÉP ==========
export const resolveSeatReport = asyncHandler(async (req, res) => {
  const now = new Date();
  const staffUser = await User.findById(req.user.id);
  if (!staffUser) throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản nhân viên không hợp lệ');

  const nextStatus = req.body?.status === 'dismissed' ? 'dismissed' : 'resolved';
  const resolutionNote = String(req.body?.resolutionNote || '').trim().slice(0, 300);
  const forceReleaseSeat = Boolean(req.body?.forceReleaseSeat);

  const report = await SeatReport.findById(req.params.id);
  if (!report) {
    throw new HttpError(404, 'REPORT_NOT_FOUND', 'Không tìm thấy báo cáo');
  }

  if (forceReleaseSeat) {
    const activeOnSeat = await Booking.findOne({ seatCode: report.seatCode, status: 'active' });
    if (activeOnSeat) {
      await executeCheckout(activeOnSeat, staffUser, now, 'force_release');
    }
  }

  report.status = nextStatus;
  report.handledBy = staffUser._id;
  report.handledByName = `${staffUser.fullName} (${staffUser.studentId})`;
  report.resolutionNote =
    resolutionNote ||
    (nextStatus === 'resolved' ? 'Nhân viên đã kiểm tra và xử lý tại chỗ' : 'Báo cáo không hợp lệ / đã bỏ qua');
  report.handledAt = now;
  await report.save();

  const serialized = {
    id: String(report._id),
    seatCode: report.seatCode,
    status: report.status,
    handledByName: report.handledByName,
    resolutionNote: report.resolutionNote,
    handledAtVn: formatVietnamDateTime(report.handledAt),
  };
  emitReportUpdated(serialized);

  res.json({
    data: {
      report: serialized,
      message: `Đã cập nhật báo cáo ghế ${report.seatCode} sang "${nextStatus === 'resolved' ? 'Đã xử lý' : 'Bỏ qua'}".`,
    },
  });
});

// ========== QUẢN LÝ TỦ ĐỒ (16 TỦ L01..L16) TẠI QUẦY ==========
export const releaseLockerByStaff = asyncHandler(async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const locker = await Locker.findOneAndUpdate(
    { code },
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

  if (!locker) {
    throw new HttpError(404, 'LOCKER_NOT_FOUND', `Không tìm thấy tủ đồ ${code}`);
  }

  if (locker.seatCode) {
    await Booking.updateMany(
      { lockerCode: locker.code, status: 'active' },
      { $set: { lockerCode: '', lockerPin: '' } }
    );
  }

  emitLockersUpdated({ reason: 'staff_released', lockerCode: locker.code });

  res.json({
    data: {
      message: `Đã mở khóa & thu hồi tủ đồ ${locker.code} về trạng thái trống.`,
    },
  });
});
