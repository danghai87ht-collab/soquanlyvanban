import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ArrowRightCircle,
  Filter,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatVnDateOnly } from '../lib/dateFormat';
import type {
  DanhMucItem,
  KhoSoRecord,
  KhoSoStatus,
  ReservePreviewResult,
  UserRole,
} from '../types';

interface ReserveNumbersViewProps {
  catalogs: DanhMucItem[];
  defaultYear: number;
  userRole: UserRole;
  onReservedSuccess: () => void;
  onJumpToSupplement: (record: KhoSoRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const STATUS_LABELS: Record<KhoSoStatus, { text: string; cls: string }> = {
  CON_TRONG: { text: 'Còn trống', cls: 'text-slate-600' },
  DA_GIU: { text: 'Đã giữ', cls: 'text-amber-700 font-semibold' },
  DA_SU_DUNG: { text: 'Đã sử dụng', cls: 'text-emerald-700 font-semibold' },
  DA_HUY: { text: 'Đã hủy', cls: 'text-red-700 font-semibold' },
  DA_GIAI_PHONG: { text: 'Đã giải phóng', cls: 'text-slate-500 font-semibold' },
};

export const ReserveNumbersView: React.FC<ReserveNumbersViewProps> = ({
  catalogs,
  defaultYear,
  onReservedSuccess,
  onJumpToSupplement,
  onNotify,
}) => {
  const todayIso = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  const bookOptions = useMemo(() => catalogs.filter((c) => c.nhom === 'LOAI_SO'), [catalogs]);
  const symbolOptions = useMemo(() => catalogs.filter((c) => c.nhom === 'KY_HIEU_VB'), [catalogs]);

  const [loaiSo, setLoaiSo] = useState<string>('');
  const [ngayGiuSo, setNgayGiuSo] = useState<string>(todayIso);
  const [soLuong, setSoLuong] = useState<number>(1);
  const [kyHieuVb, setKyHieuVb] = useState<string>('');
  const [lyDo, setLyDo] = useState<string>('');

  const [preview, setPreview] = useState<ReservePreviewResult | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Filterable list of reserved numbers
  const [listYear, setListYear] = useState<string>(String(defaultYear));
  const [listMonth, setListMonth] = useState<string>('');
  const [listDate, setListDate] = useState<string>('');
  const [listStatus, setListStatus] = useState<string>('DA_GIU');
  const [listLoaiSo, setListLoaiSo] = useState<string>('');
  const [records, setRecords] = useState<KhoSoRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  useEffect(() => {
    if (!loaiSo && bookOptions.length > 0) {
      setLoaiSo(bookOptions[0].ma);
      if (!kyHieuVb && bookOptions[0].kyHieuMacDinh) {
        setKyHieuVb(bookOptions[0].kyHieuMacDinh);
      }
    }
  }, [bookOptions, loaiSo, kyHieuVb]);

  const fetchPreview = useCallback(async () => {
    if (!loaiSo || !ngayGiuSo || soLuong < 1) return;
    setLoadingPreview(true);
    try {
      const res = await apiFetch<{ ok: boolean; preview: ReservePreviewResult }>('/api/kho-so/reserve-preview', {
        method: 'POST',
        body: JSON.stringify({ loaiSo, ngayGiuSo, soLuong }),
      });
      setPreview(res.preview);
    } catch (err: any) {
      setPreview(null);
      onNotify('error', err?.message || 'Không tính toán được danh sách số dự kiến giữ.');
    } finally {
      setLoadingPreview(false);
    }
  }, [loaiSo, ngayGiuSo, soLuong, onNotify]);

  useEffect(() => {
    if (loaiSo && ngayGiuSo && soLuong >= 1 && soLuong <= 100) {
      const timer = setTimeout(() => {
        fetchPreview();
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [loaiSo, ngayGiuSo, soLuong, fetchPreview]);

  const loadReservedList = useCallback(async () => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams();
      if (listYear) params.set('year', listYear);
      if (listMonth) params.set('month', listMonth);
      if (listDate) params.set('ngayGiuSo', listDate);
      if (listStatus) params.set('status', listStatus);
      if (listLoaiSo) params.set('loaiSo', listLoaiSo);

      const res = await apiFetch<{ ok: boolean; items: KhoSoRecord[] }>(`/api/kho-so?${params.toString()}`);
      setRecords(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được danh sách số đã giữ.');
    } finally {
      setLoadingList(false);
    }
  }, [listYear, listMonth, listDate, listStatus, listLoaiSo, onNotify]);

  useEffect(() => {
    loadReservedList();
  }, [loadReservedList]);

  const handleConfirmReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loaiSo || !ngayGiuSo) {
      onNotify('error', 'Vui lòng chọn loại sổ và ngày cần giữ số.');
      return;
    }
    if (!lyDo.trim()) {
      onNotify('error', 'Vui lòng nhập ghi chú hoặc lý do giữ số.');
      return;
    }
    if (!preview || !preview.valid) {
      onNotify('error', preview?.warningMessage || 'Số dự kiến giữ không hợp lệ.');
      return;
    }

    setSubmitting(true);
    try {
      const clientRequestId = `RES-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await apiFetch<{ ok: boolean; items: KhoSoRecord[] }>('/api/kho-so/reserve', {
        method: 'POST',
        body: JSON.stringify({
          loaiSo,
          ngayGiuSo,
          soLuong,
          kyHieuVb,
          lyDo: lyDo.trim(),
          clientRequestId,
        }),
      });
      const nums = (res.items || []).map((x) => x.soVb).join(', ');
      onNotify('success', `Đã khóa giữ thành công ${res.items?.length || soLuong} số (${nums}) cho ngày ${formatVnDateOnly(ngayGiuSo)}.`);
      setLyDo('');
      await Promise.all([fetchPreview(), loadReservedList()]);
      onReservedSuccess();
    } catch (err: any) {
      onNotify('error', err?.message || 'Xác nhận giữ số thất bại.');
      await fetchPreview();
    } finally {
      setSubmitting(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(new Set([currentYear - 1, currentYear, currentYear + 1, defaultYear])).sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-xs font-bold tracking-wide text-blue-700">NGHIỆP VỤ KHO SỐ ĐỘC LẬP (KHO_SO)</p>
        <h2 className="mt-0.5 font-display text-2xl font-bold text-slate-900">Giữ số văn bản</h2>
        <p className="mt-1 text-sm text-slate-600">
          Giữ trước một hoặc nhiều số liên tiếp theo ngày dự kiến. Hệ thống kiểm tra toàn bộ kho số và ngăn cấp trùng hoặc đảo ngược thứ tự ngày ban hành.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form giữ số */}
        <form onSubmit={handleConfirmReserve} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-display text-base font-semibold text-slate-900">Thông tin giữ số mới</h3>
            <button
              type="button"
              onClick={fetchPreview}
              disabled={loadingPreview}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingPreview ? 'animate-spin' : ''}`} />
              <span>Tính lại đề xuất</span>
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Loại sổ văn bản *</label>
            <select
              value={loaiSo}
              onChange={(e) => {
                const code = e.target.value;
                setLoaiSo(code);
                const found = bookOptions.find((b) => b.ma === code);
                if (found?.kyHieuMacDinh) setKyHieuVb(found.kyHieuMacDinh);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {bookOptions.map((b) => (
                <option key={b.id} value={b.ma}>
                  {b.ten}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Ngày cần giữ số *</label>
              <input
                type="date"
                value={ngayGiuSo}
                onChange={(e) => setNgayGiuSo(e.target.value)}
                required
                className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Số lượng số cần giữ *</label>
              <input
                type="number"
                min={1}
                max={100}
                value={soLuong}
                onChange={(e) => setSoLuong(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                required
                className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Ký hiệu VB dự kiến (tùy chọn)</label>
            <input
              type="text"
              list="reserve-symbol-suggestions"
              value={kyHieuVb}
              onChange={(e) => setKyHieuVb(e.target.value)}
              placeholder="Ví dụ: /QĐ-TH&THCSBV"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <datalist id="reserve-symbol-suggestions">
              {symbolOptions.map((s) => (
                <option key={s.id} value={s.ma} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Ghi chú hoặc lý do giữ số *</label>
            <textarea
              rows={3}
              value={lyDo}
              onChange={(e) => setLyDo(e.target.value)}
              placeholder="Ví dụ: Giữ số cho Quyết định phân công chuyên môn đầu năm học..."
              required
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || loadingPreview || !preview?.valid}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <BookmarkPlus className="h-4 w-4" />
            <span>{submitting ? 'Đang khóa và lưu kho số...' : 'Xác nhận giữ số'}</span>
          </button>
        </form>

        {/* Kết quả kiểm tra kho số & đề xuất */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Kiểm tra kho số & Danh sách số đề xuất
          </h3>

          {loadingPreview ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
              Đang kiểm tra toàn bộ kho số và thứ tự ngày ban hành...
            </div>
          ) : !preview ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
              Chọn loại sổ, ngày giữ và số lượng để xem đề xuất.
            </div>
          ) : preview.valid ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <div>
                  <p className="font-semibold">
                    Hợp lệ · Hệ thống đề xuất {preview.proposedNumbers.length} số liên tiếp cho ngày {preview.ngayGiuSoVn} (Năm {preview.nam})
                  </p>
                  <p className="mt-1 text-xs text-emerald-800">
                    Các số này chưa từng được cấp, chưa được giữ cho ngày khác, chưa bị hủy và đảm bảo đúng trình tự thời gian của sổ.
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Danh sách số sẽ được khóa giữ (TRẠNG THÁI: ĐÃ GIỮ)
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
                  {preview.proposedNumbers.map((item) => (
                    <div
                      key={item.soThuTu}
                      className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-center"
                    >
                      <span className="font-mono-tabular block text-lg font-bold text-blue-800">{item.soVb}</span>
                      <span className="text-[11px] text-blue-700">{preview.ngayGiuSoVn}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
                <div>
                  <p className="font-bold text-red-800">{preview.warningMessage}</p>
                  <p className="mt-1 text-xs text-red-700">
                    Nút xác nhận giữ số bị khóa để bảo vệ toàn vẹn dữ liệu và thứ tự số văn bản đã ban hành.
                  </p>
                </div>
              </div>

              {preview.conflicts.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-red-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-red-200 bg-red-50/80 font-semibold text-red-900">
                        <th className="px-3 py-2 text-center">Số dự kiến</th>
                        <th className="px-3 py-2">Trạng thái xung đột</th>
                        <th className="px-3 py-2">Ngày liên quan</th>
                        <th className="px-3 py-2">Chi tiết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-red-100 bg-white">
                      {preview.conflicts.map((c, idx) => (
                        <tr key={`${c.soThuTu}-${idx}`}>
                          <td className="font-mono-tabular px-3 py-2 text-center font-bold text-red-700">{c.soVb}</td>
                          <td className="px-3 py-2 font-medium text-slate-800">{c.trangThai}</td>
                          <td className="font-mono-tabular px-3 py-2 text-slate-700">{c.ngayLienQuan || '—'}</td>
                          <td className="px-3 py-2 text-slate-700">{c.lyDo}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Danh sách số đã giữ + lọc theo ngày, tháng, năm, trạng thái */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-slate-500" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              Danh sách các số đã giữ trong kho số ({records.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={listLoaiSo}
              onChange={(e) => setListLoaiSo(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Tất cả loại sổ</option>
              {bookOptions.map((b) => (
                <option key={b.id} value={b.ma}>
                  {b.ten}
                </option>
              ))}
            </select>

            <select
              value={listYear}
              onChange={(e) => setListYear(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Tất cả các năm</option>
              {yearOptions.map((y) => (
                <option key={y} value={String(y)}>
                  Năm {y}
                </option>
              ))}
            </select>

            <select
              value={listMonth}
              onChange={(e) => setListMonth(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Tất cả tháng</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={String(m)}>
                  Tháng {m}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={listDate}
              onChange={(e) => setListDate(e.target.value)}
              title="Lọc chính xác theo ngày giữ số"
              className="font-mono-tabular rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
            />
            {listDate && (
              <button
                type="button"
                onClick={() => setListDate('')}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Bỏ lọc ngày
              </button>
            )}

            <select
              value={listStatus}
              onChange={(e) => setListStatus(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="DA_GIU">ĐÃ GIỮ (DA_GIU)</option>
              <option value="DA_SU_DUNG">ĐÃ SỬ DỤNG (DA_SU_DUNG)</option>
              <option value="DA_HUY">ĐÃ HỦY (DA_HUY)</option>
              <option value="DA_GIAI_PHONG">ĐÃ GIẢI PHÓNG (DA_GIAI_PHONG)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="px-3 py-3 text-center">Số VB</th>
                <th className="px-3 py-3 text-center">Năm</th>
                <th className="px-3 py-3">Loại sổ</th>
                <th className="px-3 py-3">Ngày được giữ</th>
                <th className="px-3 py-3">Người giữ số</th>
                <th className="px-3 py-3">Thời gian giữ</th>
                <th className="px-3 py-3">Lý do giữ số</th>
                <th className="px-3 py-3">Trạng thái</th>
                <th className="px-3 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingList ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    Đang tải dữ liệu kho số...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    Không có số nào phù hợp với điều kiện lọc hiện tại.
                  </td>
                </tr>
              ) : (
                records.map((r) => {
                  const st = STATUS_LABELS[r.trangThai] || { text: r.trangThai, cls: 'text-slate-600' };
                  return (
                    <tr key={r.idSo} className="hover:bg-slate-50">
                      <td className="font-mono-tabular px-3 py-2.5 text-center font-bold text-blue-700">
                        {r.soVb}
                        {r.kyHieuVb ? <span className="font-normal text-slate-600">{r.kyHieuVb}</span> : ''}
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5 text-center text-slate-700">{r.nam}</td>
                      <td className="px-3 py-2.5 text-slate-800">
                        {bookOptions.find((b) => b.ma === r.loaiSo)?.ten || r.loaiSo}
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5 font-medium text-slate-800">
                        {formatVnDateOnly(r.ngayGiuSo) || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">{r.nguoiGiuSo || '—'}</td>
                      <td className="font-mono-tabular px-3 py-2.5 text-xs text-slate-500">{r.thoiGianTao || '—'}</td>
                      <td className="max-w-xs px-3 py-2.5 text-slate-700">{r.lyDo || r.ghiChu || '—'}</td>
                      <td className="px-3 py-2.5 text-xs">
                        <span className={st.cls}>{st.text}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {r.trangThai === 'DA_GIU' && !r.idVanBan && (
                          <button
                            type="button"
                            onClick={() => onJumpToSupplement(r)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                          >
                            <span>Bổ sung VB</span>
                            <ArrowRightCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
