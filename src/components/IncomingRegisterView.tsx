import React, { useCallback, useEffect, useState } from 'react';
import {
  FileUp,
  FilePlus2,
  Search,
  Printer,
  FileSpreadsheet,
  FileText,
  Edit3,
  ExternalLink,
  RefreshCw,
  X,
  Eye,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Ban,
  Paperclip,
  ChevronDown,
  ChevronUp,
  Upload,
} from 'lucide-react';
import { apiDownloadBlob, apiFetch } from '../lib/api';
import {
  ACCEPTED_INCOMING_EXTENSIONS,
  formatVnDateToday,
  getCurrentSchoolYear,
  getSchoolYearOptions,
  makeClientRequestId,
  readFileAsBase64,
  SyncState,
} from '../lib/incomingHelpers';
import type {
  IncomingArchiveFileRecord,
  IncomingDocRecord,
  IncomingStaffOption,
  IncomingTaskRecord,
  PhanTichCongVanRecord,
  UserRole,
} from '../types';

interface IncomingRegisterViewProps {
  userRole: UserRole;
  onJumpToUpload: (maHoSo?: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface DirectTaskDraft {
  enabled: boolean;
  coYeuCauBaoCao: boolean;
  tenNhiemVu: string;
  doiTuongThucHien: string;
  nguoiPhuTrach: string;
  capNhanBaoCao: string;
  hanHoanThanh: string;
  hanBaoCao: string;
  ghiChu: string;
}

interface DirectEntryFormState {
  soCv: string;
  kyHieuCv: string;
  ngayBanHanh: string;
  coQuanBanHanh: string;
  noiDung: string;
  ngayNhan: string;
  nguoiNhan: string;
  nguoiTrienKhai: string;
  ghiChu: string;
  namHoc: string;
}

function vnDateToIso(vnDate: string): string {
  const m = String(vnDate || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return '';
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function isoDateToVn(isoDate: string): string {
  const m = String(isoDate || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function createInitialDirectForm(defaultSchoolYear: string, defaultReceiver = 'Văn thư Trường TH&THCS Ba Vì'): DirectEntryFormState {
  return {
    soCv: '',
    kyHieuCv: '',
    ngayBanHanh: '',
    coQuanBanHanh: '',
    noiDung: '',
    ngayNhan: formatVnDateToday(),
    nguoiNhan: defaultReceiver,
    nguoiTrienKhai: '',
    ghiChu: '',
    namHoc: defaultSchoolYear || getCurrentSchoolYear(),
  };
}

function createInitialDirectTask(): DirectTaskDraft {
  return {
    enabled: false,
    coYeuCauBaoCao: false,
    tenNhiemVu: '',
    doiTuongThucHien: '',
    nguoiPhuTrach: '',
    capNhanBaoCao: '',
    hanHoanThanh: '',
    hanBaoCao: '',
    ghiChu: '',
  };
}

export const IncomingRegisterView: React.FC<IncomingRegisterViewProps> = ({
  userRole,
  onJumpToUpload,
  onNotify,
}) => {
  const canEdit = userRole === 'ADMIN' || userRole === 'VAN_THU';
  const canViewDetail = userRole !== 'NGUOI_DUNG';

  const [schoolYear, setSchoolYear] = useState<string>(getCurrentSchoolYear());
  const [month, setMonth] = useState<string>('');
  const [agency, setAgency] = useState<string>('');
  const [entryMethodFilter, setEntryMethodFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('DA_GHI_SO');
  const [sortBy, setSortBy] = useState<string>('stt');
  const [searchText, setSearchText] = useState<string>('');

  const [items, setItems] = useState<IncomingDocRecord[]>([]);
  const [agencies, setAgencies] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [syncState, setSyncState] = useState<SyncState>('IDLE');
  const [exporting, setExporting] = useState<string>('');

  const [staffOptions, setStaffOptions] = useState<IncomingStaffOption[]>([]);
  const [defaultReceiver, setDefaultReceiver] = useState<string>('Văn thư Trường TH&THCS Ba Vì');

  // Direct Entry Modal State
  const [directModalOpen, setDirectModalOpen] = useState<boolean>(false);
  const [directForm, setDirectForm] = useState<DirectEntryFormState>(() =>
    createInitialDirectForm(getCurrentSchoolYear())
  );
  const [directTask, setDirectTask] = useState<DirectTaskDraft>(() => createInitialDirectTask());
  const [directSaving, setDirectSaving] = useState<boolean>(false);
  const [directClientReqId, setDirectClientReqId] = useState<string>(() => makeClientRequestId('DIR'));
  const [directDupAlert, setDirectDupAlert] = useState<{
    message: string;
    duplicateDoc?: IncomingDocRecord;
  } | null>(null);
  const [directError, setDirectError] = useState<string>('');

  const [editingDoc, setEditingDoc] = useState<IncomingDocRecord | null>(null);
  const [editSaving, setEditSaving] = useState<boolean>(false);

  const [detailModal, setDetailModal] = useState<{
    doc: IncomingDocRecord;
    analysis: PhanTichCongVanRecord | null;
    tasks: IncomingTaskRecord[];
    files: IncomingArchiveFileRecord[];
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);

  // Supplemental file upload state inside Detail Modal
  const [attachLoaiFile, setAttachLoaiFile] = useState<'CONG_VAN_GOC' | 'BAO_CAO' | 'PHU_LUC'>('CONG_VAN_GOC');
  const [attachMoTa, setAttachMoTa] = useState<string>('');
  const [attachUploading, setAttachUploading] = useState<boolean>(false);

  const loadRegister = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (schoolYear) params.set('namHoc', schoolYear);
      if (month) params.set('month', month);
      if (agency) params.set('coQuanBanHanh', agency);
      if (entryMethodFilter) params.set('phuongThucNhap', entryMethodFilter);
      if (statusFilter) params.set('trangThai', statusFilter);
      if (sortBy) params.set('sort', sortBy);
      if (searchText.trim()) params.set('q', searchText.trim());

      const res = await apiFetch<{
        ok: boolean;
        items: IncomingDocRecord[];
        agencies: string[];
      }>(`/api/incoming/documents?${params.toString()}`);

      setItems(res.items || []);
      setAgencies(res.agencies || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được Sổ theo dõi công văn gửi đến.');
    } finally {
      setLoading(false);
    }
  }, [schoolYear, month, agency, entryMethodFilter, statusFilter, sortBy, searchText, onNotify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRegister();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadRegister]);

  useEffect(() => {
    if (!canViewDetail) return;
    apiFetch<{ ok: boolean; items: IncomingStaffOption[] }>('/api/incoming/staff-options')
      .then((res) => setStaffOptions(res.items || []))
      .catch(() => {});
    apiFetch<{ ok: boolean; config?: { defaultReceiver?: string } }>('/api/incoming/config')
      .then((res) => {
        if (res.config?.defaultReceiver) {
          setDefaultReceiver(res.config.defaultReceiver);
        }
      })
      .catch(() => {});
  }, [canViewDetail]);

  const openDirectModal = () => {
    setDirectForm(createInitialDirectForm(schoolYear || getCurrentSchoolYear(), defaultReceiver));
    setDirectTask(createInitialDirectTask());
    setDirectDupAlert(null);
    setDirectError('');
    setDirectClientReqId(makeClientRequestId('DIR'));
    setDirectModalOpen(true);
  };

  const appendDeployerOption = (name: string) => {
    if (!name) return;
    setDirectForm((prev) => {
      const existing = prev.nguoiTrienKhai
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (existing.some((s) => s.toLowerCase() === name.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        nguoiTrienKhai: [...existing, name].join(', '),
      };
    });
  };

  const handleSaveDirect = async (allowDuplicateOverride = false) => {
    setDirectError('');
    if (!directForm.coQuanBanHanh.trim()) {
      const msg = 'Vui lòng nhập Cơ quan ban hành công văn.';
      setDirectError(msg);
      onNotify('error', msg);
      return;
    }
    if (!directForm.noiDung.trim()) {
      const msg = 'Vui lòng nhập Nội dung công văn.';
      setDirectError(msg);
      onNotify('error', msg);
      return;
    }
    if (!directForm.ngayNhan.trim()) {
      const msg = 'Vui lòng nhập Ngày nhận công văn.';
      setDirectError(msg);
      onNotify('error', msg);
      return;
    }

    const tasksPayload = directTask.enabled
      ? [
          {
            tenNhiemVu: directTask.tenNhiemVu.trim() || 'Nhiệm vụ triển khai công văn đến',
            noiDungYeuCau: directForm.noiDung.trim(),
            doiTuongThucHien: directTask.doiTuongThucHien.trim() || directForm.nguoiTrienKhai.trim(),
            nguoiPhuTrach: directTask.nguoiPhuTrach.trim() || directForm.nguoiTrienKhai.trim(),
            capNhanBaoCao: directTask.coYeuCauBaoCao ? directTask.capNhanBaoCao.trim() : '',
            hanHoanThanh: directTask.hanHoanThanh.trim(),
            hanBaoCao: directTask.coYeuCauBaoCao ? directTask.hanBaoCao.trim() : '',
            coYeuCauBaoCao: directTask.coYeuCauBaoCao,
            ghiChu: directTask.ghiChu.trim(),
          },
        ]
      : [];

    setDirectSaving(true);
    setSyncState('SAVING');
    try {
      const res = await apiFetch<{
        ok: boolean;
        doc: IncomingDocRecord;
        tasks: IncomingTaskRecord[];
      }>('/api/incoming/direct', {
        method: 'POST',
        body: JSON.stringify({
          action: 'createIncomingDocumentDirect',
          soCv: directForm.soCv.trim(),
          soCongVan: directForm.soCv.trim(),
          kyHieuCv: directForm.kyHieuCv.trim(),
          ngayBanHanh: directForm.ngayBanHanh.trim(),
          coQuanBanHanh: directForm.coQuanBanHanh.trim(),
          noiDung: directForm.noiDung.trim(),
          noiDungCongVan: directForm.noiDung.trim(),
          ngayNhan: directForm.ngayNhan.trim(),
          nguoiNhan: directForm.nguoiNhan.trim(),
          nguoiTrienKhai: directForm.nguoiTrienKhai.trim(),
          ghiChu: directForm.ghiChu.trim(),
          namHoc: directForm.namHoc.trim(),
          driveFileId: '',
          urlFileGoc: '',
          tenFileGoc: '',
          allowDuplicateOverride,
          clientRequestId: allowDuplicateOverride ? makeClientRequestId('DIR-OVR') : directClientReqId,
          tasks: tasksPayload,
        }),
      });

      setSyncState('SAVED');
      setDirectModalOpen(false);
      setDirectDupAlert(null);
      setDirectError('');
      if (res.doc?.namHoc && schoolYear && res.doc.namHoc !== schoolYear) {
        setSchoolYear(res.doc.namHoc);
      }
      onNotify(
        'success',
        `Đã lưu trực tiếp công văn đến STT ${res.doc?.stt || ''} (${res.doc?.maHoSo || ''}) vào Sổ theo dõi công văn gửi đến.`
      );
      await loadRegister();
    } catch (err: any) {
      setSyncState('ERROR');
      if (err?.status === 409 && err?.data?.duplicateWarning) {
        setDirectDupAlert({
          message: err.message || 'Phát hiện công văn có khả năng trùng.',
          duplicateDoc: err.data.duplicateDoc,
        });
        return;
      }
      const errMsg = err?.message || 'Lưu công văn đến trực tiếp thất bại.';
      setDirectError(errMsg);
      onNotify('error', errMsg);
    } finally {
      setDirectSaving(false);
    }
  };

  const handleOpenDetail = async (maHoSo: string) => {
    if (!canViewDetail) {
      onNotify('error', 'Vai trò tra cứu chỉ xem thông tin trên sổ.');
      return;
    }
    setDetailLoading(true);
    setAttachLoaiFile(canEdit ? 'CONG_VAN_GOC' : 'BAO_CAO');
    setAttachMoTa('');
    try {
      const res = await apiFetch<{
        ok: boolean;
        doc: IncomingDocRecord;
        analysis: PhanTichCongVanRecord | null;
        tasks: IncomingTaskRecord[];
        files: IncomingArchiveFileRecord[];
      }>(`/api/incoming/documents/${encodeURIComponent(maHoSo)}`);
      setDetailModal({
        doc: res.doc,
        analysis: res.analysis,
        tasks: res.tasks || [],
        files: res.files || [],
      });
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được chi tiết công văn đến.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAttachSupplementalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !detailModal) return;

    setAttachUploading(true);
    setSyncState('SAVING');
    try {
      const fileData = await readFileAsBase64(file);
      const res = await apiFetch<{
        ok: boolean;
        doc: IncomingDocRecord;
        fileRecord: IncomingArchiveFileRecord;
      }>(`/api/incoming/documents/${encodeURIComponent(detailModal.doc.maHoSo)}/attach-file`, {
        method: 'POST',
        body: JSON.stringify({
          fileName: fileData.fileName,
          mimeType: fileData.mimeType,
          base64: fileData.base64,
          loaiFile: attachLoaiFile,
          moTa: attachMoTa.trim(),
        }),
      });
      setSyncState('SAVED');
      setAttachMoTa('');
      setDetailModal((prev) =>
        prev
          ? {
              ...prev,
              doc: res.doc || prev.doc,
              files: [res.fileRecord, ...prev.files],
            }
          : null
      );
      onNotify('success', `Đã bổ sung tệp "${file.name}" vào hồ sơ ${detailModal.doc.maHoSo}.`);
      loadRegister();
    } catch (err: any) {
      setSyncState('ERROR');
      onNotify('error', err?.message || 'Bổ sung tệp đính kèm thất bại.');
    } finally {
      setAttachUploading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingDoc) return;
    if (!editingDoc.noiDung.trim()) {
      onNotify('error', 'Nội dung công văn không được để trống.');
      return;
    }
    setEditSaving(true);
    setSyncState('SAVING');
    try {
      await apiFetch(`/api/incoming/documents/${encodeURIComponent(editingDoc.maHoSo)}`, {
        method: 'PUT',
        body: JSON.stringify({
          soCv: editingDoc.soCv,
          kyHieuCv: editingDoc.kyHieuCv,
          ngayBanHanh: editingDoc.ngayBanHanh,
          coQuanBanHanh: editingDoc.coQuanBanHanh,
          noiDung: editingDoc.noiDung,
          ngayNhan: editingDoc.ngayNhan,
          nguoiNhan: editingDoc.nguoiNhan,
          nguoiTrienKhai: editingDoc.nguoiTrienKhai,
          ghiChu: editingDoc.ghiChu,
          namHoc: editingDoc.namHoc,
        }),
      });
      setSyncState('SAVED');
      setEditingDoc(null);
      onNotify('success', 'Đã cập nhật thông tin công văn đến lên Google Sheets.');
      loadRegister();
    } catch (err: any) {
      setSyncState('ERROR');
      onNotify('error', err?.message || 'Lưu chỉnh sửa công văn đến thất bại.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleCancelDoc = async (doc: IncomingDocRecord) => {
    const reason = `Hủy hồ sơ ${doc.soCv || doc.maHoSo} bởi ${userRole}`;
    setSyncState('SAVING');
    try {
      await apiFetch(`/api/incoming/documents/${encodeURIComponent(doc.maHoSo)}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ lyDo: reason }),
      });
      setSyncState('SAVED');
      onNotify('success', `Đã hủy hồ sơ ${doc.maHoSo}.`);
      loadRegister();
    } catch (err: any) {
      setSyncState('ERROR');
      onNotify('error', err?.message || 'Hủy hồ sơ thất bại.');
    }
  };

  const handleExport = async (kind: 'excel' | 'pdf') => {
    setExporting(kind);
    try {
      if (kind === 'excel') {
        await apiDownloadBlob(
          '/api/incoming/export/excel',
          { namHoc: schoolYear },
          `SO_CONG_VAN_DEN_NAM_HOC_${schoolYear}.xlsx`
        );
      } else {
        await apiDownloadBlob(
          '/api/incoming/export/pdf',
          { namHoc: schoolYear },
          `SO_CONG_VAN_DEN_NAM_HOC_${schoolYear}.pdf`
        );
      }
      onNotify('success', `Đã xuất Sổ theo dõi công văn gửi đến (${kind.toUpperCase()}).`);
    } catch (err: any) {
      onNotify('error', err?.message || `Xuất ${kind.toUpperCase()} thất bại.`);
    } finally {
      setExporting('');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const confirmedPrintRows = items.filter((d) => d.trangThai !== 'DA_HUY');

  return (
    <div className="space-y-5">
      {/* Top Toolbar (Screen only) */}
      <div className="no-print flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-blue-700 uppercase">
            Trường TH&amp;THCS Ba Vì · Phân hệ Công văn đến
          </p>
          <h2 className="font-display mt-0.5 text-2xl font-bold text-slate-900">
            SỔ THEO DÕI CÔNG VĂN GỬI ĐẾN
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Quản lý tập trung 9 cột theo mẫu sổ hành chính nhà trường, hỗ trợ nhập trực tiếp hoặc tải file phân tích AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {syncState === 'SAVING' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Đang lưu...
            </span>
          )}
          {syncState === 'SAVED' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Đã lưu thành công
            </span>
          )}
          {syncState === 'ERROR' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-3.5 w-3.5" /> Lưu thất bại – thử lại
            </span>
          )}

          {canEdit && (
            <>
              <button
                type="button"
                onClick={openDirectModal}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-800"
              >
                <FilePlus2 className="h-4 w-4" />
                <span>+ NHẬP CÔNG VĂN ĐẾN</span>
              </button>
              <button
                type="button"
                onClick={() => onJumpToUpload()}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-blue-800"
              >
                <FileUp className="h-4 w-4" />
                <span>+ TẢI CÔNG VĂN ĐẾN</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>In sổ (9 cột)</span>
          </button>
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('excel')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold whitespace-nowrap text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{exporting === 'excel' ? 'Đang xuất...' : 'Xuất Excel'}</span>
          </button>
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('pdf')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold whitespace-nowrap text-rose-800 hover:bg-rose-100 disabled:opacity-50"
          >
            <FileText className="h-4 w-4" />
            <span>{exporting === 'pdf' ? 'Đang xuất...' : 'Xuất PDF'}</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="no-print grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label className="block text-xs font-semibold text-slate-600">Tìm kiếm nhanh</label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Số CV, cơ quan ban hành, nội dung, người nhận, triển khai..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600">Năm học</label>
          <select
            value={schoolYear}
            onChange={(e) => setSchoolYear(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {getSchoolYearOptions().map((sy) => (
              <option key={sy} value={sy}>
                {sy}
              </option>
            ))}
            <option value="">Tất cả năm học</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600">Tháng &amp; Phương thức</label>
          <div className="mt-1 flex gap-1.5">
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
            >
              <option value="">Cả năm</option>
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                <option key={m} value={String(m)}>
                  Tháng {m}
                </option>
              ))}
            </select>
            <select
              value={entryMethodFilter}
              onChange={(e) => setEntryMethodFilter(e.target.value)}
              className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
            >
              <option value="">Mọi cách nhập</option>
              <option value="NHAP_TRUC_TIEP">Nhập trực tiếp</option>
              <option value="TAI_FILE_AI">Tải file &amp; AI</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600">Cơ quan ban hành</label>
          <select
            value={agency}
            onChange={(e) => setAgency(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả cơ quan</option>
            {agencies.map((ag) => (
              <option key={ag} value={ag}>
                {ag}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600">Trạng thái &amp; Sắp xếp</label>
          <div className="mt-1 flex gap-1.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
            >
              <option value="DA_GHI_SO">Đã ghi sổ</option>
              <option value="CHO_XAC_NHAN">Chờ xác nhận</option>
              <option value="">Tất cả</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
            >
              <option value="stt">Theo STT</option>
              <option value="ngayNhan">Ngày nhận ↑</option>
              <option value="ngayNhanDesc">Ngày nhận ↓</option>
              <option value="ngayBanHanh">Ngày BH ↑</option>
              <option value="ngayBanHanhDesc">Ngày BH ↓</option>
            </select>
          </div>
        </div>
      </div>

      {/* Screen + Print Register Sheet */}
      <div className="print-only-container rounded-xl border border-slate-300 bg-white p-4 sm:p-6">
        <div className="mb-4 text-center">
          <p className="text-xs font-bold tracking-wide text-slate-700 uppercase">
            TRƯỜNG TH&amp;THCS BA VÌ
          </p>
          <h3 className="font-display mt-1 text-lg font-bold tracking-tight text-slate-900 uppercase">
            SỔ THEO DÕI CÔNG VĂN GỬI ĐẾN
          </h3>
          <p className="text-sm font-semibold text-slate-700">
            Năm học {schoolYear || 'Tất cả'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="print-table w-full border-collapse border border-slate-800 text-xs text-slate-900">
            <thead>
              <tr className="bg-slate-100 text-center font-bold text-slate-900">
                <th className="w-10 border border-slate-700 px-2 py-2.5">STT</th>
                <th className="w-28 border border-slate-700 px-2 py-2.5">Số CV</th>
                <th className="w-24 border border-slate-700 px-2 py-2.5">Ngày ban hành</th>
                <th className="w-40 border border-slate-700 px-2 py-2.5">Cơ quan ban hành</th>
                <th className="min-w-[220px] border border-slate-700 px-2 py-2.5">Nội dung công văn</th>
                <th className="w-24 border border-slate-700 px-2 py-2.5">Ngày nhận</th>
                <th className="w-32 border border-slate-700 px-2 py-2.5">Người nhận</th>
                <th className="w-40 border border-slate-700 px-2 py-2.5">Người triển khai thực hiện</th>
                <th className="w-32 border border-slate-700 px-2 py-2.5">Ghi chú</th>
                <th className="no-print w-32 border border-slate-700 px-2 py-2.5">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="border border-slate-300 px-4 py-10 text-center text-slate-500">
                    Đang tải Sổ theo dõi công văn gửi đến...
                  </td>
                </tr>
              ) : confirmedPrintRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="border border-slate-300 px-4 py-10 text-center text-slate-500">
                    Chưa có công văn đến nào khớp điều kiện lọc. Nhấn &ldquo;+ NHẬP CÔNG VĂN ĐẾN&rdquo; hoặc &ldquo;+ TẢI CÔNG VĂN ĐẾN&rdquo; để tiếp nhận văn bản mới.
                  </td>
                </tr>
              ) : (
                confirmedPrintRows.map((doc, idx) => (
                  <tr key={doc.maHoSo} className="hover:bg-slate-50">
                    <td className="tabular-nums border border-slate-400 px-2 py-2 text-center font-semibold">
                      {doc.stt > 0 ? doc.stt : idx + 1}
                    </td>
                    <td className="tabular-nums border border-slate-400 px-2 py-2 text-center font-medium">
                      {[doc.soCv, doc.kyHieuCv].filter(Boolean).join(' ') || '—'}
                    </td>
                    <td className="tabular-nums border border-slate-400 px-2 py-2 text-center">
                      {doc.ngayBanHanh || '—'}
                    </td>
                    <td className="border border-slate-400 px-2 py-2">
                      {doc.coQuanBanHanh || '—'}
                    </td>
                    <td className="border border-slate-400 px-2 py-2">
                      <p className="font-medium text-slate-900">{doc.noiDung}</p>
                      {doc.trangThai === 'CHO_XAC_NHAN' && (
                        <span className="no-print mt-1 inline-block text-[11px] font-semibold text-amber-700">
                          [Chờ xác nhận ghi sổ]
                        </span>
                      )}
                    </td>
                    <td className="tabular-nums border border-slate-400 px-2 py-2 text-center">
                      {doc.ngayNhan || '—'}
                    </td>
                    <td className="border border-slate-400 px-2 py-2">
                      {doc.nguoiNhan || '—'}
                    </td>
                    <td className="border border-slate-400 px-2 py-2">
                      {doc.nguoiTrienKhai || '—'}
                    </td>
                    <td className="border border-slate-400 px-2 py-2">
                      {doc.ghiChu || ''}
                    </td>
                    <td className="no-print border border-slate-400 px-2 py-2">
                      <div className="flex flex-wrap items-center justify-center gap-1">
                        {doc.trangThai === 'CHO_XAC_NHAN' && canEdit && (
                          <button
                            type="button"
                            onClick={() => onJumpToUpload(doc.maHoSo)}
                            className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                            title="Mở màn hình xác nhận ghi sổ"
                          >
                            Xác nhận
                          </button>
                        )}
                        {canViewDetail && (
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(doc.maHoSo)}
                            className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                            title="Xem chi tiết hồ sơ, tệp đính kèm & nhiệm vụ"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {doc.urlFileGoc ? (
                          <a
                            href={doc.urlFileGoc}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-emerald-700"
                            title="Mở file công văn gốc trên Google Drive"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          canViewDetail && (
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(doc.maHoSo)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                              title="Bổ sung tệp đính kèm sau cho hồ sơ này"
                            >
                              <Paperclip className="h-3.5 w-3.5" />
                            </button>
                          )
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setEditingDoc({ ...doc })}
                            className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                            title="Sửa thông tin công văn"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleCancelDoc(doc)}
                            className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"
                            title="Hủy hồ sơ"
                          >
                            <Ban className="h-3.5 w-3.5" />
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

        {/* Print footer */}
        <div className="print-signature-block mt-6 hidden justify-between px-6 text-xs text-slate-900 print:flex">
          <div className="text-center">
            <p className="font-bold uppercase">Người lập sổ</p>
            <p className="italic">(Ký, ghi rõ họ tên)</p>
          </div>
          <div className="text-center">
            <p className="italic">Ngày in: {formatVnDateToday()}</p>
            <p className="mt-1 font-bold uppercase">Thủ trưởng đơn vị</p>
            <p className="italic">(Ký tên, đóng dấu)</p>
          </div>
        </div>
      </div>

      {/* Direct Manual Entry Modal ("+ NHẬP CÔNG VĂN ĐẾN") */}
      {directModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <p className="text-xs font-semibold tracking-wide text-emerald-700 uppercase">
                  Trường TH&amp;THCS Ba Vì · Nhập sổ trực tiếp (không cần tải tệp)
                </p>
                <h3 className="font-display mt-0.5 text-lg font-bold text-slate-900">
                  NHẬP CÔNG VĂN ĐẾN MỚI
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDirectModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {directError && (
              <div className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
                  <div className="flex-1 text-xs text-red-900">
                    <p className="font-bold">Lưu công văn đến chưa thành công</p>
                    <p className="mt-1 leading-relaxed">{directError}</p>
                    <p className="mt-1 text-red-800">
                      Dữ liệu bạn đã nhập vẫn được giữ nguyên. Bạn có thể kiểm tra lại và bấm &ldquo;LƯU CÔNG VĂN ĐẾN&rdquo; để thử lại.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {directDupAlert && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div className="flex-1 text-sm text-amber-950">
                    <p className="font-bold">Cảnh báo khả năng trùng công văn đến</p>
                    <p className="mt-1 text-xs">{directDupAlert.message}</p>
                    {directDupAlert.duplicateDoc && (
                      <p className="mt-1 text-xs text-amber-900">
                        Hồ sơ đã ghi: STT {directDupAlert.duplicateDoc.stt} · Số{' '}
                        {[directDupAlert.duplicateDoc.soCv, directDupAlert.duplicateDoc.kyHieuCv].filter(Boolean).join(' ') || 'Không số'} ·{' '}
                        {directDupAlert.duplicateDoc.coQuanBanHanh} — &ldquo;{directDupAlert.duplicateDoc.noiDung}&rdquo;
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={directSaving}
                        onClick={() => handleSaveDirect(true)}
                        className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                      >
                        Xác nhận vẫn lưu
                      </button>
                      <button
                        type="button"
                        onClick={() => setDirectDupAlert(null)}
                        className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                      >
                        Kiểm tra lại thông tin
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Priority Fields */}
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Số công văn</label>
                <input
                  type="text"
                  value={directForm.soCv}
                  onChange={(e) => {
                    setDirectDupAlert(null);
                    setDirectForm({ ...directForm, soCv: e.target.value });
                  }}
                  placeholder="Ví dụ: 124"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Ký hiệu công văn (tùy chọn)</label>
                <input
                  type="text"
                  value={directForm.kyHieuCv}
                  onChange={(e) => {
                    setDirectDupAlert(null);
                    setDirectForm({ ...directForm, kyHieuCv: e.target.value });
                  }}
                  placeholder="Ví dụ: /PGDĐT-THCS"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Ngày ban hành (DD/MM/YYYY)</label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={directForm.ngayBanHanh}
                    onChange={(e) => {
                      setDirectDupAlert(null);
                      setDirectForm({ ...directForm, ngayBanHanh: e.target.value });
                    }}
                    placeholder="DD/MM/YYYY"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                  <input
                    type="date"
                    aria-label="Chọn ngày ban hành"
                    value={vnDateToIso(directForm.ngayBanHanh)}
                    onChange={(e) => {
                      setDirectDupAlert(null);
                      const vn = isoDateToVn(e.target.value);
                      if (vn) setDirectForm({ ...directForm, ngayBanHanh: vn });
                    }}
                    className="w-36 shrink-0 rounded-lg border border-slate-300 px-2 py-2 text-xs text-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Ngày nhận *</label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={directForm.ngayNhan}
                    onChange={(e) => setDirectForm({ ...directForm, ngayNhan: e.target.value })}
                    placeholder="DD/MM/YYYY"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                  <input
                    type="date"
                    aria-label="Chọn ngày nhận"
                    value={vnDateToIso(directForm.ngayNhan)}
                    onChange={(e) => {
                      const vn = isoDateToVn(e.target.value);
                      if (vn) setDirectForm({ ...directForm, ngayNhan: vn });
                    }}
                    className="w-36 shrink-0 rounded-lg border border-slate-300 px-2 py-2 text-xs text-slate-700"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">Cơ quan ban hành *</label>
                    <input
                      type="text"
                      list="incoming-agencies-list"
                      value={directForm.coQuanBanHanh}
                      onChange={(e) => {
                        setDirectDupAlert(null);
                        setDirectForm({ ...directForm, coQuanBanHanh: e.target.value });
                      }}
                      placeholder="Ví dụ: Phòng GD&ĐT Ba Vì / UBND xã Ba Vì..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                    <datalist id="incoming-agencies-list">
                      {agencies.map((ag) => (
                        <option key={ag} value={ag} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Năm học</label>
                    <select
                      value={directForm.namHoc}
                      onChange={(e) => setDirectForm({ ...directForm, namHoc: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {getSchoolYearOptions().map((sy) => (
                        <option key={sy} value={sy}>
                          {sy}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Nội dung công văn *</label>
                <textarea
                  rows={4}
                  value={directForm.noiDung}
                  onChange={(e) => setDirectForm({ ...directForm, noiDung: e.target.value })}
                  placeholder="Nhập đầy đủ trích yếu / nội dung công văn gửi đến..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Người nhận</label>
                <input
                  type="text"
                  list="incoming-staff-list"
                  value={directForm.nguoiNhan}
                  onChange={(e) => setDirectForm({ ...directForm, nguoiNhan: e.target.value })}
                  placeholder="Chọn từ danh sách hoặc nhập tay..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
                {staffOptions.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setDirectForm({ ...directForm, nguoiNhan: e.target.value });
                    }}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">-- Chọn nhanh người nhận từ hệ thống --</option>
                    {staffOptions.map((s) => (
                      <option key={`rec-${s.name}`} value={s.name}>
                        {s.name}{s.roleLabel ? ` (${s.roleLabel})` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Người triển khai thực hiện</label>
                <input
                  type="text"
                  list="incoming-staff-list"
                  value={directForm.nguoiTrienKhai}
                  onChange={(e) => setDirectForm({ ...directForm, nguoiTrienKhai: e.target.value })}
                  placeholder="Chọn hoặc nhập cán bộ, giáo viên, tổ..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
                {staffOptions.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) appendDeployerOption(e.target.value);
                    }}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">-- Thêm nhanh người / bộ phận triển khai --</option>
                    {staffOptions.map((s) => (
                      <option key={`dep-${s.name}`} value={s.name}>
                        {s.name}{s.roleLabel ? ` (${s.roleLabel})` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <datalist id="incoming-staff-list">
                {staffOptions.map((s) => (
                  <option key={`dl-${s.name}`} value={s.name} />
                ))}
              </datalist>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Ghi chú</label>
                <input
                  type="text"
                  value={directForm.ghiChu}
                  onChange={(e) => setDirectForm({ ...directForm, ghiChu: e.target.value })}
                  placeholder="Ghi chú thêm (nếu có)..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Optional Task & Deadline Section */}
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <button
                type="button"
                onClick={() => setDirectTask((prev) => ({ ...prev, enabled: !prev.enabled }))}
                className="flex w-full items-center justify-between text-left"
              >
                <div>
                  <p className="text-xs font-bold tracking-wide text-slate-800 uppercase">
                    NHIỆM VỤ VÀ HẠN BÁO CÁO (TÙY CHỌN)
                  </p>
                  <p className="text-xs text-slate-500">
                    Khai báo nếu công văn đến có nhiệm vụ triển khai hoặc yêu cầu báo cáo định kỳ.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                  {directTask.enabled ? (
                    <>
                      <span>Thu gọn</span>
                      <ChevronUp className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <span>+ Khai báo nhiệm vụ / hạn báo cáo</span>
                      <ChevronDown className="h-4 w-4" />
                    </>
                  )}
                </span>
              </button>

              {directTask.enabled && (
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Có yêu cầu báo cáo?</label>
                    <select
                      value={directTask.coYeuCauBaoCao ? 'CO' : 'KHONG'}
                      onChange={(e) =>
                        setDirectTask({
                          ...directTask,
                          coYeuCauBaoCao: e.target.value === 'CO',
                          hanBaoCao: e.target.value === 'CO' ? directTask.hanBaoCao : '',
                          capNhanBaoCao: e.target.value === 'CO' ? directTask.capNhanBaoCao : '',
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="KHONG">Không yêu cầu báo cáo</option>
                      <option value="CO">Có yêu cầu nộp báo cáo</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Tên nhiệm vụ hoặc báo cáo</label>
                    <input
                      type="text"
                      value={directTask.tenNhiemVu}
                      onChange={(e) => setDirectTask({ ...directTask, tenNhiemVu: e.target.value })}
                      placeholder="Ví dụ: Nộp báo cáo tổng kết học kỳ I"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Đối tượng thực hiện</label>
                    <input
                      type="text"
                      list="incoming-staff-list"
                      value={directTask.doiTuongThucHien}
                      onChange={(e) => setDirectTask({ ...directTask, doiTuongThucHien: e.target.value })}
                      placeholder="Mặc định lấy theo Người triển khai"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Người phụ trách</label>
                    <input
                      type="text"
                      list="incoming-staff-list"
                      value={directTask.nguoiPhuTrach}
                      onChange={(e) => setDirectTask({ ...directTask, nguoiPhuTrach: e.target.value })}
                      placeholder="Cán bộ phụ trách chính"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Hạn thực hiện (DD/MM/YYYY)</label>
                    <div className="mt-1 flex gap-1.5">
                      <input
                        type="text"
                        value={directTask.hanHoanThanh}
                        onChange={(e) => setDirectTask({ ...directTask, hanHoanThanh: e.target.value })}
                        placeholder="DD/MM/YYYY"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <input
                        type="date"
                        aria-label="Chọn hạn thực hiện"
                        value={vnDateToIso(directTask.hanHoanThanh)}
                        onChange={(e) => {
                          const vn = isoDateToVn(e.target.value);
                          if (vn) setDirectTask({ ...directTask, hanHoanThanh: vn });
                        }}
                        className="w-32 shrink-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                      />
                    </div>
                  </div>

                  {directTask.coYeuCauBaoCao && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Hạn nộp báo cáo (DD/MM/YYYY)</label>
                        <div className="mt-1 flex gap-1.5">
                          <input
                            type="text"
                            value={directTask.hanBaoCao}
                            onChange={(e) => setDirectTask({ ...directTask, hanBaoCao: e.target.value })}
                            placeholder="DD/MM/YYYY"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          />
                          <input
                            type="date"
                            aria-label="Chọn hạn nộp báo cáo"
                            value={vnDateToIso(directTask.hanBaoCao)}
                            onChange={(e) => {
                              const vn = isoDateToVn(e.target.value);
                              if (vn) setDirectTask({ ...directTask, hanBaoCao: vn });
                            }}
                            className="w-32 shrink-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Cơ quan nhận báo cáo</label>
                        <input
                          type="text"
                          value={directTask.capNhanBaoCao}
                          onChange={(e) => setDirectTask({ ...directTask, capNhanBaoCao: e.target.value })}
                          placeholder="Ví dụ: Phòng GD&ĐT Ba Vì"
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </>
                  )}

                  <div className={directTask.coYeuCauBaoCao ? '' : 'sm:col-span-2'}>
                    <label className="block text-xs font-semibold text-slate-700">Ghi chú nhiệm vụ</label>
                    <input
                      type="text"
                      value={directTask.ghiChu}
                      onChange={(e) => setDirectTask({ ...directTask, ghiChu: e.target.value })}
                      placeholder="Ghi chú thêm về hình thức gửi / biểu mẫu..."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-500">
                Công văn được cấp STT kế tiếp trong năm học và có thể bổ sung file đính kèm sau.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDirectModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={directSaving}
                  onClick={() => handleSaveDirect(false)}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{directSaving ? 'Đang lưu...' : 'LƯU CÔNG VĂN ĐẾN'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inline Edit Modal */}
      {editingDoc && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Sửa thông tin công văn đến ({editingDoc.maHoSo})
              </h3>
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Số CV</label>
                <input
                  type="text"
                  value={editingDoc.soCv}
                  onChange={(e) => setEditingDoc({ ...editingDoc, soCv: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Ký hiệu CV</label>
                <input
                  type="text"
                  value={editingDoc.kyHieuCv}
                  onChange={(e) => setEditingDoc({ ...editingDoc, kyHieuCv: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Ngày ban hành (DD/MM/YYYY)</label>
                <input
                  type="text"
                  value={editingDoc.ngayBanHanh}
                  onChange={(e) => setEditingDoc({ ...editingDoc, ngayBanHanh: e.target.value })}
                  placeholder="DD/MM/YYYY"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Ngày nhận (DD/MM/YYYY)</label>
                <input
                  type="text"
                  value={editingDoc.ngayNhan}
                  onChange={(e) => setEditingDoc({ ...editingDoc, ngayNhan: e.target.value })}
                  placeholder="DD/MM/YYYY"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Cơ quan ban hành</label>
                <input
                  type="text"
                  value={editingDoc.coQuanBanHanh}
                  onChange={(e) => setEditingDoc({ ...editingDoc, coQuanBanHanh: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Nội dung công văn *</label>
                <textarea
                  rows={3}
                  value={editingDoc.noiDung}
                  onChange={(e) => setEditingDoc({ ...editingDoc, noiDung: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Người nhận</label>
                <input
                  type="text"
                  list="incoming-staff-list"
                  value={editingDoc.nguoiNhan}
                  onChange={(e) => setEditingDoc({ ...editingDoc, nguoiNhan: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Người triển khai thực hiện</label>
                <input
                  type="text"
                  list="incoming-staff-list"
                  value={editingDoc.nguoiTrienKhai}
                  onChange={(e) => setEditingDoc({ ...editingDoc, nguoiTrienKhai: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Ghi chú</label>
                <input
                  type="text"
                  value={editingDoc.ghiChu}
                  onChange={(e) => setEditingDoc({ ...editingDoc, ghiChu: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={editSaving}
                onClick={handleSaveEdit}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {editSaving ? 'Đang lưu...' : 'Lưu cập nhật'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Dossier Modal (includes Supplemental File Attachment) */}
      {(detailLoading || detailModal) && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            {detailLoading && !detailModal ? (
              <div className="py-10 text-center text-sm text-slate-600">Đang tải hồ sơ công văn đến...</div>
            ) : (
              detailModal && (
                <>
                  <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
                    <div>
                      <p className="text-xs font-semibold text-blue-700">
                        HỒ SƠ CÔNG VĂN ĐẾN · {detailModal.doc.maHoSo} ·{' '}
                        {detailModal.doc.phuongThucNhap === 'NHAP_TRUC_TIEP' || !detailModal.doc.driveFileId
                          ? 'Nhập trực tiếp'
                          : 'Tải file & AI'}
                      </p>
                      <h3 className="font-display mt-0.5 text-lg font-bold text-slate-900">
                        Số {[detailModal.doc.soCv, detailModal.doc.kyHieuCv].filter(Boolean).join(' ') || 'Chưa rõ'} — {detailModal.doc.coQuanBanHanh}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailModal(null)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="mt-4 space-y-4 text-sm">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <p className="font-semibold text-slate-900">{detailModal.doc.noiDung}</p>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-600 sm:grid-cols-4">
                        <span>Ngày BH: <strong>{detailModal.doc.ngayBanHanh || '—'}</strong></span>
                        <span>Ngày nhận: <strong>{detailModal.doc.ngayNhan || '—'}</strong></span>
                        <span>Người nhận: <strong>{detailModal.doc.nguoiNhan || '—'}</strong></span>
                        <span>Triển khai: <strong>{detailModal.doc.nguoiTrienKhai || '—'}</strong></span>
                      </div>
                      {detailModal.doc.urlFileGoc ? (
                        <div className="mt-3">
                          <a
                            href={detailModal.doc.urlFileGoc}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Mở tệp công văn gốc trên Google Drive
                            {detailModal.doc.tenFileGoc ? ` (${detailModal.doc.tenFileGoc})` : ''}
                          </a>
                        </div>
                      ) : (
                        <p className="mt-3 text-xs text-slate-500">
                          Hồ sơ được nhập trực tiếp và chưa có tệp đính kèm gốc. Bạn có thể bổ sung tệp bên dưới nếu cần.
                        </p>
                      )}
                    </div>

                    {/* Supplemental File Attachments Section */}
                    <div className="rounded-lg border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                          Tệp đính kèm trong hồ sơ ({detailModal.files.length})
                        </h4>
                      </div>

                      {detailModal.files.length > 0 && (
                        <ul className="mt-2 divide-y divide-slate-100 text-xs">
                          {detailModal.files.map((f) => (
                            <li key={f.maFile} className="flex flex-wrap items-center justify-between gap-2 py-2">
                              <div>
                                <p className="font-semibold text-slate-900">{f.tenFile}</p>
                                <p className="text-slate-500">
                                  {f.loaiFile === 'CONG_VAN_GOC'
                                    ? 'Công văn gốc'
                                    : f.loaiFile === 'BAO_CAO'
                                      ? 'Báo cáo'
                                      : 'Phụ lục'} · {f.nguoiTaiLen} · {f.thuMucDrive}
                                </p>
                              </div>
                              <a
                                href={f.urlDrive}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Mở Drive
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}

                      {detailModal.doc.trangThai !== 'DA_HUY' && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                          <select
                            value={attachLoaiFile}
                            onChange={(e) =>
                              setAttachLoaiFile(e.target.value as 'CONG_VAN_GOC' | 'BAO_CAO' | 'PHU_LUC')
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          >
                            {canEdit && <option value="CONG_VAN_GOC">Công văn gốc</option>}
                            <option value="BAO_CAO">Báo cáo thực hiện</option>
                            <option value="PHU_LUC">Phụ lục kèm theo</option>
                          </select>
                          <input
                            type="text"
                            value={attachMoTa}
                            onChange={(e) => setAttachMoTa(e.target.value)}
                            placeholder="Mô tả tệp bổ sung (tùy chọn)"
                            className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                          <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-blue-800 hover:bg-blue-100">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{attachUploading ? 'Đang tải...' : 'Bổ sung tệp vào hồ sơ'}</span>
                            <input
                              type="file"
                              accept={ACCEPTED_INCOMING_EXTENSIONS}
                              disabled={attachUploading}
                              onChange={handleAttachSupplementalFile}
                              className="hidden"
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    {detailModal.analysis && (
                      <div className="rounded-lg border border-slate-200 p-4">
                        <h4 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                          Kết quả AI phân tích &amp; trích dẫn căn cứ
                        </h4>
                        <div className="mt-2 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                          <div>
                            <p className="font-semibold text-slate-700">Đối tượng triển khai:</p>
                            <p className="mt-0.5 text-slate-600">{detailModal.analysis.doiTuongThucHien || '—'}</p>
                          </div>
                          <div>
                            <p className="font-semibold text-slate-700">Yêu cầu báo cáo:</p>
                            <p className="mt-0.5 text-slate-600">
                              {detailModal.analysis.coYeuCauBaoCao
                                ? `Có · Hạn ${detailModal.analysis.hanBaoCao || 'Chưa nêu'} · Nơi nhận: ${detailModal.analysis.coQuanNhanBaoCao || '—'}`
                                : 'Không có yêu cầu báo cáo trong văn bản'}
                            </p>
                          </div>
                        </div>
                        {detailModal.analysis.doanTrichNguon && (
                          <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                            <p className="font-semibold text-slate-800">Đoạn trích nguyên văn căn cứ:</p>
                            <p className="mt-1 whitespace-pre-line">{detailModal.analysis.doanTrichNguon}</p>
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <h4 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                        Nhiệm vụ triển khai ({detailModal.tasks.length})
                      </h4>
                      {detailModal.tasks.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500">Chưa tạo nhiệm vụ riêng cho văn bản này.</p>
                      ) : (
                        <div className="mt-2 space-y-2">
                          {detailModal.tasks.map((t) => (
                            <div key={t.maNhiemVu} className="rounded-lg border border-slate-200 p-3 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-slate-900">{t.tenNhiemVu}</span>
                                <span className="font-semibold text-blue-700">{t.trangThai}</span>
                              </div>
                              <p className="mt-1 text-slate-600">{t.noiDungYeuCau}</p>
                              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-slate-500">
                                <span>Phụ trách: <strong>{t.nguoiPhuTrach || t.doiTuongThucHien || '—'}</strong></span>
                                {t.hanBaoCao && <span>Hạn báo cáo: <strong>{t.hanBaoCao}</strong> ({t.countdownText})</span>}
                                {!t.hanBaoCao && t.hanHoanThanh && <span>Hạn hoàn thành: <strong>{t.hanHoanThanh}</strong></span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
