// client/src/components/SeatMap2D.jsx
// Sơ đồ mặt bằng 2D chính xác theo bố cục Ảnh 1 (bổ trợ cho chế độ 3D)
import { Eye, Monitor, Zap, BookOpen, ShieldCheck, DoorOpen, Archive } from 'lucide-react';

export default function SeatMap2D({
  seats = [],
  selectedSeatCode,
  matchedSeatCodes,
  onSelectSeat,
  onFocus3DSeat,
  onReceptionistClick,
}) {
  const byZone = {
    PTIT_PC: seats.filter((s) => s.zone === 'PTIT_PC'),
    PC_12: seats.filter((s) => s.zone === 'PC_12'),
    GHE_DON: seats.filter((s) => s.zone === 'GHE_DON'),
    CUA_SO: seats.filter((s) => s.zone === 'CUA_SO'),
  };

  const renderSeatChip = (seat, compact = false) => {
    const isSelected = selectedSeatCode === seat.code;
    const isMatched = !matchedSeatCodes || matchedSeatCodes.has(seat.code);

    const statusStyle = seat.isMaintenance
      ? 'bg-slate-400 hover:bg-slate-500 dark:bg-slate-600 text-white border-slate-500'
      : seat.status === 'available'
      ? 'bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-600'
      : seat.status === 'pending_payment'
      ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 border-amber-500'
      : 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700';

    return (
      <button
        key={seat.code}
        type="button"
        onClick={() => onSelectSeat(seat.code)}
        onDoubleClick={() => onFocus3DSeat?.(seat.code)}
        title={`${seat.code} • ${seat.zoneName}${seat.isMaintenance ? ' • Đang bảo trì' : seat.hasOutlet ? ' • Có ổ điện' : ''} (Nhấp đúp để xem 3D)`}
        className={`relative rounded-lg border font-bold transition cursor-pointer flex items-center justify-center ${
          compact ? 'h-7 text-[9px] px-1' : 'h-8 text-[10px] px-1.5'
        } ${statusStyle} ${isMatched ? 'opacity-100' : 'opacity-20 scale-95'} ${
          seat.isMine
            ? 'ring-2 ring-offset-1 ring-ptit dark:ring-offset-slate-900'
            : isSelected
            ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105 z-10'
            : ''
        }`}
      >
        <span>{seat.code}</span>
        {seat.isMine && (
          <span className="absolute -top-1.5 -right-1 w-2.5 h-2.5 rounded-full bg-ptit border border-white" />
        )}
      </button>
    );
  };

  // Chia PTIT PC thành 3 bàn x 8 ghế (4 trên + 4 dưới)
  const ptitTables = [0, 1, 2].map((tIdx) => ({
    top: byZone.PTIT_PC.slice(tIdx * 8, tIdx * 8 + 4),
    bottom: byZone.PTIT_PC.slice(tIdx * 8 + 4, tIdx * 8 + 8),
  }));

  // Chia Khu PC 12 máy thành 6 cặp
  const pcPairs = [0, 1, 2, 3, 4, 5].map((idx) => byZone.PC_12.slice(idx * 2, idx * 2 + 2));

  return (
    <div className="w-full overflow-x-auto rounded-2xl border-4 border-slate-800 dark:border-slate-700 bg-[#faf6ee] dark:bg-slate-950 p-4 shadow-inner">
      <div className="min-w-[980px] space-y-3.5">
        {/* BAND 1 (TOP): PTIT PC | KHU BÀN ĐÔI + 6 KỆ SÁCH RỘNG (2 CỘT x 3 HÀNG) | TRUNG TÂM THÔNG TIN (MỞ RỘNG) */}
        <div className="grid grid-cols-12 gap-3 items-stretch">
          {/* PTIT PC (24 ghế) */}
          <div className="col-span-3 rounded-2xl bg-sky-100/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 p-2.5 space-y-2">
            <div className="text-center text-[11px] font-extrabold text-sky-900 dark:text-sky-200">
              PTIT PC (24 GHẾ • CÓ PC)
            </div>
            <div className="space-y-2.5">
              {ptitTables.map((tb, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="grid grid-cols-4 gap-1">{tb.top.map((s) => renderSeatChip(s, true))}</div>
                  <div className="h-3 rounded bg-amber-300/90 dark:bg-amber-700/70 border border-amber-500/40 text-[8px] font-bold text-amber-950 dark:text-amber-100 flex items-center justify-center">
                    BÀN {idx + 1}
                  </div>
                  <div className="grid grid-cols-4 gap-1">{tb.bottom.map((s) => renderSeatChip(s, true))}</div>
                </div>
              ))}
            </div>
          </div>

          {/* CENTER TOP: KHU BÀN ĐÔI 12 CHỖ + 6 KỆ SÁCH RỘNG (2 CỘT x 3 HÀNG) */}
          <div className="col-span-6 flex flex-col justify-between gap-3">
            {/* KHU BÀN ĐÔI 12 CHỖ */}
            <div className="rounded-2xl bg-indigo-100/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 p-2.5 space-y-2">
              <div className="text-center text-[11px] font-extrabold text-indigo-900 dark:text-indigo-200 flex items-center justify-center gap-1.5">
                <Monitor className="w-3.5 h-3.5" />
                KHU BÀN ĐÔI • 12 CHỖ (6 CẶP ĐỐI NHAU • Ổ ĐIỆN)
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {pcPairs.map((pair, idx) => (
                  <div
                    key={idx}
                    className="p-1 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-between gap-0.5 overflow-hidden"
                  >
                    <div className="min-w-0 flex-1">{pair[0] && renderSeatChip(pair[0], true)}</div>
                    <div className="w-1 h-7 rounded bg-slate-700 dark:bg-slate-400 shrink-0" title="Vách ngăn kín không xuyên thấu" />
                    <div className="min-w-0 flex-1">{pair[1] && renderSeatChip(pair[1], true)}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* 6 KỆ SÁCH RỘNG NẰM NGANG (2 cột x 3 hàng, lối đi dọc ở giữa) */}
            <div className="grid grid-cols-[1fr_44px_1fr] gap-2 items-stretch px-1 py-1">
              {/* Cột Trái (3 kệ) */}
              <div className="space-y-2.5">
                {[1, 3, 5].map((num) => (
                  <div
                    key={`bs-${num}`}
                    className="h-8 rounded-lg bg-amber-200/90 dark:bg-amber-900/50 border-2 border-amber-500/60 flex items-center justify-center gap-1.5 text-[10px] font-extrabold text-amber-900 dark:text-amber-200 shadow-sm"
                  >
                    <BookOpen className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    <span>KỆ SÁCH #{num}</span>
                  </div>
                ))}
              </div>

              {/* Lối đi dọc giữa 2 cột kệ sách */}
              <div className="rounded-lg border border-dashed border-amber-400/70 dark:border-amber-700/60 bg-amber-50/50 dark:bg-slate-900/40 flex items-center justify-center select-none">
                <span className="text-[8px] font-extrabold tracking-widest text-amber-800/80 dark:text-amber-300/80 [writing-mode:vertical-rl]">
                  LỐI ĐI
                </span>
              </div>

              {/* Cột Phải (3 kệ) */}
              <div className="space-y-2.5">
                {[2, 4, 6].map((num) => (
                  <div
                    key={`bs-${num}`}
                    className="h-8 rounded-lg bg-amber-200/90 dark:bg-amber-900/50 border-2 border-amber-500/60 flex items-center justify-center gap-1.5 text-[10px] font-extrabold text-amber-900 dark:text-amber-200 shadow-sm"
                  >
                    <BookOpen className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    <span>KỆ SÁCH #{num}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* TRUNG TÂM THÔNG TIN (Mở rộng cân đối góc trên phải, gọn đẹp không có ô chữ vàng) */}
          <div className="col-span-3 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70 border-2 border-slate-300 dark:border-slate-700 p-3.5 flex flex-col items-center justify-center text-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-slate-700 text-white text-[10px] font-bold">NV1</span>
              <span className="px-2 py-0.5 rounded bg-slate-700 text-white text-[10px] font-bold">NV2</span>
            </div>
            <ShieldCheck className="w-7 h-7 text-slate-600 dark:text-slate-300" />
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 leading-tight tracking-wide">
              TRUNG TÂM THÔNG TIN
            </div>
            <span className="text-[9px] text-slate-500 dark:text-slate-400">
              2 ghế nhân viên • Hướng về Receptionist
            </span>
          </div>
        </div>

        {/* BAND 2 (MIDDLE): KHU GHẾ ĐƠN (96 GHẾ) | 1 KHỐI TỦ ĐỒ LIỀN MẠCH (16 NGĂN) DỌC TƯỜNG PHẢI */}
        <div className="grid grid-cols-12 gap-3 items-stretch">
          {/* KHU GHẾ ĐƠN (96 GHẾ: 3 dãy bàn đôi tách 2 cụm Trái - Phải, lối đi dọc chính giữa) */}
          <div className="col-span-10 rounded-2xl bg-emerald-100/75 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-emerald-900 dark:text-emerald-200">
              <span>KHU GHẾ ĐƠN (96 GHẾ • 3 DÃY BÀN ĐÔI TÁCH TRÁI – PHẢI • LỐI ĐI GIỮA)</span>
              <span className="text-[10px] font-semibold opacity-80 flex items-center gap-1">
                <Zap className="w-3 h-3" /> Nhấp đúp ghế để ngồi thử 3D
              </span>
            </div>

            <div className="grid grid-cols-[1fr_64px_1fr] gap-2.5 items-stretch">
              {/* CỤM BÊN TRÁI (3 dãy x 16 ghế = 48 ghế) */}
              <div className="space-y-3.5">
                {[0, 1, 2].map((bankIdx) => {
                  const topRowNum = bankIdx * 2 + 1;
                  const botRowNum = bankIdx * 2 + 2;
                  const topLeft = byZone.GHE_DON.filter((s) => s.row === topRowNum && s.col <= 8);
                  const botLeft = byZone.GHE_DON.filter((s) => s.row === botRowNum && s.col <= 8);
                  return (
                    <div key={`left-bank-${bankIdx}`} className="space-y-1">
                      <div className="grid grid-cols-8 gap-1">
                        {topLeft.map((s) => renderSeatChip(s, true))}
                      </div>
                      <div
                        className="h-4 rounded-full bg-amber-400/85 dark:bg-amber-700/80 border border-amber-600/40 text-[9px] font-extrabold text-amber-950 dark:text-amber-100 flex items-center justify-center tracking-wide"
                        title={`Dãy bàn #${bankIdx + 1} • Cụm Trái (16 ghế)`}
                      >
                        DÃY BÀN #{bankIdx + 1} • TRÁI (16)
                      </div>
                      <div className="grid grid-cols-8 gap-1">
                        {botLeft.map((s) => renderSeatChip(s, true))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* LỐI ĐI DỌC Ở CHÍNH GIỮA */}
              <div className="rounded-xl border-2 border-dashed border-emerald-400/80 dark:border-emerald-700/70 bg-white/55 dark:bg-slate-900/45 flex flex-col items-center justify-around py-2 select-none">
                <span className="text-[9px] font-extrabold tracking-widest text-emerald-800 dark:text-emerald-300 uppercase">
                  LỐI ĐI
                </span>
                <div className="h-16 w-0.5 bg-emerald-400/60 dark:bg-emerald-700/60 rounded-full" />
                <span className="text-[9px] font-extrabold tracking-widest text-emerald-800 dark:text-emerald-300 uppercase">
                  GIỮA
                </span>
                <div className="h-16 w-0.5 bg-emerald-400/60 dark:bg-emerald-700/60 rounded-full" />
                <span className="text-[9px] font-extrabold tracking-widest text-emerald-800 dark:text-emerald-300 uppercase">
                  LỐI ĐI
                </span>
              </div>

              {/* CỤM BÊN PHẢI (3 dãy x 16 ghế = 48 ghế) */}
              <div className="space-y-3.5">
                {[0, 1, 2].map((bankIdx) => {
                  const topRowNum = bankIdx * 2 + 1;
                  const botRowNum = bankIdx * 2 + 2;
                  const topRight = byZone.GHE_DON.filter((s) => s.row === topRowNum && s.col > 8);
                  const botRight = byZone.GHE_DON.filter((s) => s.row === botRowNum && s.col > 8);
                  return (
                    <div key={`right-bank-${bankIdx}`} className="space-y-1">
                      <div className="grid grid-cols-8 gap-1">
                        {topRight.map((s) => renderSeatChip(s, true))}
                      </div>
                      <div
                        className="h-4 rounded-full bg-amber-400/85 dark:bg-amber-700/80 border border-amber-600/40 text-[9px] font-extrabold text-amber-950 dark:text-amber-100 flex items-center justify-center tracking-wide"
                        title={`Dãy bàn #${bankIdx + 1} • Cụm Phải (16 ghế)`}
                      >
                        DÃY BÀN #{bankIdx + 1} • PHẢI (16)
                      </div>
                      <div className="grid grid-cols-8 gap-1">
                        {botRight.map((s) => renderSeatChip(s, true))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 1 KHỐI TỦ ĐỒ LIỀN MẠCH DUY NHẤT (16 NGĂN #01–#16) DỌC TƯỜNG BÊN PHẢI */}
          <div className="col-span-2 flex justify-end">
            <div className="w-24 rounded-2xl bg-slate-200/90 dark:bg-slate-800 border-2 border-slate-400/80 dark:border-slate-600 p-2.5 flex flex-col items-center justify-center text-center gap-2 shadow-sm">
              <Archive className="w-6 h-6 text-slate-700 dark:text-slate-200" />
              <div className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 leading-tight">
                TỦ ĐỒ
              </div>
              <div className="px-2 py-0.5 rounded-full bg-slate-700 text-white text-[9px] font-bold">
                16 NGĂN
              </div>
              <span className="text-[9px] text-slate-600 dark:text-slate-300 font-semibold leading-snug">
                #01 – #16
                <br />
                Liền mạch
              </span>
            </div>
          </div>
        </div>

        {/* BAND 3 (BOTTOM HORIZONTAL): KHU ĐỐI DIỆN CỬA SỔ (16 GHẾ) -> KHU RECEPTIONIST -> CỬA RA VÀO */}
        <div className="grid grid-cols-[15fr_5fr_4fr] gap-3 items-stretch">
          {/* KHU ĐỐI DIỆN CỬA SỔ (16 GHẾ) */}
          <div className="rounded-2xl bg-purple-100/80 dark:bg-purple-950/35 border border-purple-200 dark:border-purple-800/60 p-2.5 flex flex-col justify-between gap-1.5">
            <div className="text-center text-[11px] font-extrabold text-purple-900 dark:text-purple-200">
              KHU ĐỐI DIỆN CỬA SỔ (16 GHẾ)
            </div>
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
            >
              {byZone.CUA_SO.map((s) => renderSeatChip(s, true))}
            </div>
            <div className="h-3 rounded-full bg-sky-300/80 dark:bg-sky-700/70 border border-sky-400 text-[9px] font-extrabold text-sky-950 dark:text-sky-100 flex items-center justify-center tracking-widest">
              CỬA SỔ KÍNH TOÀN CẢNH
            </div>
          </div>

          {/* KHU RECEPTIONIST (Nằm ngay sát bên phải Khu ghế cửa sổ) */}
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border-2 border-ptit/50 flex flex-col items-center justify-center text-center gap-1.5">
            <div className="text-xs font-extrabold text-ptit dark:text-red-300">
              KHU RECEPTIONIST
            </div>
            <div className="flex items-center justify-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-slate-700 text-white text-[9px] font-bold">NV1</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-700 text-white text-[9px] font-bold">NV2</span>
            </div>
            <div className="text-[9px] text-slate-600 dark:text-slate-300">
              2 ghế nhân viên (Không đặt chỗ)
            </div>
          </div>

          {/* CỬA RA VÀO (Nằm ngang hàng ngay sát bên phải Receptionist ở góc dưới bên phải) */}
          <div className="rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 p-3 flex flex-col items-center justify-center gap-1.5 font-extrabold tracking-wide shadow-sm">
            <DoorOpen className="w-6 h-6 text-rose-400 dark:text-ptit" />
            <span className="text-xs">CỬA RA VÀO</span>
            <span className="text-[9px] font-semibold opacity-75">Góc dưới bên phải</span>
          </div>
        </div>
      </div>

      {/* Selected Seat 3D Jump Hint */}
      {selectedSeatCode && (
        <div className="mt-3 pt-3 border-t border-slate-300/60 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-600 dark:text-slate-300">
            Đang chọn ghế <strong className="text-ptit">{selectedSeatCode}</strong>
          </span>
          <button
            type="button"
            onClick={() => onFocus3DSeat?.(selectedSeatCode)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-ptit hover:bg-ptit-dark text-white font-bold text-xs transition cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Mở góc nhìn 3D tại ghế {selectedSeatCode}
          </button>
        </div>
      )}
    </div>
  );
}
