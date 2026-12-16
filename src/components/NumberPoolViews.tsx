import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  History,
  Ban,
  Unlock,
  ArrowRightCircle,
  Search,
  Eye,
  X,
  ShieldAlert,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatVnDateOnly } from '../lib/dateFormat';
import { ConfirmDialog } from './ConfirmDialog';
import type { DanhMucItem, KhoSoRecord, KhoSoStatus, UserRole } from '../types';

const STATUS_BADGE: Record<KhoSoStatus, { label: string; cls: string }> = {
  CON_TRONG: { label: 'CÒN TRỐNG', cls: 'bg-slate-100 text-slate-700' },
  DA_GIU: { label: 'ĐÃ GIỮ', cls: 'bg-amber-100 text-amber-800' },
  DA_SU_DUNG: { label: 'ĐÃ SỬ DỤNG', cls: 'bg-emerald-100 text-emerald-800' },
  DA_HUY: { label: 'ĐÃ HỦY', cls: 'bg-red-100 text-red-800' },
  DA_GIAI_PHONG: { label: 'ĐÃ GIẢI PHÓNG', cls: 'bg-slate-200 text-slate-700' },
};

interface SharedPoolProps {
  catalogs: DanhMucItem[];
  defaultYear: number;
  userRole: UserRole;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
  onDataChanged: () => void;
}

/* =========================================================================
   1. KHO SỐ ĐÃ GIỮ
   ========================================================================= */
export const HeldPoolView: React.FC<
  SharedPoolProps & {
    onJumpToSupplement: (rec: KhoSoRecord) => void;
  }
