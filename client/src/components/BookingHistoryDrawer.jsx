// client/src/components/BookingHistoryDrawer.jsx
// Flat monochrome slide-over activity ledger with summary stats, status filters,
// search, chronological date grouping, expandable audit details & 1-click seat jump.
import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Search,
  Clock,
  ChevronDown,
  Copy,
  Check,
  ArrowUpRight,
  Calendar,
  History,
} from 'lucide-react';
import {
  formatDurationShort,
  formatHHMMSS,
  formatVND,
  formatVietnamDateOnly,
  formatVietnamTimeOnly,
  getBookingStatusLabel,
} from '../utils/format.js';

const STATUS_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'ongoing', label: 'Đang dùng' },
  { key: 'completed', label: 'Hoàn tất' },
  { key: 'voided', label: 'Hủy / Hết hạn' },
];

function getStatusMeta(status) {
  switch (status) {
    case 'completed':
      return {
        dot: 'bg-emerald-600 dark:bg-emerald-500',
        bar: 'bg-emerald-600 dark:bg-emerald-500',
        label: 'Đã Checkout',
      };
    case 'active':
      return {
        dot: 'bg-ptit',
        bar: 'bg-ptit',
        label: 'Đang tính giờ',
      };
    case 'pending_payment':
      return {
        dot: 'bg-amber-500',
        bar: 'bg-amber-500',
        label: 'Chờ thanh toán',
      };
    case 'expired':
      return {
        dot: 'bg-zinc-400 dark:bg-zinc-500',
        bar: 'bg-zinc-300 dark:bg-zinc-700',
        label: 'Quá hạn 5p',
      };
    case 'cancelled':
      return {
        dot: 'bg-zinc-400 dark:bg-zinc-500',
        bar: 'bg-zinc-300 dark:bg-zinc-700',
        label: 'Đã hủy chưa TT',
      };
    default:
      return {
        dot: 'bg-zinc-400',
        bar: 'bg-zinc-300',
        label: getBookingStatusLabel(status),
      };
  }
}

function getRelativeDateHeading(dateStr) {
  const now = new Date();
  const todayStr = formatVietnamDateOnly(now.toISOString());
  const yestStr = formatVietnamDateOnly(new Date(now.getTime() - 86400000).toISOString());
  if (dateStr === todayStr) return `Hôm nay • ${dateStr}`;
  if (dateStr === yestStr) return `Hôm qua • ${dateStr}`;
  return dateStr;
}

