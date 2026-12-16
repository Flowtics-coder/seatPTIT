// client/src/components/SeatMap2D.jsx
// Interactive architectural 2D floorplan with GPU-accelerated pan/zoom, auto-fit,
// rich furniture illustrations, live zone occupancy pills & crisp hover tooltip.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  Monitor,
  Zap,
  BookOpen,
  ShieldCheck,
  DoorOpen,
  ZoomIn,
  ZoomOut,
  Maximize2,
  SunMedium,
  Move,
} from 'lucide-react';
import { formatVND, getStatusLabel } from '../utils/format.js';

const BOARD_W = 1140;
const BOARD_H = 790;

const BOOK_STRIPE_COLORS = [
  '#9f1239', '#1d4ed8', '#15803d', '#b45309', '#6d28d9', '#0e7490',
  '#334155', '#c2410c', '#0f766e', '#a16207', '#be123c', '#1e40af',
];

function PlantBadge({ className = '' }) {
  return (
    <div
      className={`pointer-events-none w-5 h-5 rounded-full bg-emerald-600/20 dark:bg-emerald-500/20 border border-emerald-600/40 flex items-center justify-center shadow-xs ${className}`}
      aria-hidden="true"
    >
      <div className="w-3 h-3 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-700 shadow-inner" />
    </div>
  );
}