> = ({ catalogs, defaultYear, userRole, onNotify, onDataChanged, onJumpToSupplement }) => {
  const bookOptions = useMemo(() => catalogs.filter((c) => c.nhom === 'LOAI_SO'), [catalogs]);
  const [year, setYear] = useState<string>(String(defaultYear));
  const [loaiSo, setLoaiSo] = useState<string>('');
  const [month, setMonth] = useState<string>('');
  const [ngayGiuSo, setNgayGiuSo] = useState<string>('');
  const [q, setQ] = useState<string>('');
  const [items, setItems] = useState<KhoSoRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [releaseTarget, setReleaseTarget] = useState<KhoSoRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<KhoSoRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: 'DA_GIU' });
      if (year) params.set('year', year);
      if (loaiSo) params.set('loaiSo', loaiSo);
      if (month) params.set('month', month);
      if (ngayGiuSo) params.set('ngayGiuSo', ngayGiuSo);
      if (q.trim()) params.set('q', q.trim());

      const res = await apiFetch<{ ok: boolean; items: KhoSoRecord[] }>(`/api/kho-so?${params.toString()}`);
      setItems(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được kho số đã giữ.');
    } finally {
      setLoading(false);
    }
  }, [year, loaiSo, month, ngayGiuSo, q, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRelease = async (reason?: string) => {
    if (!releaseTarget || !reason) return;
    setBusy(true);
    try {
      await apiFetch(`/api/kho-so/${releaseTarget.idSo}/release`, {
        method: 'POST',
        body: JSON.stringify({ lyDo: reason }),
      });
      onNotify('success', `Admin đã giải phóng số ${releaseTarget.soVb} (trạng thái ĐÃ GIẢI PHÓNG).`);
      setReleaseTarget(null);
      await loadData();
      onDataChanged();
    } catch (err: any) {
      onNotify('error', err?.message || 'Giải phóng số thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelHeld = async (reason?: string) => {
    if (!cancelTarget || !reason) return;
    setBusy(true);
    try {
      await apiFetch(`/api/kho-so/${cancelTarget.idSo}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ lyDo: reason }),
      });
      onNotify('success', `Đã hủy số ${cancelTarget.soVb} (lưu ĐÃ HỦY, không cấp lại).`);
      setCancelTarget(null);
      await loadData();
      onDataChanged();
    } catch (err: any) {
      onNotify('error', err?.message || 'Hủy số thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(new Set([currentYear - 1, currentYear, currentYear + 1, defaultYear])).sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-blue-700">
          <Archive className="h-4 w-4" />
          <span>KHO SỐ ĐỘC LẬP</span>
        </div>
        <h2 className="mt-0.5 font-display text-2xl font-bold text-slate-900">Kho số đã giữ</h2>
        <p className="mt-1 text-sm text-slate-600">
          Các số đang bị khóa ở trạng thái ĐÃ GIỮ. Chỉ Quản trị viên (ADMIN) mới được quyền giải phóng số chưa sử dụng; văn thư có thể bổ sung văn bản vào số hoặc hủy số khi cần.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo số VB, người giữ, lý do..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={loaiSo}
          onChange={(e) => setLoaiSo(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả loại sổ</option>
          {bookOptions.map((b) => (
            <option key={b.id} value={b.ma}>
              {b.ten}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="w-1/2 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          >
            <option value="">Mọi năm</option>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-1/2 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          >
            <option value="">Mọi tháng</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={String(m)}>
                Tháng {m}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={ngayGiuSo}
            onChange={(e) => setNgayGiuSo(e.target.value)}
            className="font-mono-tabular w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {ngayGiuSo && (
            <button
              type="button"
              onClick={() => setNgayGiuSo('')}
              className="shrink-0 text-xs font-medium text-blue-700 hover:underline"
            >
              Xóa
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 text-sm">
          <span className="font-semibold text-slate-800">Tổng số đang giữ: {items.length}</span>
          <span className="text-xs text-slate-500">Khóa chống cấp trùng sang văn bản khác</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="px-3 py-3 text-center">Số VB</th>
                <th className="px-3 py-3 text-center">Năm</th>
                <th className="px-3 py-3">Loại sổ</th>
                <th className="px-3 py-3">Ngày giữ số</th>
                <th className="px-3 py-3">Người giữ</th>
                <th className="px-3 py-3">Lý do giữ số</th>
                <th className="px-3 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">Đang tải kho số...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">Không có số nào đang ở trạng thái ĐÃ GIỮ.</td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.idSo} className="hover:bg-slate-50">
                    <td className="font-mono-tabular px-3 py-2.5 text-center font-bold text-blue-700">
                      {r.soVb}
                      {r.kyHieuVb ? <span className="font-normal text-slate-600">{r.kyHieuVb}</span> : ''}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-center text-slate-700">{r.nam}</td>
                    <td className="px-3 py-2.5 text-slate-800">{bookOptions.find((b) => b.ma === r.loaiSo)?.ten || r.loaiSo}</td>
                    <td className="font-mono-tabular px-3 py-2.5 font-medium text-slate-800">
                      {formatVnDateOnly(r.ngayGiuSo) || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">{r.nguoiGiuSo || '—'}</td>
                    <td className="max-w-xs px-3 py-2.5 text-slate-700">{r.lyDo || r.ghiChu || '—'}</td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {userRole !== 'NGUOI_DUNG' && (
                          <button
                            type="button"
                            onClick={() => onJumpToSupplement(r)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5" />
                            <span>Bổ sung VB</span>
                          </button>
                        )}
                        {userRole === 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => setReleaseTarget(r)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                            title="Chỉ Admin được giải phóng số chưa dùng"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            <span>Giải phóng</span>
                          </button>
                        )}
                        {userRole !== 'NGUOI_DUNG' && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(r)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            <span>Hủy số</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(releaseTarget)}
        requireReason
        title={`Admin giải phóng số đã giữ ${releaseTarget?.soVb || ''}`}
        description="Số sẽ chuyển từ ĐÃ GIỮ sang ĐÃ GIẢI PHÓNG và chỉ áp dụng với số chưa gắn văn bản. Bắt buộc ghi rõ lý do giải phóng."
        reasonLabel="Lý do giải phóng số (bắt buộc)"
        confirmLabel="Xác nhận giải phóng số"
        busy={busy}
        onConfirm={handleRelease}
        onCancel={() => setReleaseTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        danger
        requireReason
        title={`Xác nhận hủy số đã giữ ${cancelTarget?.soVb || ''}`}
        description="Số chuyển sang trạng thái ĐÃ HỦY, được bảo lưu trong kho số và không bao giờ được cấp lại cho văn bản khác."
        reasonLabel="Lý do hủy số"
        confirmLabel="Xác nhận hủy số"
        busy={busy}
        onConfirm={handleCancelHeld}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};

/* =========================================================================
   2. LỊCH SỬ CẤP SỐ (TOÀN BỘ KHO_SO & TIMELINE)
   ========================================================================= */
export const NumberHistoryView: React.FC<SharedPoolProps> = ({
  catalogs,
  defaultYear,
  onNotify,
}) => {
  const bookOptions = useMemo(() => catalogs.filter((c) => c.nhom === 'LOAI_SO'), [catalogs]);
  const [year, setYear] = useState<string>(String(defaultYear));
  const [loaiSo, setLoaiSo] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [q, setQ] = useState<string>('');
  const [items, setItems] = useState<KhoSoRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState<KhoSoRecord | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (year) params.set('year', year);
      if (loaiSo) params.set('loaiSo', loaiSo);
      if (status) params.set('status', status);
      if (q.trim()) params.set('q', q.trim());

      const res = await apiFetch<{ ok: boolean; items: KhoSoRecord[] }>(`/api/kho-so?${params.toString()}`);
      setItems(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được lịch sử cấp số.');
    } finally {
      setLoading(false);
    }
  }, [year, loaiSo, status, q, onNotify]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const counts = useMemo(() => {
    const map = { DA_SU_DUNG: 0, DA_GIU: 0, DA_HUY: 0, DA_GIAI_PHONG: 0 };
    for (const r of items) {
      if (r.trangThai in map) map[r.trangThai as keyof typeof map]++;
    }
    return map;
  }, [items]);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(new Set([currentYear - 1, currentYear, currentYear + 1, defaultYear])).sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-blue-700">
          <History className="h-4 w-4" />
          <span>TRUY VẾT TOÀN BỘ VÒNG ĐỜI SỐ VĂN BẢN</span>
        </div>
        <h2 className="mt-0.5 font-display text-2xl font-bold text-slate-900">Lịch sử cấp số</h2>
        <p className="mt-1 text-sm text-slate-600">
          Theo dõi đầy đủ trạng thái kho số (ĐÃ GIỮ, ĐÃ SỬ DỤNG, ĐÃ HỦY, ĐÃ GIẢI PHÓNG) cùng nhật ký thao tác của từng số. Dữ liệu kho số được bảo lưu vĩnh viễn, không xóa.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Đã sử dụng</p>
          <p className="font-mono-tabular mt-1 text-2xl font-bold text-emerald-700">{counts.DA_SU_DUNG}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Đang giữ số</p>
          <p className="font-mono-tabular mt-1 text-2xl font-bold text-amber-700">{counts.DA_GIU}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Đã hủy (bảo lưu)</p>
          <p className="font-mono-tabular mt-1 text-2xl font-bold text-red-700">{counts.DA_HUY}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Đã giải phóng</p>
          <p className="font-mono-tabular mt-1 text-2xl font-bold text-slate-700">{counts.DA_GIAI_PHONG}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm số VB, người thao tác, ID VB..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select value={loaiSo} onChange={(e) => setLoaiSo(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">Tất cả loại sổ</option>
          {bookOptions.map((b) => (
            <option key={b.id} value={b.ma}>
              {b.ten}
            </option>
          ))}
        </select>
        <select value={year} onChange={(e) => setYear(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">Tất cả các năm</option>
          {yearOptions.map((y) => (
            <option key={y} value={String(y)}>
              Năm {y}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">Tất cả 5 trạng thái</option>
          <option value="DA_SU_DUNG">ĐÃ SỬ DỤNG</option>
          <option value="DA_GIU">ĐÃ GIỮ</option>
          <option value="DA_HUY">ĐÃ HỦY</option>
          <option value="DA_GIAI_PHONG">ĐÃ GIẢI PHÓNG</option>
          <option value="CON_TRONG">CÒN TRỐNG</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="px-3 py-3 text-center">Số VB</th>
                <th className="px-3 py-3 text-center">Năm</th>
                <th className="px-3 py-3">Loại sổ</th>
                <th className="px-3 py-3">Ngày giữ</th>
                <th className="px-3 py-3">Ngày BH</th>
                <th className="px-3 py-3">Trạng thái</th>
                <th className="px-3 py-3">Người giữ / sử dụng</th>
                <th className="px-3 py-3">ID Văn bản / Lý do</th>
                <th className="px-3 py-3 text-right">Lịch sử</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">Đang tải lịch sử kho số...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">Không có bản ghi nào.</td>
                </tr>
              ) : (
                items.map((r) => {
                  const badge = STATUS_BADGE[r.trangThai] || STATUS_BADGE.CON_TRONG;
                  return (
                    <tr key={r.idSo} className="hover:bg-slate-50">
                      <td className="font-mono-tabular px-3 py-2.5 text-center font-bold text-blue-700">
                        {r.soVb}
                        {r.kyHieuVb ? <span className="font-normal text-slate-600">{r.kyHieuVb}</span> : ''}
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5 text-center">{r.nam}</td>
                      <td className="px-3 py-2.5">{bookOptions.find((b) => b.ma === r.loaiSo)?.ten || r.loaiSo}</td>
                      <td className="font-mono-tabular px-3 py-2.5">{formatVnDateOnly(r.ngayGiuSo) || '—'}</td>
                      <td className="font-mono-tabular px-3 py-2.5">{formatVnDateOnly(r.ngayBanHanh) || '—'}</td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">{r.nguoiSuDung || r.nguoiGiuSo || '—'}</td>
                      <td className="max-w-xs truncate px-3 py-2.5 text-xs text-slate-600">
                        {r.idVanBan ? `${r.idVanBan}${r.lyDo ? ` · ${r.lyDo}` : ''}` : r.lyDo || r.ghiChu || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedHistory(r)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Chi tiết</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-bold text-blue-700">LỊCH SỬ THAO TÁC SỐ VĂN BẢN</p>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                  Số {selectedHistory.soVb} · Năm {selectedHistory.nam} ({selectedHistory.idSo})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHistory(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {selectedHistory.lichSuThaoTac && selectedHistory.lichSuThaoTac.length > 0 ? (
                selectedHistory.lichSuThaoTac.map((entry, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900">
                      <span>
                        {entry.hanhDong} · {entry.trangThaiTruoc} → {entry.trangThaiSau}
                      </span>
                      <span className="font-mono-tabular text-slate-500">{entry.thoiGian}</span>
                    </div>
                    <p className="mt-1 text-slate-700">{entry.ghiChu}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Người thực hiện: {entry.nguoiThucHien} ({entry.email})
                    </p>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-slate-500">Chưa có chi tiết lịch sử thao tác.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* =========================================================================
   3. QUẢN LÝ SỐ ĐÃ HỦY (VÀ BẢO LƯU KHI XÓA/HỦY VB)
   ========================================================================= */
export const CancelledNumbersView: React.FC<SharedPoolProps> = ({
  catalogs,
  defaultYear,
  onNotify,
}) => {
  const bookOptions = useMemo(() => catalogs.filter((c) => c.nhom === 'LOAI_SO'), [catalogs]);
  const [year, setYear] = useState<string>(String(defaultYear));
  const [loaiSo, setLoaiSo] = useState<string>('');
  const [mode, setMode] = useState<'DA_HUY' | 'DA_GIAI_PHONG'>('DA_HUY');
  const [items, setItems] = useState<KhoSoRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const loadCancelled = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: mode });
      if (year) params.set('year', year);
      if (loaiSo) params.set('loaiSo', loaiSo);
      const res = await apiFetch<{ ok: boolean; items: KhoSoRecord[] }>(`/api/kho-so?${params.toString()}`);
      setItems(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được danh sách số đã hủy.');
    } finally {
      setLoading(false);
    }
  }, [year, loaiSo, mode, onNotify]);

  useEffect(() => {
    loadCancelled();
  }, [loadCancelled]);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(new Set([currentYear - 1, currentYear, currentYear + 1, defaultYear])).sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-red-700">
          <ShieldAlert className="h-4 w-4" />
          <span>BẢO LƯU SỐ KHÔNG ĐƯỢC CẤP LẠI</span>
        </div>
        <h2 className="mt-0.5 font-display text-2xl font-bold text-slate-900">Quản lý số đã hủy</h2>
        <p className="mt-1 text-sm text-slate-600">
          Mọi số thuộc văn bản bị hủy hoặc bị xóa, cũng như các số đã giữ bị hủy đều được bảo lưu tại đây ở trạng thái ĐÃ HỦY và tuyệt đối không bao giờ cấp lại.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select value={loaiSo} onChange={(e) => setLoaiSo(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">Tất cả loại sổ</option>
            {bookOptions.map((b) => (
              <option key={b.id} value={b.ma}>
                {b.ten}
              </option>
            ))}
          </select>
          <select value={year} onChange={(e) => setYear(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">Tất cả các năm</option>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>
                Năm {y}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('DA_HUY')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              mode === 'DA_HUY' ? 'bg-white text-red-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            Số đã hủy (Cấm cấp lại)
          </button>
          <button
            type="button"
            onClick={() => setMode('DA_GIAI_PHONG')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              mode === 'DA_GIAI_PHONG' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Số đã giải phóng (Admin)
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="px-3 py-3 text-center">Số VB</th>
                <th className="px-3 py-3 text-center">Năm</th>
                <th className="px-3 py-3">Loại sổ</th>
                <th className="px-3 py-3">Ngày liên quan</th>
                <th className="px-3 py-3">ID VB cũ (nếu có)</th>
                <th className="px-3 py-3">Lý do</th>
                <th className="px-3 py-3">Quy tắc kho số</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">Đang tải danh sách...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">Không có bản ghi nào.</td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.idSo} className="hover:bg-slate-50">
                    <td className="font-mono-tabular px-3 py-2.5 text-center font-bold text-red-700">{r.soVb}</td>
                    <td className="font-mono-tabular px-3 py-2.5 text-center">{r.nam}</td>
                    <td className="px-3 py-2.5">{bookOptions.find((b) => b.ma === r.loaiSo)?.ten || r.loaiSo}</td>
                    <td className="font-mono-tabular px-3 py-2.5">
                      {formatVnDateOnly(r.ngayBanHanh || r.ngayGiuSo) || '—'}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-xs text-slate-600">{r.idVanBan || '—'}</td>
                    <td className="max-w-md px-3 py-2.5 text-slate-700">{r.lyDo || r.ghiChu || '—'}</td>
                    <td className="px-3 py-2.5 text-xs font-semibold">
                      {r.trangThai === 'DA_HUY' ? (
                        <span className="text-red-700">KHÔNG ĐƯỢC CẤP LẠI</span>
                      ) : (
                        <span className="text-slate-600">ĐÃ GIẢI PHÓNG BỞI ADMIN</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
