// client/src/components/AdvanceAndWaitlistModal.jsx
import { useEffect, useState } from 'react';
import { CalendarClock, BellRing, X, CheckCircle2, Trash2, ArrowRight } from 'lucide-react';
import { reservationApi, waitlistApi } from '../api/seatptit.api.js';

function getVnDateOffsetStr(daysOffset = 0) {
  const d = new Date(Date.now() + daysOffset * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

const SLOT_PRESETS = [
  { label: 'Sáng (08:00 – 11:30)', start: '08:00', end: '11:30' },
  { label: 'Chiều (13:30 – 17:00)', start: '13:30', end: '17:00' },
  { label: 'Tối (18:00 – 21:30)', start: '18:00', end: '21:30' },
];

export default function AdvanceAndWaitlistModal({
  open,
  initialTab = 'advance', // 'advance' | 'waitlist'
  selectedSeatCode = 'CS01',
  seats = [],
  onClose,
  onToast,
  onAfterChange,
  onLocateSeat,
}) {
  const [tab, setTab] = useState(initialTab);
  const [seatCode, setSeatCode] = useState(selectedSeatCode || 'CS01');
  const [dateStr, setDateStr] = useState(() => getVnDateOffsetStr(0));
  const [startTime, setStartTime] = useState('13:30');
  const [endTime, setEndTime] = useState('17:00');
  const [note, setNote] = useState('');
  const [reservations, setReservations] = useState([]);

  const [waitZone, setWaitZone] = useState('CUA_SO');
  const [waitlist, setWaitlist] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      if (selectedSeatCode) setSeatCode(selectedSeatCode);
      loadLists();
    }
  }, [open, initialTab, selectedSeatCode]);

  const loadLists = async () => {
    try {
      const [resData, waitData] = await Promise.all([
        reservationApi.mine(),
        waitlistApi.mine(),
      ]);
      setReservations(resData.data.reservations || []);
      setWaitlist(waitData.data.waitlist || []);
    } catch {
      // ignore
    }
  };

  const handleCreateReservation = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await reservationApi.create({
        seatCode,
        dateStr,
        startTime,
        endTime,
        note,
      });
      onToast?.(res.data.message || 'Đặt lịch trước thành công!', 'success');
      setNote('');
      await loadLists();
      onAfterChange?.();
    } catch (err) {
      onToast?.(err.message || 'Không thể đặt lịch trước', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelRes = async (id) => {
    setBusy(true);
    try {
      const res = await reservationApi.cancel(id);
      onToast?.(res.data.message || 'Đã hủy lịch đặt trước', 'info');
      await loadLists();
      onAfterChange?.();
    } catch (err) {
      onToast?.(err.message || 'Không thể hủy lịch', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckInRes = async (id) => {
    setBusy(true);
    try {
      const res = await reservationApi.checkIn(id);
      onToast?.(res.data.message || 'Đã nhận ghế đặt trước!', 'success');
      await loadLists();
      onAfterChange?.();
      onClose();
    } catch (err) {
      onToast?.(err.message || 'Chưa thể nhận ghế', 'warning');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinWaitlist = async () => {
    setBusy(true);
    try {
      const res = await waitlistApi.join(waitZone);
      onToast?.(res.data.message || 'Đã đăng ký hàng chờ!', 'success', 5000);
      await loadLists();
    } catch (err) {
      onToast?.(err.message || 'Không thể đăng ký hàng chờ', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveWaitlist = async (id) => {
    setBusy(true);
    try {
      const res = await waitlistApi.leave(id);
      onToast?.(res.data.message || 'Đã rời hàng chờ', 'info');
      await loadLists();
    } catch (err) {
      onToast?.(err.message || 'Thao tác thất bại', 'danger');
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const todayStr = getVnDateOffsetStr(0);
  const tomorrowStr = getVnDateOffsetStr(1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 backdrop-blur-[2px] p-3 sm:p-4 animate-ui-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#111113] w-full max-w-2xl rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden animate-ui-modal flex flex-col max-h-[88vh]">
        {/* Header + Tabs */}
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setTab('advance')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                tab === 'advance'
                  ? 'bg-white dark:bg-zinc-800 text-ptit shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Đặt lịch trước
            </button>
            <button
              type="button"
              onClick={() => setTab('waitlist')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                tab === 'waitlist'
                  ? 'bg-white dark:bg-zinc-800 text-ptit shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              Hàng chờ khu vực ({waitlist.length})
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {tab === 'advance' ? (
            <>
              <form
                onSubmit={handleCreateReservation}
                className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-3"
              >
                <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  Đặt trước khung giờ học (chống hết chỗ giờ cao điểm)
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SLOT_PRESETS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => {
                        setStartTime(s.start);
                        setEndTime(s.end);
                      }}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:border-ptit hover:text-ptit transition cursor-pointer"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Mã ghế</label>
                    <select
                      value={seatCode}
                      onChange={(e) => setSeatCode(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-mono font-bold"
                    >
                      {seats.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.code} ({s.zone})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Ngày đặt</label>
                    <select
                      value={dateStr}
                      onChange={(e) => setDateStr(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-semibold"
                    >
                      <option value={todayStr}>Hôm nay ({todayStr})</option>
                      <option value={tomorrowStr}>Ngày mai ({tomorrowStr})</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Từ giờ</label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                      className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Đến giờ</label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      required
                      className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ghi chú môn học / mục tiêu (tùy chọn)..."
                    className="flex-1 h-9 px-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-9 px-4 rounded-lg bg-ptit hover:bg-ptit-dark disabled:opacity-50 text-white font-semibold text-xs cursor-pointer shrink-0"
                  >
                    {busy ? 'Đang đặt...' : 'Xác nhận đặt lịch'}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  Lịch đặt trước của bạn ({reservations.length})
                </div>
                {reservations.length === 0 ? (
                  <div className="py-6 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
                    Bạn chưa có lịch đặt trước nào.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {reservations.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm text-zinc-950 dark:text-white">
                              {r.seatCode}
                            </span>
                            <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                              {r.startTime} – {r.endTime}
                            </span>
                            <span className="text-zinc-400">({r.dateStr})</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                r.status === 'confirmed'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : r.status === 'checked_in'
                                  ? 'bg-sky-100 text-sky-700'
                                  : r.status === 'no_show'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-zinc-100 text-zinc-500'
                              }`}
                            >
                              {r.status === 'confirmed'
                                ? 'Đã giữ lịch'
                                : r.status === 'checked_in'
                                ? 'Đã nhận ghế'
                                : r.status === 'no_show'
                                ? 'No-show'
                                : 'Đã hủy'}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-0.5">{r.seatZoneName}</div>
                        </div>

                        {r.status === 'confirmed' && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleCheckInRes(r.id)}
                              className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Nhận ghế
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleCancelRes(r.id)}
                              className="h-7 px-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] font-semibold cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* TAB HÀNG CHỜ KHU VỰC (WAITLIST) */
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  Đăng ký nhận thông báo tức thì khi có ghế trống (không cần F5)
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={waitZone}
                    onChange={(e) => setWaitZone(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold"
                  >
                    <option value="CUA_SO">Khu đối diện cửa sổ (CS01 – CS16)</option>
                    <option value="PC_12">Khu bàn đôi (PC01 – PC12)</option>
                    <option value="PTIT_PC">Khu PTIT PC (PT01 – PT24)</option>
                    <option value="GHE_DON">Khu ghế đơn (GD001 – GD096)</option>
                    <option value="ALL">Bất kỳ khu vực nào (148 ghế)</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleJoinWaitlist}
                    className="h-9 px-4 rounded-lg bg-ptit hover:bg-ptit-dark text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    Đăng ký hàng chờ
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  Hàng chờ đang theo dõi ({waitlist.length})
                </div>
                {waitlist.length === 0 ? (
                  <div className="py-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
                    Bạn chưa đăng ký hàng chờ khu vực nào.
                  </div>
                ) : (
                  waitlist.map((w) => (
                    <div
                      key={w.id}
                      className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-zinc-900 dark:text-zinc-100">{w.zoneLabel}</div>
                        <div className="text-[11px] mt-0.5">
                          {w.status === 'notified' ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              Ghế {w.notifiedSeatCode} vừa trống!
                            </span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400">
                              Đang chờ ghế trống realtime qua Socket.IO...
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {w.status === 'notified' && w.notifiedSeatCode && (
                          <button
                            type="button"
                            onClick={() => {
                              onLocateSeat?.(w.notifiedSeatCode);
                              onClose();
                            }}
                            className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            Xem {w.notifiedSeatCode}
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleLeaveWaitlist(w.id)}
                          className="h-7 px-2 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Rời hàng chờ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
