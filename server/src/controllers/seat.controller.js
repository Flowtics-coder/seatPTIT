// server/src/controllers/seat.controller.js
import { Seat } from '../models/Seat.js';
import { Reservation } from '../models/Reservation.js';
import { ROOM_DIMENSIONS, ZONES_META, LANDMARKS } from '../data/seatLayout.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { expireOverdueBookings, getLibraryConfig } from '../services/booking.service.js';

export const listSeats = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const [seatDocs, upcomingResDocs, cfg] = await Promise.all([
    Seat.find({}).sort({ zone: 1, row: 1, col: 1, code: 1 }).lean(),
    Reservation.find({
      status: 'confirmed',
      endAt: { $gt: now },
    })
      .sort({ startAt: 1 })
      .lean(),
    getLibraryConfig(),
  ]);

  const userIdStr = String(req.user.id);

  // Gom lịch đặt trước theo seatCode
  const resBySeat = new Map();
  for (const r of upcomingResDocs) {
    if (!resBySeat.has(r.seatCode)) resBySeat.set(r.seatCode, []);
    resBySeat.get(r.seatCode).push({
      id: String(r._id),
      startTime: r.startTime,
      endTime: r.endTime,
      startAt: r.startAt,
      endAt: r.endAt,
      isMine: String(r.userId) === userIdStr,
    });
  }

  const stats = {
    total: seatDocs.length,
    available: 0,
    pending_payment: 0,
    occupied: 0,
    away: 0,
    maintenance: 0,
    byZone: {},
  };

  Object.keys(ZONES_META).forEach((zoneKey) => {
    stats.byZone[zoneKey] = {
      total: 0,
      available: 0,
      pending_payment: 0,
      occupied: 0,
      away: 0,
      maintenance: 0,
    };
  });

  const seats = seatDocs.map((s) => {
    const isMaint = Boolean(s.isMaintenance);
    if (isMaint) {
      stats.maintenance += 1;
    } else {
      stats[s.status] = (stats[s.status] || 0) + 1;
    }
    if (stats.byZone[s.zone]) {
      stats.byZone[s.zone].total += 1;
      if (isMaint) {
        stats.byZone[s.zone].maintenance += 1;
      } else {
        stats.byZone[s.zone][s.status] = (stats.byZone[s.zone][s.status] || 0) + 1;
      }
    }

    const isMine = Boolean(s.occupiedByUserId && String(s.occupiedByUserId) === userIdStr);
    const holdRemainingSeconds =
      s.status === 'pending_payment' && s.holdExpiresAt
        ? Math.max(0, Math.ceil((new Date(s.holdExpiresAt).getTime() - now.getTime()) / 1000))
        : 0;
    const awayRemainingSeconds =
      s.status === 'away' && s.awayExpiresAt
        ? Math.max(0, Math.ceil((new Date(s.awayExpiresAt).getTime() - now.getTime()) / 1000))
        : 0;

    return {
      id: String(s._id),
      code: s.code,
      zone: s.zone,
      zoneName: s.zoneName,
      row: s.row,
      col: s.col,
      tableGroup: s.tableGroup,
      hasPC: s.hasPC,
      hasOutlet: s.hasOutlet,
      nearWindow: s.nearWindow,
      quietLevel: s.quietLevel,
      pricePerHour: s.pricePerHour,
      position: s.position,
      status: s.status,
      isMaintenance: isMaint,
      isMine,
      holdExpiresAt: s.holdExpiresAt,
      holdRemainingSeconds,
      paidAt: s.paidAt,
      plannedEndAt: s.plannedEndAt || null,
      awayStartedAt: s.awayStartedAt || null,
      awayExpiresAt: s.awayExpiresAt || null,
      awayRemainingSeconds,
      studyBuddyEnabled: Boolean(s.studyBuddyEnabled),
      studyBuddyCourse: s.studyBuddyCourse || '',
      studyBuddyUserName: s.studyBuddyUserName || '',
      upcomingReservations: resBySeat.get(s.code) || [],
    };
  });

  res.json({
    data: {
      seats,
      stats,
      zones: ZONES_META,
      landmarks: LANDMARKS,
      room: ROOM_DIMENSIONS,
      config: {
        mode: cfg.mode,
        holdDurationMinutes: cfg.holdDurationMinutes,
        awayMaxMinutes: cfg.awayMaxMinutes,
        defaultSessionHours: cfg.defaultSessionHours,
      },
      serverTime: now.toISOString(),
    },
  });
});

export const getSeatByCode = asyncHandler(async (req, res) => {
  const now = new Date();
  await expireOverdueBookings(now);

  const code = String(req.params.code || '').trim().toUpperCase();
  const seat = await Seat.findOne({ code }).lean();
  if (!seat) {
    throw new HttpError(404, 'SEAT_NOT_FOUND', `Không tìm thấy ghế ${code}`);
  }

  const upcomingReservations = await Reservation.find({
    seatCode: code,
    status: 'confirmed',
    endAt: { $gt: now },
  })
    .sort({ startAt: 1 })
    .lean();

  res.json({
    data: {
      id: String(seat._id),
      ...seat,
      isMine: Boolean(seat.occupiedByUserId && String(seat.occupiedByUserId) === String(req.user.id)),
      upcomingReservations,
      serverTime: now.toISOString(),
    },
  });
});
