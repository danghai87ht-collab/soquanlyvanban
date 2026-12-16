import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  Save,
  PlusCircle,
  RotateCcw,
  XCircle,
  AlertCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ConfirmDialog } from './ConfirmDialog';
import type { CapSoRecord, DanhMucItem, MatchingHeldResult, UserRole, VanBanRecord } from '../types';

interface DocumentFormViewProps {
  catalogs: DanhMucItem[];
  recentDocs: VanBanRecord[];
  userRole: UserRole;
  resumeCapSo?: CapSoRecord | null;
  onClearResume?: () => void;
  onSavedSuccess: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

function getVnTodayIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || String(new Date().getFullYear());
  const m = parts.find((p) => p.type === 'month')?.value || String(new Date().getMonth() + 1).padStart(2, '0');
  const d = parts.find((p) => p.type === 'day')?.value || String(new Date().getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoToVnDate(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function vnOrIsoToIso(str: string): string {
  const s = String(str || '').trim();
  const mIso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (mIso) return `${mIso[1]}-${mIso[2].padStart(2, '0')}-${mIso[3].padStart(2, '0')}`;
  const mVn = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mVn) return `${mVn[3]}-${mVn[2].padStart(2, '0')}-${mVn[1].padStart(2, '0')}`;
  return '';
}

function extractYearFromVnOrIso(str: string): number | null {
  const mIso = str.match(/^(\d{4})-\d{2}-\d{2}$/);
  if (mIso) return Number(mIso[1]);
  const mVn = str.match(/^\d{1,2}\/\d{1,2}\/(\d{4})$/);
  if (mVn) return Number(mVn[1]);
  return null;
}

function newClientId(): string {
  return `REQ-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export const DocumentFormView: React.FC<DocumentFormViewProps> = ({
  catalogs,
  recentDocs,
  userRole,
  resumeCapSo,
  onClearResume,
  onSavedSuccess,
  onNotify,
}) => {
  const todayIso = useMemo(() => getVnTodayIso(), []);
  const currentYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();

  const bookOptions = useMemo(
    () => catalogs.filter((c) => c.nhom === 'LOAI_SO' && c.trangThai === 'HOAT_DONG'),
    [catalogs]
  );
  const symbolOptions = useMemo(
    () => catalogs.filter((c) => c.nhom === 'KY_HIEU_VB' && c.trangThai === 'HOAT_DONG').map((c) => c.ten),
    [catalogs]
  );
  const signerOptions = useMemo(() => {
    const fromCat = catalogs.filter((c) => c.nhom === 'NGUOI_KY' && c.trangThai === 'HOAT_DONG').map((c) => c.ten);
    const fromDocs = recentDocs.map((d) => d.nguoiKy).filter(Boolean);
    return Array.from(new Set([...fromCat, ...fromDocs]));
  }, [catalogs, recentDocs]);

  const receiverOptions = useMemo(() => {
    const fromCat = catalogs.filter((c) => c.nhom === 'NOI_NHAN' && c.trangThai === 'HOAT_DONG').map((c) => c.ten);
    const fromDocs = recentDocs.map((d) => d.noiNhan).filter(Boolean);
    return Array.from(new Set([...fromCat, ...fromDocs]));
  }, [catalogs, recentDocs]);

  const archiveUnitOptions = useMemo(() => {
    const fromCat = catalogs.filter((c) => c.nhom === 'DON_VI_LUU' && c.trangThai === 'HOAT_DONG').map((c) => c.ten);
    const fromDocs = recentDocs.map((d) => d.donViNguoiNhanBanLuu).filter(Boolean);
    return Array.from(new Set([...fromCat, ...fromDocs]));
  }, [catalogs, recentDocs]);

  // Part 1: Numbering state
  const [loaiSo, setLoaiSo] = useState<string>('');
  const [ngayDuKien, setNgayDuKien] = useState<string>(todayIso);
  const [suggestedNumber, setSuggestedNumber] = useState<string>('...');
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [issuedCapSo, setIssuedCapSo] = useState<CapSoRecord | null>(null);
  const [issueRequestId, setIssueRequestId] = useState<string>(newClientId);
  const [issuing, setIssuing] = useState(false);

  // Matching held numbers state
  const [matchingHeld, setMatchingHeld] = useState<MatchingHeldResult | null>(null);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [showOtherDateList, setShowOtherDateList] = useState(false);
  const [confirmNewIssueOpen, setConfirmNewIssueOpen] = useState(false);
  const [confirmOverrideMatchOpen, setConfirmOverrideMatchOpen] = useState(false);
  const [confirmOtherDateItem, setConfirmOtherDateItem] = useState<CapSoRecord | null>(null);

  // Part 2: Document metadata state
  const [soVb, setSoVb] = useState('');
  const [kyHieuVb, setKyHieuVb] = useState('');
  const [ngayVb, setNgayVb] = useState(isoToVnDate(todayIso));
  const [tenLoaiTrichYeu, setTenLoaiTrichYeu] = useState('');
  const [nguoiKy, setNguoiKy] = useState('');
  const [noiNhan, setNoiNhan] = useState('');
  const [donViNguoiNhanBanLuu, setDonViNguoiNhanBanLuu] = useState('');
  const [soLuongBan, setSoLuongBan] = useState('01');
  const [ngayChuyen, setNgayChuyen] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [allowCrossYearOverride, setAllowCrossYearOverride] = useState(false);
  const [allowCrossDateOverride, setAllowCrossDateOverride] = useState(false);

  const [saveRequestId, setSaveRequestId] = useState<string>(newClientId);
  const [saving, setSaving] = useState(false);
  const [heldNumbers, setHeldNumbers] = useState<CapSoRecord[]>([]);
  const [cancelTarget, setCancelTarget] = useState<CapSoRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const namBanHanh = useMemo(() => {
    const parsed = extractYearFromVnOrIso(ngayDuKien);
    return parsed || currentYear;
  }, [ngayDuKien, currentYear]);

  const docDateIso = useMemo(() => vnOrIsoToIso(ngayVb), [ngayVb]);
  const docDateYear = useMemo(() => extractYearFromVnOrIso(ngayVb), [ngayVb]);
  const hasCrossYearMismatch = Boolean(issuedCapSo && docDateYear && docDateYear !== issuedCapSo.namBanHanh);
  const hasCrossDateMismatch = Boolean(
    issuedCapSo?.ngayDuKien && docDateIso && docDateIso !== issuedCapSo.ngayDuKien
  );

  // Initialize default book selection
  useEffect(() => {
    if (!loaiSo && bookOptions.length > 0) {
      const first = bookOptions[0];
      setLoaiSo(first.ma);
      if (first.kyHieuMacDinh) setKyHieuVb(first.kyHieuMacDinh);
      if (first.nguoiKyMacDinh) setNguoiKy(first.nguoiKyMacDinh);
    }
  }, [bookOptions, loaiSo]);

  // Resume a held number passed from Register view
  useEffect(() => {
    if (resumeCapSo) {
      setIssuedCapSo(resumeCapSo);
      setLoaiSo(resumeCapSo.loaiSo);
      setNgayDuKien(resumeCapSo.ngayDuKien || todayIso);
      setSoVb(resumeCapSo.soVb);
      setKyHieuVb(resumeCapSo.kyHieuVb || '');
      setNgayVb(isoToVnDate(resumeCapSo.ngayDuKien || todayIso));
      setSaveRequestId(newClientId());
    }
  }, [resumeCapSo]);

  const fetchSuggestion = async (targetLoaiSo: string, targetYear: number) => {
    if (!targetLoaiSo || !targetYear) return;
    setSuggestLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; suggestedNumber: string }>(
        `/api/numbering/suggest?loaiSo=${encodeURIComponent(targetLoaiSo)}&namBanHanh=${targetYear}`
      );
      setSuggestedNumber(res.suggestedNumber);
    } catch {
      setSuggestedNumber('—');
    } finally {
      setSuggestLoading(false);
    }
  };

  const loadHeldNumbers = async () => {
    try {
      const res = await apiFetch<{ ok: boolean; items: CapSoRecord[] }>('/api/numbering/held?status=DANG_GIU');
      setHeldNumbers(res.items || []);
    } catch {
      setHeldNumbers([]);
    }
  };

  const fetchMatchingHeld = async (targetLoaiSo: string, targetNgayDuKien: string): Promise<MatchingHeldResult | null> => {
    if (!targetLoaiSo || !targetNgayDuKien) {
      setMatchingHeld(null);
      return null;
    }
    setMatchingLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean } & MatchingHeldResult>(
        `/api/numbering/matching-held?loaiSo=${encodeURIComponent(targetLoaiSo)}&ngayDuKien=${encodeURIComponent(targetNgayDuKien)}`
      );
      const data: MatchingHeldResult = {
        loaiSo: res.loaiSo || targetLoaiSo,
        ngayDuKien: res.ngayDuKien || targetNgayDuKien,
        namBanHanh: res.namBanHanh || extractYearFromVnOrIso(targetNgayDuKien) || currentYear,
        exactMatches: res.exactMatches || [],
        otherDateHeld: res.otherDateHeld || [],
      };
      setMatchingHeld(data);
      return data;
    } catch {
      setMatchingHeld(null);
      return null;
    } finally {
      setMatchingLoading(false);
    }
  };

  useEffect(() => {
    if (loaiSo && namBanHanh && !issuedCapSo) {
      fetchSuggestion(loaiSo, namBanHanh);
    }
  }, [loaiSo, namBanHanh, issuedCapSo]);

  useEffect(() => {
    if (loaiSo && ngayDuKien && !issuedCapSo) {
      fetchMatchingHeld(loaiSo, ngayDuKien);
    }
  }, [loaiSo, ngayDuKien, issuedCapSo]);

  useEffect(() => {
    loadHeldNumbers();
  }, []);

  const handleBookChange = (newCode: string) => {
    setLoaiSo(newCode);
    const book = bookOptions.find((b) => b.ma === newCode);
    if (book) {
      if (book.kyHieuMacDinh) setKyHieuVb(book.kyHieuMacDinh);
      if (book.nguoiKyMacDinh) setNguoiKy(book.nguoiKyMacDinh);
    }
  };

  const handleNgayDuKienChange = (val: string) => {
    setNgayDuKien(val);
    if (val && !issuedCapSo) {
      setNgayVb(isoToVnDate(val));
    }
  };

  const selectHeldNumber = (item: CapSoRecord, overrideCrossDate = false) => {
    setIssuedCapSo(item);
    setLoaiSo(item.loaiSo);
    setSoVb(item.soVb);
    if (item.kyHieuVb) setKyHieuVb(item.kyHieuVb);
    if (overrideCrossDate) {
      // Keep user's current ngayDuKien / ngayVb and explicitly allow cross-date override
      setAllowCrossDateOverride(true);
      if (ngayDuKien) {
        setNgayVb(isoToVnDate(ngayDuKien));
      }
      onNotify(
        'info',
        `Đã chọn số đã giữ ${item.soVb} (ngày dự kiến gốc ${isoToVnDate(item.ngayDuKien)}). Lưu ý xác nhận ngày ban hành thực tế.`
      );
    } else {
      const targetDate = item.ngayDuKien || ngayDuKien || todayIso;
      setNgayDuKien(targetDate);
      setNgayVb(isoToVnDate(targetDate));
      setAllowCrossDateOverride(false);
      onNotify('success', `Đã chọn số đã giữ ${item.soVb} (${item.idCapSo}) mà không cần cấp số mới.`);
    }
    setAllowCrossYearOverride(false);
    setSaveRequestId(newClientId());
  };

  const handleClickIssueButton = async () => {
    if (!loaiSo) {
      onNotify('error', 'Vui lòng chọn loại sổ.');
      return;
    }
    if (!ngayDuKien) {
      onNotify('error', 'Ngày dự kiến ban hành là trường bắt buộc trước khi cấp số.');
      return;
    }

    let currentMatch = matchingHeld;
    if (
      !currentMatch ||
      currentMatch.loaiSo !== loaiSo ||
      currentMatch.ngayDuKien !== ngayDuKien
    ) {
      currentMatch = await fetchMatchingHeld(loaiSo, ngayDuKien);
    }

    if (currentMatch && currentMatch.exactMatches.length > 0) {
      setConfirmOverrideMatchOpen(true);
      return;
    }
    setConfirmNewIssueOpen(true);
  };

  const handleIssueNumber = async () => {
    if (!loaiSo) {
      onNotify('error', 'Vui lòng chọn loại sổ.');
      return;
    }
    if (!ngayDuKien) {
      onNotify('error', 'Ngày dự kiến ban hành là trường bắt buộc trước khi cấp số.');
      return;
    }

    setIssuing(true);
    try {
      const res = await apiFetch<{ ok: boolean; capSo: CapSoRecord }>('/api/numbering/issue', {
        method: 'POST',
        body: JSON.stringify({
          loaiSo,
          ngayDuKien,
          kyHieuVb,
          namBanHanh,
          clientRequestId: issueRequestId,
        }),
      });
      setIssuedCapSo(res.capSo);
      setSoVb(res.capSo.soVb);
      if (res.capSo.kyHieuVb) setKyHieuVb(res.capSo.kyHieuVb);
      setNgayVb(isoToVnDate(ngayDuKien));
      setAllowCrossDateOverride(false);
      setAllowCrossYearOverride(false);
      setSaveRequestId(newClientId());
      setConfirmNewIssueOpen(false);
      setConfirmOverrideMatchOpen(false);
      onNotify('success', `Đã cấp số ${res.capSo.soVb} (ID: ${res.capSo.idCapSo}) thành công.`);
      loadHeldNumbers();
    } catch (err: any) {
      onNotify('error', err?.message || 'Cấp số văn bản thất bại.');
    } finally {
      setIssuing(false);
    }
  };

  const resetFormFields = (keepBook = true) => {
    setIssuedCapSo(null);
    setSoVb('');
    setTenLoaiTrichYeu('');
    setNoiNhan('');
    setDonViNguoiNhanBanLuu('');
    setSoLuongBan('01');
    setNgayChuyen('');
    setGhiChu('');
    setAllowCrossYearOverride(false);
    setAllowCrossDateOverride(false);
    setShowOtherDateList(false);
    setIssueRequestId(newClientId());
    setSaveRequestId(newClientId());
    if (onClearResume) onClearResume();
    if (!keepBook && bookOptions.length > 0) {
      handleBookChange(bookOptions[0].ma);
    } else {
      const book = bookOptions.find((b) => b.ma === loaiSo);
      if (book) {
        setKyHieuVb(book.kyHieuMacDinh || '');
        setNguoiKy(book.nguoiKyMacDinh || '');
      }
    }
    setNgayVb(isoToVnDate(ngayDuKien));
    fetchSuggestion(loaiSo, namBanHanh);
    fetchMatchingHeld(loaiSo, ngayDuKien);
  };

  const handleSaveDocument = async (addAnother: boolean) => {
    if (!issuedCapSo) {
      onNotify('error', 'Bạn chưa lấy số văn bản. Vui lòng chọn số đã giữ hoặc nhấn LẤY SỐ VĂN BẢN trước khi lưu.');
      return;
    }
    if (!tenLoaiTrichYeu.trim()) {
      onNotify('error', 'Tên loại và trích yếu nội dung văn bản là bắt buộc.');
      return;
    }
    if (!ngayVb.trim()) {
      onNotify('error', 'Ngày/tháng VB là bắt buộc.');
      return;
    }
    if (hasCrossYearMismatch && userRole !== 'ADMIN') {
      onNotify(
        'error',
        `Ngày ban hành (${ngayVb}) khác năm của số đã cấp (${issuedCapSo.namBanHanh}). Chỉ Quản trị viên được phép điều chỉnh.`
      );
      return;
    }
    if (hasCrossYearMismatch && userRole === 'ADMIN' && !allowCrossYearOverride) {
      onNotify('error', 'Vui lòng đánh dấu xác nhận điều chỉnh khác năm (Quản trị viên) trước khi lưu.');
      return;
    }
    if (hasCrossDateMismatch && !allowCrossDateOverride) {
      onNotify(
        'error',
        `Ngày ban hành (${ngayVb}) khác ngày dự kiến đã giữ/cấp (${isoToVnDate(issuedCapSo.ngayDuKien)}). Vui lòng xác nhận trước khi lưu.`
      );
      return;
    }

    setSaving(true);
    try {
      await apiFetch('/api/documents', {
        method: 'POST',
        body: JSON.stringify({
          idCapSo: issuedCapSo.idCapSo,
          loaiSo: issuedCapSo.loaiSo,
          kyHieuVb,
          ngayVb,
          tenLoaiTrichYeu,
          nguoiKy,
          noiNhan,
          donViNguoiNhanBanLuu,
          soLuongBan,
          ngayChuyen,
          ghiChu,
          allowCrossYearOverride,
          allowCrossDateOverride,
          clientRequestId: saveRequestId,
        }),
      });
      onNotify('success', `Đã lưu văn bản số ${issuedCapSo.soVb}${kyHieuVb} vào Google Sheets.`);
      onSavedSuccess();
      loadHeldNumbers();
      if (addAnother) {
        resetFormFields(true);
      } else {
        resetFormFields(true);
      }
    } catch (err: any) {
      onNotify('error', err?.message || 'Lưu văn bản thất bại. Số đã cấp vẫn được giữ để bạn thử lưu lại.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmCancelNumber = async (reason?: string) => {
    if (!cancelTarget || !reason) return;
    setCancelling(true);
    try {
      await apiFetch('/api/numbering/cancel', {
        method: 'POST',
        body: JSON.stringify({
          idCapSo: cancelTarget.idCapSo,
          lyDoHuy: reason,
        }),
      });
      onNotify('success', `Đã hủy số ${cancelTarget.soVb}. Số này được lưu vết DA_HUY và không cấp lại.`);
      if (issuedCapSo && issuedCapSo.idCapSo === cancelTarget.idCapSo) {
        resetFormFields(true);
      }
      setCancelTarget(null);
      loadHeldNumbers();
      onSavedSuccess();
    } catch (err: any) {
      onNotify('error', err?.message || 'Hủy số thất bại.');
    } finally {
      setCancelling(false);
    }
  };

  if (userRole === 'NGUOI_DUNG') {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-amber-600" />
        <h3 className="mt-3 font-display text-lg font-semibold text-slate-900">Không có quyền nhập văn bản</h3>
        <p className="mt-1 text-sm text-slate-600">
          Tài khoản của bạn chỉ có quyền tra cứu và xem văn bản. Liên hệ Quản trị viên nếu cần cấp quyền Văn thư.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="font-display text-2xl font-bold text-slate-900">Nhập và cấp số văn bản</h2>
        <p className="mt-1 text-sm text-slate-600">
          Bước 1: Chọn loại sổ & ngày dự kiến ban hành để cấp số tự động an toàn. Bước 2: Nhập đầy đủ nội dung văn bản và lưu vào Google Sheets.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {/* PHẦN 1: THÔNG TIN LẤY SỐ */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Phần 1: Thông tin lấy số
                </h3>
                <p className="text-xs text-slate-500">
                  Sử dụng LockService của Google Apps Script để chống cấp trùng khi nhiều người thao tác đồng thời.
                </p>
              </div>
              {issuedCapSo && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Đã giữ số {issuedCapSo.soVb} ({issuedCapSo.idCapSo})
                </span>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Loại sổ <span className="text-red-600">*</span>
                </label>
                <select
                  value={loaiSo}
                  disabled={Boolean(issuedCapSo)}
                  onChange={(e) => handleBookChange(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
                >
                  {bookOptions.map((b) => (
                    <option key={b.id} value={b.ma}>
                      {b.ten}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Ngày dự kiến ban hành <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={ngayDuKien}
                  disabled={Boolean(issuedCapSo)}
                  onChange={(e) => handleNgayDuKienChange(e.target.value)}
                  className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Năm ban hành</label>
                <input
                  type="text"
                  readOnly
                  value={issuedCapSo ? issuedCapSo.namBanHanh : namBanHanh}
                  className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Số văn bản gợi ý tiếp theo
                </label>
                <div className="mt-1.5 flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
                  <span className="font-mono-tabular text-base font-bold text-blue-800">
                    {issuedCapSo ? issuedCapSo.soVb : suggestLoading ? 'Đang kiểm tra...' : suggestedNumber}
                  </span>
                  <span className="text-xs text-blue-700">
                    {issuedCapSo ? 'Đã cấp (DANG_GIU)' : 'Chưa sử dụng'}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700">Ký hiệu văn bản</label>
                <input
                  type="text"
                  list="datalist-ky-hieu"
                  value={kyHieuVb}
                  onChange={(e) => setKyHieuVb(e.target.value)}
                  placeholder="Ví dụ: /QĐ-TH&THCSBV"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <datalist id="datalist-ky-hieu">
                  {symbolOptions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
            </div>

            {namBanHanh !== currentYear && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Ngày dự kiến ban hành thuộc năm <strong>{namBanHanh}</strong>, khác với năm hiện tại ({currentYear}). Số văn bản sẽ được lấy theo dãy số của năm {namBanHanh}.
                </span>
              </div>
            )}

            {/* KẾT QUẢ ĐỐI CHIẾU SỐ ĐÃ GIỮ PHÙ HỢP */}
            {!issuedCapSo && loaiSo && ngayDuKien && (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">
                      Kiểm tra số đã giữ phù hợp ({isoToVnDate(ngayDuKien)})
                    </h4>
                    <p className="text-xs text-slate-500">
                      Tự động đối chiếu kho số đang giữ theo loại sổ và ngày dự kiến ban hành.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchMatchingHeld(loaiSo, ngayDuKien)}
                    disabled={matchingLoading}
                    className="whitespace-nowrap shrink-0 text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50"
                  >
                    {matchingLoading ? 'Đang kiểm tra...' : 'Kiểm tra lại'}
                  </button>
                </div>

                {matchingLoading ? (
                  <p className="mt-3 text-xs text-slate-500">Đang tra cứu số văn bản đã giữ...</p>
                ) : matchingHeld && matchingHeld.exactMatches.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs font-medium text-emerald-800">
                      Tìm thấy {matchingHeld.exactMatches.length} số đã giữ khớp ngày dự kiến ban hành {isoToVnDate(ngayDuKien)}. Chọn trực tiếp để dùng mà không cấp số mới:
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {matchingHeld.exactMatches.map((item) => (
                        <div
                          key={item.idCapSo}
                          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-white px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-mono-tabular text-sm font-bold text-emerald-800">
                              Số {item.soVb} / {item.namBanHanh}
                            </p>
                            <p className="truncate text-slate-600">
                              Giữ ngày: {item.ngayGiuSo ? isoToVnDate(item.ngayGiuSo) : '—'} · Dự kiến: {isoToVnDate(item.ngayDuKien)}
                            </p>
                            <p className="truncate text-slate-500">
                              {item.phuongThuc === 'TU_DONG' ? 'Giữ tự động' : item.phuongThuc === 'THU_CONG' ? 'Giữ thủ công' : 'Cấp trực tiếp'}
                              {item.mocGiuSo ? ` (${item.mocGiuSo === 'NGAY_15' ? 'Mốc 15' : 'Mốc 28'})` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => selectHeldNumber(item, false)}
                            className="whitespace-nowrap shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            Chọn số này
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                    Không có số văn bản đã giữ phù hợp với ngày dự kiến ban hành ({isoToVnDate(ngayDuKien)}).
                    {matchingHeld && matchingHeld.otherDateHeld.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/80 pt-1.5">
                        <span>
                          Hiện còn {matchingHeld.otherDateHeld.length} số đang giữ thuộc ngày dự kiến khác trong cùng loại sổ & năm {namBanHanh}.
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowOtherDateList((v) => !v)}
                          className="whitespace-nowrap shrink-0 font-semibold text-amber-950 underline"
                        >
                          {showOtherDateList ? 'Ẩn danh sách ngày khác' : 'Xem số giữ ngày khác'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {showOtherDateList && matchingHeld && matchingHeld.otherDateHeld.length > 0 && (
                  <div className="mt-2.5 space-y-2 border-t border-slate-200 pt-2.5">
                    <p className="text-[11px] font-medium text-slate-600">
                      Các số đang giữ cho ngày khác (yêu cầu xác nhận nếu sử dụng cho ngày {isoToVnDate(ngayDuKien)}):
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {matchingHeld.otherDateHeld.map((item) => (
                        <div
                          key={item.idCapSo}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-mono-tabular font-bold text-slate-800">
                              Số {item.soVb} / {item.namBanHanh}
                            </p>
                            <p className="truncate text-slate-500">
                              Giữ ngày: {item.ngayGiuSo ? isoToVnDate(item.ngayGiuSo) : '—'} · Dự kiến: {isoToVnDate(item.ngayDuKien)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setConfirmOtherDateItem(item)}
                            className="whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Dùng khác ngày
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleClickIssueButton}
                disabled={issuing || Boolean(issuedCapSo) || !ngayDuKien}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" />
                <span>{issuing ? 'Đang khóa & cấp số...' : 'LẤY SỐ VĂN BẢN'}</span>
              </button>

              {issuedCapSo && (
                <button
                  type="button"
                  onClick={() => setCancelTarget(issuedCapSo)}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50"
                >
                  <XCircle className="h-4 w-4" />
                  <span>HỦY SỐ ĐÃ CẤP</span>
                </button>
              )}
            </div>
          </section>

          {/* PHẦN 2: THÔNG TIN VĂN BẢN */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Phần 2: Thông tin văn bản
              </h3>
              <p className="text-xs text-slate-500">
                10 trường thông tin nghiệp vụ theo mẫu Sổ theo dõi ban hành văn bản của Trường TH&THCS Ba Vì.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-slate-700">1. Số VB</label>
                <input
                  type="text"
                  readOnly
                  value={soVb}
                  placeholder="Chưa lấy số"
                  className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-blue-800"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">2. Ký hiệu VB</label>
                <input
                  type="text"
                  list="datalist-ky-hieu"
                  value={kyHieuVb}
                  onChange={(e) => setKyHieuVb(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  3. Ngày/tháng VB <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={ngayVb}
                  onChange={(e) => setNgayVb(e.target.value)}
                  placeholder="DD/MM/YYYY"
                  className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-sm font-medium text-slate-700">
                  4. Tên loại và trích yếu nội dung văn bản <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={tenLoaiTrichYeu}
                  onChange={(e) => setTenLoaiTrichYeu(e.target.value)}
                  placeholder="Ví dụ: QĐ phân công nhiệm vụ BGH năm học 2026-2027"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">5. Người ký</label>
                <input
                  type="text"
                  list="datalist-nguoi-ky"
                  value={nguoiKy}
                  onChange={(e) => setNguoiKy(e.target.value)}
                  placeholder="Chọn hoặc nhập mới..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <datalist id="datalist-nguoi-ky">
                  {signerOptions.map((o) => (
                    <option key={o} value={o} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">6. Nơi nhận văn bản</label>
                <input
                  type="text"
                  list="datalist-noi-nhan"
                  value={noiNhan}
                  onChange={(e) => setNoiNhan(e.target.value)}
                  placeholder="Chọn hoặc nhập mới..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <datalist id="datalist-noi-nhan">
                  {receiverOptions.map((o) => (
                    <option key={o} value={o} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  7. Đơn vị hoặc người nhận bản lưu
                </label>
                <input
                  type="text"
                  list="datalist-don-vi-luu"
                  value={donViNguoiNhanBanLuu}
                  onChange={(e) => setDonViNguoiNhanBanLuu(e.target.value)}
                  placeholder="Chọn hoặc nhập mới..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <datalist id="datalist-don-vi-luu">
                  {archiveUnitOptions.map((o) => (
                    <option key={o} value={o} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">8. Số lượng bản</label>
                <input
                  type="text"
                  value={soLuongBan}
                  onChange={(e) => setSoLuongBan(e.target.value)}
                  className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">9. Ngày chuyển</label>
                <input
                  type="text"
                  value={ngayChuyen}
                  onChange={(e) => setNgayChuyen(e.target.value)}
                  placeholder="DD/MM/YYYY"
                  className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">10. Ghi chú</label>
                <input
                  type="text"
                  value={ghiChu}
                  onChange={(e) => setGhiChu(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {hasCrossDateMismatch && (
              <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950">
                <p className="font-medium">
                  Cảnh báo khác ngày: Số {issuedCapSo?.soVb} được giữ/cấp cho ngày dự kiến{' '}
                  <strong>{isoToVnDate(issuedCapSo?.ngayDuKien || '')}</strong>
                  {issuedCapSo?.ngayGiuSo ? ` (giữ ngày ${isoToVnDate(issuedCapSo.ngayGiuSo)})` : ''}, khác với Ngày/tháng VB bạn đang nhập (
                  <strong>{ngayVb}</strong>).
                </p>
                <label className="mt-2 flex items-center gap-2 text-xs font-medium text-amber-900">
                  <input
                    type="checkbox"
                    checked={allowCrossDateOverride}
                    onChange={(e) => setAllowCrossDateOverride(e.target.checked)}
                  />
                  <span>Tôi xác nhận sử dụng số {issuedCapSo?.soVb} cho ngày ban hành {ngayVb}</span>
                </label>
              </div>
            )}

            {hasCrossYearMismatch && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-900">
                <p className="font-medium">
                  Cảnh báo: Ngày ban hành ({ngayVb}) khác năm của số đã cấp ({issuedCapSo?.namBanHanh}).
                </p>
                {userRole === 'ADMIN' ? (
                  <label className="mt-2 flex items-center gap-2 text-xs font-medium text-red-800">
                    <input
                      type="checkbox"
                      checked={allowCrossYearOverride}
                      onChange={(e) => setAllowCrossYearOverride(e.target.checked)}
                    />
                    <span>Quản trị viên xác nhận cho phép điều chỉnh khác năm (sẽ ghi nhật ký)</span>
                  </label>
                ) : (
                  <p className="mt-1 text-xs">Chỉ Quản trị viên mới được phép lưu văn bản lệch năm với số đã cấp.</p>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => handleSaveDocument(false)}
                disabled={saving || !issuedCapSo}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? 'Đang lưu...' : 'LƯU VĂN BẢN'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveDocument(true)}
                disabled={saving || !issuedCapSo}
                className="inline-flex items-center gap-2 rounded-lg border border-blue-700 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <PlusCircle className="h-4 w-4" />
                <span>LƯU VÀ NHẬP MỚI</span>
              </button>

              <button
                type="button"
                onClick={() => resetFormFields(true)}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>LÀM MỚI FORM</span>
              </button>
            </div>
          </section>
        </div>

        {/* CỘT PHẢI: DANH SÁCH SỐ ĐANG GIỮ */}
        <aside className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Số đang giữ ({heldNumbers.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={loadHeldNumbers}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Tải lại
            </button>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
            Các số đã cấp nhưng chưa lưu văn bản sẽ được giữ an toàn kể cả khi đóng trình duyệt.
          </p>

          <div className="mt-4 max-h-[520px] space-y-3 overflow-y-auto pr-1">
            {heldNumbers.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Hiện không có số nào ở trạng thái đang giữ.
              </p>
            ) : (
              heldNumbers.map((item) => {
                const bookName = bookOptions.find((b) => b.ma === item.loaiSo)?.ten || item.loaiSo;
                const isSelected = issuedCapSo?.idCapSo === item.idCapSo;
                return (
                  <div
                    key={item.idCapSo}
                    className={`rounded-lg border p-3.5 text-xs ${
                      isSelected ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-sm font-bold text-blue-800">
                        Số {item.soVb} / {item.namBanHanh}
                      </span>
                      <span className="font-mono-tabular text-slate-500">{isoToVnDate(item.ngayDuKien)}</span>
                    </div>
                    <p className="mt-1 font-medium text-slate-800">{bookName}</p>
                    <p className="mt-0.5 text-slate-500">
                      Người lấy: {item.nguoiCap} · {item.thoiDiemCap}
                    </p>
                    {(item.ngayGiuSo || item.phuongThuc || item.mocGiuSo) && (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {item.ngayGiuSo ? `Giữ ngày ${isoToVnDate(item.ngayGiuSo)}` : ''}
                        {item.phuongThuc ? ` · ${item.phuongThuc === 'TU_DONG' ? 'Tự động' : 'Thủ công'}` : ''}
                        {item.mocGiuSo ? ` · ${item.mocGiuSo === 'NGAY_15' ? 'Mốc 15' : 'Mốc 28'}` : ''}
                      </p>
                    )}
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => selectHeldNumber(item, false)}
                        className="flex-1 rounded-md bg-blue-700 px-2.5 py-1.5 text-center font-medium text-white hover:bg-blue-800"
                      >
                        Nhập văn bản
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelTarget(item)}
                        className="rounded-md border border-red-200 bg-white px-2.5 py-1.5 font-medium text-red-700 hover:bg-red-50"
                      >
                        Hủy số
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmNewIssueOpen}
        title="Không có số văn bản đã giữ phù hợp"
        description="Không có số văn bản đã giữ phù hợp với ngày dự kiến ban hành. Bạn có muốn lấy số mới không?"
        confirmLabel="Lấy số mới"
        cancelLabel="Quay lại"
        busy={issuing}
        onConfirm={() => handleIssueNumber()}
        onCancel={() => setConfirmNewIssueOpen(false)}
      />

