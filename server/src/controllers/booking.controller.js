// server/src/controllers/booking.controller.js
import { Seat } from '../models/Seat.js';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { Reservation } from '../models/Reservation.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getLibraryConfig,
  expireOverdueBookings,
  generatePaymentCode,
  generateCheckoutCode,
  calculateUsageFee,
  serializeBooking,
  releaseLockerForBooking,
  notifyWaitlistForSeat,
  clearSeatPayload,
} from '../services/booking.service.js';
import {
  syncUserPenaltyState,
  recordUnpaidHoldPenalty,
  buildPenaltySummary,
  formatVietnamDateTime,
} from '../services/penalty.service.js';
import { emitSeatsUpdated } from '../config/socket.js';

export const getMyBookings = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại');
  await syncUserPenaltyState(user, now);

  const [activeDoc, historyDocs] = await Promise.all([
    Booking.findOne({
      userId: user._id,
      status: { $in: ['pending_payment', 'active'] },
    }).sort({ createdAt: -1 }),
    Booking.find({ userId: user._id }).sort({ createdAt: -1 }).limit(20).lean(),
  ]);

  res.json({
    data: {
      activeBooking: serializeBooking(activeDoc, now),
      history: historyDocs.map((doc) => serializeBooking(doc, now)),
      penalty: buildPenaltySummary(user, now),
      serverTime: now.toISOString(),
    },
  });
});

export const holdSeat = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại');
  await syncUserPenaltyState(user, now);

  const penalty = buildPenaltySummary(user, now);
  if (penalty.isBanned) {
    throw new HttpError(
      403,
      'USER_BANNED',
      `Tài khoản đang bị cấm đặt chỗ (${penalty.currentTierLabel}) đến ${penalty.bannedUntilVn} (Giờ VN) do giữ chỗ không thanh toán.`,
      { penalty }
    );
  }

  const existingBooking = await Booking.findOne({
    userId: user._id,
    status: { $in: ['pending_payment', 'active'] },
  });

  if (existingBooking) {
    if (existingBooking.status === 'active') {
      throw new HttpError(
        409,
        'CHECKOUT_REQUIRED',
        `Bạn đang sử dụng ghế ${existingBooking.seatCode}. Hãy nhấn Checkout để trả ghế trước khi đặt chỗ mới.`
      );
    }
    throw new HttpError(
      409,
      'HOLD_IN_PROGRESS',
      `Bạn đang giữ chỗ ghế ${existingBooking.seatCode} chờ thanh toán. Vui lòng thanh toán hoặc hủy trước khi chọn ghế khác.`
    );
  }

  const cfg = await getLibraryConfig();
  const holdMs = (cfg.holdDurationMinutes || 5) * 60 * 1000;
  const seatCode = req.body.seatCode.trim().toUpperCase();
  const holdExpiresAt = new Date(now.getTime() + holdMs);

  const reservedSeat = await Seat.findOneAndUpdate(
    { code: seatCode, status: 'available', isMaintenance: { $ne: true } },
    {
      $set: {
        status: 'pending_payment',
        occupiedByUserId: user._id,
        holdExpiresAt,
        paidAt: null,
      },
    },
    { new: true }
  );

  if (!reservedSeat) {
    const existingSeat = await Seat.findOne({ code: seatCode }).lean();
    if (!existingSeat) {
      throw new HttpError(404, 'SEAT_NOT_FOUND', `Không tìm thấy ghế ${seatCode}`);
    }
    if (existingSeat.isMaintenance) {
      throw new HttpError(
        409,
        'SEAT_MAINTENANCE',
        `Ghế ${seatCode} đang được khóa bảo trì, vui lòng chọn ghế khác`
      );
    }
    throw new HttpError(
      409,
      'SEAT_NOT_AVAILABLE',
      existingSeat.status === 'pending_payment'
        ? `Ghế ${seatCode} đang có người giữ chỗ chờ thanh toán`
        : existingSeat.status === 'away'
        ? `Ghế ${seatCode} đang có người tạm rời chỗ (chờ quay lại)`
        : `Ghế ${seatCode} đã có người ngồi`
    );
  }

  try {
    const booking = await Booking.create({
      seatId: reservedSeat._id,
      seatCode: reservedSeat.code,
      seatZone: reservedSeat.zone,
      seatZoneName: reservedSeat.zoneName,
      userId: user._id,
      studentId: user.studentId,
      userFullName: user.fullName,
      status: 'pending_payment',
      paymentCode: generatePaymentCode(reservedSeat.code),
      checkoutCode: generateCheckoutCode(),
      pricePerHour: reservedSeat.pricePerHour,
      holdStartedAt: now,
      holdExpiresAt,
    });

    reservedSeat.currentBookingId = booking._id;
    await reservedSeat.save();
    emitSeatsUpdated({ reason: 'hold', seatCode: reservedSeat.code });

    res.status(201).json({
      data: {
        booking: serializeBooking(booking, now),
        penalty,
        serverTime: now.toISOString(),
      },
    });
  } catch (err) {
    await Seat.updateOne(
      { _id: reservedSeat._id, occupiedByUserId: user._id, status: 'pending_payment' },
      { $set: clearSeatPayload() }
    );
    throw err;
  }
});

