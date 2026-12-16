// client/src/components/SmartFinderModal.jsx
import { useEffect, useState } from 'react';
import { Sparkles, X, Users, Clock, Monitor, SunMedium, MapPin, ArrowRight } from 'lucide-react';
import { seatApi } from '../api/seatptit.api.js';
import { formatVND } from '../utils/format.js';

const PRESETS = [
  {
    label: '2 ghế bàn đôi (≥3h)',
    params: { count: 2, zone: 'PC_12', hours: 3, needPC: false, nearWindow: false },
  },
  {
    label: '1 ghế có PC (≥2h)',
    params: { count: 1, zone: 'PTIT_PC', hours: 2, needPC: true, nearWindow: false },
  },
  {
    label: '1 ghế cửa sổ (≥4h)',
    params: { count: 1, zone: 'CUA_SO', hours: 4, needPC: false, nearWindow: true },
  },
  {
    label: '2 ghế đơn cạnh nhau (≥3h)',
    params: { count: 2, zone: 'GHE_DON', hours: 3, needPC: false, nearWindow: false },
  },
];

export default function SmartFinderModal({ open, onClose, onSelectSuggestion }) {
  const [count, setCount] = useState(2);
  const [zone, setZone] = useState('PC_12');
  const [hours, setHours] = useState(3);
  const [needPC, setNeedPC] = useState(false);
  const [nearWindow, setNearWindow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [totalMatches, setTotalMatches] = useState(0);

  const runSearch = async (overrideParams = null) => {
    const q = overrideParams || { count, zone, hours, needPC, nearWindow };
    setLoading(true);
    try {
      const res = await seatApi.smartFind(q);
      setResults(res.data.suggestions || []);
      setTotalMatches(res.data.totalMatches || 0);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      runSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 backdrop-blur-[2px] p-3 sm:p-4 animate-ui-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#111113] w-full max-w-2xl rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden animate-ui-modal flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-ptit/10 text-ptit flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-bold text-sm text-zinc-950 dark:text-zinc-50">
                Gợi ý ghế thông minh (Smart Seat Finder)
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Tìm nhanh 1 hoặc 2 ghế cạnh nhau đang trống &amp; không vướng lịch đặt trước
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Presets & Filters */}
        <div className="p-4 border-b border-zinc-100 dark:border-zinc-800/80 space-y-3 bg-zinc-50/70 dark:bg-zinc-900/40">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setCount(p.params.count);
                  setZone(p.params.zone);
                  setHours(p.params.hours);
                  setNeedPC(p.params.needPC);
                  setNearWindow(p.params.nearWindow);
                  runSearch(p.params);
                }}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-ptit hover:text-ptit transition cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Số chỗ cần tìm</label>
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-semibold text-zinc-900 dark:text-zinc-100"
              >
                <option value={1}>1 ghế đơn</option>
                <option value={2}>2 ghế cạnh nhau</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Khu vực</label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-semibold text-zinc-900 dark:text-zinc-100"
              >
                <option value="ALL">Tất cả khu (148)</option>
                <option value="PTIT_PC">PTIT PC (24)</option>
                <option value="PC_12">Khu bàn đôi (12)</option>
                <option value="GHE_DON">Khu ghế đơn (96)</option>
                <option value="CUA_SO">Đối diện cửa sổ (16)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Trống tối thiểu</label>
              <select
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-semibold text-zinc-900 dark:text-zinc-100"
              >
                {[1, 2, 3, 4, 6].map((h) => (
                  <option key={h} value={h}>
                    Ít nhất {h} tiếng
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => runSearch()}
                disabled={loading}
                className="w-full h-9 rounded-lg bg-ptit hover:bg-ptit-dark text-white font-semibold text-xs transition cursor-pointer"
              >
                {loading ? 'Đang tìm...' : 'Tìm ghế ngay'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={needPC}
                onChange={(e) => setNeedPC(e.target.checked)}
                className="rounded accent-ptit"
              />
              <Monitor className="w-3.5 h-3.5 text-zinc-500" />
              <span>Cần máy tính PC sẵn</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={nearWindow}
                onChange={(e) => setNearWindow(e.target.checked)}
                className="rounded accent-ptit"
              />
              <SunMedium className="w-3.5 h-3.5 text-zinc-500" />
              <span>Gần cửa sổ tự nhiên</span>
            </label>
          </div>
        </div>

        {/* Results */}
        <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>
              Tìm thấy <strong className="text-zinc-900 dark:text-zinc-100">{totalMatches}</strong> lựa chọn phù hợp
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Trống liên tục {hours}h tới
            </span>
          </div>

          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Không tìm thấy ghế khớp bộ lọc hiện tại. Thử giảm số giờ hoặc đổi khu vực khác.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {results.map((item) => (
                <div
                  key={item.seatCodes.join('-')}
                  className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 hover:border-ptit/70 transition flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-zinc-950 dark:text-white flex items-center gap-1.5">
                        {item.type === 'pair' && <Users className="w-3.5 h-3.5 text-ptit" />}
                        {item.seatCodes.join(' + ')}
                      </span>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatVND(item.pricePerHour)}/h
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                      {item.zoneName}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.reason}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectSuggestion?.(item);
                      onClose();
                    }}
                    className="w-full h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Chọn &amp; Xem vị trí</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
