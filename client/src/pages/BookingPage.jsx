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
  ShieldAlert,
  RotateCcw,
  Minimize2,
  Gamepad2,
  Layers,
  ZoomIn,
  ZoomOut,
  Expand,
  Sparkles,
  CalendarClock,
  BellRing,
} from 'lucide-react';
import { seatApi, bookingApi, lockerApi } from '../api/seatptit.api.js';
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
import BookingHistoryDrawer from '../components/BookingHistoryDrawer.jsx';
import SmartFinderModal from '../components/SmartFinderModal.jsx';
import AdvanceAndWaitlistModal from '../components/AdvanceAndWaitlistModal.jsx';
import ReportSeatModal from '../components/ReportSeatModal.jsx';
import { formatHHMMSS, formatVND } from '../utils/format.js';

const ZONE_FILTERS = [
  { key: 'ALL', label: 'Tất cả', count: 148 },
  { key: 'PTIT_PC', label: 'PTIT PC', count: 24 },
  { key: 'PC_12', label: 'Bàn đôi', count: 12 },
  { key: 'GHE_DON', label: 'Ghế đơn', count: 96 },
  { key: 'CUA_SO', label: 'Cửa sổ', count: 16 },
];

export default function BookingPage() {
  const { user, penalty, activeBooking, setPenalty, setActiveBooking } = useAuth();
  const { theme } = useTheme();
  const { showToast } = useToast();

  const [seats, setSeats] = useState([]);
  const [lockers, setLockers] = useState([]);
  const [libraryConfig, setLibraryConfig] = useState(null);
  const [stats, setStats] = useState({ total: 148, available: 0, pending_payment: 0, occupied: 0, away: 0 });
  const [history, setHistory] = useState([]);
  const [loadingMap, setLoadingMap] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [viewMode, setViewMode] = useState('3d'); // '3d' | '2d'
  const [cameraMode, setCameraMode] = useState('overview');
  const [showLabels, setShowLabels] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const mapStageRef = useRef(null);
  const searchInputRef = useRef(null);

  const [selectedSeatCode, setSelectedSeatCode] = useState('CS01');
  const [cameraCommand, setCameraCommand] = useState(null);

  // Filters
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [amenityFilter, setAmenityFilter] = useState('all'); // 'all' | 'pc' | 'window'
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [searchCode, setSearchCode] = useState('');

  // Modals / Drawers
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [penaltyModalOpen, setPenaltyModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [smartFinderOpen, setSmartFinderOpen] = useState(false);
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [advanceInitialTab, setAdvanceInitialTab] = useState('advance');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [waitlistAlert, setWaitlistAlert] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Live clock offset & ticking seconds
  const clockOffsetRef = useRef(0);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const prevBookingStatusRef = useRef(null);
  const warned15Ref = useRef('');
  const warned5Ref = useRef('');

  const syncAll = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setRefreshing(true);
      try {
        const [seatRes, bookingRes, lockerRes] = await Promise.all([
          seatApi.list(),
          bookingApi.me(),
          lockerApi.list().catch(() => ({ data: { lockers: [] } })),
        ]);
        const serverNow = new Date(bookingRes.data.serverTime || seatRes.data.serverTime).getTime();
        if (!Number.isNaN(serverNow)) {
          clockOffsetRef.current = serverNow - Date.now();
        }

        setSeats(seatRes.data.seats || []);
        setStats(seatRes.data.stats || { total: 148, available: 0, pending_payment: 0, occupied: 0, away: 0 });
        setLibraryConfig(seatRes.data.config || null);
        setLockers(lockerRes.data?.lockers || []);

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
        if (!silent) {
          setTimeout(() => setRefreshing(false), 260);
        }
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
    const handleWaitlistAvailable = (payload) => {
      if (payload?.targetUserIds?.includes(String(user?.id))) {
        setWaitlistAlert(payload);
        showToast(
          `Hàng chờ: Ghế ${payload.seatCode} (${payload.zoneName}) vừa trống!`,
          'success',
          7000
        );
      }
    };
    const handleReportUpdated = (payload) => {
      if (payload?.report?.seatCode) {
        showToast(
          `Quầy Receptionist đã cập nhật báo cáo ghế ${payload.report.seatCode}.`,
          'info',
          5000
        );
      }
    };
    socket.on('seats:updated', handleSeatsUpdated);
    socket.on('lockers:updated', handleSeatsUpdated);
    socket.on('waitlist:available', handleWaitlistAvailable);
    socket.on('report:updated', handleReportUpdated);
    socket.on('connect', handleSeatsUpdated);
    return () => {
      socket.off('seats:updated', handleSeatsUpdated);
      socket.off('lockers:updated', handleSeatsUpdated);
      socket.off('waitlist:available', handleWaitlistAvailable);
      socket.off('report:updated', handleReportUpdated);
      socket.off('connect', handleSeatsUpdated);
    };
  }, [syncAll, showToast, user?.id]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Global lightweight UX shortcuts: "/" focuses search, "Escape" closes penalty modal
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && penaltyModalOpen) {
        setPenaltyModalOpen(false);
        return;
      }
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !historyModalOpen &&
        !penaltyModalOpen &&
        !paymentModalOpen
      ) {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (document.pointerLockElement) return;
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [penaltyModalOpen, historyModalOpen, paymentModalOpen]);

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

  const awayRemainingSec = useMemo(() => {
    if (!activeBooking || activeBooking.status !== 'active' || !activeBooking.isAway || !activeBooking.awayExpiresAt) {
      return 0;
    }
    return Math.max(0, Math.ceil((new Date(activeBooking.awayExpiresAt).getTime() - serverAlignedNow) / 1000));
  }, [activeBooking, serverAlignedNow]);

  const plannedRemainingSec = useMemo(() => {
    if (!activeBooking || activeBooking.status !== 'active' || !activeBooking.plannedEndAt) {
      return 0;
    }
    return Math.floor((new Date(activeBooking.plannedEndAt).getTime() - serverAlignedNow) / 1000);
  }, [activeBooking, serverAlignedNow]);

  // Cảnh báo sắp hết giờ dự kiến (15 phút & 5 phút)
  useEffect(() => {
    if (!activeBooking || activeBooking.status !== 'active' || !activeBooking.plannedEndAt) return;
    const key = `${activeBooking.id}:${activeBooking.plannedEndAt}`;
    if (plannedRemainingSec > 0 && plannedRemainingSec <= 5 * 60 && warned5Ref.current !== key) {
      warned5Ref.current = key;
      showToast(
        `Sắp hết giờ ghế ${activeBooking.seatCode} (còn < 5 phút)! Bấm "+1h" nếu bạn muốn gia hạn.`,
        'warning',
        7000
      );
    } else if (
      plannedRemainingSec > 5 * 60 &&
      plannedRemainingSec <= 15 * 60 &&
      warned15Ref.current !== key
    ) {
      warned15Ref.current = key;
      showToast(
        `Còn dưới 15 phút nữa đến giờ kết thúc dự kiến ghế ${activeBooking.seatCode}.`,
        'info',
        6000
      );
    }
  }, [activeBooking, plannedRemainingSec, showToast]);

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

  const hasActiveFilters =
    zoneFilter !== 'ALL' || amenityFilter !== 'all' || onlyAvailable || searchCode.trim() !== '';

  const resetFilters = () => {
    setZoneFilter('ALL');
    setAmenityFilter('all');
    setOnlyAvailable(false);
    setSearchCode('');
  };

  const sendCameraCmd = useCallback((type, extra = {}) => {
    setViewMode('3d');
    setCameraCommand({ type, ...extra, ts: Date.now() });
  }, []);

  // TRUE BROWSER FULLSCREEN API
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

  const handleLocateSeatFromHistory = useCallback(
    (code) => {
      if (!code) return;
      resetFilters();
      setSelectedSeatCode(code);
      if (viewMode === '3d') {
        sendCameraCmd('focus_seat', { seatCode: code });
      }
      showToast(`Đã chọn vị trí ghế ${code}`, 'info', 2600);
    },
    [viewMode, sendCameraCmd, showToast]
  );

  const handleSearchJump = (e) => {
    e.preventDefault();
    const q = searchCode.trim().toUpperCase();
    if (!q) return;
    const exact = seats.find((s) => s.code === q) || seats.find((s) => s.code.includes(q));
    if (exact) {
      if (viewMode === '3d') {
        handleFocusSeat3D(exact.code);
        showToast(`Đã zoom vào góc nhìn 3D ghế ${exact.code}`, 'info');
      } else {
        setSelectedSeatCode(exact.code);
        showToast(`Đã định vị ghế ${exact.code} trên sơ đồ 2D`, 'info');
      }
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
        `Checkout thành công ghế ${completed.seatCode}! Thời gian: ${formatHHMMSS(
          completed.durationSeconds
        )} • Phí: ${formatVND(completed.totalFee)}.`,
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

  const handleStartAway = async () => {
    if (!activeBooking) return;
    setSubmitting(true);
    try {
      const res = await bookingApi.startAway(activeBooking.id);
      setActiveBooking(res.data.booking);
      showToast(res.data.message || 'Đã bật chế độ Tạm nghỉ (20 phút)', 'warning', 5000);
      await syncAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể bật chế độ Tạm nghỉ', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResumeAway = async () => {
    if (!activeBooking) return;
    setSubmitting(true);
    try {
      const res = await bookingApi.resumeAway(activeBooking.id);
      setActiveBooking(res.data.booking);
      showToast(res.data.message || 'Đã quay lại trạng thái đang học!', 'success');
      await syncAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể tiếp tục phiên ngồi', 'danger');
      await syncAll({ silent: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleExtendBooking = async (hours = 1) => {
    if (!activeBooking) return;
    setSubmitting(true);
    try {
      const res = await bookingApi.extend(activeBooking.id, hours);
      setActiveBooking(res.data.booking);
      showToast(res.data.message || `Đã gia hạn thêm ${hours} tiếng!`, 'success');
      await syncAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể gia hạn giờ ngồi', 'danger', 5500);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStudyBuddy = async (enabled, course) => {
    if (!activeBooking) return;
    setSubmitting(true);
    try {
      const res = await bookingApi.toggleStudyBuddy(activeBooking.id, { enabled, course });
      setActiveBooking(res.data.booking);
      showToast(res.data.message || 'Đã cập nhật trạng thái Ngồi ghép', 'success');
      await syncAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật Study Buddy', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignLocker = async () => {
    setSubmitting(true);
    try {
      const res = await lockerApi.assign();
      if (res.data.booking) setActiveBooking(res.data.booking);
      showToast(res.data.message || 'Đã cấp tủ đồ & mã PIN!', 'success', 6000);
      await syncAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể cấp tủ đồ', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReleaseLocker = async () => {
    setSubmitting(true);
    try {
      const res = await lockerApi.release();
      if (res.data.booking) setActiveBooking(res.data.booking);
      showToast(res.data.message || 'Đã trả tủ đồ', 'info');
      await syncAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể trả tủ đồ', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectSmartSuggestion = (item) => {
    if (!item?.primaryCode) return;
    resetFilters();
    setSelectedSeatCode(item.primaryCode);
    if (viewMode === '3d') {
      handleFocusSeat3D(item.primaryCode);
    }
    showToast(
      `Gợi ý: ${item.seatCodes.join(' + ')} — ${item.reason}`,
      'info',
      5000
    );
  };

  // Unified flat monochrome toolbar (3 calm logical groups: View | Zones | Filters & Search)
  const renderMapTaskbar = () => (
    <div className="shrink-0 bg-white dark:bg-[#111113] border-b border-zinc-200 dark:border-zinc-800/90">
      <div className="max-w-[1680px] mx-auto px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2.5">
        {/* Group 1: View Mode (3D/2D) + 3D Camera Controls + Fullscreen */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Flat Segmented Switch 3D / 2D */}
          <div className="inline-flex h-8 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1.5 px-2.5 rounded-md text-xs font-semibold transition-[background-color,color] duration-150 cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`inline-flex items-center gap-1.5 px-2.5 rounded-md text-xs font-semibold transition-[background-color,color] duration-150 cursor-pointer ${
                viewMode === '2d'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />
              2D
            </button>
          </div>

          {viewMode === '3d' && (
            <>
              <div className="hidden sm:block w-px h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />

              <button
                type="button"
                onClick={() => sendCameraCmd('overview')}
                className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-medium border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
                  cameraMode === 'overview'
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100 font-semibold'
                    : 'bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Toàn cảnh</span>
              </button>

              <button
                type="button"
                onClick={() => sendCameraCmd('fps')}
                className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-medium border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
                  cameraMode === 'fps_walk'
                    ? 'bg-ptit text-white border-ptit font-semibold'
                    : 'bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Đi bộ FPS</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-medium border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
                  showLabels
                    ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border-zinc-300 dark:border-zinc-700 font-semibold'
                    : 'bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
                }`}
                title={showLabels ? 'Ẩn nhãn khu vực 3D' : 'Hiện nhãn khu vực 3D'}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{showLabels ? 'Đang hiện nhãn' : 'Hiện nhãn'}</span>
              </button>

              <div className="inline-flex h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18181B] divide-x divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => sendCameraCmd('zoom_in')}
                  title="Phóng to 3D"
                  className="w-8 h-full inline-flex items-center justify-center text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => sendCameraCmd('zoom_out')}
                  title="Thu nhỏ 3D"
                  className="w-8 h-full inline-flex items-center justify-center text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 transition-[background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer"
            title={isFullscreen ? 'Thu nhỏ màn hình (ESC)' : 'Phóng to toàn màn hình 2D/3D'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Expand className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSmartFinderOpen(true)}
            className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold bg-ptit/10 hover:bg-ptit/20 text-ptit border border-ptit/25 transition cursor-pointer"
            title="Gợi ý ghế thông minh (1 hoặc 2 ghế cạnh nhau)"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Gợi ý ghế</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAdvanceInitialTab('advance');
              setAdvanceModalOpen(true);
            }}
            className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 transition cursor-pointer"
            title="Đặt lịch trước & Đăng ký hàng chờ khu vực"
          >
            <CalendarClock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span className="hidden md:inline">Đặt trước &amp; Chờ</span>
          </button>

          {libraryConfig?.mode === 'exam' && (
            <span className="h-7 px-2 rounded-full bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-[10.5px] font-bold text-ptit dark:text-rose-300 inline-flex items-center">
              Mùa thi ({libraryConfig.holdDurationMinutes}p giữ chỗ)
            </span>
          )}
        </div>

        {/* Group 2 & 3: Zone Segmented Tabs + Quick Filters + Search */}
        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          {/* Zone Segmented Strip */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            {ZONE_FILTERS.map((zf) => {
              const active = zoneFilter === zf.key;
              return (
                <button
                  key={zf.key}
                  type="button"
                  onClick={() => setZoneFilter(zf.key)}
                  className={`h-7 px-2.5 rounded-md text-xs transition-[background-color,color] duration-150 cursor-pointer inline-flex items-center gap-1 tabular-nums ${
                    active
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-semibold border border-zinc-200/80 dark:border-zinc-700'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 font-medium'
                  }`}
                >
                  <span>{zf.label}</span>
                  <span className="text-[10.5px] opacity-55">{zf.count}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden xl:block w-px h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />

          {/* Amenity & Availability Toggles (unified neutral tone) */}
          <button
            type="button"
            onClick={() => setAmenityFilter((v) => (v === 'pc' ? 'all' : 'pc'))}
            className={`h-8 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-medium border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
              amenityFilter === 'pc'
                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100 font-semibold'
                : 'bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>PC</span>
          </button>

          <button
            type="button"
            onClick={() => setAmenityFilter((v) => (v === 'window' ? 'all' : 'window'))}
            className={`h-8 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-medium border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
              amenityFilter === 'window'
                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100 font-semibold'
                : 'bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <SunMedium className="w-3.5 h-3.5" />
            <span>Cửa sổ</span>
          </button>

          <button
            type="button"
            onClick={() => setOnlyAvailable((v) => !v)}
            className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-medium border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
              onlyAvailable
                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100 font-semibold'
                : 'bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                onlyAvailable ? 'bg-emerald-400 dark:bg-emerald-600' : 'bg-emerald-600'
              }`}
            />
            <span>Chỉ trống</span>
          </button>

          {/* Search Input with "/" Shortcut Hint & Clear Button */}
          <form onSubmit={handleSearchJump} className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              placeholder="Tìm mã ghế..."
              className="h-8 w-32 sm:w-40 pl-8 pr-7 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-[#18181B] focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
            />
            {searchCode ? (
              <button
                type="button"
                onClick={() => setSearchCode('')}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono text-zinc-400 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none">
                /
              </kbd>
            )}
          </form>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-8 px-2 rounded-lg text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              title="Xóa tất cả bộ lọc"
            >
              Đặt lại
            </button>
          )}

          <button
            type="button"
            onClick={() => syncAll()}
            title="Làm mới trạng thái ghế"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-white hover:bg-zinc-100 dark:bg-[#18181B] dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#F7F7F8] dark:bg-[#09090B]">
      {/* Row 1: Top Monochrome Header */}
      {!isFullscreen && (
        <Navbar
          stats={stats}
          historyCount={history.length}
          banRemainingSec={banRemainingSec}
          onOpenPenalty={() => setPenaltyModalOpen(true)}
          onOpenHistory={() => setHistoryModalOpen(true)}
        />
      )}

      {/* Row 2: Unified Flat Control Bar */}
      {!isFullscreen && renderMapTaskbar()}

      {/* Waitlist Realtime Alert Banner */}
      {!isFullscreen && waitlistAlert && (
        <div className="shrink-0 bg-emerald-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 shrink-0 animate-bounce" />
            <span>
              Hàng chờ: Ghế <strong>{waitlistAlert.seatCode}</strong> ({waitlistAlert.zoneName}) vừa trống!
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                handleLocateSeatFromHistory(waitlistAlert.seatCode);
                setWaitlistAlert(null);
              }}
              className="px-2.5 py-1 rounded-md bg-white text-emerald-700 font-bold text-[11px] cursor-pointer"
            >
              Xem ghế ngay
            </button>
            <button
              type="button"
              onClick={() => setWaitlistAlert(null)}
              className="p-1 hover:bg-emerald-700 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Row 3: Main Stage + Inspector Sidebar */}
      <main className="flex-1 min-h-0 max-w-[1680px] w-full mx-auto p-3 flex flex-col lg:flex-row gap-3 lg:overflow-hidden">
        {/* LEFT: 3D / 2D Stage */}
        <div
          ref={mapStageRef}
          className={
            isFullscreen
              ? 'fixed inset-0 z-50 w-screen h-screen bg-[#09090B] flex flex-col'
              : 'flex-1 min-w-0 min-h-[440px] lg:min-h-0 flex flex-col relative'
          }
        >
          {/* Minimal Floating Dock when Fullscreen */}
          {isFullscreen && (
            <div className="absolute top-3 right-3 z-30 flex items-center gap-1 bg-zinc-950/90 backdrop-blur-md p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setViewMode((v) => (v === '3d' ? '2d' : '3d'))}
                className="h-7 px-2.5 rounded-lg text-zinc-200 hover:bg-zinc-800 text-xs font-medium transition-colors cursor-pointer"
              >
                {viewMode === '3d' ? 'Sang 2D' : 'Sang 3D'}
              </button>
              {viewMode === '3d' && (
                <>
                  <button
                    type="button"
                    onClick={() => sendCameraCmd('overview')}
                    className="h-7 px-2.5 rounded-lg text-zinc-200 hover:bg-zinc-800 text-xs font-medium transition-colors cursor-pointer"
                  >
                    Toàn cảnh
                  </button>
                  <button
                    type="button"
                    onClick={() => sendCameraCmd('fps')}
                    className="h-7 px-2.5 rounded-lg text-zinc-200 hover:bg-zinc-800 text-xs font-medium transition-colors cursor-pointer"
                  >
                    Đi bộ FPS
                  </button>
                </>
              )}
              <div className="w-px h-4 bg-zinc-800 mx-0.5" />
              <button
                type="button"
                onClick={toggleFullscreen}
                className="h-7 inline-flex items-center gap-1 px-2.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Thoát
              </button>
            </div>
          )}

          <div className="flex-1 min-w-0 min-h-0">
            {loadingMap ? (
              <div className="w-full h-full rounded-xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 flex flex-col items-center justify-center gap-2.5 text-xs text-zinc-500">
                <div className="w-6 h-6 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-900 dark:border-t-zinc-100 animate-spin" />
                <span>Đang tải sơ đồ thư viện SEATPTIT (148 chỗ ngồi)...</span>
              </div>
            ) : viewMode === '3d' ? (
              <SeatMap3D
                seats={seats}
                lockers={lockers}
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
              <SeatMap2D
                seats={seats}
                selectedSeatCode={selectedSeatCode}
                matchedSeatCodes={matchedSeatCodes}
                isFullscreen={isFullscreen}
                onSelectSeat={handleSelectSeat}
                onFocus3DSeat={handleFocusSeat3D}
              />
            )}
          </div>
        </div>

        {/* RIGHT: Crisp Structured Seat Inspector Sidebar */}
        {!isFullscreen && (
          <aside className="w-full lg:w-[368px] xl:w-[392px] shrink-0 lg:overflow-y-auto lg:pr-0.5">
            <SessionSidebar
              selectedSeat={selectedSeat}
              seats={seats}
              activeBooking={activeBooking}
              penalty={penalty}
              libraryConfig={libraryConfig}
              holdRemainingSec={holdRemainingSec}
              studyElapsedSec={studyElapsedSec}
              awayRemainingSec={awayRemainingSec}
              plannedRemainingSec={plannedRemainingSec}
              banRemainingSec={banRemainingSec}
              submitting={submitting}
              onHoldSeat={handleHoldSeat}
              onOpenPaymentModal={() => setPaymentModalOpen(true)}
              onCheckoutSeat={handleCheckoutSeat}
              onStartAway={handleStartAway}
              onResumeAway={handleResumeAway}
              onExtendBooking={handleExtendBooking}
              onToggleStudyBuddy={handleToggleStudyBuddy}
              onAssignLocker={handleAssignLocker}
              onReleaseLocker={handleReleaseLocker}
              onOpenAdvanceBooking={() => {
                setAdvanceInitialTab('advance');
                setAdvanceModalOpen(true);
              }}
              onOpenReportSeat={() => setReportModalOpen(true)}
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

      {/* Modal 2: Quy tắc phạt & Tiến độ vi phạm (Flat Monochrome) */}
      {penaltyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-[2px] p-3 sm:p-4 animate-ui-fade"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPenaltyModalOpen(false);
          }}
        >
          <div className="bg-white dark:bg-[#111113] max-w-lg w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden animate-ui-modal">
            <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                <h3 className="font-bold text-sm text-zinc-950 dark:text-zinc-50">
                  Quy tắc chống giữ chỗ không thanh toán
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPenaltyModalOpen(false)}
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-[80vh] overflow-y-auto">
              <PenaltyPanel penalty={penalty} banRemainingSec={banRemainingSec} defaultExpanded />
            </div>
          </div>
        </div>
      )}

      {/* Drawer 3: Lịch sử đặt chỗ dạng Timeline có thống kê, bộ lọc & tìm kiếm */}
      <BookingHistoryDrawer
        open={historyModalOpen}
        history={history}
        onClose={() => setHistoryModalOpen(false)}
        onLocateSeat={handleLocateSeatFromHistory}
      />

      {/* Modal 4: Gợi ý ghế thông minh */}
      <SmartFinderModal
        open={smartFinderOpen}
        onClose={() => setSmartFinderOpen(false)}
        onSelectSuggestion={handleSelectSmartSuggestion}
      />

      {/* Modal 5: Đặt lịch trước & Hàng chờ khu vực */}
      <AdvanceAndWaitlistModal
        open={advanceModalOpen}
        initialTab={advanceInitialTab}
        selectedSeatCode={selectedSeat?.code || 'CS01'}
        seats={seats}
        onClose={() => setAdvanceModalOpen(false)}
        onToast={showToast}
        onAfterChange={() => syncAll({ silent: true })}
        onLocateSeat={handleLocateSeatFromHistory}
      />

      {/* Modal 6: Báo cáo chiếm chỗ trái phép */}
      <ReportSeatModal
        open={reportModalOpen}
        defaultSeatCode={selectedSeat?.code || 'CS01'}
        seats={seats}
        onClose={() => setReportModalOpen(false)}
        onToast={showToast}
      />
    </div>
  );
}