export default function SeatMap2D({
  seats = [],
  selectedSeatCode,
  matchedSeatCodes,
  isFullscreen = false,
  onSelectSeat,
  onFocus3DSeat,
}) {
  const viewportRef = useRef(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 0.85 });
  const transformRef = useRef(transform);
  transformRef.current = transform;

  const [isPanning, setIsPanning] = useState(false);
  const [smoothAnim, setSmoothAnim] = useState(false);
  const [hoveredSeat, setHoveredSeat] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const dragStateRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false });

  const byZone = useMemo(
    () => ({
      PTIT_PC: seats.filter((s) => s.zone === 'PTIT_PC'),
      PC_12: seats.filter((s) => s.zone === 'PC_12'),
      GHE_DON: seats.filter((s) => s.zone === 'GHE_DON'),
      CUA_SO: seats.filter((s) => s.zone === 'CUA_SO'),
    }),
    [seats]
  );

  const zoneAvail = useMemo(() => {
    const countAvail = (list) => list.filter((s) => s.status === 'available' && !s.isMaintenance).length;
    return {
      PTIT_PC: countAvail(byZone.PTIT_PC),
      PC_12: countAvail(byZone.PC_12),
      GHE_DON: countAvail(byZone.GHE_DON),
      CUA_SO: countAvail(byZone.CUA_SO),
    };
  }, [byZone]);

  // Fit architectural floorplan neatly inside safe area between top hint and bottom HUD pills
  const fitToViewport = useCallback((animate = false) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (!vw || !vh) return;
    const padX = 28;
    const padTop = 48;
    const padBottom = 56;
    const availW = Math.max(200, vw - padX * 2);
    const availH = Math.max(200, vh - padTop - padBottom);
    const nextScale = Math.max(0.42, Math.min(1.45, Math.min(availW / BOARD_W, availH / BOARD_H)));
    const nextX = (vw - BOARD_W * nextScale) / 2;
    const nextY = padTop + (availH - BOARD_H * nextScale) / 2;
    if (animate) {
      setSmoothAnim(true);
      setTimeout(() => setSmoothAnim(false), 260);
    }
    setTransform({ x: nextX, y: nextY, scale: nextScale });
  }, []);

  useEffect(() => {
    fitToViewport(false);
    const vp = viewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => fitToViewport(false));
    ro.observe(vp);
    return () => ro.disconnect();
  }, [fitToViewport, isFullscreen]);

  // Smooth zoom centered on cursor or viewport center
  const zoomAt = useCallback((factor, clientX = null, clientY = null, animate = false) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const cx = clientX != null ? clientX - rect.left : rect.width / 2;
    const cy = clientY != null ? clientY - rect.top : rect.height / 2;

    if (animate) {
      setSmoothAnim(true);
      setTimeout(() => setSmoothAnim(false), 220);
    }

    setTransform((prev) => {
      const nextScale = Math.max(0.45, Math.min(2.4, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  }, []);

  // Native non-passive wheel listener for smooth zoom without page scroll
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoomAt(factor, e.clientX, e.clientY, false);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    // Allow clicking seat buttons normally; dragging anywhere pans smoothly
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: transformRef.current.x,
      origY: transformRef.current.y,
      moved: false,
    };
  };

  const handlePointerMove = (e) => {
    const vp = viewportRef.current;
    if (vp) {
      const rect = vp.getBoundingClientRect();
      setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }

    const d = dragStateRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > 4) {
      d.moved = true;
      setIsPanning(true);
      setHoveredSeat(null);
    }
    if (d.moved) {
      setSmoothAnim(false);
      setTransform((prev) => ({ ...prev, x: d.origX + dx, y: d.origY + dy }));
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
    setIsPanning(false);
  };

  // Architectural top-down chair node with directional backrest trim!
  const renderSeatNode = (seat, { compact = false, backrest = 'top' } = {}) => {
    if (!seat) return null;
    const isSelected = selectedSeatCode === seat.code;
    const isMatched = !matchedSeatCodes || matchedSeatCodes.has(seat.code);

    const statusClasses = seat.isMaintenance
      ? 'bg-gradient-to-b from-slate-400 to-slate-500 dark:from-slate-600 dark:to-slate-700 text-white border-slate-600/80'
      : seat.status === 'available'
      ? 'bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white border-emerald-700/70'
      : seat.status === 'pending_payment'
      ? 'bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-slate-950 border-amber-600/70'
      : 'bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white border-rose-800/80';

    const backTrimPos =
      backrest === 'top'
        ? 'top-0 left-1 right-1 h-[3px] rounded-b'
        : backrest === 'bottom'
        ? 'bottom-0 left-1 right-1 h-[3px] rounded-t'
        : backrest === 'left'
        ? 'left-0 top-1 bottom-1 w-[3px] rounded-r'
        : 'right-0 top-1 bottom-1 w-[3px] rounded-l';

    return (
      <button
        key={seat.code}
        type="button"
        onClick={(e) => {
          if (dragStateRef.current.moved) return;
          e.stopPropagation();
          onSelectSeat(seat.code);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onFocus3DSeat?.(seat.code);
        }}
        onMouseEnter={() => {
          if (!dragStateRef.current.moved) setHoveredSeat(seat);
        }}
        onMouseLeave={() => setHoveredSeat((cur) => (cur?.code === seat.code ? null : cur))}
        className={`group relative rounded-lg border font-extrabold tracking-tight shadow-xs transition-all duration-150 cursor-pointer flex items-center justify-center select-none hover:-translate-y-0.5 hover:shadow-md hover:z-20 active:scale-95 ${
          compact ? 'h-7 text-[9.5px] px-0.5' : 'h-8 text-[10.5px] px-1'
        } ${statusClasses} ${isMatched ? 'opacity-100' : 'opacity-20 scale-95'} ${
          seat.isMine
            ? 'ring-2 ring-offset-1 ring-ptit dark:ring-offset-slate-900 z-10'
            : isSelected
            ? 'ring-2 ring-offset-1 ring-sky-400 dark:ring-sky-300 dark:ring-offset-slate-900 scale-105 z-20 shadow-lg'
            : ''
        }`}
      >
        {/* Top-down ergonomic backrest silhouette */}
        <span
          className={`pointer-events-none absolute bg-slate-950/35 dark:bg-black/45 ${backTrimPos}`}
          aria-hidden="true"
        />
        <span className="relative z-10 drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]">{seat.code}</span>
        {seat.isMine && (
          <span className="absolute -top-1.5 -right-1 w-2.5 h-2.5 rounded-full bg-ptit border border-white shadow-xs animate-pulse" />
        )}
      </button>
    );
  };

  const ptitTables = useMemo(
    () =>
      [0, 1, 2].map((tIdx) => ({
        top: byZone.PTIT_PC.slice(tIdx * 8, tIdx * 8 + 4),
        bottom: byZone.PTIT_PC.slice(tIdx * 8 + 4, tIdx * 8 + 8),
      })),
    [byZone.PTIT_PC]
  );

  const pcPairs = useMemo(
    () => [0, 1, 2, 3, 4, 5].map((idx) => byZone.PC_12.slice(idx * 2, idx * 2 + 2)),
    [byZone.PC_12]
  );

  const renderBookshelfStrip = (num) => (
    <div
      key={`bs-${num}`}
      className="relative h-9 rounded-lg bg-gradient-to-r from-[#7c4f2b] via-[#915f37] to-[#7c4f2b] dark:from-[#4b2e19] dark:via-[#5e3a20] dark:to-[#4b2e19] border-2 border-[#4e3018] dark:border-[#362010] shadow-md flex flex-col justify-between overflow-hidden px-1.5 py-0.5"
    >
      {/* Top book-spine row */}
      <div className="flex items-center gap-[2px] opacity-85">
        {Array.from({ length: 16 }).map((_, i) => (
          <span
            key={i}
            className="h-[3px] flex-1 rounded-[1px]"
            style={{ backgroundColor: BOOK_STRIPE_COLORS[(i + num * 3) % BOOK_STRIPE_COLORS.length] }}
          />
        ))}
      </div>
      {/* Center wooden spine label */}
      <div className="flex items-center justify-center gap-1 text-[9.5px] font-extrabold text-amber-100 drop-shadow-xs leading-none">
        <BookOpen className="w-3 h-3 text-amber-200 shrink-0" />
        <span>KỆ SÁCH #{num}</span>
      </div>
      {/* Bottom book-spine row */}
      <div className="flex items-center gap-[2px] opacity-85">
        {Array.from({ length: 16 }).map((_, i) => (
          <span
            key={i}
            className="h-[3px] flex-1 rounded-[1px]"
            style={{ backgroundColor: BOOK_STRIPE_COLORS[(i * 2 + num) % BOOK_STRIPE_COLORS.length] }}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className={`relative w-full h-full min-h-[420px] overflow-hidden select-none bg-[#e9e3d7] dark:bg-[#0b1120] ${
        isFullscreen ? 'rounded-none border-0' : 'rounded-2xl border border-slate-200 dark:border-slate-800'
      } ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 1px 1px, rgba(100,116,139,0.16) 1px, transparent 0)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* GPU-accelerated transformed architectural floorplan canvas */}
      <div
        className={`origin-top-left will-change-transform ${
          smoothAnim ? 'transition-transform duration-200 ease-out' : ''
        }`}
        style={{
          width: `${BOARD_W}px`,
          height: `${BOARD_H}px`,
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
        }}
      >
        {/* Architectural Room Enclosure (40m x 28m proportional layout) */}
        <div
          className="relative w-full h-full rounded-[26px] border-[6px] border-slate-800 dark:border-slate-600 bg-[#f6f1e7] dark:bg-[#0f172a] p-4 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.35)] flex flex-col justify-between gap-3"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,136,118,0.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,136,118,0.11) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        >
          {/* Decorative architectural corner plants */}
          <PlantBadge className="absolute top-1.5 left-1.5 z-10" />
          <PlantBadge className="absolute bottom-1.5 left-1.5 z-10" />
          <PlantBadge className="absolute top-1.5 right-1.5 z-10" />

          {/* BAND 1 (TOP): PTIT PC | KHU BÀN ĐÔI + 6 KỆ SÁCH | TRUNG TÂM THÔNG TIN */}
          <div className="grid grid-cols-12 gap-3 items-stretch">
            {/* PTIT PC (24 ghế • 3 bàn liền có PC) */}
            <div className="col-span-3 rounded-2xl bg-sky-100/75 dark:bg-sky-950/45 border border-sky-300/80 dark:border-sky-800/70 p-2.5 shadow-sm flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10.5px] font-extrabold text-sky-950 dark:text-sky-100 flex items-center gap-1">
                  <Monitor className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  PTIT PC (24)
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[9px] font-extrabold">
                  {zoneAvail.PTIT_PC}/24 trống
                </span>
              </div>

              <div className="space-y-2">
                {ptitTables.map((tb, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {tb.top.map((s) => renderSeatNode(s, { compact: true, backrest: 'top' }))}
                    </div>
                    {/* Wood table surface with 4 miniature PC monitor bars */}
                    <div className="relative h-4 rounded-md bg-gradient-to-b from-[#d2a679] to-[#b88655] dark:from-[#7c5534] dark:to-[#634125] border border-[#8c5d33]/60 shadow-inner flex items-center justify-around px-2">
                      {[0, 1, 2, 3].map((m) => (
                        <span
                          key={m}
                          className="w-5 h-1.5 rounded-[2px] bg-slate-900/85 border border-sky-400/50"
                          title="Màn hình PC PTIT"
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {tb.bottom.map((s) => renderSeatNode(s, { compact: true, backrest: 'bottom' }))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* CENTER TOP: KHU BÀN ĐÔI 12 CHỖ + 6 KỆ SÁCH RỘNG */}
            <div className="col-span-6 flex flex-col justify-between gap-2.5">
              {/* KHU BÀN ĐÔI (6 cặp vách ngăn kín) */}
              <div className="rounded-2xl bg-indigo-100/75 dark:bg-indigo-950/45 border border-indigo-300/80 dark:border-indigo-800/70 p-2.5 shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-extrabold text-indigo-950 dark:text-indigo-100 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    KHU BÀN ĐÔI • 12 CHỖ (6 CẶP VÁCH KÍN)
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[9px] font-extrabold">
                    {zoneAvail.PC_12}/12 trống
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {pcPairs.map((pair, idx) => (
                    <div
                      key={idx}
                      className="p-1 rounded-xl bg-gradient-to-b from-[#e4c8a6]/90 to-[#cda77d]/90 dark:from-[#473322] dark:to-[#382719] border border-[#9e7248]/50 shadow-xs flex items-center justify-between gap-0.5"
                    >
                      <div className="min-w-0 flex-1">
                        {renderSeatNode(pair[0], { compact: true, backrest: 'left' })}
                      </div>
                      <div
                        className="w-1.5 h-7 rounded-sm bg-slate-800 dark:bg-slate-300 shadow-xs shrink-0"
                        title="Vách ngăn tiêu âm kín 100%"
                      />
                      <div className="min-w-0 flex-1">
                        {renderSeatNode(pair[1], { compact: true, backrest: 'right' })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 6 KỆ SÁCH RỘNG NẰM NGANG (2 cột x 3 hàng) */}
              <div className="grid grid-cols-[1fr_44px_1fr] gap-2 items-stretch px-1">
                <div className="space-y-2">{[1, 3, 5].map(renderBookshelfStrip)}</div>
                <div className="rounded-xl border border-dashed border-amber-500/60 dark:border-amber-700/60 bg-amber-50/45 dark:bg-slate-900/40 flex items-center justify-center">
                  <span className="text-[8.5px] font-extrabold tracking-[0.25em] text-amber-800/80 dark:text-amber-300/80 [writing-mode:vertical-rl]">
                    LỐI ĐI
                  </span>
                </div>
                <div className="space-y-2">{[2, 4, 6].map(renderBookshelfStrip)}</div>
              </div>
            </div>

            {/* TRUNG TÂM THÔNG TIN (Top-Right, L-Counter + 2 NV) */}
            <div className="col-span-3 rounded-2xl bg-slate-200/80 dark:bg-slate-800/75 border-2 border-slate-300 dark:border-slate-700 p-3 shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  TRUNG TÂM THÔNG TIN
                </span>
              </div>

              {/* Architectural L-shaped desk counter graphic */}
              <div className="my-2 flex-1 flex flex-col items-center justify-center gap-2">
                <div className="flex items-center gap-4">
                  {['NV1', 'NV2'].map((nv) => (
                    <div
                      key={nv}
                      className="w-9 h-8 rounded-lg bg-slate-800 dark:bg-slate-950 text-white border border-slate-600 shadow-sm flex flex-col items-center justify-center"
                    >
                      <span className="text-[9px] font-extrabold">{nv}</span>
                    </div>
                  ))}
                </div>
                <div className="w-full h-7 rounded-xl bg-gradient-to-r from-[#d2a679] via-[#e2c29d] to-[#d2a679] dark:from-[#6b482b] dark:to-[#5a3b22] border-2 border-slate-400/70 dark:border-slate-600 shadow-inner flex items-center justify-around px-4">
                  <span className="w-6 h-1.5 rounded bg-slate-900 border border-sky-400/60" />
                  <span className="w-6 h-1.5 rounded bg-slate-900 border border-sky-400/60" />
                </div>
              </div>

              <div className="text-[9px] text-center font-semibold text-slate-500 dark:text-slate-400">
                Quầy hỗ trợ • Hướng về Receptionist
              </div>
            </div>
          </div>

          {/* BAND 2 (MIDDLE): KHU GHẾ ĐƠN (96 GHẾ) | 16 NGĂN TỦ ĐỒ LIỀN MẠCH */}
          <div className="grid grid-cols-12 gap-3 items-stretch flex-1">
            {/* KHU GHẾ ĐƠN (96 GHẾ) */}
            <div className="col-span-10 rounded-2xl bg-emerald-100/65 dark:bg-emerald-950/35 border border-emerald-300/80 dark:border-emerald-800/60 p-2.5 shadow-sm flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[10.5px] font-extrabold text-emerald-950 dark:text-emerald-100">
                <span className="flex items-center gap-1.5">
                  KHU GHẾ ĐƠN (96 GHẾ • 3 DÃY BÀN GỖ BO GÓC • LỐI ĐI GIỮA)
                </span>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-600/15 text-emerald-800 dark:text-emerald-300 text-[9.5px] font-extrabold">
                    {zoneAvail.GHE_DON}/96 trống
                  </span>
                  <span className="text-[9.5px] font-semibold opacity-75 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-amber-500" /> Nhấp đúp để vào 3D
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-[1fr_54px_1fr] gap-2 items-stretch flex-1">
                {/* CỤM BÊN TRÁI */}
                <div className="flex flex-col justify-between gap-2">
                  {[0, 1, 2].map((bankIdx) => {
                    const topRowNum = bankIdx * 2 + 1;
                    const botRowNum = bankIdx * 2 + 2;
                    const topLeft = byZone.GHE_DON.filter((s) => s.row === topRowNum && s.col <= 8);
                    const botLeft = byZone.GHE_DON.filter((s) => s.row === botRowNum && s.col <= 8);
                    return (
                      <div key={`left-bank-${bankIdx}`} className="space-y-1">
                        <div className="grid grid-cols-8 gap-1">
                          {topLeft.map((s) => renderSeatNode(s, { compact: true, backrest: 'top' }))}
                        </div>
                        <div className="h-4 rounded-full bg-gradient-to-b from-[#d8ae80] to-[#bc8b59] dark:from-[#7a5433] dark:to-[#5e3f25] border border-[#8e6036]/60 shadow-inner text-[8.5px] font-extrabold text-amber-950 dark:text-amber-100 flex items-center justify-center tracking-wider">
                          DÃY #{bankIdx + 1} • TRÁI • ⚡ Ổ ĐIỆN
                        </div>
                        <div className="grid grid-cols-8 gap-1">
                          {botLeft.map((s) => renderSeatNode(s, { compact: true, backrest: 'bottom' }))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* LỐI ĐI DỌC GIỮA */}
                <div className="rounded-xl border-2 border-dashed border-emerald-500/55 dark:border-emerald-700/60 bg-white/45 dark:bg-slate-900/40 flex flex-col items-center justify-around py-2">
                  <span className="text-[8.5px] font-extrabold tracking-widest text-emerald-800 dark:text-emerald-300">
                    LỐI ĐI
                  </span>
                  <div className="h-14 w-0.5 bg-emerald-500/40 rounded-full" />
                  <span className="text-[8.5px] font-extrabold tracking-widest text-emerald-800 dark:text-emerald-300">
                    GIỮA
                  </span>
                  <div className="h-14 w-0.5 bg-emerald-500/40 rounded-full" />
                  <span className="text-[8.5px] font-extrabold tracking-widest text-emerald-800 dark:text-emerald-300">
                    2.2M
                  </span>
                </div>

                {/* CỤM BÊN PHẢI */}
                <div className="flex flex-col justify-between gap-2">
                  {[0, 1, 2].map((bankIdx) => {
                    const topRowNum = bankIdx * 2 + 1;
                    const botRowNum = bankIdx * 2 + 2;
                    const topRight = byZone.GHE_DON.filter((s) => s.row === topRowNum && s.col > 8);
                    const botRight = byZone.GHE_DON.filter((s) => s.row === botRowNum && s.col > 8);
                    return (
                      <div key={`right-bank-${bankIdx}`} className="space-y-1">
                        <div className="grid grid-cols-8 gap-1">
                          {topRight.map((s) => renderSeatNode(s, { compact: true, backrest: 'top' }))}
                        </div>
                        <div className="h-4 rounded-full bg-gradient-to-b from-[#d8ae80] to-[#bc8b59] dark:from-[#7a5433] dark:to-[#5e3f25] border border-[#8e6036]/60 shadow-inner text-[8.5px] font-extrabold text-amber-950 dark:text-amber-100 flex items-center justify-center tracking-wider">
                          DÃY #{bankIdx + 1} • PHẢI • ⚡ Ổ ĐIỆN
                        </div>
                        <div className="grid grid-cols-8 gap-1">
                          {botRight.map((s) => renderSeatNode(s, { compact: true, backrest: 'bottom' }))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 16 NGĂN TỦ ĐỒ LIỀN MẠCH (#01 - #16) DỌC TƯỜNG PHẢI */}
            <div className="col-span-2 flex justify-end">
              <div className="w-[104px] rounded-2xl bg-slate-200/90 dark:bg-slate-800/90 border-2 border-slate-400/80 dark:border-slate-600 p-2 shadow-sm flex flex-col justify-between">
                <div className="text-center">
                  <div className="text-[10px] font-extrabold text-slate-800 dark:text-slate-100 leading-none">
                    TỦ ĐỒ
                  </div>
                  <div className="text-[8px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                    16 NGĂN LIỀN
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1 my-1.5 flex-1">
                  {Array.from({ length: 16 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="rounded bg-gradient-to-r from-slate-300 to-slate-400/90 dark:from-slate-700 dark:to-slate-600 border border-slate-500/50 flex items-center justify-center text-[8px] font-extrabold text-slate-800 dark:text-slate-100 shadow-2xs"
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </div>
                  ))}
                </div>
                <div className="text-[8px] text-center font-bold text-slate-600 dark:text-slate-300">
                  Mở được ở 3D
                </div>
              </div>
            </div>
          </div>

          {/* BAND 3 (BOTTOM): KHU ĐỐI DIỆN CỬA SỔ | RECEPTIONIST | CỬA RA VÀO */}
          <div className="grid grid-cols-[15fr_5fr_4fr] gap-3 items-stretch">
            {/* KHU ĐỐI DIỆN CỬA SỔ (16 GHẾ) */}
            <div className="rounded-2xl bg-purple-100/75 dark:bg-purple-950/40 border border-purple-300/80 dark:border-purple-800/60 p-2.5 shadow-sm flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-extrabold text-purple-950 dark:text-purple-100 flex items-center gap-1">
                  <SunMedium className="w-3.5 h-3.5 text-amber-500" />
                  KHU ĐỐI DIỆN CỬA SỔ (16 GHẾ)
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[9px] font-extrabold">
                  {zoneAvail.CUA_SO}/16 trống
                </span>
              </div>
              <div
                className="grid gap-1"
                style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
              >
                {byZone.CUA_SO.map((s) => renderSeatNode(s, { compact: true, backrest: 'top' }))}
              </div>
              {/* Luminous panoramic window glass bar */}
              <div className="h-3.5 rounded-full bg-gradient-to-r from-sky-300 via-cyan-200 to-sky-300 dark:from-sky-800 dark:via-cyan-700 dark:to-sky-800 border border-sky-400/90 dark:border-sky-500/70 text-[8.5px] font-extrabold text-sky-950 dark:text-sky-100 flex items-center justify-center tracking-[0.2em] shadow-[0_0_12px_rgba(56,189,248,0.35)]">
                CỬA SỔ KÍNH TOÀN CẢNH
              </div>
            </div>

            {/* KHU RECEPTIONIST */}
            <div className="p-2.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/45 border-2 border-ptit/50 shadow-sm flex flex-col items-center justify-between text-center gap-1">
              <div className="text-[10.5px] font-extrabold text-ptit dark:text-rose-300">
                KHU RECEPTIONIST
              </div>
              <div className="w-full h-3.5 rounded-lg bg-gradient-to-r from-[#d2a679] to-[#be8d5c] dark:from-[#724e2f] dark:to-[#5c3d23] border border-amber-700/50 flex items-center justify-around px-3">
                <span className="w-4 h-1 rounded bg-slate-900" />
                <span className="w-4 h-1 rounded bg-slate-900" />
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-slate-800 text-white text-[9px] font-bold">NV1</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-800 text-white text-[9px] font-bold">NV2</span>
              </div>
              <div className="text-[8.5px] text-slate-600 dark:text-slate-300 font-medium">
                Quầy lễ tân (Không đặt chỗ)
              </div>
            </div>

            {/* CỬA RA VÀO (Double swing architectural door arcs) */}
            <div className="relative rounded-2xl bg-slate-900 dark:bg-slate-800 text-white p-2.5 flex flex-col items-center justify-center gap-1 font-extrabold tracking-wide shadow-md overflow-hidden border border-slate-700">
              <div className="absolute -bottom-3 left-2 w-10 h-10 rounded-full border-2 border-dashed border-rose-400/50 pointer-events-none" />
              <div className="absolute -bottom-3 right-2 w-10 h-10 rounded-full border-2 border-dashed border-rose-400/50 pointer-events-none" />
              <DoorOpen className="w-5 h-5 text-rose-400" />
              <span className="text-[11px]">CỬA RA VÀO</span>
              <span className="text-[8.5px] font-semibold text-slate-300">Cửa kính đôi</span>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Top-Left Interactive Hint */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 shadow-sm text-[11px] font-semibold text-slate-700 dark:text-slate-200">
        <Move className="w-3.5 h-3.5 text-ptit" />
        <span>Kéo để di chuyển • Lăn chuột phóng to • Nhấp đúp ghế mở góc nhìn 3D</span>
      </div>

      {/* Floating Bottom-Right Zoom Controls */}
      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-1.5 rounded-xl border border-slate-200/90 dark:border-slate-700/90 shadow-lg">
        <button
          type="button"
          onClick={() => zoomAt(0.84, null, null, true)}
          title="Thu nhỏ 2D"
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer transition"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="px-1.5 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 tabular-nums min-w-[44px] text-center">
          {Math.round(transform.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomAt(1.18, null, null, true)}
          title="Phóng to 2D"
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer transition"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
        <button
          type="button"
          onClick={() => fitToViewport(true)}
          title="Vừa khung hình"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer transition"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Vừa khung
        </button>
      </div>

      {/* Floating Bottom-Left Quick Jump to 3D for Selected Seat */}
      {selectedSeatCode && (
        <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200/90 dark:border-slate-700/90 shadow-lg text-xs">
          <span className="text-slate-600 dark:text-slate-300 font-medium">
            Đang chọn <strong className="text-ptit">{selectedSeatCode}</strong>
          </span>
          <button
            type="button"
            onClick={() => onFocus3DSeat?.(selectedSeatCode)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ptit hover:bg-ptit-dark text-white font-bold text-[11px] transition cursor-pointer shadow-xs"
          >
            <Eye className="w-3.5 h-3.5" />
            Xem 3D ghế {selectedSeatCode}
          </button>
        </div>
      )}

      {/* Crisp Glassmorphic Hover Tooltip (stays razor-sharp outside scaled canvas!) */}
      {hoveredSeat && !isPanning && (
        <div
          className="pointer-events-none absolute z-30 px-3.5 py-2.5 rounded-xl bg-slate-950/92 backdrop-blur-md text-white text-xs shadow-2xl border border-white/15 w-[236px]"
          style={{
            left: Math.min(tooltipPos.x + 14, (viewportRef.current?.clientWidth || 640) - 248),
            top: Math.max(12, tooltipPos.y - 86),
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-extrabold text-sm">{hoveredSeat.code}</span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                hoveredSeat.isMaintenance
                  ? 'bg-slate-500/30 text-slate-200'
                  : hoveredSeat.status === 'available'
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : hoveredSeat.status === 'pending_payment'
                  ? 'bg-amber-500/25 text-amber-300'
                  : 'bg-rose-500/25 text-rose-300'
              }`}
            >
              {hoveredSeat.isMaintenance ? 'Đang bảo trì' : getStatusLabel(hoveredSeat.status)}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 mt-0.5">{hoveredSeat.zoneName}</div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] text-slate-300">
            {hoveredSeat.hasPC && (
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200">🖥️ Có PC</span>
            )}
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">⚡ Ổ điện</span>
            {hoveredSeat.nearWindow && (
              <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200">🪟 Cửa sổ</span>
            )}
            <span className="ml-auto font-bold text-emerald-300">
              {formatVND(hoveredSeat.pricePerHour)}/h
            </span>
          </div>
          <div className="mt-1.5 pt-1 border-t border-white/10 text-[10px] text-sky-300/90 font-semibold">
            Nhấp đúp để vào góc nhìn 3D ngay
          </div>
        </div>
      )}
    </div>
  );
}
