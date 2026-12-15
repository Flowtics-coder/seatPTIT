// server/src/data/seatLayout.js
// Bố cục mở rộng thoáng đãng 40m x 28m (X: -20..+20, Z: -14..+14) chuẩn 164 chỗ ngồi SEATPTIT
// - 100% vị trí có ổ cắm điện (hasOutlet: true)
// - Duy nhất khu PTIT PC (24 ghế) có máy tính PC sẵn (hasPC: true)
// - Khu ghế đơn (112 ghế = 4 cụm bàn dài liền bo tròn 4 góc x 2 hàng đối diện x 14 ghế/hàng),
//   tất cả bàn cùng 1 hàng ngang là BÀN LIỀN, còn giữa mỗi 2 hàng ngang là lối đi rộng >= 1.55m!

export const ROOM_DIMENSIONS = {
  width: 40,
  depth: 28,
  height: 5.0,
};

export const ZONES_META = {
  PTIT_PC: {
    code: 'PTIT_PC',
    name: 'PTIT PC (24 ghế)',
    shortName: 'PTIT PC',
    description: '3 dãy bàn dài đối diện tích hợp 24 máy tính PC & ổ điện',
    color: '#bae6fd',
    pricePerHour: 15000,
    bounds: { x: -14.8, z: -8.4, width: 6.8, depth: 9.6 },
  },
  PC_12: {
    code: 'PC_12',
    name: 'Khu bàn đôi • 12 chỗ (6 cặp đối nhau)',
    shortName: 'Khu bàn đôi 12 chỗ',
    description: '6 cụm bàn học đối diện có vách ngăn kín riêng tư, đèn bàn & ổ điện',
    color: '#c7d2fe',
    pricePerHour: 12000,
    bounds: { x: 0.7, z: -11.3, width: 20.6, depth: 2.9 },
  },
  GHE_DON: {
    code: 'GHE_DON',
    name: 'Khu ghế đơn (112 ghế)',
    shortName: 'Khu ghế đơn',
    description: '4 dãy bàn dài liền bo tròn 4 góc (28 ghế/dãy), lối đi ngang rộng 1.55m giữa mỗi 2 hàng',
    color: '#dcfce7',
    pricePerHour: 10000,
    bounds: { x: -5.9, z: 3.58, width: 24.4, depth: 14.0 },
  },
  CUA_SO: {
    code: 'CUA_SO',
    name: 'Khu đối diện cửa sổ (16 ghế)',
    shortName: 'Đối diện cửa sổ',
    description: '16 vị trí hướng thẳng cửa sổ kính ngắm bầu trời & khuôn viên, có ổ điện',
    color: '#f3e8ff',
    pricePerHour: 12000,
    bounds: { x: -5.9, z: 12.6, width: 24.4, depth: 2.3 },
  },
};

// 4 dãy bàn dài liền nhau theo hàng ngang, tách nhau theo hàng dọc với lối đi rộng 1.57m!
export const SINGLE_ZONE_BANK_ZS = [-1.75, 1.8, 5.35, 8.9];
// 14 cột ghế đều nhau trên mỗi bàn dài liền (từ -16.30 tới +4.50, giãn cách 1.60m siêu rộng)
export const SINGLE_ZONE_COL_XS = Array.from({ length: 14 }, (_, i) =>
  Number((-16.3 + i * 1.6).toFixed(2))
);

