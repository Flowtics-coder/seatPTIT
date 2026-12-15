// client/src/pages/BookingPage.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Grid2x2,
  Search,
  RefreshCw,
  Monitor,
  SunMedium,
  X,
  History,
  ShieldAlert,
  RotateCcw,
  Minimize2,
  Gamepad2,
  Layers,
  ZoomIn,
  ZoomOut,
  Expand,
} from 'lucide-react';
import { seatApi, bookingApi } from '../api/seatptit.api.js';
import { getSocket } from '../api/socket.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Navbar from '../components/Navbar.jsx';
import SeatMap3D from '../components/SeatMap3D.jsx';
import SeatMap2D from '../components/SeatMap2D.jsx';
import SessionSidebar from '../components/SessionSidebar.jsx';
import PaymentQRModal from '../components/PaymentQRModal.jsx';
import PenaltyPanel from '../components/PenaltyPanel.jsx';
import { formatHHMMSS, formatVND, getBookingStatusLabel } from '../utils/format.js';

const ZONE_FILTERS = [
  { key: 'ALL', label: 'Tất cả (148)' },
  { key: 'PTIT_PC', label: 'PTIT PC (24)' },
  { key: 'PC_12', label: 'Bàn đôi (12)' },
  { key: 'GHE_DON', label: 'Ghế đơn (96)' },
  { key: 'CUA_SO', label: 'Cửa sổ (16)' },
];

