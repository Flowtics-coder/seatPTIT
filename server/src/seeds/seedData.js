// server/src/seeds/seedData.js
import bcrypt from 'bcryptjs';
import { Seat } from '../models/Seat.js';
import { User } from '../models/User.js';
import { Booking } from '../models/Booking.js';
import { generateSeatCatalog } from '../data/seatLayout.js';

export async function ensureBaseSeed({ resetAll = false } = {}) {
  if (resetAll) {
    await Promise.all([Booking.deleteMany({}), Seat.deleteMany({})]);
  }

  // 1. Luôn đồng bộ metadata & tọa độ 148 ghế theo sơ đồ 40x28m (giữ nguyên phiên thật của user)
  const catalog = generateSeatCatalog();
  const bulkOps = catalog.map((item) => ({
    updateOne: {
      filter: { code: item.code },
      update: {
        $set: {
          zone: item.zone,
          zoneName: item.zoneName,
          row: item.row,
          col: item.col,
          tableGroup: item.tableGroup,
          hasPC: item.hasPC,
          hasOutlet: item.hasOutlet,
          nearWindow: item.nearWindow,
          quietLevel: item.quietLevel,
          position: item.position,
        },
        $setOnInsert: {
          pricePerHour: item.pricePerHour,
          status: 'available',
          currentBookingId: null,
          occupiedByUserId: null,
          holdExpiresAt: null,
          paidAt: null,
          isDemoLocked: false,
          isMaintenance: false,
        },
      },
      upsert: true,
    },
  }));
  await Seat.bulkWrite(bulkOps);
  // Đồng bộ đơn giá mặc định cũ (10k/12k/15k) về chuẩn 5.000đ/giờ cho toàn bộ 148 ghế
  await Seat.updateMany(
    { pricePerHour: { $in: [10000, 12000, 15000] } },
    { $set: { pricePerHour: 5000 } }
  );
  const validCodes = catalog.map((c) => c.code);
  const obsoleteSeats = await Seat.find({ code: { $nin: validCodes } }).select('_id code').lean();
  if (obsoleteSeats.length > 0) {
    const obsoleteSeatCodes = obsoleteSeats.map((s) => s.code);
    await Booking.deleteMany({ seatCode: { $in: obsoleteSeatCodes } });
    const delRes = await Seat.deleteMany({ code: { $in: obsoleteSeatCodes } });
    console.log(`Đã xóa ${delRes.deletedCount} ghế thừa khỏi MongoDB: ${obsoleteSeatCodes.join(', ')}`);
  }
  console.log(`Đã đồng bộ ${catalog.length} chỗ ngồi SEATPTIT vào MongoDB.`);

  // 2. Xóa các tài khoản demo sinh viên cũ (giữ lại receptionist@ptit.edu.vn & admin@ptit.edu.vn)
  const obsoleteEmails = [
    'sv02@ptit.edu.vn',
    'sv03@ptit.edu.vn',
  ];
  const obsoleteUsers = await User.find({ email: { $in: obsoleteEmails } }).select('_id');
  if (obsoleteUsers.length > 0) {
    const obsIds = obsoleteUsers.map((u) => u._id);
    await Booking.deleteMany({ userId: { $in: obsIds } });
    await Seat.updateMany(
      { occupiedByUserId: { $in: obsIds } },
      {
        $set: {
          status: 'available',
          currentBookingId: null,
          occupiedByUserId: null,
          holdExpiresAt: null,
          paidAt: null,
          isDemoLocked: false,
        },
      }
    );
    await User.deleteMany({ _id: { $in: obsIds } });
  }

  // Tài khoản cơ sở + tài khoản test Receptionist & Admin (chỉ tạo nếu chưa có trong DB)
  const baseAccounts = [
    {
      fullName: 'Nguyễn Ngọc Minh',
      studentId: 'B25DCCC141',
      email: 'sv01@ptit.edu.vn',
      password: 'Password123!',
      role: 'student',
    },
    {
      fullName: 'Sinh viên Thư viện (Minh họa)',
      studentId: 'DEMO_LOCK',
      email: 'demo_holder@ptit.internal',
      password: 'LockedDemoPassword#2026!',
      role: 'student',
    },
    {
      fullName: 'Nhân viên Lễ tân Thư viện',
      studentId: 'STAFF01',
      email: 'receptionist@ptit.edu.vn',
      password: '123456',
      role: 'receptionist',
    },
    {
      fullName: 'Quản trị viên SeatPTIT',
      studentId: 'ADMIN01',
      email: 'admin@ptit.edu.vn',
      password: '123456',
      role: 'admin',
    },
  ];

  for (const acc of baseAccounts) {
    const exists = await User.findOne({
      $or: [{ email: acc.email }, { studentId: acc.studentId }],
    });
    if (!exists) {
      const passwordHash = await bcrypt.hash(acc.password, 10);
      await User.create({
        fullName: acc.fullName,
        studentId: acc.studentId,
        email: acc.email,
        passwordHash,
        role: acc.role,
      });
      console.log(`Đã tạo tài khoản mẫu: ${acc.email} (${acc.studentId} • ${acc.role})`);
    }
  }

  // 3. Mở khóa toàn bộ 19 ghế demo (isDemoLocked: true -> false) để người dùng đặt thử đủ 148 ghế
  const demoHolder = await User.findOne({ email: 'demo_holder@ptit.internal' }).select('_id');
  const unlockFilter = demoHolder
    ? { $or: [{ isDemoLocked: true }, { occupiedByUserId: demoHolder._id }] }
    : { isDemoLocked: true };

  const unlockRes = await Seat.updateMany(unlockFilter, {
    $set: {
      status: 'available',
      currentBookingId: null,
      occupiedByUserId: null,
      holdExpiresAt: null,
      paidAt: null,
      isDemoLocked: false,
    },
  });
  if (unlockRes.modifiedCount > 0) {
    console.log(`Đã mở khóa ${unlockRes.modifiedCount} ghế demo về trạng thái trống (isDemoLocked: false).`);
  }
}