export const confirmPayment = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const booking = await Booking.findOne({
    _id: req.params.id,
    userId: req.user.id,
  });

  if (!booking) {
    throw new HttpError(404, 'BOOKING_NOT_FOUND', 'Không tìm thấy phiếu đặt chỗ của bạn');
  }

  if (booking.status === 'expired') {
    const user = await User.findById(req.user.id);
    throw new HttpError(
      409,
      'HOLD_EXPIRED',
      'Đã quá hạn thanh toán! Ghế đã được trả lại trạng thái trống và hệ thống đã ghi nhận 1 lần giữ chỗ không thanh toán.',
      { penalty: buildPenaltySummary(user, now) }
    );
  }

  if (booking.status !== 'pending_payment') {
    throw new HttpError(409, 'INVALID_BOOKING_STATE', 'Phiếu đặt chỗ này không ở trạng thái chờ thanh toán');
  }

  if (new Date(booking.holdExpiresAt).getTime() <= now.getTime()) {
    await expireOverdueBookings(now);
    const user = await User.findById(req.user.id);
    throw new HttpError(
      409,
      'HOLD_EXPIRED',
      'Đã hết hạn thanh toán! Hệ thống đã tự động hủy giữ chỗ.',
      { penalty: buildPenaltySummary(user, now) }
    );
  }

  const cfg = await getLibraryConfig();
  const reqHours = Number(req.body?.plannedHours);
  const plannedHours =
    Number.isFinite(reqHours) && reqHours >= 1 && reqHours <= 8
      ? Math.round(reqHours)
      : cfg.defaultSessionHours || 2;
  const plannedEndAt = new Date(now.getTime() + plannedHours * 60 * 60 * 1000);

  const paidBooking = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending_payment' },
    {
      $set: {
        status: 'active',
        paidAt: now,
        plannedEndAt,
      },
    },
    { new: true }
  );

  if (!paidBooking) {
    throw new HttpError(409, 'HOLD_EXPIRED', 'Phiếu đặt chỗ đã thay đổi trạng thái, vui lòng thử lại');
  }

  await Seat.updateOne(
    { _id: paidBooking.seatId, currentBookingId: paidBooking._id },
    {
      $set: {
        status: 'occupied',
        paidAt: now,
        plannedEndAt,
        holdExpiresAt: null,
      },
    }
  );
  emitSeatsUpdated({ reason: 'pay', seatCode: paidBooking.seatCode });

  const user = await User.findById(req.user.id);
  await syncUserPenaltyState(user, now);

  res.json({
    data: {
      booking: serializeBooking(paidBooking, now),
      penalty: buildPenaltySummary(user, now),
      message: `Thanh toán thành công ghế ${paidBooking.seatCode}! Đồng hồ tính giờ bắt đầu lúc ${formatVietnamDateTime(now)} (dự kiến ${plannedHours}h).`,
      serverTime: now.toISOString(),
    },
  });
});

