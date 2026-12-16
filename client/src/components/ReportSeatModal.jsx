// client/src/components/ReportSeatModal.jsx
import { useEffect, useState } from 'react';
import { AlertTriangle, Camera, Send, X } from 'lucide-react';
import { reportApi } from '../api/seatptit.api.js';

const QUICK_REASONS = [
  'Có bạn khác đang ngồi lì tại ghế dù tôi đã đặt',
  'Ghế đang để balo/đồ cá nhân chiếm chỗ không thấy người',
  'Bàn/ghế gặp sự cố cần lễ tân kiểm tra hỗ trợ',
];

export default function ReportSeatModal({
  open,
  defaultSeatCode = 'CS01',
  seats = [],
  onClose,
  onToast,
}) {
  const [seatCode, setSeatCode] = useState(defaultSeatCode);
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setSeatCode(defaultSeatCode || 'CS01');
      setDescription('');
      setImageFile(null);
    }
  }, [open, defaultSeatCode]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim() || description.trim().length < 5) {
      onToast?.('Vui lòng nhập mô tả ngắn (tối thiểu 5 ký tự)', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      let res;
      if (imageFile) {
        const fd = new FormData();
        fd.append('seatCode', seatCode);
        fd.append('description', description.trim());
        fd.append('image', imageFile);
        res = await reportApi.create(fd);
      } else {
        res = await reportApi.create({
          seatCode,
          description: description.trim(),
        });
      }
      onToast?.(
        res.data.message || `Đã gửi báo cáo ghế ${seatCode} sang quầy Receptionist!`,
        'success',
        5500
      );
      onClose();
    } catch (err) {
      onToast?.(err.message || 'Gửi báo cáo thất bại', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 backdrop-blur-[2px] p-3 sm:p-4 animate-ui-fade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#111113] w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden animate-ui-modal">
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-ptit flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-bold text-sm text-zinc-950 dark:text-zinc-50">
                Báo cáo chiếm chỗ trái phép
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Thông báo sẽ gửi tức thì đến quầy trực /receptionist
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

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Ghế xảy ra sự cố
            </label>
            <select
              value={seatCode}
              onChange={(e) => setSeatCode(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-mono font-bold text-zinc-900 dark:text-zinc-100"
            >
              {seats.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code} — {s.zoneName}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-zinc-500">Chọn nhanh lý do</label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDescription(r)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-[11px] text-zinc-700 dark:text-zinc-200 text-left cursor-pointer transition"
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Mô tả tình huống
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="VD: Tôi đã đặt ghế CS05 nhưng hiện có bạn đang ngồi không chịu nhường..."
              className="w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-ptit"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
              Ảnh chụp nhanh hiện trường (tùy chọn, JPG/PNG/WEBP ≤ 2MB)
            </label>
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-900/50 cursor-pointer hover:border-ptit transition">
              <Camera className="w-4 h-4 text-zinc-500 shrink-0" />
              <span className="truncate text-zinc-600 dark:text-zinc-300">
                {imageFile ? imageFile.name : 'Chọn hoặc chụp ảnh minh chứng...'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <div className="pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-4 rounded-lg bg-ptit hover:bg-ptit-dark disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Đang gửi...' : 'Gửi báo cáo ngay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
