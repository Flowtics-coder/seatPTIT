// client/src/pages/AdminPage.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Shield,
  BarChart3,
  Armchair,
  Users,
  RefreshCw,
  DollarSign,
  TrendingUp,
  CalendarClock,
  Wrench,
  Search,
  Save,
  Lock,
  Unlock,
  CheckCircle2,
  UserCog,
  AlertTriangle,
  Activity,
  Flame,
} from 'lucide-react';
import { adminApi, seatApi } from '../api/seatptit.api.js';
import { getSocket } from '../api/socket.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Navbar from '../components/Navbar.jsx';
import { formatVND, getStatusLabel } from '../utils/format.js';

const ZONE_OPTIONS = [
  { key: 'ALL', label: 'Tất cả khu (148)' },
  { key: 'PTIT_PC', label: 'PTIT PC (24)' },
  { key: 'PC_12', label: 'Bàn đôi (12)' },
  { key: 'GHE_DON', label: 'Ghế đơn (96)' },
  { key: 'CUA_SO', label: 'Cửa sổ (16)' },
];

const ROLE_META = {
  admin: {
    label: 'Admin',
    badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  },
  receptionist: {
    label: 'Receptionist',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  student: {
    label: 'Sinh viên',
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
};

export default function AdminPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'seats' | 'users'
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');

  // Tab 1: Overview & Hourly stats + Config
  const [overview, setOverview] = useState(null);
  const [chartRange, setChartRange] = useState('today'); // 'today' | 'total'
  const [configDraft, setConfigDraft] = useState({
    mode: 'normal',
    holdDurationMinutes: 5,
    awayMaxMinutes: 20,
    defaultSessionHours: 2,
  });

  // Tab 2: Seats & Pricing
  const [seats, setSeats] = useState([]);
  const [zonePriceInputs, setZonePriceInputs] = useState({
    PTIT_PC: '5000',
    PC_12: '5000',
    GHE_DON: '5000',
    CUA_SO: '5000',
  });
  const [seatPriceInputs, setSeatPriceInputs] = useState({});
  const [seatSearch, setSeatSearch] = useState('');
  const [seatZoneFilter, setSeatZoneFilter] = useState('ALL');
  const [seatStatusFilter, setSeatStatusFilter] = useState('all'); // 'all' | 'available' | 'maintenance' | 'busy'

  // Tab 3: Users & Roles
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');

  const loadAll = useCallback(
    async ({ silent = false } = {}) => {
      try {
        const [ovRes, seatRes, userRes] = await Promise.all([
          adminApi.overview(),
          seatApi.list(),
          adminApi.listUsers(),
        ]);

        const ovData = ovRes.data;
        setOverview(ovData);

        if (ovData?.libraryConfig) {
          setConfigDraft({
            mode: ovData.libraryConfig.mode || 'normal',
            holdDurationMinutes: ovData.libraryConfig.holdDurationMinutes ?? 5,
            awayMaxMinutes: ovData.libraryConfig.awayMaxMinutes ?? 20,
            defaultSessionHours: ovData.libraryConfig.defaultSessionHours ?? 2,
          });
        }

        if (ovData?.zones) {
          setZonePriceInputs((prev) => {
            const next = { ...prev };
            ovData.zones.forEach((z) => {
              next[z.code] = String(z.pricePerHour);
            });
            return next;
          });
        }

        const seatList = seatRes.data.seats || [];
        setSeats(seatList);
        setSeatPriceInputs((prev) => {
          const next = { ...prev };
          seatList.forEach((s) => {
            if (next[s.code] === undefined) {
              next[s.code] = String(s.pricePerHour);
            }
          });
          return next;
        });

        setUsers(userRes.data.users || []);
      } catch (err) {
        if (!silent) {
          showToast(err.message || 'Không thể tải dữ liệu Quản trị Admin', 'danger');
        }
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadAll();
    const socket = getSocket();
    const onSeatsUpdated = () => {
      loadAll({ silent: true });
    };
    socket.on('seats:updated', onSeatsUpdated);
    socket.on('connect', onSeatsUpdated);
    return () => {
      socket.off('seats:updated', onSeatsUpdated);
      socket.off('connect', onSeatsUpdated);
    };
  }, [loadAll]);

  // Filtered seats for Tab 2
  const filteredSeats = useMemo(() => {
    const q = seatSearch.trim().toUpperCase();
    return seats.filter((s) => {
      if (seatZoneFilter !== 'ALL' && s.zone !== seatZoneFilter) return false;
      if (seatStatusFilter === 'maintenance' && !s.isMaintenance) return false;
      if (seatStatusFilter === 'available' && (s.status !== 'available' || s.isMaintenance)) return false;
      if (seatStatusFilter === 'busy' && s.status === 'available') return false;
      if (q && !s.code.includes(q) && !s.zoneName.toUpperCase().includes(q)) return false;
      return true;
    });
  }, [seats, seatSearch, seatZoneFilter, seatStatusFilter]);

  // Filtered users for Tab 3
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (
        q &&
        !u.fullName.toLowerCase().includes(q) &&
        !u.studentId.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, userSearch, userRoleFilter]);

  const handleToggleMaintenance = async (seat) => {
    const nextMaint = !seat.isMaintenance;
    setBusyKey(`maint:${seat.code}`);
    try {
      const res = await adminApi.updateSeat(seat.code, { isMaintenance: nextMaint });
      showToast(res.data.message || `Đã cập nhật ghế ${seat.code}`, 'success');
      await loadAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể thay đổi trạng thái bảo trì', 'danger');
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveSeatPrice = async (seat) => {
    const rate = Number(seatPriceInputs[seat.code]);
    if (!Number.isFinite(rate) || rate < 0 || rate > 500000) {
      showToast('Đơn giá phải là số hợp lệ từ 0 đến 500.000đ', 'warning');
      return;
    }
    setBusyKey(`price:${seat.code}`);
    try {
      const res = await adminApi.updateSeat(seat.code, { hourlyRate: rate });
      showToast(res.data.message || `Đã cập nhật giá ghế ${seat.code}`, 'success');
      await loadAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật đơn giá ghế', 'danger');
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveZonePrice = async (zoneCode) => {
    const rate = Number(zonePriceInputs[zoneCode]);
    if (!Number.isFinite(rate) || rate < 0 || rate > 500000) {
      showToast('Đơn giá khu vực phải từ 0 đến 500.000đ/giờ', 'warning');
      return;
    }
    setBusyKey(`zone:${zoneCode}`);
    try {
      const res = await adminApi.updateSeat(zoneCode, { hourlyRate: rate, applyToZone: true });
      // Cập nhật luôn input từng ghế thuộc khu đó
      setSeatPriceInputs((prev) => {
        const next = { ...prev };
        seats.forEach((s) => {
          if (s.zone === zoneCode) next[s.code] = String(Math.round(rate));
        });
        return next;
      });
      showToast(res.data.message || `Đã cập nhật đơn giá khu ${zoneCode}`, 'success');
      await loadAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật giá khu vực', 'danger');
    } finally {
      setBusyKey('');
    }
  };

  const handleChangeUserRole = async (targetUser, nextRole) => {
    if (targetUser.role === nextRole) return;
    setBusyKey(`role:${targetUser.id}`);
    try {
      const res = await adminApi.updateUserRole(targetUser.id, nextRole);
      showToast(res.data.message || 'Đã cập nhật vai trò người dùng', 'success');
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: nextRole } : u))
      );
    } catch (err) {
      showToast(err.message || 'Không thể đổi vai trò người dùng', 'danger');
    } finally {
      setBusyKey('');
    }
  };

  const handleApplyModePreset = async (mode) => {
    setBusyKey(`cfg:${mode}`);
    try {
      const res = await adminApi.updateConfig({ mode, applyModePreset: true });
      showToast(res.data.message || 'Đã chuyển chế độ vận hành', 'success');
      await loadAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật cấu hình', 'danger');
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveCustomConfig = async (e) => {
    e.preventDefault();
    setBusyKey('cfg:save');
    try {
      const res = await adminApi.updateConfig(configDraft);
      showToast(res.data.message || 'Đã lưu cấu hình thư viện', 'success');
      await loadAll({ silent: true });
    } catch (err) {
      showToast(err.message || 'Không thể lưu cấu hình', 'danger');
    } finally {
      setBusyKey('');
    }
  };

  const kpis = overview?.kpis || {
    bookingsToday: 0,
    totalBookings: 0,
    completedBookings: 0,
    activeBookings: 0,
    pendingBookings: 0,
    revenueToday: 0,
    totalRevenue: 0,
    totalSeats: 148,
    availableSeats: 148,
    pendingSeats: 0,
    occupiedSeats: 0,
    maintenanceSeats: 0,
    occupancyRate: 0,
    totalUsers: 0,
  };

  const hourlyStats = overview?.hourlyStats || [];
  const maxHourlyVal = useMemo(() => {
    const vals = hourlyStats.map((h) => (chartRange === 'today' ? h.todayCount : h.totalCount));
    return Math.max(1, ...vals);
  }, [hourlyStats, chartRange]);

  const peakHour = useMemo(() => {
    if (!hourlyStats.length) return null;
    return hourlyStats.reduce((best, item) => {
      const v = chartRange === 'today' ? item.todayCount : item.totalCount;
      const bv = chartRange === 'today' ? best.todayCount : best.totalCount;
      return v > bv ? item : best;
    }, hourlyStats[0]);
  }, [hourlyStats, chartRange]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-5 space-y-5">
        {/* Top Admin Header + Tab Navigation */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70">
              <Shield className="w-3.5 h-3.5" />
              Quản trị hệ thống • Admin Console
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
              Bảng điều khiển Quản trị Seat<span className="text-ptit">PTIT</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Theo dõi doanh thu, tỷ lệ lấp đầy theo khu, khóa bảo trì 148 ghế realtime và phân quyền tài khoản.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'overview', label: 'Thống kê & Khung giờ', icon: BarChart3 },
              { key: 'seats', label: `Quản lý Ghế & Giá (${seats.length || 148})`, icon: Armchair },
              { key: 'users', label: `Phân quyền Tài khoản (${users.length})`, icon: Users },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                    activeTab === tab.key
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {tab.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => loadAll()}
              title="Làm mới dữ liệu"
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-16 flex flex-col items-center justify-center gap-3 text-sm text-slate-500">
            <div className="w-8 h-8 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin" />
            Đang tải dữ liệu quản trị SeatPTIT...
          </div>
        ) : activeTab === 'overview' ? (
          /* ================= TAB 1: THỐNG KÊ & KHUNG GIỜ ================= */
          <div className="space-y-5">
            {/* 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Tổng doanh thu (đã Checkout)
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <DollarSign className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {formatVND(kpis.totalRevenue)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Hôm nay: <strong className="text-slate-800 dark:text-slate-200">{formatVND(kpis.revenueToday)}</strong> • {kpis.completedBookings} lượt hoàn tất
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Lượt đặt chỗ
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <CalendarClock className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {kpis.bookingsToday}{' '}
                  <span className="text-xs font-bold text-slate-400">hôm nay</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tổng cộng: <strong className="text-slate-800 dark:text-slate-200">{kpis.totalBookings}</strong> lượt • Đang ngồi: <strong>{kpis.activeBookings}</strong>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Tỷ lệ lấp đầy hiện tại
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-ptit dark:text-rose-400 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-ptit dark:text-rose-400">
                  {kpis.occupancyRate}%
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Đang dùng/giữ: <strong>{kpis.occupiedSeats + kpis.pendingSeats}</strong> • Trống: <strong className="text-emerald-600 dark:text-emerald-400">{kpis.availableSeats}</strong>/{kpis.totalSeats}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Tài khoản &amp; Bảo trì ghế
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Wrench className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {kpis.totalUsers}{' '}
                  <span className="text-xs font-bold text-slate-400">tài khoản</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ghế khóa bảo trì:{' '}
                  <strong className={kpis.maintenanceSeats > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-800 dark:text-slate-200'}>
                    {kpis.maintenanceSeats} ghế
                  </strong>
                </div>
              </div>
            </div>

            {/* Occupancy by 4 Zones + Hourly Bar Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 5 cols: Occupancy by Zone */}
              <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Tỷ lệ lấp đầy theo 4 khu vực
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cập nhật tức thì qua Socket.IO (148 chỗ ngồi)
                  </p>
                </div>

                <div className="space-y-3.5">
                  {(overview?.zones || []).map((z) => (
                    <div
                      key={z.code}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                            {z.shortName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatVND(z.pricePerHour)}/giờ • Tổng {z.total} ghế
                          </div>
                        </div>
                        <span className="text-sm font-black text-indigo-600 dark:text-indigo-400">
                          {z.occupancyRate}%
                        </span>
                      </div>

                      <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-ptit transition-all duration-500"
                          style={{ width: `${Math.min(100, z.occupancyRate)}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="text-emerald-600 dark:text-emerald-400">Trống: {z.available}</span>
                        <span className="text-amber-600 dark:text-amber-400">Đợi TT: {z.pending}</span>
                        <span className="text-rose-600 dark:text-rose-400">Đã đặt: {z.occupied}</span>
                        {z.maintenance > 0 && (
                          <span className="text-slate-500 dark:text-slate-300">Bảo trì: {z.maintenance}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right 7 cols: Hourly Bar Chart */}
              <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                      Biểu đồ lượt đặt theo khung giờ (Giờ VN)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {peakHour && (chartRange === 'today' ? peakHour.todayCount : peakHour.totalCount) > 0
                        ? `Khung giờ cao điểm: ${peakHour.label} (${
                            chartRange === 'today' ? peakHour.todayCount : peakHour.totalCount
                          } lượt)`
                        : 'Phân bố lượt giữ/đặt chỗ theo 24 khung giờ trong ngày'}
                    </p>
                  </div>

                  <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setChartRange('today')}
                      className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                        chartRange === 'today'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Hôm nay
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartRange('total')}
                      className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                        chartRange === 'total'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Tất cả
                    </button>
                  </div>
                </div>

                {/* 24-Hour Responsive Bar Chart */}
                <div className="overflow-x-auto pt-4 pb-1">
                  <div className="min-w-[540px] h-60 flex items-end gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 px-1">
                    {hourlyStats.map((slot) => {
                      const val = chartRange === 'today' ? slot.todayCount : slot.totalCount;
                      const heightPct = val > 0 ? Math.max(10, Math.round((val / maxHourlyVal) * 100)) : 3;
                      const isPeak = peakHour && peakHour.hour === slot.hour && val > 0;
                      return (
                        <div
                          key={slot.hour}
                          title={`${slot.label}: ${val} lượt đặt`}
                          className="flex-1 h-full flex flex-col items-center justify-end gap-1 group"
                        >
                          <span
                            className={`text-[10px] font-extrabold transition ${
                              val > 0
                                ? isPeak
                                  ? 'text-ptit dark:text-rose-400'
                                  : 'text-slate-700 dark:text-slate-200'
                                : 'text-transparent group-hover:text-slate-400'
                            }`}
                          >
                            {val}
                          </span>
                          <div className="w-full flex-1 flex items-end">
                            <div
                              className={`w-full rounded-t-md transition-all duration-300 ${
                                val === 0
                                  ? 'bg-slate-200/70 dark:bg-slate-800'
                                  : isPeak
                                  ? 'bg-gradient-to-t from-ptit to-rose-400 shadow-sm'
                                  : 'bg-gradient-to-t from-indigo-600 to-sky-400 hover:from-indigo-500 hover:to-sky-300'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="text-[9px] font-mono text-slate-500 dark:text-slate-400">
                            {String(slot.hour).padStart(2, '0')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Trục ngang: Khung giờ 00h – 23h (UTC+7)</span>
                  <span className="inline-flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" /> Lượt đặt
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-ptit" /> Cao điểm
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* Phân tích Hành vi (No-show / Overstay / Hiệu suất thấp) & Chế độ Mùa thi vs Ngày thường */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 7 cols: Behavior Analytics */}
              <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <Activity className="w-4 h-4 text-ptit" />
                      Phân tích hành vi &ldquo;Ngồi lâu – Hiệu suất thấp&rdquo;
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Theo dõi tỷ lệ No-show (đặt không đến), Overstay (ngồi quá giờ) và quá hạn Tạm nghỉ 20p
                    </p>
                  </div>
                </div>

                {(() => {
                  const bm = overview?.behaviorMetrics || {
                    noShowCount: 0,
                    noShowRate: 0,
                    overstayCount: 0,
                    overstayRate: 0,
                    awayTimeoutCount: 0,
                    lowEfficiencyCount: 0,
                    avgSessionMinutes: 0,
                    reportCount: 0,
                    pendingReportCount: 0,
                    scheduledCount: 0,
                    waitlistCount: 0,
                  };
                  return (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
                          <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                            Tỷ lệ No-show
                          </div>
                          <div className="text-xl font-black text-amber-700 dark:text-amber-400">
                            {bm.noShowRate}%
                          </div>
                          <div className="text-[10.5px] text-slate-500 mt-0.5">
                            {bm.noShowCount} lượt quá hạn/bỏ lịch
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
                          <div className="text-[11px] font-semibold text-rose-800 dark:text-rose-300">
                            Tỷ lệ Overstay
                          </div>
                          <div className="text-xl font-black text-ptit dark:text-rose-400">
                            {bm.overstayRate}%
                          </div>
                          <div className="text-[10.5px] text-slate-500 mt-0.5">
                            {bm.overstayCount} phiên quá giờ dự kiến
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/60">
                          <div className="text-[11px] font-semibold text-orange-800 dark:text-orange-300">
                            Quá hạn Tạm nghỉ
                          </div>
                          <div className="text-xl font-black text-orange-600 dark:text-orange-400">
                            {bm.awayTimeoutCount}
                          </div>
                          <div className="text-[10.5px] text-slate-500 mt-0.5">
                            Hiệu suất thấp (&gt;3h): {bm.lowEfficiencyCount}
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            TB mỗi phiên / Báo cáo
                          </div>
                          <div className="text-xl font-black text-slate-900 dark:text-white">
                            {bm.avgSessionMinutes}p
                          </div>
                          <div className="text-[10.5px] text-slate-500 mt-0.5">
                            {bm.reportCount} báo cáo ({bm.pendingReportCount} chờ)
                          </div>
                        </div>
                      </div>

                      {/* Visual comparison bars */}
                      <div className="space-y-2.5 pt-1">
                        <div>
                          <div className="flex justify-between text-xs font-semibold mb-1">
                            <span className="text-slate-700 dark:text-slate-300">
                              No-show (Giữ chỗ / Đặt lịch nhưng không đến)
                            </span>
                            <span className="font-mono text-amber-600">{bm.noShowRate}%</span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-amber-500 rounded-full transition-all"
                              style={{ width: `${Math.min(100, Math.max(2, bm.noShowRate))}%` }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs font-semibold mb-1">
                            <span className="text-slate-700 dark:text-slate-300">
                              Overstay (Ngồi quá giờ dự kiến / Bỏ ghế quá 20p)
                            </span>
                            <span className="font-mono text-ptit">{bm.overstayRate}%</span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-ptit rounded-full transition-all"
                              style={{ width: `${Math.min(100, Math.max(2, bm.overstayRate))}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span>
                          Tủ đồ đang thuê: <strong className="text-slate-800 dark:text-slate-200">{kpis.occupiedLockers || 0}/16</strong>
                        </span>
                        <span>
                          Đang trong hàng chờ: <strong className="text-slate-800 dark:text-slate-200">{bm.waitlistCount}</strong>
                        </span>
                        <span>
                          Lịch đặt trước: <strong className="text-slate-800 dark:text-slate-200">{bm.scheduledCount}</strong>
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right 5 cols: Exam Mode vs Normal Mode Config */}
              <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Flame className="w-4 h-4 text-amber-500" />
                    Chế độ vận hành linh hoạt
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Điều chỉnh nhanh thời gian giữ chỗ &amp; tạm nghỉ theo mùa thi hoặc ngày thường
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={busyKey === 'cfg:normal'}
                    onClick={() => handleApplyModePreset('normal')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      configDraft.mode === 'normal'
                        ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-extrabold">Ngày thường</div>
                    <div className="text-[11px] opacity-80 mt-0.5">Giữ chỗ 5p • Nghỉ 20p</div>
                  </button>

                  <button
                    type="button"
                    disabled={busyKey === 'cfg:exam'}
                    onClick={() => handleApplyModePreset('exam')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      configDraft.mode === 'exam'
                        ? 'bg-rose-50 dark:bg-rose-950/40 border-ptit text-ptit dark:text-rose-200'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-extrabold">Mùa thi Cao điểm</div>
                    <div className="text-[11px] opacity-80 mt-0.5">Giữ chỗ 3p • Nghỉ 15p</div>
                  </button>
                </div>

                <form onSubmit={handleSaveCustomConfig} className="space-y-3 text-xs pt-1">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                        Giữ chỗ (phút)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={configDraft.holdDurationMinutes}
                        onChange={(e) =>
                          setConfigDraft((c) => ({ ...c, holdDurationMinutes: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                        Tạm nghỉ (phút)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={60}
                        value={configDraft.awayMaxMinutes}
                        onChange={(e) =>
                          setConfigDraft((c) => ({ ...c, awayMaxMinutes: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                        Phiên mặc định (h)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={configDraft.defaultSessionHours}
                        onChange={(e) =>
                          setConfigDraft((c) => ({ ...c, defaultSessionHours: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busyKey === 'cfg:save'}
                    className="w-full h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {busyKey === 'cfg:save' ? 'Đang lưu...' : 'Lưu thông số tùy chỉnh'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : activeTab === 'seats' ? (
          /* ================= TAB 2: QUẢN LÝ GHẾ & GIÁ ================= */
          <div className="space-y-5">
            {/* Zone Bulk Pricing */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3.5">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Cập nhật nhanh đơn giá theo Khu vực
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Áp dụng đơn giá mới (VNĐ/giờ) cho toàn bộ ghế trong khu và đồng bộ ngay lập tức qua Socket.IO.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(overview?.zones || []).map((z) => (
                  <div
                    key={z.code}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {z.shortName}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                        {z.total} ghế
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={500000}
                        step={1000}
                        value={zonePriceInputs[z.code] ?? ''}
                        onChange={(e) =>
                          setZonePriceInputs((prev) => ({ ...prev, [z.code]: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        disabled={busyKey === `zone:${z.code}`}
                        onClick={() => handleSaveZonePrice(z.code)}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Lưu
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 148-Seat Search, Maintenance Toggle & Individual Price */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {ZONE_OPTIONS.map((zo) => (
                    <button
                      key={zo.key}
                      type="button"
                      onClick={() => setSeatZoneFilter(zo.key)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        seatZoneFilter === zo.key
                          ? 'bg-ptit text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {zo.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={seatStatusFilter}
                    onChange={(e) => setSeatStatusFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="all">Mọi trạng thái</option>
                    <option value="available">Còn trống</option>
                    <option value="maintenance">Đang khóa bảo trì</option>
                    <option value="busy">Đang ngồi / Đợi TT</option>
                  </select>

                  <div className="relative w-48">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={seatSearch}
                      onChange={(e) => setSeatSearch(e.target.value)}
                      placeholder="Tìm mã ghế (PT01, GD010...)"
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800/95 border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase text-slate-500 dark:text-slate-400 z-10">
                    <tr>
                      <th className="py-2.5 px-4">Mã ghế</th>
                      <th className="py-2.5 px-3">Khu vực</th>
                      <th className="py-2.5 px-3">Trạng thái</th>
                      <th className="py-2.5 px-3">Đơn giá (VNĐ/giờ)</th>
                      <th className="py-2.5 px-4 text-right">Khóa bảo trì</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredSeats.map((s) => {
                      const isBusy = s.status !== 'available';
                      return (
                        <tr key={s.code} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-extrabold font-mono text-slate-900 dark:text-white">
                            {s.code}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300">
                            {s.zoneName}
                          </td>
                          <td className="py-2.5 px-3">
                            {s.isMaintenance ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                                <Wrench className="w-3 h-3" /> Đang bảo trì
                              </span>
                            ) : s.status === 'available' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                <CheckCircle2 className="w-3 h-3" /> {getStatusLabel(s.status)}
                              </span>
                            ) : s.status === 'pending_payment' ? (
                              <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                {getStatusLabel(s.status)}
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                {getStatusLabel(s.status)}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5 max-w-[190px]">
                              <input
                                type="number"
                                min={0}
                                max={500000}
                                step={1000}
                                value={seatPriceInputs[s.code] ?? String(s.pricePerHour)}
                                onChange={(e) =>
                                  setSeatPriceInputs((prev) => ({ ...prev, [s.code]: e.target.value }))
                                }
                                className="w-24 px-2 py-1 rounded-lg text-xs font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                              />
                              <button
                                type="button"
                                disabled={busyKey === `price:${s.code}`}
                                onClick={() => handleSaveSeatPrice(s)}
                                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-indigo-600 dark:bg-slate-700 dark:hover:bg-indigo-600 disabled:opacity-50 text-white text-[11px] font-bold transition cursor-pointer"
                              >
                                Lưu
                              </button>
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              disabled={busyKey === `maint:${s.code}` || (!s.isMaintenance && isBusy)}
                              onClick={() => handleToggleMaintenance(s)}
                              title={
                                !s.isMaintenance && isBusy
                                  ? 'Không thể khóa bảo trì khi ghế đang có người giữ hoặc ngồi'
                                  : s.isMaintenance
                                  ? 'Mở lại ghế để sinh viên đặt chỗ'
                                  : 'Khóa bảo trì (chặn đặt chỗ)'
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                s.isMaintenance
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                              }`}
                            >
                              {s.isMaintenance ? (
                                <>
                                  <Unlock className="w-3.5 h-3.5" /> Mở bảo trì
                                </>
                              ) : (
                                <>
                                  <Lock className="w-3.5 h-3.5" /> Khóa bảo trì
                                </>
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredSeats.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                          Không tìm thấy ghế nào khớp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* ================= TAB 3: PHÂN QUYỀN TÀI KHOẢN ================= */
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <UserCog className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Danh sách tài khoản &amp; Phân quyền ({filteredUsers.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Đổi nhanh vai trò giữa Sinh viên, Receptionist và Admin.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="all">Tất cả vai trò</option>
                  <option value="admin">Admin</option>
                  <option value="receptionist">Receptionist</option>
                  <option value="student">Sinh viên</option>
                </select>

                <div className="relative w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Tìm tên, MSV hoặc email..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4">Người dùng</th>
                    <th className="py-3 px-3">Mã SV / NV</th>
                    <th className="py-3 px-3">Email</th>
                    <th className="py-3 px-3">Vai trò hiện tại</th>
                    <th className="py-3 px-4 text-right">Đổi vai trò</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredUsers.map((u) => {
                    const isSelf = String(u.id) === String(currentUser?.id);
                    const meta = ROLE_META[u.role] || ROLE_META.student;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            {u.fullName}
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                                Bạn
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                          {u.studentId}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                          {u.email}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-lg border text-[11px] font-extrabold ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <select
                            aria-label={`Đổi vai trò cho ${u.fullName}`}
                            disabled={isSelf || busyKey === `role:${u.id}`}
                            value={u.role}
                            onChange={(e) => handleChangeUserRole(u, e.target.value)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:border-indigo-500 cursor-pointer"
                          >
                            <option value="student">student (Sinh viên)</option>
                            <option value="receptionist">receptionist (Lễ tân)</option>
                            <option value="admin">admin (Quản trị viên)</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                        Không tìm thấy tài khoản nào phù hợp.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