export const cancelPendingHold = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const booking = await Booking.findOne({
    _id: req.params.id,
    userId: req.user.id,
  });

  if (!booking) {
    throw new HttpError(404, 'BOOKING_NOT_FOUND', 'Không tìm thấy phiếu giữ chỗ');
  }

  if (booking.status === 'active') {
    throw new HttpError(
      403,
      'USE_CHECKOUT_INSTEAD',
      'Ghế đã thanh toán và đang tính giờ. Vui lòng nhấn nút Checkout để kết thúc phiên ngồi.'
    );
  }

  if (booking.status !== 'pending_payment') {
    throw new HttpError(409, 'INVALID_BOOKING_STATE', 'Phiếu giữ chỗ này đã kết thúc');
  }

  const mode = req.body?.mode === 'simulate_timeout' ? 'expired' : 'cancelled';
  const reason =
    mode === 'expired'
      ? `Quá hạn thanh toán giữ chỗ ghế ${booking.seatCode}`
      : `Hủy giữ chỗ ghế ${booking.seatCode} khi chưa thanh toán`;

  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending_payment', penaltyApplied: false },
    {
      $set: {
        status: mode,
        penaltyApplied: true,
        endReason: mode === 'expired' ? 'hold_timeout' : 'user_cancelled',
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new HttpError(409, 'INVALID_BOOKING_STATE', 'Phiếu giữ chỗ đã được xử lý trước đó');
  }

  const releasedSeat = await Seat.findOneAndUpdate(
    { _id: updated.seatId, currentBookingId: updated._id },
    { $set: clearSeatPayload() },
    { new: true }
  );

  const penaltyResult = await recordUnpaidHoldPenalty(req.user.id, reason, now);
  if (releasedSeat) {
    await notifyWaitlistForSeat(releasedSeat, now);
  }
  emitSeatsUpdated({ reason: mode, seatCode: updated.seatCode });

  res.json({
    data: {
      booking: serializeBooking(updated, now),
      penalty: penaltyResult?.penalty || null,
      triggeredBan: penaltyResult?.triggeredBan || null,
      serverTime: now.toISOString(),
    },
  });
});

export const checkoutMyBooking = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại');

  const booking = await Booking.findOne({
    _id: req.params.id,
    userId: req.user.id,
    status: 'active',
  });

  if (!booking) {
    throw new HttpError(404, 'ACTIVE_BOOKING_NOT_FOUND', 'Không tìm thấy phiên đang sử dụng để Checkout');
  }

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
        endReason: 'manual_checkout',
        checkedOutAt: now,
        checkedOutBy: user._id,
        checkedOutByName: `${user.fullName} (Tự Checkout)`,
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
  emitSeatsUpdated({ reason: 'student_checkout', seatCode: completed.seatCode });

  await syncUserPenaltyState(user, now);

  res.json({
    data: {
      booking: serializeBooking(completed, now),
      penalty: buildPenaltySummary(user, now),
      message: `Checkout thành công ghế ${completed.seatCode}! Thời gian & phí đã được ghi nhận lúc ${formatVietnamDateTime(now)}.`,
      serverTime: now.toISOString(),
    },
  });
});

// ========== TẠM RỜI CHỖ (AWAY MODE — tối đa 20 phút) ==========
export const startAwayMode = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const booking = await Booking.findOne({
    _id: req.params.id,
    userId: req.user.id,
    status: 'active',
  });

  if (!booking) {
    throw new HttpError(404, 'ACTIVE_BOOKING_NOT_FOUND', 'Bạn không có phiên ngồi đang hoạt động');
  }
  if (booking.isAway) {
    throw new HttpError(409, 'ALREADY_AWAY', 'Bạn đang ở trạng thái Tạm rời chỗ');
  }

  const cfg = await getLibraryConfig();
  const awayMs = (cfg.awayMaxMinutes || 20) * 60 * 1000;
  const awayExpiresAt = new Date(now.getTime() + awayMs);

  booking.isAway = true;
  booking.awayStartedAt = now;
  booking.awayExpiresAt = awayExpiresAt;
  booking.awayCount = (booking.awayCount || 0) + 1;
  await booking.save();

  await Seat.updateOne(
    { _id: booking.seatId, currentBookingId: booking._id },
    {
      $set: {
        status: 'away',
        awayStartedAt: now,
        awayExpiresAt,
      },
    }
  );
  emitSeatsUpdated({ reason: 'away_start', seatCode: booking.seatCode });

  res.json({
    data: {
      booking: serializeBooking(booking, now),
      message: `Đã chuyển ghế ${booking.seatCode} sang chế độ Tạm nghỉ (tối đa ${cfg.awayMaxMinutes || 20} phút). Hãy quay lại bấm Tiếp tục trước khi hết giờ!`,
      serverTime: now.toISOString(),
    },
  });
});

export const resumeFromAway = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const booking = await Booking.findOne({
    _id: req.params.id,
    userId: req.user.id,
    status: 'active',
  });

  if (!booking) {
    throw new HttpError(
      404,
      'ACTIVE_BOOKING_NOT_FOUND',
      'Phiên ngồi đã kết thúc hoặc quá hạn 20 phút Tạm nghỉ'
    );
  }

  booking.isAway = false;
  booking.awayExpiresAt = null;
  await booking.save();

  await Seat.updateOne(
    { _id: booking.seatId, currentBookingId: booking._id },
    {
      $set: {
        status: 'occupied',
        awayStartedAt: null,
        awayExpiresAt: null,
      },
    }
  );
  emitSeatsUpdated({ reason: 'away_resume', seatCode: booking.seatCode });

  res.json({
    data: {
      booking: serializeBooking(booking, now),
      message: `Chào mừng bạn quay lại ghế ${booking.seatCode}! Trạng thái đã trở lại đang học.`,
      serverTime: now.toISOString(),
    },
  });
});

