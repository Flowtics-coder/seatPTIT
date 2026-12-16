// server/src/controllers/admin.controller.js
import { Seat } from '../models/Seat.js';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { Reservation } from '../models/Reservation.js';
import { SeatReport } from '../models/SeatReport.js';
import { Waitlist } from '../models/Waitlist.js';
import { Locker } from '../models/Locker.js';
import { ZONES_META } from '../data/seatLayout.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { expireOverdueBookings, getLibraryConfig } from '../services/booking.service.js';
import { emitSeatsUpdated } from '../config/socket.js';

const VALID_ROLES = ['student', 'receptionist', 'admin'];
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function getVietnamStartOfDay(now = new Date()) {
  return new Date(new Date(now.getTime() + VN_OFFSET_MS).setUTCHours(0, 0, 0, 0) - VN_OFFSET_MS);
}

function getVietnamHour(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return 0;
  return new Date(d.getTime() + VN_OFFSET_MS).getUTCHours();
}

export const getAdminOverview = asyncHandler(async (_req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const vnStartOfToday = getVietnamStartOfDay(now);

  const [seatDocs, bookingDocs, totalUsers, reservationDocs, reportDocs, waitlistCount, occupiedLockers, cfg] =
    await Promise.all([
      Seat.find({}).lean(),
      Booking.find({})
        .select('status totalFee holdStartedAt createdAt checkedOutAt seatZone durationSeconds isOverstay endReason awayCount')
        .lean(),
      User.countDocuments({ email: { $ne: 'demo_holder@ptit.internal' } }),
      Reservation.find({}).select('status startAt').lean(),
      SeatReport.find({}).select('status').lean(),
      Waitlist.countDocuments({ status: 'waiting' }),
      Locker.countDocuments({ status: 'occupied' }),
      getLibraryConfig(),
    ]);

  // 1. Thống kê ghế & tỷ lệ lấp đầy theo 4 khu vực
  const zoneMap = {};
  Object.values(ZONES_META).forEach((meta) => {
    zoneMap[meta.code] = {
      code: meta.code,
      name: meta.name,
      shortName: meta.shortName,
      defaultPricePerHour: meta.pricePerHour,
      pricePerHour: meta.pricePerHour,
      total: 0,
      available: 0,
      pending: 0,
      occupied: 0,
      away: 0,
      maintenance: 0,
      occupancyRate: 0,
      _priceSum: 0,
    };
  });

  let availableSeats = 0;
  let pendingSeats = 0;
  let occupiedSeats = 0;
  let awaySeats = 0;
  let maintenanceSeats = 0;

  for (const s of seatDocs) {
    const z = zoneMap[s.zone];
    if (z) {
      z.total += 1;
      z._priceSum += Number(s.pricePerHour) || 0;
    }

    if (s.isMaintenance) {
      maintenanceSeats += 1;
      if (z) z.maintenance += 1;
    } else if (s.status === 'occupied') {
      occupiedSeats += 1;
      if (z) z.occupied += 1;
    } else if (s.status === 'away') {
      awaySeats += 1;
      if (z) z.away += 1;
    } else if (s.status === 'pending_payment') {
      pendingSeats += 1;
      if (z) z.pending += 1;
    } else {
      availableSeats += 1;
      if (z) z.available += 1;
    }
  }

  const zones = Object.values(zoneMap).map((z) => {
    const usable = Math.max(1, z.total - z.maintenance);
    const inUse = z.occupied + z.away + z.pending;
    return {
      code: z.code,
      name: z.name,
      shortName: z.shortName,
      pricePerHour: z.total > 0 ? Math.round(z._priceSum / z.total) : z.defaultPricePerHour,
      total: z.total,
      available: z.available,
      pending: z.pending,
      occupied: z.occupied,
      away: z.away,
      maintenance: z.maintenance,
      occupancyRate: Number(((inUse / usable) * 100).toFixed(1)),
    };
  });

  // 2. Thống kê tổng lượt đặt, doanh thu, khung giờ & phân tích hành vi (No-show / Overstay)
  let bookingsToday = 0;
  let completedBookings = 0;
  let activeBookings = 0;
  let pendingBookings = 0;
  let totalRevenue = 0;
  let revenueToday = 0;

  let expiredHoldNoShows = 0;
  let overstayCount = 0;
  let awayTimeoutCount = 0;
  let lowEfficiencyCount = 0;
  let totalCompletedSec = 0;

  const hourlyStats = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    todayCount: 0,
    totalCount: 0,
  }));

  for (const b of bookingDocs) {
    const refTime = b.holdStartedAt || b.createdAt;
    const refMs = refTime ? new Date(refTime).getTime() : 0;
    const isToday = refMs >= vnStartOfToday.getTime();

    if (isToday) bookingsToday += 1;
    if (b.status === 'active') activeBookings += 1;
    if (b.status === 'pending_payment') pendingBookings += 1;
    if (b.status === 'expired' || b.status === 'cancelled') expiredHoldNoShows += 1;
    if (b.isOverstay) overstayCount += 1;
    if (b.endReason === 'away_timeout') awayTimeoutCount += 1;

    if (b.status === 'completed') {
      completedBookings += 1;
      const dur = Number(b.durationSeconds) || 0;
      totalCompletedSec += dur;
      if (dur > 3 * 3600 || b.isOverstay || b.endReason === 'away_timeout') {
        lowEfficiencyCount += 1;
      }
      const fee = Number(b.totalFee) || 0;
      totalRevenue += fee;
      const checkoutMs = b.checkedOutAt ? new Date(b.checkedOutAt).getTime() : refMs;
      if (checkoutMs >= vnStartOfToday.getTime()) {
        revenueToday += fee;
      }
    }

    if (refTime) {
      const hr = getVietnamHour(refTime);
      if (hourlyStats[hr]) {
        hourlyStats[hr].totalCount += 1;
        if (isToday) hourlyStats[hr].todayCount += 1;
      }
    }
  }

  const resNoShowCount = reservationDocs.filter((r) => r.status === 'no_show').length;
  const totalNoShowCount = expiredHoldNoShows + resNoShowCount;
  const noShowBase = Math.max(1, bookingDocs.length + reservationDocs.length);
  const noShowRate = Number(((totalNoShowCount / noShowBase) * 100).toFixed(1));

  const paidBase = Math.max(1, completedBookings + activeBookings);
  const overstayRate = Number(((overstayCount / paidBase) * 100).toFixed(1));
  const avgSessionMinutes = completedBookings > 0 ? Math.round(totalCompletedSec / completedBookings / 60) : 0;

  const usableTotal = Math.max(1, seatDocs.length - maintenanceSeats);
  const overallOccupancyRate = Number(
    (((occupiedSeats + awaySeats + pendingSeats) / usableTotal) * 100).toFixed(1)
  );

  res.json({
    data: {
      kpis: {
        bookingsToday,
        totalBookings: bookingDocs.length,
        completedBookings,
        activeBookings,
        pendingBookings,
        revenueToday,
        totalRevenue,
        totalSeats: seatDocs.length,
        availableSeats,
        pendingSeats,
        occupiedSeats: occupiedSeats + awaySeats,
        awaySeats,
        maintenanceSeats,
        occupancyRate: overallOccupancyRate,
        totalUsers,
        occupiedLockers,
        waitlistCount,
      },
      behaviorMetrics: {
        noShowCount: totalNoShowCount,
        expiredHoldNoShows,
        reservationNoShows: resNoShowCount,
        noShowRate,
        overstayCount,
        overstayRate,
        awayTimeoutCount,
        lowEfficiencyCount,
        avgSessionMinutes,
        reportCount: reportDocs.length,
        pendingReportCount: reportDocs.filter((r) => r.status === 'pending').length,
        scheduledCount: reservationDocs.length,
        waitlistCount,
      },
      libraryConfig: {
        mode: cfg.mode,
        holdDurationMinutes: cfg.holdDurationMinutes,
        awayMaxMinutes: cfg.awayMaxMinutes,
        defaultSessionHours: cfg.defaultSessionHours,
        reservationGraceMinutes: cfg.reservationGraceMinutes,
        updatedByName: cfg.updatedByName,
      },
      zones,
      hourlyStats,
      serverTime: now.toISOString(),
    },
  });
});

