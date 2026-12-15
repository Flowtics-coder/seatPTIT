// server/src/seeds/seedData.js
import bcrypt from 'bcryptjs';
import { Seat } from '../models/Seat.js';
import { User } from '../models/User.js';
import { Booking } from '../models/Booking.js';
import { generateSeatCatalog } from '../data/seatLayout.js';

// Các ghế mẫu cố định để minh họa trạng thái Đỏ (đã đặt) & Vàng (đang đợi thanh toán)
// Không bao giờ tự động mở khóa để sơ đồ luôn trực quan đủ 3 màu!
const PERMANENT_DEMO_OCCUPIED = [
  'PT03',
  'PT11',
  'PT19',
  'PC02',
  'PC07',
  'GD004',
  'GD019',
  'GD038',
  'GD052',
  'GD076',
  'GD095',
  'CS04',
  'CS12',
];

const PERMANENT_DEMO_PENDING = [
  'PT07',
  'PC10',
  'GD014',
  'GD046',
  'GD083',
  'CS09',
];

export async function ensureBaseSeed({ resetAll = false } = {}) {
  if (resetAll) {
    await Promise.all([Booking.deleteMany({}), Seat.deleteMany({})]);
  }

  // 1. Luôn đồng bộ metadata & tọa độ 164 ghế theo sơ đồ 40x28m (giữ nguyên phiên thật của user)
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
          pricePerHour: item.pricePerHour,
          position: item.position,
        },
        $setOnInsert: {
          status: 'available',
          currentBookingId: null,
          occupiedByUserId: null,
          holdExpiresAt: null,
          paidAt: null,
          isDemoLocked: false,
        },
      },
      upsert: true,
    },
  }));
  await Seat.bulkWrite(bulkOps);
  const validCodes = catalog.map((c) => c.code);
  await Seat.deleteMany({ code: { $nin: validCodes } });
  console.log(`Đã đồng bộ ${catalog.length} chỗ ngồi SEATPTIT vào MongoDB.`);

  // 2. Xóa các tài khoản demo cũ (trừ tài khoản Nguyễn Ngọc Minh giữ nguyên, không show lên UI)
  const obsoleteEmails = [
    'sv02@ptit.edu.vn',
    'sv03@ptit.edu.vn',
    'receptionist@ptit.edu.vn',
    'admin@ptit.edu.vn',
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

  // Giữ lại tài khoản Nguyễn Ngọc Minh (không hiển thị trên giao diện đăng nhập) + tài khoản nội bộ minh họa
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
  ];

  for (const acc of baseAccounts) {
    const exists = await User.findOne({ email: acc.email });
    if (!exists) {
      const passwordHash = await bcrypt.hash(acc.password, 10);
      await User.create({
        fullName: acc.fullName,
        studentId: acc.studentId,
        email: acc.email,
        passwordHash,
        role: acc.role,
      });
    }
  }

  // 3. Khóa cố định một số ghế minh họa ĐỎ (occupied) và VÀNG (pending_payment) không bao giờ tự mở
  const demoHolder = await User.findOne({ email: 'demo_holder@ptit.internal' });
  if (demoHolder) {
    const farFuture = new Date('2099-12-31T16:59:59.000Z');
    const demoPaidAt = new Date(Date.now() - 45 * 60 * 1000);

    for (const code of PERMANENT_DEMO_OCCUPIED) {
      await Seat.updateOne(
        { code, $or: [{ status: 'available' }, { isDemoLocked: true }] },
        {
          $set: {
            status: 'occupied',
            occupiedByUserId: demoHolder._id,
            paidAt: demoPaidAt,
            holdExpiresAt: null,
            isDemoLocked: true,
          },
        }
      );
    }

    for (const code of PERMANENT_DEMO_PENDING) {
      await Seat.updateOne(
        { code, $or: [{ status: 'available' }, { isDemoLocked: true }] },
        {
          $set: {
            status: 'pending_payment',
            occupiedByUserId: demoHolder._id,
            paidAt: null,
            holdExpiresAt: farFuture,
            isDemoLocked: true,
          },
        }
      );
    }
  }
}