      <ConfirmDialog
        open={confirmOverrideMatchOpen}
        title="Đang có số đã giữ phù hợp"
        description={`Hiện có ${matchingHeld?.exactMatches.length || 0} số đã giữ khớp ngày dự kiến ${isoToVnDate(ngayDuKien)} (${matchingHeld?.exactMatches.map((m) => m.soVb).join(', ') || ''}). Bạn có chắc chắn muốn lấy thêm một số mới thay vì chọn số đã giữ không?`}
        confirmLabel="Vẫn lấy số mới"
        cancelLabel="Quay lại chọn số đã giữ"
        busy={issuing}
        onConfirm={() => handleIssueNumber()}
        onCancel={() => setConfirmOverrideMatchOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(confirmOtherDateItem)}
        title={`Xác nhận dùng số ${confirmOtherDateItem?.soVb || ''} khác ngày dự kiến`}
        description={`Số ${confirmOtherDateItem?.soVb || ''} đang được giữ cho ngày dự kiến ${isoToVnDate(confirmOtherDateItem?.ngayDuKien || '')}. Bạn có chắc chắn muốn sử dụng số này cho ngày dự kiến ban hành ${isoToVnDate(ngayDuKien)} không?`}
        confirmLabel="Xác nhận sử dụng"
        cancelLabel="Hủy"
        onConfirm={() => {
          if (confirmOtherDateItem) {
            selectHeldNumber(confirmOtherDateItem, true);
          }
          setConfirmOtherDateItem(null);
        }}
        onCancel={() => setConfirmOtherDateItem(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        danger
        requireReason
        title={`Xác nhận hủy số văn bản ${cancelTarget?.soVb || ''}`}
        description="Số văn bản sau khi hủy sẽ được giữ lại trong lịch sử CAP_SO với trạng thái DA_HUY và không bao giờ cấp lại cho văn bản khác."
        confirmLabel="Xác nhận hủy số"
        reasonLabel="Lý do hủy số"
        reasonPlaceholder="Ví dụ: Cấp nhầm loại sổ / Không phát hành văn bản này..."
        busy={cancelling}
        onConfirm={handleConfirmCancelNumber}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};
