// client/src/pages/ReceptionistPage.jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClipboardCheck,
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  ShieldAlert,
  RotateCcw,
  Users,
  Timer,
  AlertTriangle,
  Lock,
  Unlock,
  Coffee,
} from 'lucide-react';
import { receptionistApi } from '../api/seatptit.api.js';
import { getSocket } from '../api/socket.js';
import { useToast } from '../context/ToastContext.jsx';
import Navbar from '../components/Navbar.jsx';
import {
  formatHHMMSS,
  formatMMSS,
  formatBanCountdown,
  formatVND,
} from '../utils/format.js';

export default function ReceptionistPage() {
  const { showToast } = useToast();

  const [data, setData] = useState({
    activeBookings: [],
    pendingBookings: [],
    recentCompleted: [],
    flaggedUsers: [],
    reports: [],
    lockers: [],
    reservations: [],
    summary: {
      activeCount: 0,
      pendingCount: 0,
      completedTodayCount: 0,
      bannedCount: 0,
      pendingReportsCount: 0,
      occupiedLockersCount: 0,
    },
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [quickCode, setQuickCode] = useState('');
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'pending' | 'reports' | 'lockers' | 'completed' | 'penalties'
  const [processingId, setProcessingId] = useState('');
  const [liveReportAlert, setLiveReportAlert] = useState(null);

  const clockOffsetRef = useRef(0);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const loadDashboard = useCallback(
    async ({ silent = false, q = search } = {}) => {
      try {
        const res = await receptionistApi.dashboard(q);
        const serverMs = new Date(res.data.serverTime).getTime();
        if (!Number.isNaN(serverMs)) {
          clockOffsetRef.current = serverMs - Date.now();
        }
        setData(res.data);
      } catch (err) {
        if (!silent) {
          showToast(err.message || 'Không thể tải dữ liệu quầy Receptionist', 'danger');
        }
      } finally {
        setLoading(false);
      }
    },
    [search, showToast]
  );

  useEffect(() => {
    loadDashboard();
    const socket = getSocket();
    const handleSeatsUpdated = () => {
      loadDashboard({ silent: true });
    };
    const handleReportCreated = (payload) => {
      const r = payload?.report;
      if (r) {
        setLiveReportAlert(r);
        showToast(
          `BÁO CÁO MỚI: Ghế ${r.seatCode} — ${r.reporterName} (${r.reporterStudentId}): "${r.description}"`,
          'danger',
          8000
        );
        try {
          const ctx = new (window.AudioContext || window.webkitAudioContext)();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          gain.gain.setValueAtTime(0.12, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.35);
        } catch {
          // Audio blocked before user interaction
        }
      }
      loadDashboard({ silent: true });
    };
    socket.on('seats:updated', handleSeatsUpdated);
    socket.on('lockers:updated', handleSeatsUpdated);
    socket.on('report:updated', handleSeatsUpdated);
    socket.on('report:created', handleReportCreated);
    socket.on('connect', handleSeatsUpdated);
    return () => {
      socket.off('seats:updated', handleSeatsUpdated);
      socket.off('lockers:updated', handleSeatsUpdated);
      socket.off('report:updated', handleSeatsUpdated);
      socket.off('report:created', handleReportCreated);
      socket.off('connect', handleSeatsUpdated);
    };
  }, [loadDashboard, showToast]);

  useEffect(() => {
    const tick = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const serverNow = nowTick + clockOffsetRef.current;

  const handleCheckoutById = async (booking) => {
    setProcessingId(booking.id);
    try {
      const res = await receptionistApi.checkoutById(booking.id);
      showToast(res.data.message || `Checkout thành công ghế ${booking.seatCode}`, 'success', 5000);
      await loadDashboard({ silent: true });
    } catch (err) {
      showToast(err.message || 'Checkout thất bại', 'danger');
    } finally {
      setProcessingId('');
    }
  };

  const handleQuickCheckout = async (e) => {
    e.preventDefault();
    const code = quickCode.trim();
    if (!code) return;
    setProcessingId('quick');
    try {
      const res = await receptionistApi.checkoutByCode(code);
      setQuickCode('');
      showToast(res.data.message || 'Checkout thành công!', 'success', 5000);
      await loadDashboard({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không tìm thấy phiên phù hợp để Checkout', 'danger');
    } finally {
      setProcessingId('');
    }
  };

  const handleUnbanUser = async (userObj) => {
    setProcessingId(userObj.id);
    try {
      const res = await receptionistApi.unbanUser(userObj.id);
      showToast(res.data.message || 'Đã gỡ cấm tài khoản', 'success');
      await loadDashboard({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể gỡ cấm tài khoản', 'danger');
    } finally {
      setProcessingId('');
    }
  };

  const handleResolveReport = async (report, status, forceReleaseSeat = false) => {
    setProcessingId(`rep:${report.id}`);
    try {
      const res = await receptionistApi.resolveReport(report.id, {
        status,
        forceReleaseSeat,
      });
      showToast(res.data.message || 'Đã xử lý báo cáo', 'success');
      if (liveReportAlert?.id === report.id) setLiveReportAlert(null);
      await loadDashboard({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể xử lý báo cáo', 'danger');
    } finally {
      setProcessingId('');
    }
  };

  const handleReleaseLocker = async (locker) => {
    setProcessingId(`lk:${locker.code}`);
    try {
      const res = await receptionistApi.releaseLocker(locker.code);
      showToast(res.data.message || `Đã thu hồi tủ ${locker.code}`, 'success');
      await loadDashboard({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể thu hồi tủ đồ', 'danger');
    } finally {
      setProcessingId('');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
        {/* Live Alert Banner khi có báo cáo chiếm chỗ mới */}
        {liveReportAlert && (
          <div className="p-4 rounded-2xl bg-rose-600 text-white shadow-lg flex flex-wrap items-center justify-between gap-3 animate-pulse">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider">
                  Ting! Báo cáo chiếm chỗ trái phép tại ghế {liveReportAlert.seatCode}
                </div>
                <div className="text-xs text-rose-100 mt-0.5">
                  {liveReportAlert.reporterName} ({liveReportAlert.reporterStudentId}): &ldquo;{liveReportAlert.description}&rdquo;
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('reports');
                  setLiveReportAlert(null);
                }}
                className="px-3 py-1.5 rounded-xl bg-white text-rose-700 font-extrabold text-xs cursor-pointer"
              >
                Xem &amp; Xử lý ngay
              </button>
              <button
                type="button"
                onClick={() => setLiveReportAlert(null)}
                className="px-2.5 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Ẩn
              </button>
            </div>
          </div>
        )}

        {/* Header & Quick Checkout Box */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-ptit dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-800/60">
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Khu Receptionist • Trạm Checkout
                </span>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                  Quản lý Checkout &amp; Giải phóng chỗ ngồi
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Sinh viên có thể tự bấm <strong>Checkout ngay</strong> trên web hoặc đến quầy Receptionist để nhân viên hỗ trợ Checkout kết thúc tính giờ và mở lại quyền đặt chỗ mới.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadDashboard()}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60">
                <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">Đang ngồi học</div>
                <div className="text-xl font-extrabold text-rose-700 dark:text-rose-400">
                  {data.summary.activeCount}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Đợi thanh toán</div>
                <div className="text-xl font-extrabold text-amber-700 dark:text-amber-400">
                  {data.summary.pendingCount}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Checkout hôm nay</div>
                <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
                  {data.summary.completedTodayCount}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Đang bị cấm</div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {data.summary.bannedCount}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Checkout Card */}
          <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-800 dark:from-slate-900 dark:to-ptit/25 text-white rounded-2xl border border-slate-700 p-5 shadow-sm flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-rose-300">
                Checkout nhanh tại quầy
              </div>
              <h2 className="text-lg font-extrabold mt-1">
                Nhập Mã ghế, Mã SV hoặc Mã Checkout
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                VD: <span className="font-mono text-white">PT03</span>,{' '}
                <span className="font-mono text-white">B25DCCC141</span> hoặc{' '}
                <span className="font-mono text-white">CK-4821-A1</span>
              </p>
            </div>

            <form onSubmit={handleQuickCheckout} className="space-y-2.5">
              <input
                type="text"
                value={quickCode}
                onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                placeholder="Nhập mã ghế / MSV / mã Checkout..."
                className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-slate-400 font-mono font-bold text-sm focus:outline-none focus:border-rose-400"
              />
              <button
                type="submit"
                disabled={processingId === 'quick' || !quickCode.trim()}
                className="w-full py-3 rounded-xl bg-ptit hover:bg-ptit-dark disabled:opacity-50 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
              >
                {processingId === 'quick' ? 'Đang xử lý Checkout...' : 'Xác nhận Checkout ngay'}
              </button>
            </form>
          </div>
        </div>

        {/* Tabs & Search Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'active', label: `Đang ngồi (${data.activeBookings.length})`, icon: Timer },
                { key: 'pending', label: `Chờ thanh toán (${data.pendingBookings.length})`, icon: Clock },
                {
                  key: 'reports',
                  label: `Báo cáo chiếm chỗ (${data.summary?.pendingReportsCount || 0})`,
                  icon: AlertTriangle,
                  highlight: (data.summary?.pendingReportsCount || 0) > 0,
                },
                {
                  key: 'lockers',
                  label: `Tủ đồ (${data.summary?.occupiedLockersCount || 0}/16)`,
                  icon: Lock,
                },
                { key: 'completed', label: `Lịch sử Checkout (${data.recentCompleted.length})`, icon: CheckCircle2 },
                { key: 'penalties', label: `Vi phạm / Bị cấm (${data.flaggedUsers.length})`, icon: ShieldAlert },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      activeTab === tab.key
                        ? 'bg-ptit text-white shadow-sm'
                        : tab.highlight
                        ? 'bg-rose-100 text-ptit border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Lọc theo ghế, MSV, tên, mã Checkout..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-ptit"
              />
            </div>
          </div>

          {/* Tab Body */}
          <div className="p-4 overflow-x-auto">
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">Đang tải dữ liệu quầy...</div>
            ) : activeTab === 'active' ? (
              data.activeBookings.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Hiện chưa có sinh viên nào đang sử dụng ghế cần Checkout.
                </div>
              ) : (
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                      <th className="py-2.5 pr-3">Ghế / Khu</th>
                      <th className="py-2.5 px-3">Sinh viên</th>
                      <th className="py-2.5 px-3">Mã Checkout</th>
                      <th className="py-2.5 px-3">Bắt đầu tính giờ (VN)</th>
                      <th className="py-2.5 px-3">Đã sử dụng</th>
                      <th className="py-2.5 px-3">Tạm tính</th>
                      <th className="py-2.5 pl-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.activeBookings.map((b) => {
                      const liveSec = b.paidAt
                        ? Math.max(0, Math.floor((serverNow - new Date(b.paidAt).getTime()) / 1000))
                        : b.elapsedSeconds;
                      const liveFee = Math.max(
                        2000,
                        Math.ceil(((Math.max(1, Math.ceil(liveSec / 60)) / 60) * (b.pricePerHour || 5000)) / 1000) *
                          1000
                      );
                      return (
                        <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="inline-flex px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-extrabold">
                                {b.seatCode}
                              </span>
                              {b.isAway && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 text-[10px] font-bold">
                                  <Coffee className="w-3 h-3" />
                                  Tạm nghỉ {formatMMSS(b.awayRemainingSeconds)}
                                </span>
                              )}
                              {b.lockerCode && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                                  <Lock className="w-2.5 h-2.5" />
                                  {b.lockerCode}
                                </span>
                              )}
                              {b.isOverstay && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                                  Overstay
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{b.seatZoneName}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900 dark:text-white">{b.userFullName}</div>
                            <div className="text-[11px] font-mono text-slate-500">{b.studentId}</div>
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-ptit dark:text-red-400">
                            {b.checkoutCode}
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                            {b.paidAtVn}
                          </td>
                          <td className="py-3 px-3 font-mono font-extrabold text-slate-900 dark:text-white">
                            {formatHHMMSS(liveSec)}
                          </td>
                          <td className="py-3 px-3 font-bold text-emerald-600 dark:text-emerald-400">
                            {formatVND(liveFee)}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <button
                              type="button"
                              disabled={processingId === b.id}
                              onClick={() => handleCheckoutById(b)}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm transition cursor-pointer"
                            >
                              {processingId === b.id ? 'Đang xử lý...' : 'Xác nhận Checkout'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )
            ) : activeTab === 'pending' ? (
              data.pendingBookings.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Không có ghế nào đang giữ chỗ chờ thanh toán.
                </div>
              ) : (
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                      <th className="py-2.5 pr-3">Ghế</th>
                      <th className="py-2.5 px-3">Sinh viên</th>
                      <th className="py-2.5 px-3">Mã CK</th>
                      <th className="py-2.5 px-3">Còn lại (5p)</th>
                      <th className="py-2.5 pl-3">Hết hạn lúc (VN)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.pendingBookings.map((b) => {
                      const rem = b.holdExpiresAt
                        ? Math.max(0, Math.ceil((new Date(b.holdExpiresAt).getTime() - serverNow) / 1000))
                        : 0;
                      return (
                        <tr key={b.id}>
                          <td className="py-3 pr-3 font-extrabold text-amber-600 dark:text-amber-400">
                            {b.seatCode}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900 dark:text-white">{b.userFullName}</div>
                            <div className="text-[11px] font-mono text-slate-500">{b.studentId}</div>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs">{b.paymentCode}</td>
                          <td className="py-3 px-3 font-mono font-extrabold text-amber-600 dark:text-amber-400">
                            {formatMMSS(rem)}
                          </td>
                          <td className="py-3 pl-3 text-xs text-slate-500">{b.holdExpiresAtVn}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )
            ) : activeTab === 'reports' ? (
              (data.reports || []).length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Chưa có báo cáo chiếm chỗ trái phép nào.
                </div>
              ) : (
                <div className="space-y-3">
                  {(data.reports || []).map((rep) => (
                    <div
                      key={rep.id}
                      className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                        rep.status === 'pending'
                          ? 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/70'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-ptit text-white font-mono font-extrabold text-xs">
                            Ghế {rep.seatCode}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {rep.reporterName} ({rep.reporterStudentId})
                          </span>
                          <span className="text-[11px] text-slate-500">{rep.createdAtVn}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              rep.status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : rep.status === 'resolved'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {rep.status === 'pending'
                              ? 'Chờ xử lý'
                              : rep.status === 'resolved'
                              ? 'Đã xử lý'
                              : 'Đã bỏ qua'}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                          {rep.description}
                        </p>
                        {rep.imageUrl && (
                          <a
                            href={rep.imageUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block mt-1"
                          >
                            <img
                              src={rep.imageUrl}
                              alt={`Ảnh báo cáo ${rep.seatCode}`}
                              className="h-24 rounded-lg border border-slate-300 dark:border-slate-700 object-cover"
                            />
                          </a>
                        )}
                        {rep.resolutionNote && (
                          <div className="text-[11px] text-slate-500">
                            Ghi chú xử lý ({rep.handledByName}): {rep.resolutionNote}
                          </div>
                        )}
                      </div>

                      {rep.status === 'pending' && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={processingId === `rep:${rep.id}`}
                            onClick={() => handleResolveReport(rep, 'resolved', false)}
                            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Đánh dấu đã xử lý
                          </button>
                          <button
                            type="button"
                            disabled={processingId === `rep:${rep.id}`}
                            onClick={() => handleResolveReport(rep, 'resolved', true)}
                            className="px-3 py-2 rounded-xl bg-ptit hover:bg-ptit-dark text-white text-xs font-bold cursor-pointer"
                          >
                            Giải phóng ghế &amp; Xử lý
                          </button>
                          <button
                            type="button"
                            disabled={processingId === `rep:${rep.id}`}
                            onClick={() => handleResolveReport(rep, 'dismissed', false)}
                            className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                          >
                            Bỏ qua
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : activeTab === 'lockers' ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                {(data.lockers || []).map((lk) => {
                  const busy = lk.status === 'occupied';
                  return (
                    <div
                      key={lk.code}
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2 text-xs ${
                        busy
                          ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70'
                          : 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                          {lk.code}
                        </span>
                        {busy ? (
                          <Lock className="w-3.5 h-3.5 text-ptit" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                      </div>

                      {busy ? (
                        <div className="space-y-1">
                          <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                            Ghế {lk.seatCode}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 truncate">
                            {lk.assignedStudentId}
                          </div>
                          <div className="text-[11px]">
                            PIN: <strong className="font-mono text-ptit">{lk.pinCode}</strong>
                          </div>
                          <button
                            type="button"
                            disabled={processingId === `lk:${lk.code}`}
                            onClick={() => handleReleaseLocker(lk)}
                            className="w-full mt-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Thu hồi tủ
                          </button>
                        </div>
                      ) : (
                        <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Sẵn sàng cấp phát
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : activeTab === 'completed' ? (
              data.recentCompleted.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Chưa có lượt Checkout nào được ghi nhận.
                </div>
              ) : (
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                      <th className="py-2.5 pr-3">Ghế</th>
                      <th className="py-2.5 px-3">Sinh viên</th>
                      <th className="py-2.5 px-3">Thời lượng</th>
                      <th className="py-2.5 px-3">Phí tính giờ</th>
                      <th className="py-2.5 px-3">Checkout lúc (VN)</th>
                      <th className="py-2.5 pl-3">Nhân viên xác nhận</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recentCompleted.map((b) => (
                      <tr key={b.id}>
                        <td className="py-3 pr-3 font-extrabold text-emerald-600 dark:text-emerald-400">
                          {b.seatCode}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900 dark:text-white">{b.userFullName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{b.studentId}</div>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold">{formatHHMMSS(b.durationSeconds)}</td>
                        <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                          {formatVND(b.totalFee)}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500">{b.checkedOutAtVn}</td>
                        <td className="py-3 pl-3 text-xs text-slate-500">{b.checkedOutByName || '--'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : data.flaggedUsers.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
                <Users className="w-8 h-8 opacity-40" />
                Hiện chưa có tài khoản nào vi phạm giữ chỗ không thanh toán.
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                    <th className="py-2.5 pr-3">Tài khoản</th>
                    <th className="py-2.5 px-3">Trạng thái cấm</th>
                    <th className="py-2.5 px-3">Bậc phạt / Lượt vi phạm</th>
                    <th className="py-2.5 px-3">Mốc Reset (Giờ VN)</th>
                    <th className="py-2.5 pl-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.flaggedUsers.map(({ user, penalty }) => {
                    const banRem =
                      penalty.isBanned && penalty.bannedUntil
                        ? Math.max(0, Math.ceil((new Date(penalty.bannedUntil).getTime() - serverNow) / 1000))
                        : 0;
                    return (
                      <tr key={user.id}>
                        <td className="py-3 pr-3">
                          <div className="font-bold text-slate-900 dark:text-white">{user.fullName}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {user.studentId} • {user.email}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {banRem > 0 ? (
                            <span className="inline-flex flex-col px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-xs">
                              <span>Đang cấm ({penalty.currentTierLabel})</span>
                              <span className="font-mono text-[11px]">Còn {formatBanCountdown(banRem)}</span>
                            </span>
                          ) : (
                            <span className="px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-bold text-xs">
                              Cảnh cáo
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs">
                          <div>
                            Bậc <strong>{penalty.banLevel}/9</strong> • Đang tích:{' '}
                            <strong>
                              {penalty.unpaidHoldCount}/{penalty.strikesNeededForNextBan}
                            </strong>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Tổng không TT trong chu kỳ: {penalty.totalUnpaidHoldsInCycle}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                          {penalty.penaltyResetAtVn || 'Chưa kích hoạt ban 5p'}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            disabled={processingId === user.id}
                            onClick={() => handleUnbanUser(user)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Gỡ cấm / Reset
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