export const updateLibraryConfig = asyncHandler(async (req, res) => {
  const staff = await User.findById(req.user.id).lean();
  const cfg = await getLibraryConfig();

  const { mode, holdDurationMinutes, awayMaxMinutes, defaultSessionHours, applyModePreset } = req.body || {};

  if (mode && ['normal', 'exam'].includes(mode)) {
    cfg.mode = mode;
    if (applyModePreset) {
      if (mode === 'exam') {
        cfg.holdDurationMinutes = 3;
        cfg.awayMaxMinutes = 15;
        cfg.defaultSessionHours = 3;
      } else {
        cfg.holdDurationMinutes = 5;
        cfg.awayMaxMinutes = 20;
        cfg.defaultSessionHours = 2;
      }
    }
  }

  if (holdDurationMinutes !== undefined) {
    const val = Number(holdDurationMinutes);
    if (!Number.isFinite(val) || val < 1 || val > 30) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Thời gian giữ chỗ phải từ 1 đến 30 phút');
    }
    cfg.holdDurationMinutes = Math.round(val);
  }

  if (awayMaxMinutes !== undefined) {
    const val = Number(awayMaxMinutes);
    if (!Number.isFinite(val) || val < 5 || val > 60) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Thời gian tạm nghỉ tối đa từ 5 đến 60 phút');
    }
    cfg.awayMaxMinutes = Math.round(val);
  }

  if (defaultSessionHours !== undefined) {
    const val = Number(defaultSessionHours);
    if (!Number.isFinite(val) || val < 1 || val > 8) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Thời lượng mặc định từ 1 đến 8 giờ');
    }
    cfg.defaultSessionHours = Math.round(val);
  }

  cfg.updatedByName = staff ? `${staff.fullName} (${staff.studentId})` : 'Admin';
  await cfg.save();
  emitSeatsUpdated({ reason: 'config_updated', mode: cfg.mode });

  res.json({
    data: {
      libraryConfig: {
        mode: cfg.mode,
        holdDurationMinutes: cfg.holdDurationMinutes,
        awayMaxMinutes: cfg.awayMaxMinutes,
        defaultSessionHours: cfg.defaultSessionHours,
        reservationGraceMinutes: cfg.reservationGraceMinutes,
        updatedByName: cfg.updatedByName,
      },
      message: `Đã cập nhật cấu hình chế độ "${cfg.mode === 'exam' ? 'Mùa thi Cao điểm' : 'Ngày thường'}" (Giữ chỗ ${cfg.holdDurationMinutes}p • Tạm nghỉ ${cfg.awayMaxMinutes}p).`,
    },
  });
});