export const LANDMARKS = {
  bookshelves: [
    // Nhóm 2 kệ đầu
    { id: 'BS1', x: -8.6, z: -6.5, width: 0.76, depth: 2.95 },
    { id: 'BS2', x: -6.2, z: -6.5, width: 0.76, depth: 2.95 },
    // Nhóm 2 kệ giữa
    { id: 'BS3', x: -2.8, z: -6.5, width: 0.76, depth: 2.95 },
    { id: 'BS4', x: -0.4, z: -6.5, width: 0.76, depth: 2.95 },
    // Nhóm 3 kệ phải
    { id: 'BS5', x: 3.0, z: -6.5, width: 0.76, depth: 2.95 },
    { id: 'BS6', x: 5.4, z: -6.5, width: 0.76, depth: 2.95 },
    { id: 'BS7', x: 7.8, z: -6.5, width: 0.76, depth: 2.95 },
  ],
  ptitPcTables: [
    { id: 'T1', x: -14.8, z: -11.6, width: 5.9, depth: 0.96 },
    { id: 'T2', x: -14.8, z: -8.4, width: 5.9, depth: 0.96 },
    { id: 'T3', x: -14.8, z: -5.2, width: 5.9, depth: 0.96 },
  ],
  pc12Pods: [-7.8, -4.4, -1.0, 2.4, 5.8, 9.2].map((x, idx) => ({
    id: `POD${idx + 1}`,
    x,
    z: -11.3,
    width: 1.12,
    depth: 1.56,
  })),
  singleLongTables: SINGLE_ZONE_BANK_ZS.map((z, idx) => ({
    id: `LONG-${idx + 1}`,
    x: -5.9,
    z,
    width: 23.0,
    depth: 1.04,
  })),
  infoCenter: { x: 16.5, z: -9.0, width: 4.0, depth: 5.8 },
  receptionist: { x: 10.8, z: 11.4, width: 5.2, depth: 2.5 },
  entrance: { x: 15.8, z: 14.0, width: 3.2 },
  windowWall: { x: -5.9, z: 14.0, width: 24.4 },
  lockers: { x: 19.45, z: 4.2, width: 0.64, depth: 10.0, count: 16 },
  plants: [
    { x: -18.8, z: -12.8, scale: 1.15 },
    { x: -18.8, z: 12.8, scale: 1.15 },
    { x: 16.0, z: -12.8, scale: 1.0 },
    { x: 7.0, z: 12.8, scale: 1.0 },
  ],
};