export default function BookingHistoryDrawer({
  open,
  history = [],
  onClose,
  onLocateSeat,
}) {
  const [statusTab, setStatusTab] = useState('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const summary = useMemo(() => {
    let completed = 0;
    let ongoing = 0;
    let voided = 0;
    let totalDurationSec = 0;
    let totalSpend = 0;

    history.forEach((item) => {
      if (item.status === 'completed') {
        completed += 1;
        totalDurationSec += Number(item.durationSeconds) || 0;
        totalSpend += Number(item.totalFee) || 0;
      } else if (item.status === 'active' || item.status === 'pending_payment') {
        ongoing += 1;
        if (item.status === 'active') {
          totalDurationSec += Number(item.elapsedSeconds) || 0;
        }
      } else {
        voided += 1;
      }
    });

    return {
      total: history.length,
      completed,
      ongoing,
      voided,
      totalDurationSec,
      totalSpend,
    };
  }, [history]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (statusTab === 'ongoing' && item.status !== 'active' && item.status !== 'pending_payment') {
        return false;
      }
      if (statusTab === 'completed' && item.status !== 'completed') {
        return false;
      }
      if (statusTab === 'voided' && item.status !== 'cancelled' && item.status !== 'expired') {
        return false;
      }
      if (!q) return true;
      return (
        (item.seatCode || '').toLowerCase().includes(q) ||
        (item.seatZoneName || '').toLowerCase().includes(q) ||
        (item.paymentCode || '').toLowerCase().includes(q) ||
        getStatusMeta(item.status).label.toLowerCase().includes(q)
      );
    });
  }, [history, statusTab, query]);

  const groupedByDate = useMemo(() => {
    const map = new Map();
    filteredItems.forEach((item) => {
      const refIso = item.holdStartedAt || item.createdAt;
      const dateKey = formatVietnamDateOnly(refIso);
      if (!map.has(dateKey)) {
        map.set(dateKey, { dateKey, items: [], daySpend: 0 });
      }
      const bucket = map.get(dateKey);
      bucket.items.push(item);
      if (item.status === 'completed') {
        bucket.daySpend += Number(item.totalFee) || 0;
      }
    });
    return Array.from(map.values());
  }, [filteredItems]);

  const tabCounts = {
    all: summary.total,
    ongoing: summary.ongoing,
    completed: summary.completed,
    voided: summary.voided,
  };

  const handleCopy = async (e, id, text) => {
    e.stopPropagation();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(''), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/45 backdrop-blur-[2px] animate-ui-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Lịch sử đặt chỗ"
        className="w-full max-w-[540px] h-full bg-white dark:bg-[#111113] border-l border-zinc-200 dark:border-zinc-800 flex flex-col animate-ui-drawer"
      >
        {/* Top Drawer Header */}
        <div className="shrink-0 px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
              <History className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 tracking-tight">
                Lịch sử đặt chỗ
              </h2>
              <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                Theo dõi phiên ngồi, thời lượng và chi phí theo từng ngày
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng lịch sử"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary KPI Strip (4 hairline cells, tabular-nums) */}
        <div className="shrink-0 grid grid-cols-4 divide-x divide-zinc-200 dark:divide-zinc-800 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141417]">
          <div className="px-3.5 py-3">
            <div className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
              Tổng lượt
            </div>
            <div className="text-base font-bold text-zinc-950 dark:text-zinc-50 tabular-nums mt-0.5">
              {summary.total}
            </div>
          </div>
          <div className="px-3.5 py-3">
            <div className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
              Hoàn tất
            </div>
            <div className="text-base font-bold text-zinc-950 dark:text-zinc-50 tabular-nums mt-0.5 flex items-baseline gap-1">
              <span>{summary.completed}</span>
              {summary.total > 0 && (
                <span className="text-[10.5px] font-normal text-zinc-400 dark:text-zinc-500">
                  {Math.round((summary.completed / summary.total) * 100)}%
                </span>
              )}
            </div>
          </div>
          <div className="px-3.5 py-3">
            <div className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
              Tổng thời gian
            </div>
            <div className="text-base font-bold text-zinc-950 dark:text-zinc-50 tabular-nums mt-0.5 truncate">
              {formatDurationShort(summary.totalDurationSec)}
            </div>
          </div>
          <div className="px-3.5 py-3">
            <div className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
              Tổng chi phí
            </div>
            <div className="text-base font-bold text-zinc-950 dark:text-zinc-50 tabular-nums mt-0.5 truncate">
              {formatVND(summary.totalSpend)}
            </div>
          </div>
        </div>

        {/* Filter Tabs & Search Bar */}
        <div className="shrink-0 px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 space-y-2.5 bg-white dark:bg-[#111113]">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
            {STATUS_TABS.map((tab) => {
              const active = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusTab(tab.key)}
                  className={`flex-1 py-1.5 px-2 rounded-md text-[11.5px] font-medium transition-[background-color,color] duration-150 cursor-pointer flex items-center justify-center gap-1 tabular-nums ${
                    active
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-semibold border border-zinc-200/80 dark:border-zinc-700'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <span className="truncate">{tab.label}</span>
                  <span className="text-[10.5px] opacity-65">{tabCounts[tab.key]}</span>
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Lọc nhanh theo mã ghế (CS01, PC01), khu vực, mã thanh toán..."
              className="w-full h-9 pl-8 pr-8 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                aria-label="Xóa từ khóa lọc"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Chronological Date-Grouped Timeline List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {groupedByDate.length === 0 ? (
            <div className="py-14 text-center space-y-1.5">
              <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {history.length === 0
                  ? 'Chưa có lượt đặt chỗ nào'
                  : 'Không tìm thấy lượt đặt chỗ phù hợp'}
              </div>
              <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                {history.length === 0
                  ? 'Chọn một ghế trống trên sơ đồ để bắt đầu phiên ngồi đầu tiên.'
                  : 'Thử đổi bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm.'}
              </p>
            </div>
          ) : (
            groupedByDate.map((group) => (
              <section key={group.dateKey} className="space-y-2">
                {/* Date Group Header */}
                <div className="sticky top-0 z-10 py-1 bg-white/95 dark:bg-[#111113]/95 backdrop-blur-xs flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <Calendar className="w-3 h-3" />
                    {getRelativeDateHeading(group.dateKey)}
                  </span>
                  <span className="text-zinc-400 dark:text-zinc-500 tabular-nums">
                    {group.items.length} lượt
                    {group.daySpend > 0 ? ` · ${formatVND(group.daySpend)}` : ''}
                  </span>
                </div>

                {/* Hairline List Container */}
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200/80 dark:divide-zinc-800/80 overflow-hidden bg-white dark:bg-[#141417]">
                  {group.items.map((item) => {
                    const meta = getStatusMeta(item.status);
                    const isExpanded = expandedId === item.id;
                    const startTime = formatVietnamTimeOnly(item.paidAt || item.holdStartedAt);
                    const endTime = item.checkedOutAt
                      ? formatVietnamTimeOnly(item.checkedOutAt)
                      : null;
                    const displayFee =
                      item.status === 'completed'
                        ? formatVND(item.totalFee)
                        : item.status === 'active'
                        ? formatVND(item.estimatedFee)
                        : '—';

                    return (
                      <div key={item.id} className="relative">
                        {/* Left subtle 2px status line */}
                        <span
                          className={`absolute left-0 top-0 bottom-0 w-[2.5px] ${meta.bar}`}
                          aria-hidden="true"
                        />

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : item.id)}
                          className="w-full text-left pl-4 pr-3.5 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors flex items-center gap-3 cursor-pointer"
                        >
                          {/* Seat Code Monospace Pill */}
                          <div className="w-14 shrink-0 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            {item.seatCode}
                          </div>

                          {/* Center Metadata */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                {item.seatZoneName}
                              </span>
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50 dark:bg-zinc-900 text-[10.5px] font-medium text-zinc-700 dark:text-zinc-300 shrink-0">
                                <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                                {meta.label}
                              </span>
                            </div>

                            <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 opacity-70" />
                                {endTime ? `${startTime} → ${endTime}` : `Lúc ${startTime}`}
                              </span>
                              {item.status === 'completed' && (
                                <>
                                  <span className="opacity-40">•</span>
                                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                                    Ngồi {formatDurationShort(item.durationSeconds)}
                                  </span>
                                </>
                              )}
                              {item.status === 'active' && (
                                <>
                                  <span className="opacity-40">•</span>
                                  <span className="font-medium text-ptit dark:text-red-400">
                                    Đang mở phiên
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Right Cost & Expand Chevron */}
                          <div className="shrink-0 text-right flex items-center gap-2">
                            <div>
                              <div
                                className={`text-xs font-bold tabular-nums ${
                                  item.status === 'completed' || item.status === 'active'
                                    ? 'text-zinc-950 dark:text-zinc-50'
                                    : 'text-zinc-400 dark:text-zinc-500'
                                }`}
                              >
                                {displayFee}
                              </div>
                              {item.status === 'completed' && (
                                <div className="text-[10px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                                  {formatVND(item.pricePerHour || 5000)}/h
                                </div>
                              )}
                            </div>
                            <ChevronDown
                              className={`w-4 h-4 text-zinc-400 transition-transform duration-150 ${
                                isExpanded ? 'rotate-180 text-zinc-700 dark:text-zinc-200' : ''
                              }`}
                            />
                          </div>
                        </button>

                        {/* Expandable Audit Details */}
                        {isExpanded && (
                          <div className="pl-4 pr-3.5 pb-3.5 pt-2 bg-zinc-50/80 dark:bg-zinc-950/50 border-t border-zinc-200/70 dark:border-zinc-800/70 space-y-2.5 text-[11.5px]">
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 tabular-nums">
                              <div>
                                <span className="text-zinc-400 dark:text-zinc-500 block text-[10.5px]">
                                  Giữ chỗ lúc
                                </span>
                                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                                  {item.holdStartedAtVn || '--'}
                                </span>
                              </div>
                              <div>
                                <span className="text-zinc-400 dark:text-zinc-500 block text-[10.5px]">
                                  {item.checkedOutAt ? 'Checkout lúc' : 'Thanh toán lúc'}
                                </span>
                                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                                  {item.checkedOutAt
                                    ? item.checkedOutAtVn
                                    : item.paidAt
                                    ? item.paidAtVn
                                    : 'Chưa thanh toán'}
                                </span>
                              </div>
                              {item.status === 'completed' && (
                                <div>
                                  <span className="text-zinc-400 dark:text-zinc-500 block text-[10.5px]">
                                    Thời lượng chính xác
                                  </span>
                                  <span className="font-mono font-medium text-zinc-800 dark:text-zinc-200">
                                    {formatHHMMSS(item.durationSeconds)}
                                  </span>
                                </div>
                              )}
                              {item.paymentCode && (
                                <div>
                                  <span className="text-zinc-400 dark:text-zinc-500 block text-[10.5px]">
                                    Mã thanh toán
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => handleCopy(e, item.id, item.paymentCode)}
                                    className="inline-flex items-center gap-1 font-mono font-semibold text-zinc-800 dark:text-zinc-200 hover:text-ptit transition-colors cursor-pointer"
                                  >
                                    <span>{item.paymentCode}</span>
                                    {copiedId === item.id ? (
                                      <Check className="w-3 h-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3 h-3 opacity-60" />
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>

                            {onLocateSeat && (
                              <div className="pt-1 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onLocateSeat(item.seatCode);
                                    onClose?.();
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
                                >
                                  Xem ghế {item.seatCode} trên sơ đồ
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