export const updateSeatAdmin = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const rawCode = String(req.params.code || '').trim().toUpperCase();
  const { isMaintenance, applyToZone } = req.body || {};
  const rawRate = req.body?.hourlyRate !== undefined ? req.body.hourlyRate : req.body?.pricePerHour;

  let parsedRate = undefined;
  if (rawRate !== undefined && rawRate !== null && rawRate !== '') {
    const num = Number(rawRate);
    if (!Number.isFinite(num) || num < 0 || num > 500000) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Đơn giá giờ phải từ 0 đến 500.000 VNĐ');
    }
    parsedRate = Math.round(num);
  }

  if (isMaintenance !== undefined && typeof isMaintenance !== 'boolean') {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Trạng thái bảo trì phải là true hoặc false');
  }

  if (ZONES_META[rawCode]) {
    if (parsedRate === undefined && isMaintenance === undefined) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Vui lòng cung cấp đơn giá giờ hoặc trạng thái bảo trì');
    }

    const updateSet = {};
    if (parsedRate !== undefined) updateSet.pricePerHour = parsedRate;

    if (isMaintenance !== undefined) {
      if (isMaintenance === true) {
        const busyCount = await Seat.countDocuments({
          zone: rawCode,
          status: { $in: ['pending_payment', 'occupied', 'away'] },
        });
        if (busyCount > 0) {
          throw new HttpError(
            409,
            'ZONE_SEATS_IN_USE',
            `Khu ${ZONES_META[rawCode].shortName} đang có ${busyCount} ghế đang giữ/ngồi, không thể khóa toàn khu`
          );
        }
      }
      updateSet.isMaintenance = isMaintenance;
    }

    const result = await Seat.updateMany({ zone: rawCode }, { $set: updateSet });
    emitSeatsUpdated({ reason: 'admin_zone_update', zone: rawCode });

    return res.json({
      data: {
        zone: rawCode,
        modifiedCount: result.modifiedCount,
        pricePerHour: parsedRate,
        isMaintenance,
        message: `Đã cập nhật ${result.modifiedCount} ghế thuộc khu ${ZONES_META[rawCode].shortName}.`,
      },
    });
  }

  const seat = await Seat.findOne({ code: rawCode });
  if (!seat) {
    throw new HttpError(404, 'SEAT_NOT_FOUND', `Không tìm thấy ghế ${rawCode}`);
  }

  if (isMaintenance === undefined && parsedRate === undefined) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Không có trường dữ liệu nào cần cập nhật');
  }

  if (isMaintenance === true && seat.status !== 'available') {
    throw new HttpError(
      409,
      'SEAT_IN_USE',
      `Ghế ${seat.code} đang được sử dụng hoặc chờ thanh toán, không thể bật khóa bảo trì lúc này`
    );
  }

  if (isMaintenance !== undefined) {
    seat.isMaintenance = isMaintenance;
  }

  if (parsedRate !== undefined) {
    if (applyToZone) {
      await Seat.updateMany({ zone: seat.zone }, { $set: { pricePerHour: parsedRate } });
      seat.pricePerHour = parsedRate;
    } else {
      seat.pricePerHour = parsedRate;
    }
  }

  await seat.save();
  emitSeatsUpdated({ reason: 'admin_seat_update', seatCode: seat.code, zone: seat.zone });

  return res.json({
    data: {
      seat: {
        id: String(seat._id),
        code: seat.code,
        zone: seat.zone,
        zoneName: seat.zoneName,
        status: seat.status,
        isMaintenance: Boolean(seat.isMaintenance),
        pricePerHour: seat.pricePerHour,
      },
      message: applyToZone && parsedRate !== undefined
        ? `Đã cập nhật đơn giá khu ${seat.zoneName} và trạng thái ghế ${seat.code}.`
        : isMaintenance !== undefined
        ? isMaintenance
          ? `Đã bật khóa bảo trì ghế ${seat.code}.`
          : `Đã mở lại ghế ${seat.code} (tắt bảo trì).`
        : `Đã cập nhật đơn giá ghế ${seat.code} thành ${seat.pricePerHour.toLocaleString('vi-VN')}đ/giờ.`,
    },
  });
});