export function generateSeatCatalog() {
  const seats = [];

  // 1. PTIT PC (24 ghế): 3 bàn dài liền x 8 ghế (duy nhất khu có PC sẵn + ổ điện)
  const ptitTableZs = [-11.6, -8.4, -5.2];
  const ptitColXs = [-16.9, -15.5, -14.1, -12.7];
  let ptIdx = 1;
  ptitTableZs.forEach((tableZ, tableIdx) => {
    ptitColXs.forEach((x, colIdx) => {
      seats.push({
        code: `PT${String(ptIdx).padStart(2, '0')}`,
        zone: 'PTIT_PC',
        zoneName: ZONES_META.PTIT_PC.name,
        row: tableIdx * 2 + 1,
        col: colIdx + 1,
        tableGroup: `Bàn PTIT PC ${tableIdx + 1}`,
        hasPC: true,
        hasOutlet: true,
        nearWindow: false,
        quietLevel: 'Khu máy tính tập trung',
        pricePerHour: ZONES_META.PTIT_PC.pricePerHour,
        position: {
          x: Number(x.toFixed(2)),
          z: Number((tableZ - 0.74).toFixed(2)),
          rotationY: 0, // Nhìn vào bàn (+Z)
        },
      });
      ptIdx += 1;
    });

    ptitColXs.forEach((x, colIdx) => {
      seats.push({
        code: `PT${String(ptIdx).padStart(2, '0')}`,
        zone: 'PTIT_PC',
        zoneName: ZONES_META.PTIT_PC.name,
        row: tableIdx * 2 + 2,
        col: colIdx + 1,
        tableGroup: `Bàn PTIT PC ${tableIdx + 1}`,
        hasPC: true,
        hasOutlet: true,
        nearWindow: false,
        quietLevel: 'Khu máy tính tập trung',
        pricePerHour: ZONES_META.PTIT_PC.pricePerHour,
        position: {
          x: Number(x.toFixed(2)),
          z: Number((tableZ + 0.74).toFixed(2)),
          rotationY: Math.PI, // Nhìn vào bàn (-Z)
        },
      });
      ptIdx += 1;
    });
  });

  // 2. KHU BÀN ĐÔI 12 CHỖ (6 cặp đối nhau): PC01..PC12 (vách ngăn kín không xuyên thấu, có ổ điện)
  const podXs = [-7.8, -4.4, -1.0, 2.4, 5.8, 9.2];
  let pcIdx = 1;
  podXs.forEach((podX, podIndex) => {
    seats.push({
      code: `PC${String(pcIdx).padStart(2, '0')}`,
      zone: 'PC_12',
      zoneName: ZONES_META.PC_12.name,
      row: 1,
      col: podIndex * 2 + 1,
      tableGroup: `Cụm bàn #${podIndex + 1} (Trái)`,
      hasPC: false,
      hasOutlet: true,
      nearWindow: false,
      quietLevel: 'Bàn đôi vách kín & ổ điện',
      pricePerHour: ZONES_META.PC_12.pricePerHour,
      position: {
        x: Number((podX - 0.84).toFixed(2)),
        z: -11.3,
        rotationY: Math.PI / 2,
      },
    });
    pcIdx += 1;

    seats.push({
      code: `PC${String(pcIdx).padStart(2, '0')}`,
      zone: 'PC_12',
      zoneName: ZONES_META.PC_12.name,
      row: 1,
      col: podIndex * 2 + 2,
      tableGroup: `Cụm bàn #${podIndex + 1} (Phải)`,
      hasPC: false,
      hasOutlet: true,
      nearWindow: false,
      quietLevel: 'Bàn đôi vách kín & ổ điện',
      pricePerHour: ZONES_META.PC_12.pricePerHour,
      position: {
        x: Number((podX + 0.84).toFixed(2)),
        z: -11.3,
        rotationY: -Math.PI / 2,
      },
    });
    pcIdx += 1;
  });

  // 3. KHU GHẾ ĐƠN (112 ghế = 4 bàn dài liền bo tròn 4 góc x 2 hàng đối diện x 14 ghế/hàng)
  let gdIdx = 1;
  SINGLE_ZONE_BANK_ZS.forEach((tableZ, bankIdx) => {
    // Hàng trên của dãy bàn dài (14 ghế hướng +Z vào bàn)
    SINGLE_ZONE_COL_XS.forEach((x, colIdx) => {
      seats.push({
        code: `GD${String(gdIdx).padStart(3, '0')}`,
        zone: 'GHE_DON',
        zoneName: ZONES_META.GHE_DON.name,
        row: bankIdx * 2 + 1,
        col: colIdx + 1,
        tableGroup: `Dãy bàn ${bankIdx + 1} • Hàng ${bankIdx * 2 + 1}`,
        hasPC: false,
        hasOutlet: true,
        nearWindow: false,
        quietLevel: 'Khu tự học yên tĩnh • Bàn dài liền có ổ điện',
        pricePerHour: ZONES_META.GHE_DON.pricePerHour,
        position: {
          x,
          z: Number((tableZ - 0.77).toFixed(2)),
          rotationY: 0, // Nhìn về +Z
        },
      });
      gdIdx += 1;
    });

    // Hàng dưới của dãy bàn dài (14 ghế hướng -Z vào bàn)
    SINGLE_ZONE_COL_XS.forEach((x, colIdx) => {
      seats.push({
        code: `GD${String(gdIdx).padStart(3, '0')}`,
        zone: 'GHE_DON',
        zoneName: ZONES_META.GHE_DON.name,
        row: bankIdx * 2 + 2,
        col: colIdx + 1,
        tableGroup: `Dãy bàn ${bankIdx + 1} • Hàng ${bankIdx * 2 + 2}`,
        hasPC: false,
        hasOutlet: true,
        nearWindow: bankIdx === 3,
        quietLevel: 'Khu tự học yên tĩnh • Bàn dài liền có ổ điện',
        pricePerHour: ZONES_META.GHE_DON.pricePerHour,
        position: {
          x,
          z: Number((tableZ + 0.77).toFixed(2)),
          rotationY: Math.PI, // Nhìn về -Z
        },
      });
      gdIdx += 1;
    });
  });

  // 4. KHU ĐỐI DIỆN CỬA SỔ (16 ghế): CS01..CS16
  const winStartX = -16.5;
  const winStepX = 1.41;
  for (let i = 0; i < 16; i += 1) {
    const x = winStartX + i * winStepX;
    seats.push({
      code: `CS${String(i + 1).padStart(2, '0')}`,
      zone: 'CUA_SO',
      zoneName: ZONES_META.CUA_SO.name,
      row: 1,
      col: i + 1,
      tableGroup: 'Dãy cửa sổ kính',
      hasPC: false,
      hasOutlet: true,
      nearWindow: true,
      quietLevel: 'Yên tĩnh • Ánh sáng tự nhiên',
      pricePerHour: ZONES_META.CUA_SO.pricePerHour,
      position: {
        x: Number(x.toFixed(2)),
        z: 12.25,
        rotationY: 0, // Nhìn thẳng ra Cửa Sổ (+Z)
      },
    });
  }

  return seats;
}
