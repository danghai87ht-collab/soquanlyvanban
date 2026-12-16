import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FilePlus,
  CalendarCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatVnDateOnly } from '../lib/dateFormat';
import type { DanhMucItem, KhoSoRecord, VanBanRecord } from '../types';

interface SupplementNumberViewProps {
  catalogs: DanhMucItem[];
  preselectedRecord: KhoSoRecord | null;
  onClearPreselected: () => void;
  onSupplementedSuccess: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SupplementNumberView: React.FC<SupplementNumberViewProps> = ({
  catalogs,
  preselectedRecord,
  onClearPreselected,
  onSupplementedSuccess,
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
  const signerOptions = useMemo(() => catalogs.filter((c) => c.nhom === 'NGUOI_KY'), [catalogs]);
  const receiverOptions = useMemo(() => catalogs.filter((c) => c.nhom === 'NOI_NHAN'), [catalogs]);
  const storageOptions = useMemo(() => catalogs.filter((c) => c.nhom === 'DON_VI_LUU'), [catalogs]);

  const [ngayBanHanh, setNgayBanHanh] = useState<string>(todayIso);
  const [loaiSoFilter, setLoaiSoFilter] = useState<string>('');
  const [availableNumbers, setAvailableNumbers] = useState<KhoSoRecord[]>([]);
  const [loadingNumbers, setLoadingNumbers] = useState(false);
  const [selectedIdSo, setSelectedIdSo] = useState<string>('');

  // Form fields
  const [kyHieuVb, setKyHieuVb] = useState<string>('');
  const [tenLoaiTrichYeu, setTenLoaiTrichYeu] = useState<string>('');
  const [nguoiKy, setNguoiKy] = useState<string>('');
  const [noiNhan, setNoiNhan] = useState<string>('');
  const [donViNguoiNhanBanLuu, setDonViNguoiNhanBanLuu] = useState<string>('');
  const [soLuongBan, setSoLuongBan] = useState<string>('1');
  const [ngayChuyen, setNgayChuyen] = useState<string>('');
  const [ghiChu, setGhiChu] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // Sync preselected record when coming from Held Pool or Reserve page
  useEffect(() => {
    if (preselectedRecord) {
      if (preselectedRecord.ngayGiuSo) {
        setNgayBanHanh(preselectedRecord.ngayGiuSo);
      }
      setLoaiSoFilter(preselectedRecord.loaiSo || '');
      setSelectedIdSo(preselectedRecord.idSo);
      if (preselectedRecord.kyHieuVb) {
        setKyHieuVb(preselectedRecord.kyHieuVb);
      }
    }
  }, [preselectedRecord]);

  const fetchAvailableForDate = useCallback(async () => {
    if (!ngayBanHanh) {
      setAvailableNumbers([]);
      return;
    }
    setLoadingNumbers(true);
    try {
      const params = new URLSearchParams({
        ngayGiuSo: ngayBanHanh,
        status: 'DA_GIU',
      });
      if (loaiSoFilter) params.set('loaiSo', loaiSoFilter);

      const res = await apiFetch<{ ok: boolean; items: KhoSoRecord[] }>(`/api/kho-so?${params.toString()}`);
      // Strict client-side safety guard in addition to server filter:
      // only DA_GIU, exact date match, unused (!idVanBan)
      const valid = (res.items || []).filter(
        (r) => r.trangThai === 'DA_GIU' && !r.idVanBan && r.ngayGiuSo === ngayBanHanh
      );
      setAvailableNumbers(valid);

      setSelectedIdSo((prev) => {
        if (prev && valid.some((x) => x.idSo === prev)) return prev;
        return valid[0]?.idSo || '';
      });
    } catch (err: any) {
      setAvailableNumbers([]);
      onNotify('error', err?.message || 'Không tải được danh sách số đã giữ cho ngày đã chọn.');
    } finally {
      setLoadingNumbers(false);
    }
  }, [ngayBanHanh, loaiSoFilter, onNotify]);

  useEffect(() => {
    fetchAvailableForDate();
  }, [fetchAvailableForDate]);

  const selectedRecord = useMemo(
    () => availableNumbers.find((r) => r.idSo === selectedIdSo) || null,
    [availableNumbers, selectedIdSo]
  );

  // Pre-fill default ký hiệu / người ký when selecting a number
  useEffect(() => {
    if (!selectedRecord) return;
    if (selectedRecord.kyHieuVb) {
      setKyHieuVb(selectedRecord.kyHieuVb);
    } else {
      const book = bookOptions.find((b) => b.ma === selectedRecord.loaiSo);
      if (book?.kyHieuMacDinh && !kyHieuVb) {
        setKyHieuVb(book.kyHieuMacDinh);
      }
    }
    if (!nguoiKy) {
      const book = bookOptions.find((b) => b.ma === selectedRecord.loaiSo);
      if (book?.nguoiKyMacDinh) setNguoiKy(book.nguoiKyMacDinh);
    }
  }, [selectedRecord, bookOptions]);

  const handleSubmitSupplement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ngayBanHanh) {
      onNotify('error', 'Vui lòng chọn ngày ban hành thực tế.');
      return;
    }
    if (!selectedRecord) {
      onNotify('error', 'Vui lòng chọn một số đã giữ cho ngày này.');
      return;
    }
    if (!tenLoaiTrichYeu.trim()) {
      onNotify('error', 'Tên loại và trích yếu nội dung văn bản là bắt buộc.');
      return;
    }

    setSubmitting(true);
    try {
      const clientRequestId = `VB-BS-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await apiFetch<{ ok: boolean; document: VanBanRecord }>('/api/kho-so/supplement', {
        method: 'POST',
        body: JSON.stringify({
          id: clientRequestId,
          clientRequestId,
          idSo: selectedRecord.idSo,
          loaiSo: selectedRecord.loaiSo,
          ngayBanHanh,
          kyHieuVb: kyHieuVb.trim(),
          tenLoaiTrichYeu: tenLoaiTrichYeu.trim(),
          nguoiKy: nguoiKy.trim(),
          noiNhan: noiNhan.trim(),
          donViNguoiNhanBanLuu: donViNguoiNhanBanLuu.trim(),
          soLuongBan: soLuongBan.trim(),
          ngayChuyen,
          ghiChu: ghiChu.trim(),
        }),
      });

      onNotify(
        'success',
        `Đã bổ sung thành công văn bản số ${res.document.soVb}${res.document.kyHieuVb} ngày ${res.document.ngayVb} và chuyển số sang ĐÃ SỬ DỤNG.`
      );
      setTenLoaiTrichYeu('');
      setGhiChu('');
      onClearPreselected();
      await fetchAvailableForDate();
      onSupplementedSuccess();
    } catch (err: any) {
      onNotify('error', err?.message || 'Bổ sung số văn bản thất bại.');
      await fetchAvailableForDate();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-xs font-bold tracking-wide text-blue-700">CẤP PHÁT TỪ SỐ ĐÃ GIỮ</p>
        <h2 className="mt-0.5 font-display text-2xl font-bold text-slate-900">Bổ sung số văn bản</h2>
        <p className="mt-1 text-sm text-slate-600">
          Chọn đúng ngày ban hành thực tế của văn bản. Phần mềm chỉ hiển thị các số đang ở trạng thái ĐÃ GIỮ cho đúng ngày đó và chưa từng sử dụng hoặc hủy.
        </p>
      </div>

      {/* Bước 1: Chọn ngày ban hành thực tế & chọn số đã giữ */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-slate-800">
                1. Ngày ban hành thực tế của văn bản *
              </label>
              <input
                type="date"
                value={ngayBanHanh}
                onChange={(e) => {
                  setNgayBanHanh(e.target.value);
                  onClearPreselected();
                }}
                className="font-mono-tabular mt-1.5 w-full rounded-lg border border-blue-300 bg-blue-50/40 px-3 py-2 text-sm font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Lọc theo loại sổ</label>
              <select
                value={loaiSoFilter}
                onChange={(e) => setLoaiSoFilter(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">Tất cả loại sổ</option>
                {bookOptions.map((b) => (
                  <option key={b.id} value={b.ma}>
                    {b.ten}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchAvailableForDate}
            disabled={loadingNumbers}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingNumbers ? 'animate-spin' : ''}`} />
            <span>Tải lại số đã giữ</span>
          </button>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">
              2. Chọn một số đã giữ cho ngày <strong className="font-mono-tabular text-blue-700">{formatVnDateOnly(ngayBanHanh)}</strong>
            </span>
            <span className="font-mono-tabular text-xs text-slate-500">
              Có {availableNumbers.length} số khả dụng
            </span>
          </div>

          {loadingNumbers ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
              Đang tìm các số đã giữ cho ngày {formatVnDateOnly(ngayBanHanh)}...
            </div>
          ) : availableNumbers.length === 0 ? (
            <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">
                  Không có số nào đang ở trạng thái ĐÃ GIỮ cho ngày {formatVnDateOnly(ngayBanHanh)}.
                </p>
                <p className="mt-1 text-xs text-amber-800">
                  Hãy kiểm tra lại ngày ban hành thực tế hoặc sang mục <strong>Giữ số văn bản</strong> để đăng ký giữ số cho ngày này trước khi bổ sung.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {availableNumbers.map((rec) => {
                const selected = rec.idSo === selectedIdSo;
                const bookName = bookOptions.find((b) => b.ma === rec.loaiSo)?.ten || rec.loaiSo;
                return (
                  <button
                    key={rec.idSo}
                    type="button"
                    onClick={() => setSelectedIdSo(rec.idSo)}
                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-blue-700 bg-blue-50/70 ring-2 ring-blue-700/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono-tabular text-2xl font-bold text-blue-700">{rec.soVb}</span>
                        {rec.kyHieuVb && <span className="ml-1 text-sm font-medium text-slate-700">{rec.kyHieuVb}</span>}
                      </div>
                      <span className="text-[11px] font-semibold text-amber-700">ĐÃ GIỮ</span>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-slate-800">{bookName}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">Lý do: {rec.lyDo || rec.ghiChu || '—'}</p>
                    <p className="mt-2 font-mono-tabular text-[11px] text-slate-500">
                      Giữ bởi: {rec.nguoiGiuSo || '—'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Bước 3: Nhập thông tin văn bản bổ sung */}
      <form onSubmit={handleSubmitSupplement} className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-blue-700" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              3. Nhập thông tin văn bản bổ sung
            </h3>
          </div>
          {selectedRecord && (
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              <span>
                Đang chọn số: <strong className="font-mono-tabular text-blue-700">{selectedRecord.soVb}</strong> · Ngày{' '}
                <strong className="font-mono-tabular">{formatVnDateOnly(ngayBanHanh)}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-slate-700">Số VB được cấp</label>
            <input
              type="text"
              readOnly
              value={selectedRecord ? `${selectedRecord.soVb} (Năm ${selectedRecord.nam})` : 'Chưa chọn số'}
              className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-bold text-blue-700"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Ký hiệu VB</label>
            <input
              type="text"
              list="supp-symbol-list"
              value={kyHieuVb}
              onChange={(e) => setKyHieuVb(e.target.value)}
              placeholder="/QĐ-TH&THCSBV"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <datalist id="supp-symbol-list">
              {symbolOptions.map((s) => (
                <option key={s.id} value={s.ma} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Ngày ban hành</label>
            <input
              type="text"
              readOnly
              value={formatVnDateOnly(ngayBanHanh)}
              className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-800"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-sm font-medium text-slate-700">Tên loại và trích yếu nội dung văn bản *</label>
            <textarea
              rows={3}
              required
              value={tenLoaiTrichYeu}
              onChange={(e) => setTenLoaiTrichYeu(e.target.value)}
              placeholder="Ví dụ: Quyết định về việc thành lập Ban chỉ đạo..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Người ký</label>
            <input
              type="text"
              list="supp-signer-list"
              value={nguoiKy}
              onChange={(e) => setNguoiKy(e.target.value)}
              placeholder="Họ và tên người ký"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <datalist id="supp-signer-list">
              {signerOptions.map((s) => (
                <option key={s.id} value={s.ten} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Nơi nhận văn bản</label>
            <input
              type="text"
              list="supp-receiver-list"
              value={noiNhan}
              onChange={(e) => setNoiNhan(e.target.value)}
              placeholder="Nơi nhận..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <datalist id="supp-receiver-list">
              {receiverOptions.map((s) => (
                <option key={s.id} value={s.ten} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Đơn vị / người nhận bản lưu</label>
            <input
              type="text"
              list="supp-storage-list"
              value={donViNguoiNhanBanLuu}
              onChange={(e) => setDonViNguoiNhanBanLuu(e.target.value)}
              placeholder="Văn thư lưu..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <datalist id="supp-storage-list">
              {storageOptions.map((s) => (
                <option key={s.id} value={s.ten} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Số lượng bản</label>
            <input
              type="text"
              value={soLuongBan}
              onChange={(e) => setSoLuongBan(e.target.value)}
              className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Ngày chuyển</label>
            <input
              type="date"
              value={ngayChuyen}
              onChange={(e) => setNgayChuyen(e.target.value)}
              className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Ghi chú</label>
            <input
              type="text"
              value={ghiChu}
              onChange={(e) => setGhiChu(e.target.value)}
              placeholder="Ghi chú thêm (nếu có)"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={submitting || !selectedRecord}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FilePlus className="h-4 w-4" />
            <span>
              {submitting
                ? 'Đang kiểm tra trùng & lưu văn bản...'
                : 'Xác nhận bổ sung & lưu vào sổ'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