// ========== GIA HẠN THỜI GIAN NGỒI (+1 TIẾNG) ==========
export const extendBooking = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const booking = await Booking.findOne({
    _id: req.params.id,
    userId: req.user.id,
    status: 'active',
  });

  if (!booking) {
    throw new HttpError(404, 'ACTIVE_BOOKING_NOT_FOUND', 'Không tìm thấy phiên ngồi đang hoạt động');
  }

  const addHours = Math.min(2, Math.max(1, Number(req.body?.hours) || 1));
  const baseEnd = booking.plannedEndAt && new Date(booking.plannedEndAt).getTime() > now.getTime()
    ? new Date(booking.plannedEndAt)
    : now;
  const newEnd = new Date(baseEnd.getTime() + addHours * 60 * 60 * 1000);

  // Kiểm tra xem khung giờ kế tiếp trên ghế này có lịch đặt trước không
  const conflictRes = await Reservation.findOne({
    seatCode: booking.seatCode,
    status: 'confirmed',
    userId: { $ne: booking.userId },
    startAt: { $lt: newEnd },
    endAt: { $gt: baseEnd },
  }).lean();

  if (conflictRes) {
    throw new HttpError(
      409,
      'RESERVATION_CONFLICT',
      `Không thể gia hạn thêm ${addHours} tiếng vì ghế ${booking.seatCode} đã có lịch đặt trước từ ${conflictRes.startTime}–${conflictRes.endTime}.`
    );
  }

  booking.plannedEndAt = newEnd;
  booking.extendedCount = (booking.extendedCount || 0) + 1;
  booking.isOverstay = false;
  await booking.save();

  await Seat.updateOne(
    { _id: booking.seatId, currentBookingId: booking._id },
    { $set: { plannedEndAt: newEnd } }
  );
  emitSeatsUpdated({ reason: 'extended', seatCode: booking.seatCode });

  res.json({
    data: {
      booking: serializeBooking(booking, now),
      message: `Đã gia hạn ghế ${booking.seatCode} thêm ${addHours} tiếng (dự kiến kết thúc lúc ${formatVietnamDateTime(newEnd)}).`,
      serverTime: now.toISOString(),
    },
  });
});

// ========== CHẾ ĐỘ NGỒI GHÉP / TÌM BẠN HỌC CÙNG (STUDY BUDDY - PC_12) ==========
export const toggleStudyBuddy = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const booking = await Booking.findOne({
    _id: req.params.id,
    userId: req.user.id,
    status: 'active',
  });

  if (!booking) {
    throw new HttpError(404, 'ACTIVE_BOOKING_NOT_FOUND', 'Không tìm thấy phiên ngồi đang hoạt động');
  }
  if (booking.seatZone !== 'PC_12') {
    throw new HttpError(
      400,
      'ONLY_PC12_SUPPORTED',
      'Chế độ Ngồi ghép (Study Buddy) chỉ áp dụng cho Khu bàn đôi (PC01 – PC12).'
    );
  }

  const enabled = Boolean(req.body?.enabled);
  const course = String(req.body?.course || '').trim().slice(0, 80);

  booking.studyBuddyEnabled = enabled;
  booking.studyBuddyCourse = enabled ? course || 'Học tự do / Chia sẻ bàn đôi' : '';
  await booking.save();

  await Seat.updateOne(
    { _id: booking.seatId, currentBookingId: booking._id },
    {
      $set: {
        studyBuddyEnabled: booking.studyBuddyEnabled,
        studyBuddyCourse: booking.studyBuddyCourse,
        studyBuddyUserName: booking.studyBuddyEnabled ? booking.userFullName : '',
      },
    }
  );
  emitSeatsUpdated({ reason: 'study_buddy', seatCode: booking.seatCode });

  res.json({
    data: {
      booking: serializeBooking(booking, now),
      message: enabled
        ? `Đã bật chế độ Ngồi ghép trên ghế ${booking.seatCode} (${booking.studyBuddyCourse}).`
        : `Đã tắt chế độ Ngồi ghép trên ghế ${booking.seatCode}.`,
      serverTime: now.toISOString(),
    },
  });
});
