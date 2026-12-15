// server/src/controllers/booking.controller.js
import { Seat } from '../models/Seat.js';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  HOLD_DURATION_MS,
  expireOverdueBookings,
  generatePaymentCode,
  generateCheckoutCode,
  calculateUsageFee,
  serializeBooking,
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
    Booking.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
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

  // 1. Kiểm tra tài khoản có đang bị cấm đặt chỗ hay không
  if (penalty.isBanned) {
    throw new HttpError(
      403,
      'USER_BANNED',
      `Tài khoản đang bị cấm đặt chỗ (${penalty.currentTierLabel}) đến ${penalty.bannedUntilVn} (Giờ VN) do giữ chỗ không thanh toán.`,
      { penalty }
    );
  }

  // 2. Bắt buộc phải checkout hoặc hoàn tất đơn cũ mới được đặt chỗ tiếp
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

  // 3. Atomic reserve ghế (chỉ thành công khi ghế còn available)
  const seatCode = req.body.seatCode.trim().toUpperCase();
  const holdExpiresAt = new Date(now.getTime() + HOLD_DURATION_MS);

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
        : `Ghế ${seatCode} đã có người ngồi`
    );
  }

  // 4. Tạo bản ghi Booking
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
    // Rollback ghế nếu tạo booking lỗi
    await Seat.updateOne(
      { _id: reservedSeat._id, occupiedByUserId: user._id, status: 'pending_payment' },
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
      'Đã quá hạn 5 phút thanh toán! Ghế đã được trả lại trạng thái trống và hệ thống đã ghi nhận 1 lần giữ chỗ không thanh toán.',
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
      'Đã hết 5 phút thanh toán! Hệ thống đã tự động hủy giữ chỗ.',
      { penalty: buildPenaltySummary(user, now) }
    );
  }

  // Chuyển sang trạng thái ĐÃ THANH TOÁN & BẮT ĐẦU TÍNH GIỜ
  const paidBooking = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending_payment' },
    {
      $set: {
        status: 'active',
        paidAt: now,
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
      message: `Thanh toán thành công ghế ${paidBooking.seatCode}! Đồng hồ tính giờ đã bắt đầu lúc ${formatVietnamDateTime(now)}.`,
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
      ? `Quá hạn 5 phút thanh toán giữ chỗ ghế ${booking.seatCode}`
      : `Hủy giữ chỗ ghế ${booking.seatCode} khi chưa thanh toán`;

  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending_payment', penaltyApplied: false },
    {
      $set: {
        status: mode,
        penaltyApplied: true,
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new HttpError(409, 'INVALID_BOOKING_STATE', 'Phiếu giữ chỗ đã được xử lý trước đó');
  }

  await Seat.updateOne(
    { _id: updated.seatId, currentBookingId: updated._id },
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

  const penaltyResult = await recordUnpaidHoldPenalty(req.user.id, reason, now);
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
    throw new HttpError(
      404,
      'ACTIVE_BOOKING_NOT_FOUND',
      'Không tìm thấy phiên đang sử dụng để Checkout'
    );
  }

  const paidTime = booking.paidAt ? new Date(booking.paidAt) : new Date(booking.createdAt);
  const durationSeconds = Math.max(1, Math.floor((now.getTime() - paidTime.getTime()) / 1000));
  const totalFee = calculateUsageFee(durationSeconds, booking.pricePerHour);

  const completed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'active' },
    {
      $set: {
        status: 'completed',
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
  emitSeatsUpdated({ reason: 'student_checkout', seatCode: completed.seatCode });

  await syncUserPenaltyState(user, now);

  res.json({
    data: {
      booking: serializeBooking(completed, now),
      penalty: buildPenaltySummary(user, now),
      message: `Checkout thành công ghế ${completed.seatCode}! Tổng thời gian và phí đã được ghi nhận lúc ${formatVietnamDateTime(now)}.`,
      serverTime: now.toISOString(),
    },
  });
});
