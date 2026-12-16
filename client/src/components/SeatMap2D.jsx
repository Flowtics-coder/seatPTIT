// client/src/components/SeatMap2D.jsx
// Flat monochrome architectural 2D floorplan with direct-DOM GPU pan/zoom (0 React re-renders while panning!),
// crisp semantic seat nodes, minimal hover tooltip & unified flat controls.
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

export default function SeatMap2D({
  seats = [],
  selectedSeatCode,
  matchedSeatCodes,
  isFullscreen = false,
  onSelectSeat,
  onFocus3DSeat,
}) {
  const viewportRef = useRef(null);
  const boardRef = useRef(null);
  const zoomLabelRef = useRef(null);
  const tooltipRef = useRef(null);

  // Transform stored in ref for zero-jank 60-120fps pan/zoom without re-rendering 148 seats!
  const transformRef = useRef({ x: 0, y: 0, scale: 0.85 });
  const rafIdRef = useRef(0);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  const [isPanning, setIsPanning] = useState(false);
  const [hoveredSeat, setHoveredSeat] = useState(null);

  const applyTransformDOM = useCallback((animate = false) => {
    const board = boardRef.current;
    const { x, y, scale } = transformRef.current;
    if (board) {
      board.style.transition = animate
        ? 'transform 210ms cubic-bezier(0.16, 1, 0.3, 1)'
        : 'none';
      board.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    }
    if (zoomLabelRef.current) {
      zoomLabelRef.current.textContent = `${Math.round(scale * 100)}%`;
    }
  }, []);

  const scheduleApplyDOM = useCallback(
    (animate = false) => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = 0;
        applyTransformDOM(animate);
      });
    },
    [applyTransformDOM]
  );

  useEffect(
    () => () => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    },
    []
  );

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

  const fitToViewport = useCallback(
    (animate = false) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const vw = vp.clientWidth;
      const vh = vp.clientHeight;
      if (!vw || !vh) return;
      const padX = 24;
      const padTop = 44;
      const padBottom = 52;
      const availW = Math.max(200, vw - padX * 2);
      const availH = Math.max(200, vh - padTop - padBottom);
      const nextScale = Math.max(0.42, Math.min(1.45, Math.min(availW / BOARD_W, availH / BOARD_H)));
      const nextX = (vw - BOARD_W * nextScale) / 2;
      const nextY = padTop + (availH - BOARD_H * nextScale) / 2;
      transformRef.current = { x: nextX, y: nextY, scale: nextScale };
      applyTransformDOM(animate);
    },
    [applyTransformDOM]
  );

  useEffect(() => {
    fitToViewport(false);
    const vp = viewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => fitToViewport(false));
    ro.observe(vp);
    return () => ro.disconnect();
  }, [fitToViewport, isFullscreen]);

  const zoomAt = useCallback(
    (factor, clientX = null, clientY = null, animate = false) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const cx = clientX != null ? clientX - rect.left : rect.width / 2;
      const cy = clientY != null ? clientY - rect.top : rect.height / 2;

      const prev = transformRef.current;
      const nextScale = Math.max(0.45, Math.min(2.4, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      transformRef.current = {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
      if (animate) {
        applyTransformDOM(true);
      } else {
        scheduleApplyDOM(false);
      }
    },
    [applyTransformDOM, scheduleApplyDOM]
  );

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.11 : 0.9;
      zoomAt(factor, e.clientX, e.clientY, false);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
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
    if (vp && tooltipRef.current) {
      const rect = vp.getBoundingClientRect();
      const tx = Math.min(e.clientX - rect.left + 14, rect.width - 246);
      const ty = Math.max(10, e.clientY - rect.top - 84);
      tooltipRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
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
      transformRef.current.x = d.origX + dx;
      transformRef.current.y = d.origY + dy;
      scheduleApplyDOM(false);
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
    setIsPanning(false);
  };

  // Flat architectural seat node (matte semantic fill, zero 3D gradients or drop-shadows)
  const renderSeatNode = (seat, { compact = false, backrest = 'top' } = {}) => {
    if (!seat) return null;
    const isSelected = selectedSeatCode === seat.code;
    const isMatched = !matchedSeatCodes || matchedSeatCodes.has(seat.code);

    const statusClasses = seat.isMaintenance
      ? 'bg-zinc-400 dark:bg-zinc-700 text-white border-zinc-500/60 dark:border-zinc-600'
      : seat.status === 'available'
      ? 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white border-emerald-700/70 dark:border-emerald-600/80'
      : seat.status === 'pending_payment'
      ? 'bg-amber-500 hover:bg-amber-600 text-zinc-950 border-amber-600/80'
      : seat.status === 'away'
      ? 'bg-orange-500 hover:bg-orange-600 text-white border-orange-600/80'
      : 'bg-ptit hover:bg-ptit-dark text-white border-ptit-dark/80';

    const backTrimPos =
      backrest === 'top'
        ? 'top-0 left-1.5 right-1.5 h-[2px]'
        : backrest === 'bottom'
        ? 'bottom-0 left-1.5 right-1.5 h-[2px]'
        : backrest === 'left'
        ? 'left-0 top-1.5 bottom-1.5 w-[2px]'
        : 'right-0 top-1.5 bottom-1.5 w-[2px]';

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
        className={`relative rounded-md border font-mono font-semibold tracking-tight transition-[background-color,opacity,transform] duration-150 cursor-pointer flex items-center justify-center select-none active:scale-95 ${
          compact ? 'h-7 text-[9.5px] px-0.5' : 'h-8 text-[10.5px] px-1'
        } ${statusClasses} ${isMatched ? 'opacity-100' : 'opacity-15'} ${
          seat.isMine
            ? 'ring-2 ring-offset-1 ring-ptit dark:ring-offset-[#111113] z-10'
            : isSelected
            ? 'ring-2 ring-offset-1 ring-zinc-950 dark:ring-white dark:ring-offset-[#111113] z-20'
            : ''
        }`}
      >
        <span
          className={`pointer-events-none absolute bg-black/25 ${backTrimPos}`}
          aria-hidden="true"
        />
        <span className="relative z-10">{seat.code}</span>
        {seat.studyBuddyEnabled && (
          <span
            title={`Ngồi ghép: ${seat.studyBuddyCourse || 'Tìm bạn học cùng'}`}
            className="absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full bg-indigo-500 ring-2 ring-white dark:ring-[#111113]"
          />
        )}
        {seat.isMine && (
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-ptit ring-2 ring-white dark:ring-[#111113]" />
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
      className="h-9 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 px-2.5 flex items-center justify-between"
    >
      <div className="flex items-center gap-1.5 text-[9.5px] font-semibold text-zinc-700 dark:text-zinc-300 tracking-wide">
        <BookOpen className="w-3 h-3 text-zinc-500 dark:text-zinc-400 shrink-0" />
        <span>KỆ SÁCH #{num}</span>
      </div>
      <div className="flex items-center gap-[3px] opacity-40" aria-hidden="true">
        {Array.from({ length: 10 }).map((_, i) => (
          <span key={i} className="w-[2px] h-3.5 bg-zinc-500 dark:bg-zinc-400 rounded-full" />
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
      className={`relative w-full h-full min-h-[420px] overflow-hidden select-none bg-[#F1F1F3] dark:bg-[#0B0B0D] ${
        isFullscreen ? 'rounded-none border-0' : 'rounded-xl border border-zinc-200 dark:border-zinc-800'
      } ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 1px 1px, rgba(113,113,122,0.16) 1px, transparent 0)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Direct-DOM GPU-accelerated architectural blueprint board */}
      <div
        ref={boardRef}
        className="origin-top-left will-change-transform"
        style={{
          width: `${BOARD_W}px`,
          height: `${BOARD_H}px`,
          transform: 'translate3d(0px, 0px, 0) scale(0.85)',
        }}
      >
        {/* Flat Monochrome Architectural Room Shell */}
        <div
          className="relative w-full h-full rounded-2xl border-[3px] border-zinc-800 dark:border-zinc-700 bg-white dark:bg-[#111113] p-4 flex flex-col justify-between gap-3"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(113,113,122,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(113,113,122,0.06) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        >
          {/* BAND 1 (TOP): PTIT PC | KHU BÀN ĐÔI + 6 KỆ SÁCH | TRUNG TÂM THÔNG TIN */}
          <div className="grid grid-cols-12 gap-3 items-stretch">
            {/* PTIT PC (24 ghế) */}
            <div className="col-span-3 rounded-xl bg-zinc-50 dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 p-2.5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 flex items-center gap-1">
                  <Monitor className="w-3.5 h-3.5 text-zinc-500" />
                  PTIT PC (24)
                </span>
                <span className="text-[9.5px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {zoneAvail.PTIT_PC}/24 trống
                </span>
              </div>

              <div className="space-y-2">
                {ptitTables.map((tb, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {tb.top.map((s) => renderSeatNode(s, { compact: true, backrest: 'top' }))}
                    </div>
                    <div className="h-3.5 rounded bg-zinc-200/90 dark:bg-zinc-800 border border-zinc-300/80 dark:border-zinc-700 flex items-center justify-around px-2">
                      {[0, 1, 2, 3].map((m) => (
                        <span
                          key={m}
                          className="w-5 h-1 rounded-full bg-zinc-500 dark:bg-zinc-500"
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

            {/* CENTER TOP: KHU BÀN ĐÔI 12 CHỖ + 6 KỆ SÁCH */}
            <div className="col-span-6 flex flex-col justify-between gap-2.5">
              <div className="rounded-xl bg-zinc-50 dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-zinc-500" />
                    KHU BÀN ĐÔI · 12 CHỖ (6 CẶP VÁCH KÍN)
                  </span>
                  <span className="text-[9.5px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {zoneAvail.PC_12}/12 trống
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {pcPairs.map((pair, idx) => (
                    <div
                      key={idx}
                      className="p-1 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-300/80 dark:border-zinc-700 flex items-center justify-between gap-0.5"
                    >
                      <div className="min-w-0 flex-1">
                        {renderSeatNode(pair[0], { compact: true, backrest: 'left' })}
                      </div>
                      <div
                        className="w-1 h-7 rounded-full bg-zinc-600 dark:bg-zinc-400 shrink-0"
                        title="Vách ngăn tiêu âm kín 100%"
                      />
                      <div className="min-w-0 flex-1">
                        {renderSeatNode(pair[1], { compact: true, backrest: 'right' })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 6 KỆ SÁCH NẰM NGANG */}
              <div className="grid grid-cols-[1fr_42px_1fr] gap-2 items-stretch px-0.5">
                <div className="space-y-2">{[1, 3, 5].map(renderBookshelfStrip)}</div>
                <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center">
                  <span className="text-[8.5px] font-semibold tracking-[0.24em] text-zinc-400 dark:text-zinc-500 [writing-mode:vertical-rl]">
                    LỐI ĐI
                  </span>
                </div>
                <div className="space-y-2">{[2, 4, 6].map(renderBookshelfStrip)}</div>
              </div>
            </div>

            {/* TRUNG TÂM THÔNG TIN */}
            <div className="col-span-3 rounded-xl bg-zinc-50 dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 p-3 flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-zinc-500" />
                TRUNG TÂM THÔNG TIN
              </span>

              <div className="my-2 flex-1 flex flex-col items-center justify-center gap-2">
                <div className="flex items-center gap-3">
                  {['NV1', 'NV2'].map((nv) => (
                    <div
                      key={nv}
                      className="w-9 h-7 rounded-md bg-zinc-900 dark:bg-zinc-200 text-white dark:text-zinc-950 flex items-center justify-center text-[9px] font-bold"
                    >
                      {nv}
                    </div>
                  ))}
                </div>
                <div className="w-full h-6 rounded-md bg-zinc-200 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 flex items-center justify-around px-4">
                  <span className="w-6 h-1 rounded-full bg-zinc-500" />
                  <span className="w-6 h-1 rounded-full bg-zinc-500" />
                </div>
              </div>

              <div className="text-[9px] text-center font-medium text-zinc-400 dark:text-zinc-500">
                Quầy hỗ trợ · Không đặt chỗ
              </div>
            </div>
          </div>

          {/* BAND 2 (MIDDLE): KHU GHẾ ĐƠN (96 GHẾ) | 16 NGĂN TỦ ĐỒ */}
          <div className="grid grid-cols-12 gap-3 items-stretch flex-1">
            <div className="col-span-10 rounded-xl bg-zinc-50 dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 p-2.5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                <span>KHU GHẾ ĐƠN (96 GHẾ · 3 DÃY BÀN ĐÔI · LỐI ĐI GIỮA)</span>
                <span className="font-semibold text-zinc-500 dark:text-zinc-400 normal-case tracking-normal tabular-nums">
                  {zoneAvail.GHE_DON}/96 trống
                </span>
              </div>

              <div className="grid grid-cols-[1fr_48px_1fr] gap-2 items-stretch flex-1">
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
                        <div className="h-4 rounded-full bg-zinc-200/85 dark:bg-zinc-800 border border-zinc-300/80 dark:border-zinc-700 text-[8.5px] font-semibold text-zinc-600 dark:text-zinc-400 flex items-center justify-center tracking-wider">
                          DÃY #{bankIdx + 1} · TRÁI · Ổ ĐIỆN
                        </div>
                        <div className="grid grid-cols-8 gap-1">
                          {botLeft.map((s) => renderSeatNode(s, { compact: true, backrest: 'bottom' }))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* LỐI ĐI DỌC GIỮA */}
                <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 flex flex-col items-center justify-around py-2">
                  <span className="text-[8px] font-semibold tracking-widest text-zinc-400 dark:text-zinc-500">
                    LỐI ĐI
                  </span>
                  <div className="h-12 w-px bg-zinc-300 dark:bg-zinc-700" />
                  <span className="text-[8px] font-semibold tracking-widest text-zinc-400 dark:text-zinc-500">
                    2.2M
                  </span>
                  <div className="h-12 w-px bg-zinc-300 dark:bg-zinc-700" />
                  <span className="text-[8px] font-semibold tracking-widest text-zinc-400 dark:text-zinc-500">
                    GIỮA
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
                        <div className="h-4 rounded-full bg-zinc-200/85 dark:bg-zinc-800 border border-zinc-300/80 dark:border-zinc-700 text-[8.5px] font-semibold text-zinc-600 dark:text-zinc-400 flex items-center justify-center tracking-wider">
                          DÃY #{bankIdx + 1} · PHẢI · Ổ ĐIỆN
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

            {/* 16 NGĂN TỦ ĐỒ */}
            <div className="col-span-2 flex justify-end">
              <div className="w-[104px] rounded-xl bg-zinc-50 dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 p-2 flex flex-col justify-between">
                <div className="text-center">
                  <div className="text-[9.5px] font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 leading-none">
                    TỦ ĐỒ
                  </div>
                  <div className="text-[8px] font-medium text-zinc-400 dark:text-zinc-500 mt-0.5">
                    16 NGĂN
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1 my-1.5 flex-1">
                  {Array.from({ length: 16 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="rounded bg-zinc-200/80 dark:bg-zinc-800 border border-zinc-300/70 dark:border-zinc-700 flex items-center justify-center font-mono text-[8px] font-semibold text-zinc-600 dark:text-zinc-300"
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </div>
                  ))}
                </div>
                <div className="text-[8px] text-center font-medium text-zinc-400 dark:text-zinc-500">
                  Mở được ở 3D
                </div>
              </div>
            </div>
          </div>

          {/* BAND 3 (BOTTOM): KHU ĐỐI DIỆN CỬA SỔ | RECEPTIONIST | CỬA RA VÀO */}
          <div className="grid grid-cols-[15fr_5fr_4fr] gap-3 items-stretch">
            <div className="rounded-xl bg-zinc-50 dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 p-2.5 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 flex items-center gap-1">
                  <SunMedium className="w-3.5 h-3.5 text-zinc-500" />
                  KHU ĐỐI DIỆN CỬA SỔ (16 GHẾ)
                </span>
                <span className="text-[9.5px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {zoneAvail.CUA_SO}/16 trống
                </span>
              </div>
              <div
                className="grid gap-1"
                style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
              >
                {byZone.CUA_SO.map((s) => renderSeatNode(s, { compact: true, backrest: 'top' }))}
              </div>
              <div className="h-3.5 rounded bg-zinc-200/90 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-[8.5px] font-semibold text-zinc-600 dark:text-zinc-400 flex items-center justify-center tracking-[0.22em]">
                CỬA SỔ KÍNH TOÀN CẢNH
              </div>
            </div>

            {/* KHU RECEPTIONIST */}
            <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 flex flex-col items-center justify-between text-center gap-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                RECEPTIONIST
              </div>
              <div className="w-full h-3 rounded bg-zinc-200 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 flex items-center justify-around px-3">
                <span className="w-4 h-0.5 rounded-full bg-zinc-500" />
                <span className="w-4 h-0.5 rounded-full bg-zinc-500" />
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="px-2 py-0.5 rounded bg-zinc-900 dark:bg-zinc-200 text-white dark:text-zinc-950 text-[8.5px] font-bold">
                  NV1
                </span>
                <span className="px-2 py-0.5 rounded bg-zinc-900 dark:bg-zinc-200 text-white dark:text-zinc-950 text-[8.5px] font-bold">
                  NV2
                </span>
              </div>
              <div className="text-[8.5px] text-zinc-400 dark:text-zinc-500 font-medium">
                Quầy lễ tân · Không đặt chỗ
              </div>
            </div>

            {/* CỬA RA VÀO */}
            <div className="relative rounded-xl bg-zinc-900 dark:bg-zinc-800 text-zinc-100 p-2.5 flex flex-col items-center justify-center gap-1 font-semibold tracking-wide overflow-hidden border border-zinc-800 dark:border-zinc-700">
              <div className="absolute -bottom-3 left-2 w-10 h-10 rounded-full border border-dashed border-zinc-600 pointer-events-none" />
              <div className="absolute -bottom-3 right-2 w-10 h-10 rounded-full border border-dashed border-zinc-600 pointer-events-none" />
              <DoorOpen className="w-4 h-4 text-zinc-300" />
              <span className="text-[10.5px] tracking-wider">CỬA RA VÀO</span>
              <span className="text-[8.5px] font-normal text-zinc-400">Cửa kính đôi</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Top-Left Hint Pill */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#141417]/90 backdrop-blur-xs border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
        <Move className="w-3 h-3 text-zinc-400" />
        <span>Kéo di chuyển · Lăn phóng to · Nhấp đúp mở 3D</span>
      </div>

      {/* Flat Monochrome Bottom-Left Selected Seat Action */}
      {selectedSeatCode && (
        <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 bg-white/95 dark:bg-[#141417]/95 backdrop-blur-xs pl-3 pr-1.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs">
          <span className="text-zinc-500 dark:text-zinc-400">
            Đang chọn <strong className="font-mono text-zinc-950 dark:text-zinc-50">{selectedSeatCode}</strong>
          </span>
          <button
            type="button"
            onClick={() => onFocus3DSeat?.(selectedSeatCode)}
            className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-[11px] transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Xem 3D
          </button>
        </div>
      )}

      {/* Flat Monochrome Bottom-Right Zoom Dock */}
      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-0.5 bg-white/95 dark:bg-[#141417]/95 backdrop-blur-xs p-1 rounded-lg border border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => zoomAt(0.84, null, null, true)}
          title="Thu nhỏ 2D"
          className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer transition-colors"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span
          ref={zoomLabelRef}
          className="px-1.5 text-[11px] font-mono font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums min-w-[42px] text-center"
        >
          85%
        </span>
        <button
          type="button"
          onClick={() => zoomAt(1.18, null, null, true)}
          title="Phóng to 2D"
          className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer transition-colors"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />
        <button
          type="button"
          onClick={() => fitToViewport(true)}
          title="Vừa khung hình"
          className="h-7 inline-flex items-center gap-1 px-2 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] font-medium cursor-pointer transition-colors"
        >
          <Maximize2 className="w-3 h-3" />
          Vừa khung
        </button>
      </div>

      {/* Direct-DOM Positioned Flat Hover Tooltip */}
      <div
        ref={tooltipRef}
        className={`pointer-events-none absolute top-0 left-0 z-30 px-3 py-2 rounded-lg bg-zinc-950 text-zinc-100 text-xs border border-zinc-800 shadow-lg w-[232px] transition-opacity duration-100 ${
          hoveredSeat && !isPanning ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ transform: 'translate3d(-999px, -999px, 0)' }}
      >
        {hoveredSeat && (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-sm">{hoveredSeat.code}</span>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-zinc-300">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    hoveredSeat.isMaintenance
                      ? 'bg-zinc-400'
                      : hoveredSeat.status === 'available'
                      ? 'bg-emerald-500'
                      : hoveredSeat.status === 'pending_payment'
                      ? 'bg-amber-500'
                      : hoveredSeat.status === 'away'
                      ? 'bg-orange-500'
                      : 'bg-ptit'
                  }`}
                />
                {hoveredSeat.isMaintenance ? 'Bảo trì' : getStatusLabel(hoveredSeat.status)}
              </span>
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5">{hoveredSeat.zoneName}</div>
            {hoveredSeat.studyBuddyEnabled && (
              <div className="mt-1 px-1.5 py-0.5 rounded bg-indigo-950/80 border border-indigo-700/60 text-[10px] text-indigo-200">
                Ngồi ghép: {hoveredSeat.studyBuddyCourse || 'Tìm bạn học cùng'}
              </div>
            )}
            {hoveredSeat.upcomingReservations?.length > 0 && (
              <div className="mt-1 text-[10px] text-sky-300">
                Có {hoveredSeat.upcomingReservations.length} lịch đặt trước hôm nay
              </div>
            )}
            <div className="flex items-center justify-between gap-2 mt-1.5 pt-1.5 border-t border-zinc-800 text-[10.5px] text-zinc-300 tabular-nums">
              <span>
                {[
                  hoveredSeat.hasPC ? 'PC' : null,
                  'Ổ điện',
                  hoveredSeat.nearWindow ? 'Cửa sổ' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <span className="font-semibold text-white">
                {formatVND(hoveredSeat.pricePerHour)}/h
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