export default function BookingPage() {
  const { penalty, activeBooking, setPenalty, setActiveBooking } = useAuth();
  const { theme } = useTheme();
  const { showToast } = useToast();

  const [seats, setSeats] = useState([]);
  const [stats, setStats] = useState({ total: 148, available: 0, pending_payment: 0, occupied: 0 });
  const [history, setHistory] = useState([]);
  const [loadingMap, setLoadingMap] = useState(true);

  const [viewMode, setViewMode] = useState('3d'); // '3d' | '2d'
  const [cameraMode, setCameraMode] = useState('overview');
  const [showLabels, setShowLabels] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const mapStageRef = useRef(null);

  const [selectedSeatCode, setSelectedSeatCode] = useState('CS01');
  const [cameraCommand, setCameraCommand] = useState(null);

  // Filters
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [amenityFilter, setAmenityFilter] = useState('all'); // 'all' | 'pc' | 'window'
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [searchCode, setSearchCode] = useState('');

  // Modals
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [penaltyModalOpen, setPenaltyModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Live clock offset & ticking seconds
  const clockOffsetRef = useRef(0);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const prevBookingStatusRef = useRef(null);

  const syncAll = useCallback(
    async ({ silent = false } = {}) => {
      try {
        const [seatRes, bookingRes] = await Promise.all([seatApi.list(), bookingApi.me()]);
        const serverNow = new Date(bookingRes.data.serverTime || seatRes.data.serverTime).getTime();
        if (!Number.isNaN(serverNow)) {
          clockOffsetRef.current = serverNow - Date.now();
        }

        setSeats(seatRes.data.seats || []);
        setStats(seatRes.data.stats || { total: 148, available: 0, pending_payment: 0, occupied: 0 });

        const nextActive = bookingRes.data.activeBooking || null;
        const prevStatus = prevBookingStatusRef.current;

        if (prevStatus === 'pending_payment' && !nextActive) {
          setPaymentModalOpen(false);
          showToast(
            'Phiếu giữ chỗ 5 phút đã hết hạn do chưa thanh toán. Hệ thống đã ghi nhận 1 lần vi phạm.',
            'danger',
            6000
          );
        }

        prevBookingStatusRef.current = nextActive?.status || null;
        setActiveBooking(nextActive);
        setHistory(bookingRes.data.history || []);
        setPenalty(bookingRes.data.penalty || null);
      } catch (err) {
        if (!silent) {
          showToast(err.message || 'Không thể tải dữ liệu sơ đồ ghế', 'danger');
        }
      } finally {
        setLoadingMap(false);
      }
    },
    [setActiveBooking, setPenalty, showToast]
  );

  useEffect(() => {
    syncAll();
    const socket = getSocket();
    const handleSeatsUpdated = () => {
      syncAll({ silent: true });
    };
    socket.on('seats:updated', handleSeatsUpdated);
    socket.on('connect', handleSeatsUpdated);
    return () => {
      socket.off('seats:updated', handleSeatsUpdated);
      socket.off('connect', handleSeatsUpdated);
    };
  }, [syncAll]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const serverAlignedNow = nowTick + clockOffsetRef.current;

  const holdRemainingSec = useMemo(() => {
    if (!activeBooking || activeBooking.status !== 'pending_payment' || !activeBooking.holdExpiresAt) {
      return 0;
    }
    return Math.max(0, Math.ceil((new Date(activeBooking.holdExpiresAt).getTime() - serverAlignedNow) / 1000));
  }, [activeBooking, serverAlignedNow]);

  const studyElapsedSec = useMemo(() => {
    if (!activeBooking || activeBooking.status !== 'active' || !activeBooking.paidAt) {
      return 0;
    }
    return Math.max(0, Math.floor((serverAlignedNow - new Date(activeBooking.paidAt).getTime()) / 1000));
  }, [activeBooking, serverAlignedNow]);

  const banRemainingSec = useMemo(() => {
    if (!penalty?.isBanned || !penalty?.bannedUntil) return 0;
    return Math.max(0, Math.ceil((new Date(penalty.bannedUntil).getTime() - serverAlignedNow) / 1000));
  }, [penalty, serverAlignedNow]);

  // Auto resync when hold or ban hits 0
  const holdExpiredTriggeredRef = useRef(false);
  useEffect(() => {
    if (activeBooking?.status === 'pending_payment' && holdRemainingSec === 0) {
      if (!holdExpiredTriggeredRef.current) {
        holdExpiredTriggeredRef.current = true;
        setTimeout(() => syncAll({ silent: true }), 600);
      }
    } else {
      holdExpiredTriggeredRef.current = false;
    }
  }, [activeBooking, holdRemainingSec, syncAll]);

  const banExpiredTriggeredRef = useRef(false);
  useEffect(() => {
    if (penalty?.isBanned && banRemainingSec === 0) {
      if (!banExpiredTriggeredRef.current) {
        banExpiredTriggeredRef.current = true;
        setTimeout(() => syncAll({ silent: true }), 700);
      }
    } else {
      banExpiredTriggeredRef.current = false;
    }
  }, [penalty, banRemainingSec, syncAll]);

  const matchedSeatCodes = useMemo(() => {
    const q = searchCode.trim().toUpperCase();
    const set = new Set();
    seats.forEach((s) => {
      if (zoneFilter !== 'ALL' && s.zone !== zoneFilter) return;
      if (onlyAvailable && (s.status !== 'available' || s.isMaintenance)) return;
      if (amenityFilter === 'pc' && !s.hasPC) return;
      if (amenityFilter === 'window' && !s.nearWindow) return;
      if (q && !s.code.includes(q) && !s.zoneName.toUpperCase().includes(q)) return;
      set.add(s.code);
    });
    return set;
  }, [seats, zoneFilter, onlyAvailable, amenityFilter, searchCode]);

  const selectedSeat = useMemo(
    () => seats.find((s) => s.code === selectedSeatCode) || seats[0] || null,
    [seats, selectedSeatCode]
  );

  const sendCameraCmd = useCallback((type, extra = {}) => {
    setViewMode('3d');
    setCameraCommand({ type, ...extra, ts: Date.now() });
  }, []);

  // TRUE BROWSER FULLSCREEN API (phóng to thật 100% toàn màn hình cho cả 3D và 2D!)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = mapStageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen();
        } else {
          setIsFullscreen(true);
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        setIsFullscreen(false);
      }
    } catch {
      // Fallback CSS edge-to-edge nếu trình duyệt chặn Fullscreen API
      setIsFullscreen((v) => !v);
    }
  }, []);

  const handleSelectSeat = useCallback((code) => {
    setSelectedSeatCode(code);
  }, []);

  const handleFocusSeat3D = useCallback(
    (code) => {
      setSelectedSeatCode(code);
      sendCameraCmd('focus_seat', { seatCode: code });
    },
    [sendCameraCmd]
  );

  const handleSearchJump = (e) => {
    e.preventDefault();
    const q = searchCode.trim().toUpperCase();
    if (!q) return;
    const exact = seats.find((s) => s.code === q) || seats.find((s) => s.code.includes(q));
    if (exact) {
      handleFocusSeat3D(exact.code);
      showToast(`Đã zoom vào góc nhìn 3D ghế ${exact.code}`, 'info');
    } else {
      showToast(`Không tìm thấy mã ghế "${q}"`, 'warning');
    }
  };

  const handleHoldSeat = async (seatCode) => {
    setSubmitting(true);
    try {
      const res = await bookingApi.hold(seatCode);
      prevBookingStatusRef.current = 'pending_payment';
      setActiveBooking(res.data.booking);
      setPenalty(res.data.penalty);
      setPaymentModalOpen(true);
      showToast(
        `Đã giữ ghế ${seatCode} trong 5 phút! Vui lòng quét mã VietQR để xác nhận thanh toán.`,
        'warning',
        5000
      );
      await syncAll({ silent: true });
    } catch (err) {
      if (err.details?.penalty) setPenalty(err.details.penalty);
      showToast(err.message || 'Không thể giữ chỗ ghế này', 'danger', 5500);
      await syncAll({ silent: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!activeBooking) return;
    setSubmitting(true);
    try {
      const res = await bookingApi.confirmPayment(activeBooking.id);
      prevBookingStatusRef.current = 'active';
      setActiveBooking(res.data.booking);
      setPenalty(res.data.penalty);
      setPaymentModalOpen(false);
      showToast(
        res.data.message || `Thanh toán thành công ghế ${activeBooking.seatCode}! Đã bắt đầu tính giờ.`,
        'success',
        5000
      );
      await syncAll({ silent: true });
    } catch (err) {
      if (err.details?.penalty) setPenalty(err.details.penalty);
      showToast(err.message || 'Xác nhận thanh toán thất bại', 'danger', 5500);
      await syncAll({ silent: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelHold = async (mode = 'cancel') => {
    if (!activeBooking) return;
    setSubmitting(true);
    try {
      const res = await bookingApi.cancelHold(activeBooking.id, mode);
      prevBookingStatusRef.current = null;
      setActiveBooking(null);
      setPaymentModalOpen(false);
      if (res.data.penalty) setPenalty(res.data.penalty);

      if (res.data.triggeredBan) {
        showToast(
          `Bạn đã bị CẤM đặt chỗ ${res.data.triggeredBan.label} (đến ${res.data.triggeredBan.bannedUntilVn} Giờ VN) do giữ chỗ không thanh toán!`,
          'danger',
          7000
        );
      } else {
        const p = res.data.penalty;
        showToast(
          `Đã giải phóng ghế ${activeBooking.seatCode} chưa thanh toán. Đã tính ${p?.unpaidHoldCount}/${p?.strikesNeededForNextBan} lần vi phạm!`,
          'warning',
          5500
        );
      }
      await syncAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể hủy giữ chỗ', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckoutSeat = async () => {
    if (!activeBooking || activeBooking.status !== 'active') return;
    setSubmitting(true);
    try {
      const res = await bookingApi.checkout(activeBooking.id);
      const completed = res.data.booking;
      prevBookingStatusRef.current = null;
      setActiveBooking(null);
      if (res.data.penalty) setPenalty(res.data.penalty);
      showToast(
        `Checkout thành công ghế ${completed.seatCode}! Tổng thời gian: ${formatHHMMSS(
          completed.durationSeconds
        )} • Phí: ${formatVND(completed.totalFee)}. Bạn có thể đặt ghế mới ngay.`,
        'success',
        6000
      );
      await syncAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Checkout thất bại', 'danger');
      await syncAll({ silent: true });
    } finally {
      setSubmitting(false);
    }
  };

  // Thanh Taskbar chế độ 3D/2D (tất cả nút chế độ ảnh 1 chuyển lên đây, to rõ dễ bấm, dùng chung cho cả Fullscreen!)
  const renderMapTaskbar = (compact = false) => (
    <div
      className={`shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 ${
        compact ? 'rounded-2xl border shadow-lg px-3.5 py-2.5' : ''
      }`}
    >
      <div className="max-w-[1680px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Tất cả nút chế độ 3D (chuyển từ trong hình lên Taskbar!) + 3D/2D + Fullscreen */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Chuyển 3D / 2D */}
          <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-ptit text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Box className="w-4 h-4" />
              3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                viewMode === '2d'
                  ? 'bg-ptit text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Grid2x2 className="w-4 h-4" />
              2D
            </button>
          </div>

          {/* Các nút chế độ 3D từ Ảnh 1 nay nằm gọn & to rõ trên Taskbar */}
          {viewMode === '3d' && (
            <>
              <button
                type="button"
                onClick={() => sendCameraCmd('overview')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                  cameraMode === 'overview'
                    ? 'bg-ptit text-white border-ptit shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                Toàn cảnh 3D
              </button>

              <button
                type="button"
                onClick={() => sendCameraCmd('fps')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold border transition cursor-pointer ${
                  cameraMode === 'fps_walk'
                    ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
                    : 'bg-slate-900 hover:bg-sky-700 dark:bg-sky-600 dark:hover:bg-sky-500 text-white border-slate-800 dark:border-sky-500'
                }`}
              >
                <Gamepad2 className="w-4 h-4" />
                Chế độ di chuyển FPS
              </button>

              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                  showLabels
                    ? 'bg-slate-800 text-white border-slate-700 dark:bg-slate-200 dark:text-slate-900'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Layers className="w-4 h-4" />
                {showLabels ? 'Ẩn nhãn' : 'Hiện nhãn'}
              </button>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => sendCameraCmd('zoom_in')}
                  title="Phóng to 3D"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => sendCameraCmd('zoom_out')}
                  title="Thu nhỏ 3D"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {/* Nút Phóng to Toàn màn hình THẬT (100% màn hình) cho cả 2D và 3D! */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
              isFullscreen
                ? 'bg-ptit text-white border-ptit'
                : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
            }`}
            title={isFullscreen ? 'Thu nhỏ màn hình (ESC)' : 'Phóng to toàn màn hình 2D/3D'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Expand className="w-4 h-4" />}
            <span>{isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
          </button>
        </div>

        {/* Right: Bộ lọc khu vực + Tìm mã ghế */}
        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          {ZONE_FILTERS.map((zf) => (
            <button
              key={zf.key}
              type="button"
              onClick={() => setZoneFilter(zf.key)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                zoneFilter === zf.key
                  ? 'bg-ptit text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {zf.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setAmenityFilter((v) => (v === 'pc' ? 'all' : 'pc'))}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              amenityFilter === 'pc'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            PC
          </button>

          <button
            type="button"
            onClick={() => setAmenityFilter((v) => (v === 'window' ? 'all' : 'window'))}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              amenityFilter === 'window'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <SunMedium className="w-3.5 h-3.5" />
            Cửa sổ
          </button>

          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none px-1.5">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-8 h-4 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:bg-emerald-600 relative transition after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:after:translate-x-4" />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Trống</span>
          </label>

          <form onSubmit={handleSearchJump} className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              placeholder="Tìm ghế..."
              className="w-32 sm:w-36 pl-8 pr-2.5 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-ptit"
            />
          </form>

          <button
            type="button"
            onClick={() => syncAll()}
            title="Làm mới trạng thái"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950">
      {/* Row 1: Top Navbar (Ẩn khi Fullscreen) */}
      {!isFullscreen && (
        <Navbar
          stats={stats}
          historyCount={history.length}
          banRemainingSec={banRemainingSec}
          onOpenPenalty={() => setPenaltyModalOpen(true)}
          onOpenHistory={() => setHistoryModalOpen(true)}
        />
      )}

      {/* Row 2: Unified Large Taskbar chứa toàn bộ nút chế độ 3D/2D + Fullscreen + Bộ lọc */}
      {!isFullscreen && renderMapTaskbar(false)}

      {/* Row 3: Main Split */}
      <main className="flex-1 min-h-0 max-w-[1680px] w-full mx-auto p-3 flex flex-col lg:flex-row gap-3.5 lg:overflow-hidden">
        {/* LEFT: Full-Height 3D / 2D Stage — Đích phóng to Toàn Màn Hình thật 100% edge-to-edge! */}
        <div
          ref={mapStageRef}
          className={
            isFullscreen
              ? 'fixed inset-0 z-50 w-screen h-screen bg-slate-950 flex flex-col'
              : 'flex-1 min-w-0 min-h-[440px] lg:min-h-0 flex flex-col relative'
          }
        >
          {/* Thanh nổi siêu gọn góc trên phải CHỈ hiện khi đang Toàn màn hình (không chiếm không gian) */}
          {isFullscreen && (
            <div className="absolute top-3 right-3 z-30 flex items-center gap-1.5 bg-slate-950/80 hover:bg-slate-950/95 backdrop-blur-md px-2 py-1.5 rounded-xl border border-white/15 shadow-xl transition">
              <button
                type="button"
                onClick={() => setViewMode((v) => (v === '3d' ? '2d' : '3d'))}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                {viewMode === '3d' ? 'Sang 2D' : 'Sang 3D'}
              </button>
              {viewMode === '3d' && (
                <>
                  <button
                    type="button"
                    onClick={() => sendCameraCmd('overview')}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                  >
                    Toàn cảnh
                  </button>
                  <button
                    type="button"
                    onClick={() => sendCameraCmd('fps')}
                    className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold cursor-pointer"
                  >
                    FPS
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-ptit hover:bg-ptit-dark text-white text-xs font-bold cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Thoát toàn màn hình
              </button>
            </div>
          )}

          <div className="flex-1 min-w-0 min-h-0">
            {loadingMap ? (
              <div className="w-full h-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
                <div className="w-8 h-8 rounded-full border-4 border-ptit border-t-transparent animate-spin" />
                Đang dựng không gian 3D SEATPTIT (148 chỗ ngồi)...
              </div>
            ) : viewMode === '3d' ? (
              <SeatMap3D
                seats={seats}
                selectedSeatCode={selectedSeatCode}
                matchedSeatCodes={matchedSeatCodes}
                theme={theme}
                showLabels={showLabels}
                isFullscreen={isFullscreen}
                cameraCommand={cameraCommand}
                onSelectSeat={handleSelectSeat}
                onCameraModeChange={setCameraMode}
                onSeatNotify={(msg, type) => showToast(msg, type || 'info', 3500)}
              />
            ) : (
              <div className={`h-full overflow-auto ${isFullscreen ? 'p-4 bg-slate-100 dark:bg-slate-950 flex items-center justify-center' : ''}`}>
                <SeatMap2D
                  seats={seats}
                  selectedSeatCode={selectedSeatCode}
                  matchedSeatCodes={matchedSeatCodes}
                  onSelectSeat={handleSelectSeat}
                  onFocus3DSeat={handleFocusSeat3D}
                />
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Wider, Clearer, Illustrated Seat Detail Sidebar */}
        {!isFullscreen && (
          <aside className="w-full lg:w-[390px] xl:w-[420px] shrink-0 lg:overflow-y-auto lg:pr-0.5">
            <SessionSidebar
              selectedSeat={selectedSeat}
              activeBooking={activeBooking}
              penalty={penalty}
              holdRemainingSec={holdRemainingSec}
              studyElapsedSec={studyElapsedSec}
              banRemainingSec={banRemainingSec}
              submitting={submitting}
              onHoldSeat={handleHoldSeat}
              onOpenPaymentModal={() => setPaymentModalOpen(true)}
              onCheckoutSeat={handleCheckoutSeat}
              onFocusSeat3D={handleFocusSeat3D}
            />
          </aside>
        )}
      </main>

      {/* Modal 1: VietQR Thanh toán 5 phút */}
      <PaymentQRModal
        open={paymentModalOpen && activeBooking?.status === 'pending_payment'}
        booking={activeBooking}
        remainingSeconds={holdRemainingSec}
        penalty={penalty}
        submitting={submitting}
        onClose={() => setPaymentModalOpen(false)}
        onConfirmPay={handleConfirmPayment}
        onCancelHold={handleCancelHold}
      />

      {/* Modal 2: Quy tắc phạt & Tiến độ vi phạm */}
      {penaltyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPenaltyModalOpen(false);
          }}
        >
          <div className="bg-white dark:bg-slate-900 max-w-lg w-full rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white dark:bg-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <h3 className="font-extrabold text-sm sm:text-base">
                  Quy tắc chống giữ chỗ không thanh toán
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPenaltyModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 max-h-[80vh] overflow-y-auto">
              <PenaltyPanel penalty={penalty} banRemainingSec={banRemainingSec} defaultExpanded />
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Lịch sử đặt chỗ gần đây */}
      {historyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHistoryModalOpen(false);
          }}
        >
          <div className="bg-white dark:bg-slate-900 max-w-lg w-full rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900 text-white dark:bg-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-rose-400" />
                <h3 className="font-extrabold text-sm sm:text-base">
                  Lịch sử đặt chỗ gần đây ({history.length} lượt)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 max-h-[75vh] overflow-y-auto space-y-2">
              {history.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
                  Bạn chưa có lượt đặt chỗ nào.
                </p>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        Ghế {item.seatCode}{' '}
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          • {item.holdStartedAtVn}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.status === 'completed'
                          ? `Ngồi ${formatHHMMSS(item.durationSeconds)} • ${formatVND(item.totalFee)}`
                          : item.seatZoneName}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                        item.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : item.status === 'active'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : item.status === 'pending_payment'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {getBookingStatusLabel(item.status)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
