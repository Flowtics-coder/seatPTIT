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

    const statusStyle =
      seat.status === 'available'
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
        title={`${seat.code} • ${seat.zoneName}${seat.hasOutlet ? ' • Có ổ điện' : ''} (Nhấp đúp để xem 3D)`}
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
      <div className="min-w-[940px] space-y-4">
        {/* TOP HALF: PTIT PC | KHU PC 12 + KỆ SÁCH | TRUNG TÂM THÔNG TIN */}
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

          {/* CENTER TOP: KHU PC 12 MÁY + 7 KỆ SÁCH */}
          <div className="col-span-7 flex flex-col justify-between gap-3">
            {/* KHU BÀN ĐÔI 12 CHỖ */}
            <div className="rounded-2xl bg-indigo-100/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 p-2.5 space-y-2">
              <div className="text-center text-[11px] font-extrabold text-indigo-900 dark:text-indigo-200 flex items-center justify-center gap-1.5">
                <Monitor className="w-3.5 h-3.5" />
                KHU BÀN ĐÔI • 12 CHỖ (6 CẶP ĐỐI NHAU • Ổ ĐIỆN)
              </div>
              <div className="grid grid-cols-6 gap-2">
                {pcPairs.map((pair, idx) => (
                  <div
                    key={idx}
                    className="p-1 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-between gap-1 overflow-hidden"
                  >
                    <div className="min-w-0 flex-1">{pair[0] && renderSeatChip(pair[0], true)}</div>
                    <div className="w-1.5 h-7 rounded bg-slate-700 dark:bg-slate-400 shrink-0" title="Vách ngăn kín không xuyên thấu" />
                    <div className="min-w-0 flex-1">{pair[1] && renderSeatChip(pair[1], true)}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* 7 KỆ SÁCH (2 + 2 + 3) */}
            <div className="grid grid-cols-11 gap-2 items-center px-2 py-2">
              {[0, 1, 'gap', 2, 3, 'gap', 4, 5, 6].map((item, idx) =>
                item === 'gap' ? (
                  <div key={`g-${idx}`} className="col-span-1" />
                ) : (
                  <div
                    key={`bs-${item}`}
                    className="col-span-1 h-24 rounded-lg bg-amber-200/90 dark:bg-amber-900/50 border-2 border-amber-500/60 flex flex-col items-center justify-center text-[9px] font-extrabold text-amber-900 dark:text-amber-200 text-center px-0.5 shadow-sm"
                  >
                    <BookOpen className="w-3.5 h-3.5 mb-1 opacity-75" />
                    KỆ SÁCH
                  </div>
                )
              )}
            </div>
          </div>

          {/* TRUNG TÂM THÔNG TIN */}
          <div className="col-span-2 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70 border-2 border-slate-300 dark:border-slate-700 p-3 flex flex-col items-center justify-center text-center gap-2">
            <ShieldCheck className="w-6 h-6 text-slate-600 dark:text-slate-300" />
            <div className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 leading-tight">
              TRUNG TÂM THÔNG TIN
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-slate-700 text-white text-[9px] font-bold">NV1</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-700 text-white text-[9px] font-bold">NV2</span>
            </div>
            <span className="text-[9px] text-slate-500 dark:text-slate-400">2 ghế nhân viên (Không đặt)</span>
          </div>
        </div>

        {/* BOTTOM HALF: KHU GHẾ ĐƠN (112) + CỬA SỔ (16) | KHU RECEPTIONIST + TỦ ĐỒ + CỬA VÀO */}
        <div className="grid grid-cols-12 gap-3 items-stretch">
          <div className="col-span-9 space-y-3">
            {/* KHU GHẾ ĐƠN (112 GHẾ: 4 dãy bàn dài liền bo tròn 4 góc + lối đi rộng mỗi 2 hàng) */}
            <div className="rounded-2xl bg-emerald-100/75 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-extrabold text-emerald-900 dark:text-emerald-200">
                <span>KHU GHẾ ĐƠN (112 GHẾ • 4 DÃY BÀN LIỀN BO TRÒN • LỐI ĐI MỖI 2 HÀNG)</span>
                <span className="text-[10px] font-semibold opacity-80 flex items-center gap-1">
                  <Zap className="w-3 h-3" /> Nhấp đúp ghế để ngồi thử 3D
                </span>
              </div>
              <div className="space-y-3.5">
                {[0, 1, 2, 3].map((bankIdx) => {
                  const topRow = byZone.GHE_DON.slice(bankIdx * 28, bankIdx * 28 + 14);
                  const botRow = byZone.GHE_DON.slice(bankIdx * 28 + 14, bankIdx * 28 + 28);
                  return (
                    <div key={bankIdx} className="space-y-1">
                      <div
                        className="grid gap-1"
                        style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
                      >
                        {topRow.map((s) => renderSeatChip(s, true))}
                      </div>
                      <div
                        className="h-3.5 rounded-full bg-amber-400/85 dark:bg-amber-700/80 border border-amber-600/40 text-[9px] font-extrabold text-amber-950 dark:text-amber-100 flex items-center justify-center tracking-wide"
                        title="Bàn dài liền bo tròn 4 góc"
                      >
                        DÃY BÀN LIỀN #{bankIdx + 1} (28 GHẾ)
                      </div>
                      <div
                        className="grid gap-1"
                        style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
                      >
                        {botRow.map((s) => renderSeatChip(s, true))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* KHU ĐỐI DIỆN CỬA SỔ (16 GHẾ) */}
            <div className="rounded-2xl bg-purple-100/80 dark:bg-purple-950/35 border border-purple-200 dark:border-purple-800/60 p-2.5 space-y-1.5">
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
          </div>

          {/* RIGHT SIDE: TỦ ĐỒ + KHU RECEPTIONIST + CỬA VÀO */}
          <div className="col-span-3 flex flex-col justify-between gap-3">
            {/* Tủ đồ */}
            <div className="flex-1 flex justify-end">
              <div className="w-16 rounded-xl bg-slate-200 dark:bg-slate-800 border-2 border-slate-400/70 dark:border-slate-600 p-2 flex flex-col items-center justify-center text-center gap-1.5">
                <Archive className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                <span className="text-[10px] font-extrabold text-slate-700 dark:text-slate-200">
                  TỦ ĐỒ
                </span>
                <span className="text-[9px] text-slate-500 dark:text-slate-400">16 ngăn</span>
              </div>
            </div>

            {/* Khu Receptionist + Cửa vào */}
            <div className="space-y-2">
              <div className="w-full p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border-2 border-ptit/50 text-center space-y-1.5">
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

              <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-extrabold tracking-wide">
                <DoorOpen className="w-4 h-4" />
                CỬA VÀO
              </div>
            </div>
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
