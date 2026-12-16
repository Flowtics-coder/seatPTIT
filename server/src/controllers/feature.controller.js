// server/src/controllers/feature.controller.js
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Seat } from '../models/Seat.js';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { Locker } from '../models/Locker.js';
import { SeatReport } from '../models/SeatReport.js';
import { Reservation } from '../models/Reservation.js';
import { Waitlist } from '../models/Waitlist.js';
import { ZONES_META } from '../data/seatLayout.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  expireOverdueBookings,
  generateLockerPin,
  generatePaymentCode,
  generateCheckoutCode,
  serializeBooking,
} from '../services/booking.service.js';
import { buildPenaltySummary, formatVietnamDateTime, syncUserPenaltyState } from '../services/penalty.service.js';
import {
  emitLockersUpdated,
  emitReportCreated,
  emitSeatsUpdated,
} from '../config/socket.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPORTS_UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'reports');

function getVietnamDateStr(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function parseVnDateTime(dateStr, hhmm) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}$/.test(hhmm)) {
    return null;
  }
  const d = new Date(`${dateStr}T${hhmm}:00+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ============================================================================
// 1. TỦ ĐỒ CÁ NHÂN (16 TỦ L01..L16)
// ============================================================================
export const listLockers = asyncHandler(async (req, res) => {
  const lockers = await Locker.find({}).sort({ number: 1 }).lean();
  const userIdStr = String(req.user.id);
  const isStaff = req.user.role === 'receptionist' || req.user.role === 'admin';

  const items = lockers.map((lk) => {
    const isMine = Boolean(lk.assignedUserId && String(lk.assignedUserId) === userIdStr);
    return {
      id: String(lk._id),
      number: lk.number,
      code: lk.code,
      status: lk.status,
      isMine,
      seatCode: lk.seatCode || '',
      assignedStudentId: isMine || isStaff ? lk.assignedStudentId || '' : '',
      assignedUserName: isMine || isStaff ? lk.assignedUserName || '' : '',
      pinCode: isMine || isStaff ? lk.pinCode || '' : '',
      assignedAt: lk.assignedAt || null,
    };
  });

  res.json({
    data: {
      lockers: items,
      summary: {
        total: items.length,
        available: items.filter((l) => l.status === 'available').length,
        occupied: items.filter((l) => l.status === 'occupied').length,
      },
    },
  });
});

export const assignLocker = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại');

  const activeBooking = await Booking.findOne({
    userId: user._id,
    status: 'active',
  });

  if (!activeBooking) {
    throw new HttpError(
      409,
      'ACTIVE_BOOKING_REQUIRED',
      'Bạn cần có phiên ngồi đã thanh toán để nhận tủ đồ cá nhân.'
    );
  }

  // Nếu đã có tủ đồ rồi thì trả về tủ hiện tại
  if (activeBooking.lockerCode) {
    const existingLocker = await Locker.findOne({
      code: activeBooking.lockerCode,
      assignedBookingId: activeBooking._id,
    }).lean();
    if (existingLocker) {
      return res.json({
        data: {
          locker: {
            code: existingLocker.code,
            number: existingLocker.number,
            pinCode: existingLocker.pinCode,
            seatCode: existingLocker.seatCode,
          },
          booking: serializeBooking(activeBooking, now),
          message: `Bạn đang sử dụng tủ ${existingLocker.code} (PIN: ${existingLocker.pinCode}).`,
        },
      });
    }
  }

  const requestedCode = String(req.body?.lockerCode || '').trim().toUpperCase();
  const filter = requestedCode
    ? { code: requestedCode, status: 'available' }
    : { status: 'available' };

  const pinCode = generateLockerPin();
  const locker = await Locker.findOneAndUpdate(
    filter,
    {
      $set: {
        status: 'occupied',
        assignedBookingId: activeBooking._id,
        assignedUserId: user._id,
        assignedStudentId: user.studentId,
        assignedUserName: user.fullName,
        seatCode: activeBooking.seatCode,
        pinCode,
        assignedAt: now,
      },
    },
    { sort: { number: 1 }, new: true }
  );

  if (!locker) {
    throw new HttpError(
      409,
      'NO_LOCKER_AVAILABLE',
      requestedCode
        ? `Tủ đồ ${requestedCode} hiện không trống, vui lòng chọn tủ khác`
        : 'Hiện toàn bộ 16 tủ đồ đều đã có người sử dụng'
    );
  }

  activeBooking.lockerCode = locker.code;
  activeBooking.lockerPin = pinCode;
  await activeBooking.save();

  emitLockersUpdated({ reason: 'assigned', lockerCode: locker.code, seatCode: activeBooking.seatCode });

  res.status(201).json({
    data: {
      locker: {
        code: locker.code,
        number: locker.number,
        pinCode,
        seatCode: activeBooking.seatCode,
      },
      booking: serializeBooking(activeBooking, now),
      message: `Đã cấp tủ đồ ${locker.code} cho ghế ${activeBooking.seatCode}. Mã PIN mở tủ của bạn: ${pinCode}`,
    },
  });
});

export const releaseMyLocker = asyncHandler(async (req, res) => {
  const now = new Date();
  const locker = await Locker.findOneAndUpdate(
    { assignedUserId: req.user.id, status: 'occupied' },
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
    throw new HttpError(404, 'LOCKER_NOT_FOUND', 'Bạn hiện không giữ tủ đồ nào');
  }

  await Booking.updateMany(
    { userId: req.user.id, lockerCode: locker.code, status: 'active' },
    { $set: { lockerCode: '', lockerPin: '' } }
  );

  emitLockersUpdated({ reason: 'released', lockerCode: locker.code });

  const activeBooking = await Booking.findOne({ userId: req.user.id, status: 'active' });
  res.json({
    data: {
      booking: serializeBooking(activeBooking, now),
      message: `Đã trả tủ đồ ${locker.code} thành công.`,
    },
  });
});

// ============================================================================
// 2. BÁO CÁO CHIẾM CHỖ TRÁI PHÉP (REPORT SEAT) -> TING SANG /receptionist
// ============================================================================
export const createSeatReport = asyncHandler(async (req, res) => {
  const now = new Date();
  const seatCode = String(req.body?.seatCode || '').trim().toUpperCase();
  const description = String(req.body?.description || '').trim();

  if (!seatCode) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Vui lòng chọn mã ghế bị chiếm chỗ');
  }
  if (!description || description.length < 5) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Vui lòng nhập mô tả ngắn gọn (tối thiểu 5 ký tự)');
  }

  const [seat, user] = await Promise.all([
    Seat.findOne({ code: seatCode }).lean(),
    User.findById(req.user.id).lean(),
  ]);

  if (!seat) {
    throw new HttpError(404, 'SEAT_NOT_FOUND', `Không tìm thấy mã ghế ${seatCode}`);
  }
  if (!user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại');
  }

  let imageUrl = '';
  if (req.file) {
    await fs.mkdir(REPORTS_UPLOAD_DIR, { recursive: true });
    const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
    const filename = `report-${seatCode}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}${ext}`;
    await fs.writeFile(path.join(REPORTS_UPLOAD_DIR, filename), req.file.buffer);
    imageUrl = `/uploads/reports/${filename}`;
  }

  const report = await SeatReport.create({
    seatCode: seat.code,
    seatZone: seat.zone,
    seatZoneName: seat.zoneName,
    reporterId: user._id,
    reporterStudentId: user.studentId,
    reporterName: user.fullName,
    description,
    imageUrl,
    status: 'pending',
  });

  const serialized = {
    id: String(report._id),
    seatCode: report.seatCode,
    seatZone: report.seatZone,
    seatZoneName: report.seatZoneName,
    reporterStudentId: report.reporterStudentId,
    reporterName: report.reporterName,
    description: report.description,
    imageUrl: report.imageUrl,
    status: report.status,
    createdAt: report.createdAt,
    createdAtVn: formatVietnamDateTime(report.createdAt),
  };

  emitReportCreated(serialized);

  res.status(201).json({
    data: {
      report: serialized,
      message: `Đã gửi báo cáo ghế ${seat.code} trực tiếp đến quầy Receptionist! Nhân viên sẽ hỗ trợ ngay.`,
      serverTime: now.toISOString(),
    },
  });
});

export const getMyReports = asyncHandler(async (req, res) => {
  const reports = await SeatReport.find({ reporterId: req.user.id })
    .sort({ createdAt: -1 })
    .limit(15)
    .lean();

  res.json({
    data: {
      reports: reports.map((r) => ({
        id: String(r._id),
        seatCode: r.seatCode,
        seatZoneName: r.seatZoneName,
        description: r.description,
        imageUrl: r.imageUrl,
        status: r.status,
        resolutionNote: r.resolutionNote || '',
        handledByName: r.handledByName || '',
        createdAt: r.createdAt,
        createdAtVn: formatVietnamDateTime(r.createdAt),
      })),
    },
  });
});

// ============================================================================
// 3. ĐẶT CHỖ TRƯỚC THEO KHUNG GIỜ (ADVANCE BOOKING)
// ============================================================================
export const listSeatReservations = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const filter = { status: 'confirmed', endAt: { $gt: now } };
  if (req.query.seatCode) {
    filter.seatCode = String(req.query.seatCode).trim().toUpperCase();
  }

  const docs = await Reservation.find(filter).sort({ startAt: 1 }).limit(100).lean();
  res.json({
    data: {
      reservations: docs.map((r) => ({
        id: String(r._id),
        seatCode: r.seatCode,
        seatZone: r.seatZone,
        seatZoneName: r.seatZoneName,
        dateStr: r.dateStr,
        startTime: r.startTime,
        endTime: r.endTime,
        startAt: r.startAt,
        endAt: r.endAt,
        isMine: String(r.userId) === String(req.user.id),
      })),
    },
  });
});

export const getMyReservations = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const docs = await Reservation.find({ userId: req.user.id })
    .sort({ startAt: -1 })
    .limit(20)
    .lean();

  res.json({
    data: {
      reservations: docs.map((r) => ({
        id: String(r._id),
        seatCode: r.seatCode,
        seatZone: r.seatZone,
        seatZoneName: r.seatZoneName,
        dateStr: r.dateStr,
        startTime: r.startTime,
        endTime: r.endTime,
        startAt: r.startAt,
        endAt: r.endAt,
        pricePerHour: r.pricePerHour,
        status: r.status,
        note: r.note || '',
        createdAt: r.createdAt,
      })),
      serverTime: now.toISOString(),
    },
  });
});

export const createReservation = asyncHandler(async (req, res) => {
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
      `Tài khoản đang bị cấm đặt chỗ đến ${penalty.bannedUntilVn}.`
    );
  }

  const seatCode = String(req.body?.seatCode || '').trim().toUpperCase();
  const dateStr = String(req.body?.dateStr || getVietnamDateStr(now)).trim();
  const startTime = String(req.body?.startTime || '').trim();
  const endTime = String(req.body?.endTime || '').trim();
  const note = String(req.body?.note || '').trim().slice(0, 200);

  const startAt = parseVnDateTime(dateStr, startTime);
  const endAt = parseVnDateTime(dateStr, endTime);

  if (!startAt || !endAt) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Định dạng ngày/giờ đặt trước không hợp lệ (HH:mm)');
  }
  if (endAt <= startAt) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Giờ kết thúc phải sau giờ bắt đầu');
  }
  const durationMin = (endAt.getTime() - startAt.getTime()) / 60000;
  if (durationMin < 30 || durationMin > 8 * 60) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Khung giờ đặt trước phải từ 30 phút đến 8 tiếng');
  }
  if (startAt.getTime() < now.getTime() - 10 * 60000) {
    throw new HttpError(
      400,
      'PAST_TIME_SLOT',
      'Không thể đặt khung giờ đã trôi qua. Hãy chọn khung giờ sắp tới hoặc ngày mai.'
    );
  }

  const seat = await Seat.findOne({ code: seatCode });
  if (!seat) throw new HttpError(404, 'SEAT_NOT_FOUND', `Không tìm thấy ghế ${seatCode}`);
  if (seat.isMaintenance) {
    throw new HttpError(409, 'SEAT_MAINTENANCE', `Ghế ${seatCode} đang bảo trì`);
  }

  // Giới hạn tối đa 2 lịch confirmed sắp tới cho mỗi sinh viên
  const activeResCount = await Reservation.countDocuments({
    userId: user._id,
    status: 'confirmed',
    endAt: { $gt: now },
  });
  if (activeResCount >= 3) {
    throw new HttpError(409, 'MAX_RESERVATIONS', 'Bạn chỉ được giữ tối đa 3 lịch đặt trước cùng lúc.');
  }

  // Kiểm tra trùng khung giờ trên ghế đó
  const overlap = await Reservation.findOne({
    seatCode: seat.code,
    status: 'confirmed',
    startAt: { $lt: endAt },
    endAt: { $gt: startAt },
  }).lean();

  if (overlap) {
    throw new HttpError(
      409,
      'TIME_SLOT_CONFLICT',
      `Ghế ${seat.code} đã có người đặt trước khung ${overlap.startTime}–${overlap.endTime} (${overlap.dateStr}).`
    );
  }

  // Nếu ghế đang có người ngồi dự kiến vượt sang khung giờ đặt
  if (
    seat.status !== 'available' &&
    seat.plannedEndAt &&
    new Date(seat.plannedEndAt).getTime() > startAt.getTime()
  ) {
    throw new HttpError(
      409,
      'SEAT_BUSY_AT_START',
      `Ghế ${seat.code} đang có người ngồi đến khoảng ${formatVietnamDateTime(seat.plannedEndAt)}.`
    );
  }

  const reservation = await Reservation.create({
    seatId: seat._id,
    seatCode: seat.code,
    seatZone: seat.zone,
    seatZoneName: seat.zoneName,
    userId: user._id,
    studentId: user.studentId,
    userFullName: user.fullName,
    dateStr,
    startTime,
    endTime,
    startAt,
    endAt,
    pricePerHour: seat.pricePerHour,
    note,
  });

  emitSeatsUpdated({ reason: 'reservation_created', seatCode: seat.code });

  res.status(201).json({
    data: {
      reservation: {
        id: String(reservation._id),
        seatCode: reservation.seatCode,
        seatZoneName: reservation.seatZoneName,
        dateStr: reservation.dateStr,
        startTime: reservation.startTime,
        endTime: reservation.endTime,
        status: reservation.status,
      },
      message: `Đã đặt lịch trước ghế ${seat.code} khung ${startTime}–${endTime} (${dateStr}).`,
    },
  });
});

export const cancelReservation = asyncHandler(async (req, res) => {
  const resDoc = await Reservation.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id, status: 'confirmed' },
    { $set: { status: 'cancelled' } },
    { new: true }
  );

  if (!resDoc) {
    throw new HttpError(404, 'RESERVATION_NOT_FOUND', 'Không tìm thấy lịch đặt trước có thể hủy');
  }

  emitSeatsUpdated({ reason: 'reservation_cancelled', seatCode: resDoc.seatCode });
  res.json({
    data: { message: `Đã hủy lịch đặt trước ghế ${resDoc.seatCode} (${resDoc.startTime}–${resDoc.endTime}).` },
  });
});

export const checkInReservation = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại');

  const existingBooking = await Booking.findOne({
    userId: user._id,
    status: { $in: ['pending_payment', 'active'] },
  });
  if (existingBooking) {
    throw new HttpError(
      409,
      'ACTIVE_BOOKING_EXISTS',
      `Bạn đang có phiên ghế ${existingBooking.seatCode}. Hãy Checkout hoặc hủy giữ chỗ trước khi nhận lịch đặt trước.`
    );
  }

  const resDoc = await Reservation.findOne({
    _id: req.params.id,
    userId: user._id,
    status: 'confirmed',
  });
  if (!resDoc) {
    throw new HttpError(404, 'RESERVATION_NOT_FOUND', 'Không tìm thấy lịch đặt trước');
  }

  // Cho phép nhận ghế sớm trước 30 phút (hoặc ngay trong demo nếu cùng ngày để test tiện lợi)
  const minsUntilStart = (new Date(resDoc.startAt).getTime() - now.getTime()) / 60000;
  if (minsUntilStart > 30) {
    throw new HttpError(
      409,
      'TOO_EARLY_TO_CHECKIN',
      `Chỉ có thể nhận ghế trước giờ hẹn tối đa 30 phút (Lịch của bạn bắt đầu lúc ${resDoc.startTime} ${resDoc.dateStr}).`
    );
  }

  const seat = await Seat.findOneAndUpdate(
    { code: resDoc.seatCode, status: 'available', isMaintenance: { $ne: true } },
    {
      $set: {
        status: 'occupied',
        occupiedByUserId: user._id,
        paidAt: now,
        plannedEndAt: resDoc.endAt,
        holdExpiresAt: null,
      },
    },
    { new: true }
  );

  if (!seat) {
    throw new HttpError(409, 'SEAT_NOT_AVAILABLE', `Ghế ${resDoc.seatCode} hiện chưa trống để nhận lịch`);
  }

  const booking = await Booking.create({
    seatId: seat._id,
    seatCode: seat.code,
    seatZone: seat.zone,
    seatZoneName: seat.zoneName,
    userId: user._id,
    studentId: user.studentId,
    userFullName: user.fullName,
    status: 'active',
    paymentCode: generatePaymentCode(seat.code),
    checkoutCode: generateCheckoutCode(),
    pricePerHour: seat.pricePerHour,
    holdStartedAt: now,
    holdExpiresAt: now,
    paidAt: now,
    plannedEndAt: resDoc.endAt,
  });

  seat.currentBookingId = booking._id;
  await seat.save();

  resDoc.status = 'checked_in';
  resDoc.checkedInBookingId = booking._id;
  await resDoc.save();

  emitSeatsUpdated({ reason: 'reservation_checkin', seatCode: seat.code });

  res.json({
    data: {
      booking: serializeBooking(booking, now),
      message: `Đã nhận ghế đặt trước ${seat.code} (tính giờ đến ${resDoc.endTime})!`,
    },
  });
});

// ============================================================================
// 4. HÀNG CHỜ THEO KHU VỰC (WAITLIST)
// ============================================================================
export const getMyWaitlist = asyncHandler(async (req, res) => {
  const docs = await Waitlist.find({
    userId: req.user.id,
    status: { $in: ['waiting', 'notified'] },
  })
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    data: {
      waitlist: docs.map((w) => ({
        id: String(w._id),
        zone: w.zone,
        zoneLabel: w.zoneLabel,
        status: w.status,
        notifiedSeatCode: w.notifiedSeatCode || '',
        notifiedAt: w.notifiedAt || null,
        createdAt: w.createdAt,
      })),
    },
  });
});

export const joinWaitlist = asyncHandler(async (req, res) => {
  const zone = String(req.body?.zone || 'ALL').trim().toUpperCase();
  const validZones = ['ALL', 'PTIT_PC', 'PC_12', 'GHE_DON', 'CUA_SO'];
  if (!validZones.includes(zone)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Khu vực hàng chờ không hợp lệ');
  }

  const user = await User.findById(req.user.id).lean();
  if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại');

  const existing = await Waitlist.findOne({
    userId: user._id,
    zone,
    status: 'waiting',
  });
  if (existing) {
    throw new HttpError(409, 'ALREADY_IN_WAITLIST', `Bạn đã đăng ký hàng chờ cho khu ${existing.zoneLabel} rồi.`);
  }

  const zoneLabel = zone === 'ALL' ? 'Tất cả khu vực' : ZONES_META[zone]?.name || zone;
  const doc = await Waitlist.create({
    userId: user._id,
    studentId: user.studentId,
    userFullName: user.fullName,
    zone,
    zoneLabel,
    status: 'waiting',
  });

  // Kiểm tra luôn xem hiện có ghế trống trong khu không
  const availFilter = { status: 'available', isMaintenance: { $ne: true } };
  if (zone !== 'ALL') availFilter.zone = zone;
  const availableNow = await Seat.findOne(availFilter).select('code').lean();

  res.status(201).json({
    data: {
      entry: {
        id: String(doc._id),
        zone: doc.zone,
        zoneLabel: doc.zoneLabel,
        status: doc.status,
      },
      availableNowSeat: availableNow?.code || null,
      message: availableNow
        ? `Đã đăng ký hàng chờ (${zoneLabel}). Lưu ý: hiện đang có ghế ${availableNow.code} trống ngay!`
        : `Đã đăng ký hàng chờ cho "${zoneLabel}". Hệ thống sẽ báo ngay khi có người Checkout!`,
    },
  });
});

export const leaveWaitlist = asyncHandler(async (req, res) => {
  const doc = await Waitlist.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id, status: { $in: ['waiting', 'notified'] } },
    { $set: { status: 'cancelled' } },
    { new: true }
  );
  if (!doc) {
    throw new HttpError(404, 'WAITLIST_NOT_FOUND', 'Không tìm thấy mục hàng chờ');
  }
  res.json({ data: { message: `Đã rời hàng chờ khu ${doc.zoneLabel}.` } });
});

// ============================================================================
// 5. GỢI Ý GHẾ THÔNG MINH (SMART SEAT FINDER)
// ============================================================================
export const smartFindSeats = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const count = Number(req.query.count) === 2 ? 2 : 1;
  const zone = String(req.query.zone || 'ALL').trim().toUpperCase();
  const hours = Math.min(8, Math.max(1, Number(req.query.hours) || 2));
  const needPC = req.query.needPC === 'true';
  const nearWindow = req.query.nearWindow === 'true';
  const checkUntil = new Date(now.getTime() + hours * 60 * 60 * 1000);

  const seatFilter = {
    status: 'available',
    isMaintenance: { $ne: true },
  };
  if (zone !== 'ALL' && ZONES_META[zone]) seatFilter.zone = zone;
  if (needPC) seatFilter.hasPC = true;
  if (nearWindow) seatFilter.nearWindow = true;

  const [candidates, conflictRes] = await Promise.all([
    Seat.find(seatFilter).sort({ zone: 1, row: 1, col: 1, code: 1 }).lean(),
    Reservation.find({
      status: 'confirmed',
      startAt: { $lt: checkUntil },
      endAt: { $gt: now },
    })
      .select('seatCode startTime endTime')
      .lean(),
  ]);

  const conflictSeatCodes = new Set(conflictRes.map((r) => r.seatCode));
  const cleanSeats = candidates.filter((s) => !conflictSeatCodes.has(s.code));

  if (count === 1) {
    const suggestions = cleanSeats.slice(0, 8).map((s) => ({
      type: 'single',
      seatCodes: [s.code],
      primaryCode: s.code,
      zone: s.zone,
      zoneName: s.zoneName,
      tableGroup: s.tableGroup,
      pricePerHour: s.pricePerHour,
      hasPC: s.hasPC,
      nearWindow: s.nearWindow,
      reason: `Trống ngay & không vướng lịch đặt trước ít nhất ${hours} giờ tới`,
    }));
    return res.json({
      data: {
        count,
        hours,
        suggestions,
        totalMatches: cleanSeats.length,
      },
    });
  }

  // Tìm 2 ghế cạnh nhau (cùng zone, cùng row, col liền kề hoặc cùng pod PC_12)
  const byKey = new Map();
  cleanSeats.forEach((s) => {
    byKey.set(`${s.zone}:${s.row}:${s.col}`, s);
  });

  const pairs = [];
  const used = new Set();

  for (const s of cleanSeats) {
    if (used.has(s.code)) continue;
    // Trong PC_12, mỗi cặp là (col 1,2), (3,4), (5,6)...; ở các khu khác col liền kề cùng row
    const partnerCol = s.zone === 'PC_12' ? (s.col % 2 === 1 ? s.col + 1 : s.col - 1) : s.col + 1;
    const partner = byKey.get(`${s.zone}:${s.row}:${partnerCol}`);
    if (partner && !used.has(partner.code)) {
      // Nếu khu GHE_DON, tránh bắt cặp bắc ngang lối đi (col 8 và col 9)
      if (s.zone === 'GHE_DON' && Math.min(s.col, partner.col) === 8 && Math.max(s.col, partner.col) === 9) {
        continue;
      }
      used.add(s.code);
      used.add(partner.code);
      const ordered = s.col < partner.col ? [s, partner] : [partner, s];
      pairs.push({
        type: 'pair',
        seatCodes: [ordered[0].code, ordered[1].code],
        primaryCode: ordered[0].code,
        zone: ordered[0].zone,
        zoneName: ordered[0].zoneName,
        tableGroup: ordered[0].tableGroup,
        pricePerHour: ordered[0].pricePerHour + ordered[1].pricePerHour,
        hasPC: ordered[0].hasPC,
        nearWindow: ordered[0].nearWindow,
        reason:
          ordered[0].zone === 'PC_12'
            ? `Cặp bàn đôi vách kín (${ordered[0].code} & ${ordered[1].code}) trống ${hours}h tới`
            : `2 ghế cạnh nhau (${ordered[0].code} & ${ordered[1].code}) trống ${hours}h tới`,
      });
    }
  }

  res.json({
    data: {
      count,
      hours,
      suggestions: pairs.slice(0, 8),
      totalMatches: pairs.length,
    },
  });
});