export const listAdminUsers = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const roleFilter = String(req.query.role || '').trim().toLowerCase();

  const filter = { email: { $ne: 'demo_holder@ptit.internal' } };
  if (VALID_ROLES.includes(roleFilter)) {
    filter.role = roleFilter;
  }
  if (q) {
    filter.$or = [
      { fullName: { $regex: q, $options: 'i' } },
      { studentId: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
    ];
  }

  const users = await User.find(filter).sort({ createdAt: -1 });
  const roleOrder = { admin: 0, receptionist: 1, student: 2 };
  const sorted = users.sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9));

  res.json({
    data: {
      users: sorted.map((u) => u.toSafeJSON()),
      total: sorted.length,
    },
  });
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const nextRole = String(req.body?.role || '').trim().toLowerCase();
  if (!VALID_ROLES.includes(nextRole)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Vai trò chỉ chấp nhận: student, receptionist hoặc admin');
  }

  const targetUser = await User.findById(req.params.id);
  if (!targetUser) {
    throw new HttpError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản người dùng');
  }

  if (String(targetUser._id) === String(req.user.id) && nextRole !== 'admin') {
    throw new HttpError(400, 'CANNOT_DEMOTE_SELF', 'Bạn không thể tự hạ quyền Admin của chính mình');
  }

  targetUser.role = nextRole;
  await targetUser.save();

  res.json({
    data: {
      user: targetUser.toSafeJSON(),
      message: `Đã đổi vai trò của ${targetUser.fullName} (${targetUser.studentId}) sang "${nextRole}".`,
    },
  });
});
