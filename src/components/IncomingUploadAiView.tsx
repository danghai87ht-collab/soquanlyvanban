import React, { useCallback, useEffect, useState } from 'react';
import {
  FileUp,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Plus,
  Trash2,
  RefreshCw,
  FileCheck2,
  AlertCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  ACCEPTED_INCOMING_EXTENSIONS,
  formatVnDateToday,
  getCurrentSchoolYear,
  getSchoolYearOptions,
  makeClientRequestId,
  readFileAsBase64,
  SyncState,
  urgencyLabel,
} from '../lib/incomingHelpers';
import type {
  AiIncomingAnalysisResult,
  IncomingDocRecord,
  IncomingTaskRecord,
  PhanTichCongVanRecord,
  UserRole,
} from '../types';

interface IncomingUploadAiViewProps {
  userRole: UserRole;
  preselectedMaHoSo?: string | null;
  onClearPreselected?: () => void;
  onConfirmedSuccess: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface EditableTaskDraft {
  id: string;
  tenNhiemVu: string;
  noiDungYeuCau: string;
  doiTuongThucHien: string;
  nguoiPhuTrach: string;
  boPhanPhoiHop: string;
  hanHoanThanh: string;
  coYeuCauBaoCao: boolean;
  capNhanBaoCao: string;
  hanBaoCao: string;
  nguonTrichDan: string;
  ghiChu: string;
}

interface UploadQueueItem {
  id: string;
  fileName: string;
  status: 'PENDING' | 'UPLOADING' | 'DONE' | 'ERROR';
  maHoSo?: string;
  error?: string;
  aiError?: string;
}

export const IncomingUploadAiView: React.FC<IncomingUploadAiViewProps> = ({
  userRole,
  preselectedMaHoSo,
  onClearPreselected,
  onConfirmedSuccess,
  onNotify,
}) => {
  const canEdit = userRole === 'ADMIN' || userRole === 'VAN_THU';

  const [schoolYear, setSchoolYear] = useState<string>(getCurrentSchoolYear());
  const [ngayNhanDefault, setNgayNhanDefault] = useState<string>(formatVnDateToday());
  const [nguoiNhanDefault, setNguoiNhanDefault] = useState<string>('Văn thư Trường TH&THCS Ba Vì');

  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [uploading, setUploading] = useState<boolean>(false);
  const [pendingDocs, setPendingDocs] = useState<IncomingDocRecord[]>([]);
  const [loadingPending, setLoadingPending] = useState<boolean>(false);

  const [selectedDoc, setSelectedDoc] = useState<IncomingDocRecord | null>(null);
  const [analysisRecord, setAnalysisRecord] = useState<PhanTichCongVanRecord | null>(null);
  const [aiResult, setAiResult] = useState<AiIncomingAnalysisResult | null>(null);
  const [aiErrorBanner, setAiErrorBanner] = useState<string>('');

  const [form, setForm] = useState({
    soCv: '',
    kyHieuCv: '',
    ngayBanHanh: '',
    coQuanBanHanh: '',
    noiDung: '',
    ngayNhan: formatVnDateToday(),
    nguoiNhan: 'Văn thư Trường TH&THCS Ba Vì',
    nguoiTrienKhai: '',
    ghiChu: '',
    namHoc: getCurrentSchoolYear(),
  });
  const [taskDrafts, setTaskDrafts] = useState<EditableTaskDraft[]>([]);
  const [duplicateAlert, setDuplicateAlert] = useState<{
    message: string;
    duplicateDoc?: IncomingDocRecord;
  } | null>(null);
  const [allowDuplicateOverride, setAllowDuplicateOverride] = useState<boolean>(false);
  const [syncState, setSyncState] = useState<SyncState>('IDLE');
  const [confirming, setConfirming] = useState<boolean>(false);
  const [reanalyzing, setReanalyzing] = useState<boolean>(false);

  const loadPendingDocs = useCallback(async () => {
    setLoadingPending(true);
    try {
      const res = await apiFetch<{ ok: boolean; items: IncomingDocRecord[] }>(
        '/api/incoming/documents?trangThai=CHO_XAC_NHAN&sort=ngayNhanDesc'
      );
      setPendingDocs(res.items || []);
    } catch {
      // Quietly handle if uninitialized
    } finally {
      setLoadingPending(false);
    }
  }, []);

  useEffect(() => {
    loadPendingDocs();
  }, [loadPendingDocs]);

  const hydrateFromDossier = useCallback(
    async (maHoSo: string) => {
      try {
        const res = await apiFetch<{
          ok: boolean;
          doc: IncomingDocRecord;
          analysis: PhanTichCongVanRecord | null;
          tasks: IncomingTaskRecord[];
        }>(`/api/incoming/documents/${encodeURIComponent(maHoSo)}`);

        const doc = res.doc;
        const ai = res.analysis?.noiDungTrichXuat || null;

        setSelectedDoc(doc);
        setAnalysisRecord(res.analysis);
        setAiResult(ai);
        setDuplicateAlert(null);
        setAllowDuplicateOverride(false);

        const assigneesJoined = ai?.doiTuongThucHien?.length
          ? ai.doiTuongThucHien.map((a) => a.tenDoiTuong).join(', ')
          : doc.nguoiTrienKhai;

        setForm({
          soCv: doc.soCv || (ai?.soCv && ai.soCv !== 'Chưa xác định trong công văn' ? ai.soCv : ''),
          kyHieuCv: doc.kyHieuCv || ai?.kyHieuCv || '',
          ngayBanHanh: doc.ngayBanHanh || ai?.ngayBanHanh || '',
          coQuanBanHanh:
            doc.coQuanBanHanh ||
            (ai?.coQuanBanHanh && ai.coQuanBanHanh !== 'Chưa xác định trong công văn' ? ai.coQuanBanHanh : ''),
          noiDung: doc.noiDung || ai?.trichYeu || '',
          ngayNhan: doc.ngayNhan || ai?.ngayNhan || formatVnDateToday(),
          nguoiNhan: doc.nguoiNhan || ai?.nguoiTiepNhan || 'Văn thư Trường TH&THCS Ba Vì',
          nguoiTrienKhai: doc.nguoiTrienKhai || assigneesJoined || '',
          ghiChu: doc.ghiChu || ai?.noiDungLuuY || '',
          namHoc: doc.namHoc || schoolYear,
        });

        if (res.tasks && res.tasks.length > 0) {
          setTaskDrafts(
            res.tasks.map((t) => ({
              id: t.maNhiemVu,
              tenNhiemVu: t.tenNhiemVu,
              noiDungYeuCau: t.noiDungYeuCau,
              doiTuongThucHien: t.doiTuongThucHien,
              nguoiPhuTrach: t.nguoiPhuTrach,
              boPhanPhoiHop: t.boPhanPhoiHop,
              hanHoanThanh: t.hanHoanThanh,
              coYeuCauBaoCao: t.coYeuCauBaoCao,
              capNhanBaoCao: t.capNhanBaoCao,
              hanBaoCao: t.hanBaoCao,
              nguonTrichDan: t.nguonTrichDan,
              ghiChu: t.ghiChu,
            }))
          );
        } else if (ai?.nhiemVuTruong?.length) {
          setTaskDrafts(
            ai.nhiemVuTruong.map((t, idx) => ({
              id: `draft-${idx}-${Date.now()}`,
              tenNhiemVu: t.tenNhiemVu,
              noiDungYeuCau: t.noiDungYeuCau,
              doiTuongThucHien: t.doiTuongThucHien,
              nguoiPhuTrach: t.nguoiPhuTrachDeXuat || t.doiTuongThucHien,
              boPhanPhoiHop: t.boPhanPhoiHop || '',
              hanHoanThanh: t.thoiHanThucHien || '',
              coYeuCauBaoCao: Boolean(t.coYeuCauBaoCao),
              capNhanBaoCao: t.capNhanBaoCao || ai.baoCaoPhaiNop?.capNhanBaoCao || doc.coQuanBanHanh || '',
              hanBaoCao: t.coYeuCauBaoCao ? (t.hanCuoiBaoCao || ai.baoCaoPhaiNop?.hanCuoi || '') : '',
              nguonTrichDan: t.doanTrichNguon || '',
              ghiChu: t.coYeuCauBaoCao ? '' : 'Không có yêu cầu báo cáo trong văn bản',
            }))
          );
        } else {
          setTaskDrafts([]);
        }
      } catch (err: any) {
        onNotify('error', err?.message || 'Không tải được hồ sơ công văn để xác nhận.');
      }
    },
    [schoolYear, onNotify]
  );

  useEffect(() => {
    if (preselectedMaHoSo) {
      hydrateFromDossier(preselectedMaHoSo);
      onClearPreselected?.();
    }
  }, [preselectedMaHoSo, hydrateFromDossier, onClearPreselected]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !canEdit) return;
    const files = Array.from(fileList);
    const initialQueue: UploadQueueItem[] = files.map((f, idx) => ({
      id: `${Date.now()}-${idx}`,
      fileName: f.name,
      status: 'PENDING',
    }));
    setQueue(initialQueue);
    setUploading(true);
    setAiErrorBanner('');

    let firstUploadedMaHoSo = '';
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const qId = initialQueue[i].id;
      setQueue((prev) => prev.map((item) => (item.id === qId ? { ...item, status: 'UPLOADING' } : item)));

      try {
        const encoded = await readFileAsBase64(file);
        const res = await apiFetch<{
          ok: boolean;
          doc: IncomingDocRecord;
          aiAnalysis: AiIncomingAnalysisResult | null;
          aiError?: string;
        }>('/api/incoming/upload', {
          method: 'POST',
          body: JSON.stringify({
            fileName: encoded.fileName,
            mimeType: encoded.mimeType,
            base64: encoded.base64,
            schoolYear,
            ngayNhan: ngayNhanDefault,
            nguoiNhan: nguoiNhanDefault,
            clientRequestId: makeClientRequestId('UPLOAD'),
          }),
        });

        setQueue((prev) =>
          prev.map((item) =>
            item.id === qId
              ? { ...item, status: 'DONE', maHoSo: res.doc.maHoSo, aiError: res.aiError }
              : item
          )
        );
        if (!firstUploadedMaHoSo) {
          firstUploadedMaHoSo = res.doc.maHoSo;
        }
        if (res.aiError) {
          setAiErrorBanner(res.aiError);
        }
      } catch (err: any) {
        setQueue((prev) =>
          prev.map((item) =>
            item.id === qId
              ? { ...item, status: 'ERROR', error: err?.message || 'Tải tệp thất bại.' }
              : item
          )
        );
      }
    }

    setUploading(false);
    await loadPendingDocs();
    if (firstUploadedMaHoSo) {
      await hydrateFromDossier(firstUploadedMaHoSo);
      onNotify('success', 'Đã lưu tệp lên Google Drive. Vui lòng kiểm tra và XÁC NHẬN VÀ GHI SỔ.');
    }
  };

  const handleReanalyzeFile = async (file: File | undefined) => {
    if (!file || !selectedDoc) return;
    setReanalyzing(true);
    setAiErrorBanner('');
    try {
      const encoded = await readFileAsBase64(file);
      const res = await apiFetch<{ ok: boolean; aiAnalysis: AiIncomingAnalysisResult }>(
        '/api/incoming/reanalyze',
        {
          method: 'POST',
          body: JSON.stringify({
            maHoSo: selectedDoc.maHoSo,
            fileName: encoded.fileName,
            mimeType: encoded.mimeType,
            base64: encoded.base64,
          }),
        }
      );
      setAiResult(res.aiAnalysis);
      await hydrateFromDossier(selectedDoc.maHoSo);
      onNotify('success', 'Đã phân tích AI lại thành công.');
    } catch (err: any) {
      setAiErrorBanner(err?.message || 'Phân tích AI lại thất bại.');
      onNotify('error', err?.message || 'Phân tích AI lại thất bại.');
    } finally {
      setReanalyzing(false);
    }
  };

  const handleAddEmptyTask = () => {
    setTaskDrafts((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        tenNhiemVu: '',
        noiDungYeuCau: '',
        doiTuongThucHien: form.nguoiTrienKhai || '',
        nguoiPhuTrach: form.nguoiTrienKhai || '',
        boPhanPhoiHop: '',
        hanHoanThanh: '',
        coYeuCauBaoCao: false,
        capNhanBaoCao: form.coQuanBanHanh || '',
        hanBaoCao: '',
        nguonTrichDan: '',
        ghiChu: '',
      },
    ]);
  };

  const handleConfirmRegister = async () => {
    if (!selectedDoc) return;
    if (!form.noiDung.trim()) {
      onNotify('error', 'Vui lòng nhập Nội dung công văn trước khi ghi sổ.');
      return;
    }

    setConfirming(true);
    setSyncState('SAVING');
    setDuplicateAlert(null);

    try {
      const response = await fetch('/api/incoming/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maHoSo: selectedDoc.maHoSo,
          ...form,
          allowDuplicateOverride,
          aiAnalysis: aiResult,
          tasks: taskDrafts.filter((t) => t.tenNhiemVu.trim()),
          clientRequestId: makeClientRequestId('CONFIRM'),
        }),
      });
      const data = await response.json();

      if (data.duplicateWarning) {
        setSyncState('IDLE');
        setDuplicateAlert({
          message: data.error || 'Phát hiện công văn có khả năng trùng số.',
          duplicateDoc: data.duplicateDoc,
        });
        onNotify('error', 'Phát hiện công văn trùng số. Vui lòng kiểm tra cảnh báo.');
        return;
      }

      if (!response.ok || data.ok === false) {
        throw new Error(data.error || 'Xác nhận ghi sổ thất bại.');
      }

      setSyncState('SAVED');
      onNotify(
        'success',
        `Đã XÁC NHẬN VÀ GHI SỔ STT ${data.doc?.stt || ''} (${data.tasks?.length || 0} nhiệm vụ).`
      );
      setSelectedDoc(null);
      setAiResult(null);
      setTaskDrafts([]);
      await loadPendingDocs();
      onConfirmedSuccess();
    } catch (err: any) {
      setSyncState('ERROR');
      onNotify('error', err?.message || 'Xác nhận ghi sổ thất bại.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Tải công văn đến &amp; AI phân tích
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Hỗ trợ nhiều định dạng (PDF văn bản/scan, Word DOC/DOCX, Excel, ảnh chụp). Tự động lưu bản gốc lên Google Drive, phân tích AI và kiểm duyệt trước khi ghi sổ.
          </p>
        </div>

        <div className="flex items-center gap-3">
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
        </div>
      </div>

      {/* Upload Dropzone & Defaults */}
      {canEdit && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Năm học lưu trữ</label>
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
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Ngày nhận mặc định</label>
              <input
                type="text"
                value={ngayNhanDefault}
                onChange={(e) => setNgayNhanDefault(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Người nhận mặc định</label>
              <input
                type="text"
                value={nguoiNhanDefault}
                onChange={(e) => setNguoiNhanDefault(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/40 px-6 py-8 text-center transition hover:border-blue-500 hover:bg-blue-50">
            <FileUp className="h-8 w-8 text-blue-700" />
            <span className="mt-2 text-sm font-semibold text-slate-900">
              {uploading
                ? 'Đang tải tệp lên Google Drive & phân tích AI...'
                : 'Chọn 1 hoặc nhiều tệp công văn đến để tải lên'}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              PDF (văn bản hoặc scan), DOC, DOCX, XLS, XLSX, JPG, PNG · Tối đa 20MB/tệp · Không ghi đè file gốc
            </span>
            <input
              type="file"
              multiple
              accept={ACCEPTED_INCOMING_EXTENSIONS}
              disabled={uploading}
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
          </label>

          {queue.length > 0 && (
            <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
              {queue.map((q) => (
                <div
                  key={q.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-800">{q.fileName}</span>
                  <div className="flex items-center gap-2">
                    {q.status === 'UPLOADING' && <span className="text-blue-700">Đang xử lý &amp; phân tích AI...</span>}
                    {q.status === 'DONE' && (
                      <button
                        type="button"
                        onClick={() => q.maHoSo && hydrateFromDossier(q.maHoSo)}
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        Đã lên Drive ({q.maHoSo}) · Kiểm tra ngay
                      </button>
                    )}
                    {q.status === 'ERROR' && <span className="text-red-700">{q.error}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Pending Confirmation Queue + Review Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left List: CHO_XAC_NHAN */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-sm font-bold text-slate-900">
              Hồ sơ chờ xác nhận ({pendingDocs.length})
            </h3>
            <button
              type="button"
              onClick={loadPendingDocs}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Làm mới
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {loadingPending ? (
              <p className="py-6 text-center text-xs text-slate-500">Đang tải danh sách chờ...</p>
            ) : pendingDocs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Không có công văn nào đang chờ xác nhận ghi sổ.
              </p>
            ) : (
              pendingDocs.map((doc) => {
                const isSelected = selectedDoc?.maHoSo === doc.maHoSo;
                return (
                  <button
                    key={doc.maHoSo}
                    type="button"
                    onClick={() => hydrateFromDossier(doc.maHoSo)}
                    className={`w-full rounded-lg border p-3 text-left text-xs transition ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-semibold text-blue-800">{doc.maHoSo}</span>
                      <span className="text-[11px] font-medium text-amber-700">CHỜ XÁC NHẬN</span>
                    </div>
                    <p className="mt-1 line-clamp-2 font-medium text-slate-900">{doc.noiDung}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Số: {doc.soCv || 'Chưa rõ'} · Nhận: {doc.ngayNhan || '—'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Panel: Review & Confirm */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          {!selectedDoc ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Tải lên công văn mới hoặc chọn một hồ sơ ở danh sách bên trái để kiểm tra phân tích AI và nhấn{' '}
              <strong>XÁC NHẬN VÀ GHI SỔ</strong>.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs font-semibold text-blue-700">
                    DUYỆT HỒ SƠ CÔNG VĂN ĐẾN · {selectedDoc.maHoSo}
                  </p>
                  <h3 className="font-display mt-0.5 text-lg font-bold text-slate-900">
                    Kiểm tra kết quả AI &amp; Xác nhận ghi sổ
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedDoc.urlFileGoc && (
                    <a
                      href={selectedDoc.urlFileGoc}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Mở file gốc trên Drive
                    </a>
                  )}
                  {canEdit && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{reanalyzing ? 'Đang chạy AI...' : 'Chạy AI phân tích lại'}</span>
                      <input
                        type="file"
                        accept={ACCEPTED_INCOMING_EXTENSIONS}
                        disabled={reanalyzing}
                        onChange={(e) => {
                          handleReanalyzeFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              {aiErrorBanner && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <strong>Lưu ý phân tích AI:</strong> {aiErrorBanner}
                </div>
              )}

              {/* AI Warnings / Direct vs Inference Separation */}
              {aiResult && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-semibold text-slate-900">
                        Độ tin cậy AI: <strong>{aiResult.mucDoTinCay}</strong>
                      </span>
                      <span className="text-slate-600">
                        Mức độ khẩn: <strong>{urgencyLabel(aiResult.mucDoKhan)}</strong>
                      </span>
                      <span className={aiResult.coYeuCauBaoCao ? 'font-semibold text-orange-800' : 'text-emerald-800'}>
                        {aiResult.coYeuCauBaoCao
                          ? `Có yêu cầu báo cáo (Hạn ${aiResult.baoCaoPhaiNop?.hanCuoi || 'Chưa ghi rõ'})`
                          : 'Không có yêu cầu báo cáo trong văn bản'}
                      </span>
                    </div>
                    {aiResult.canKiemTra && (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                        <AlertTriangle className="h-3.5 w-3.5" /> CẦN KIỂM TRA
                      </span>
                    )}
                  </div>

                  {aiResult.canKiemTra && aiResult.lyDoCanKiemTra && (
                    <div className="rounded border border-amber-300 bg-amber-50 p-2.5 text-amber-950">
                      <strong>Điểm cần đối chiếu:</strong> {aiResult.lyDoCanKiemTra}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded border border-slate-200 bg-white p-2.5">
                      <p className="font-bold text-emerald-800">Thông tin ghi trực tiếp trong văn bản</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
                        {(aiResult.phanBietThongTin?.ghiTrucTiep || []).slice(0, 6).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded border border-slate-200 bg-white p-2.5">
                      <p className="font-bold text-blue-800">Thông tin AI suy luận hợp lý</p>
                      {(aiResult.phanBietThongTin?.aiSuyLuan || []).length === 0 ? (
                        <p className="mt-1 text-slate-500">Không có suy luận bổ sung.</p>
                      ) : (
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
                          {aiResult.phanBietThongTin.aiSuyLuan.slice(0, 6).map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {aiResult.doanTrichCanCu?.length > 0 && (
                    <div className="rounded border border-slate-200 bg-white p-2.5">
                      <p className="font-bold text-slate-800">Trích dẫn nguyên văn căn cứ:</p>
                      <div className="mt-1 space-y-1 text-slate-600">
                        {aiResult.doanTrichCanCu.map((q, idx) => (
                          <p key={idx}>
                            <strong>{q.truongThongTin}:</strong> &ldquo;{q.doanVanBanGoc}&rdquo;
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {analysisRecord && !aiResult && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  Đã có bản phân tích lưu trước đó ({analysisRecord.maPhanTich}).
                </div>
              )}

              {/* Duplicate Warning */}
              {duplicateAlert && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
                  <p className="font-bold">{duplicateAlert.message}</p>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={allowDuplicateOverride}
                      onChange={(e) => setAllowDuplicateOverride(e.target.checked)}
                    />
                    <span>Tôi đã kiểm tra kỹ và xác nhận đây là văn bản khác, cho phép ghi sổ</span>
                  </label>
                </div>
              )}

              {/* 9-column editable preview */}
              <div>
                <h4 className="mb-2 text-xs font-bold tracking-wide text-slate-700 uppercase">
                  Thông tin ghi vào Sổ theo dõi công văn gửi đến (9 cột)
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Số CV</label>
                    <input
                      type="text"
                      value={form.soCv}
                      onChange={(e) => setForm({ ...form, soCv: e.target.value })}
                      placeholder="VD: 123"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Ký hiệu CV</label>
                    <input
                      type="text"
                      value={form.kyHieuCv}
                      onChange={(e) => setForm({ ...form, kyHieuCv: e.target.value })}
                      placeholder="/PGDĐT-THCS"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Năm học</label>
                    <select
                      value={form.namHoc}
                      onChange={(e) => setForm({ ...form, namHoc: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {getSchoolYearOptions().map((sy) => (
                        <option key={sy} value={sy}>
                          {sy}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Ngày ban hành (DD/MM/YYYY)</label>
                    <input
                      type="text"
                      value={form.ngayBanHanh}
                      onChange={(e) => setForm({ ...form, ngayBanHanh: e.target.value })}
                      placeholder="DD/MM/YYYY"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">Cơ quan ban hành</label>
                    <input
                      type="text"
                      value={form.coQuanBanHanh}
                      onChange={(e) => setForm({ ...form, coQuanBanHanh: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700">Nội dung công văn *</label>
                    <textarea
                      rows={3}
                      value={form.noiDung}
                      onChange={(e) => setForm({ ...form, noiDung: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Ngày nhận (DD/MM/YYYY)</label>
                    <input
                      type="text"
                      value={form.ngayNhan}
                      onChange={(e) => setForm({ ...form, ngayNhan: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Người nhận</label>
                    <input
                      type="text"
                      value={form.nguoiNhan}
                      onChange={(e) => setForm({ ...form, nguoiNhan: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Người triển khai thực hiện</label>
                    <input
                      type="text"
                      value={form.nguoiTrienKhai}
                      onChange={(e) => setForm({ ...form, nguoiTrienKhai: e.target.value })}
                      placeholder="VD: Tổ KHTN, GVCN, Kế toán..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700">Ghi chú</label>
                    <input
                      type="text"
                      value={form.ghiChu}
                      onChange={(e) => setForm({ ...form, ghiChu: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Editable Tasks & Report Requirements */}
              <div className="border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                    Nhiệm vụ triển khai &amp; hạn báo cáo ({taskDrafts.length})
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddEmptyTask}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm nhiệm vụ
                  </button>
                </div>

                {taskDrafts.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Chưa có nhiệm vụ được thêm. Nhấn &ldquo;+ Thêm nhiệm vụ&rdquo; nếu cần giao việc hoặc theo dõi hạn báo cáo.
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {taskDrafts.map((t, idx) => (
                      <div key={t.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800">Nhiệm vụ #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => setTaskDrafts((prev) => prev.filter((item) => item.id !== t.id))}
                            className="inline-flex items-center gap-1 text-red-700 hover:underline"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Xóa
                          </button>
                        </div>

                        <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <label className="block font-semibold text-slate-700">Tên nhiệm vụ *</label>
                            <input
                              type="text"
                              value={t.tenNhiemVu}
                              onChange={(e) =>
                                setTaskDrafts((prev) =>
                                  prev.map((x) => (x.id === t.id ? { ...x, tenNhiemVu: e.target.value } : x))
                                )
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700">Đối tượng / Người phụ trách</label>
                            <input
                              type="text"
                              value={t.nguoiPhuTrach}
                              onChange={(e) =>
                                setTaskDrafts((prev) =>
                                  prev.map((x) => (x.id === t.id ? { ...x, nguoiPhuTrach: e.target.value } : x))
                                )
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700">Bộ phận phối hợp</label>
                            <input
                              type="text"
                              value={t.boPhanPhoiHop}
                              onChange={(e) =>
                                setTaskDrafts((prev) =>
                                  prev.map((x) => (x.id === t.id ? { ...x, boPhanPhoiHop: e.target.value } : x))
                                )
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700">Hạn hoàn thành (DD/MM/YYYY)</label>
                            <input
                              type="text"
                              value={t.hanHoanThanh}
                              onChange={(e) =>
                                setTaskDrafts((prev) =>
                                  prev.map((x) => (x.id === t.id ? { ...x, hanHoanThanh: e.target.value } : x))
                                )
                              }
                              placeholder="Để trống nếu không nêu"
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="flex items-end pb-1.5">
                            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-800">
                              <input
                                type="checkbox"
                                checked={t.coYeuCauBaoCao}
                                onChange={(e) =>
                                  setTaskDrafts((prev) =>
                                    prev.map((x) =>
                                      x.id === t.id
                                        ? {
                                            ...x,
                                            coYeuCauBaoCao: e.target.checked,
                                            hanBaoCao: e.target.checked ? x.hanBaoCao : '',
                                          }
                                        : x
                                    )
                                  )
                                }
                              />
                              <span>Có yêu cầu nộp báo cáo</span>
                            </label>
                          </div>

                          {t.coYeuCauBaoCao && (
                            <>
                              <div>
                                <label className="block font-semibold text-slate-700">Hạn cuối nộp báo cáo</label>
                                <input
                                  type="text"
                                  value={t.hanBaoCao}
                                  onChange={(e) =>
                                    setTaskDrafts((prev) =>
                                      prev.map((x) => (x.id === t.id ? { ...x, hanBaoCao: e.target.value } : x))
                                    )
                                  }
                                  placeholder="DD/MM/YYYY"
                                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block font-semibold text-slate-700">Cấp nhận báo cáo</label>
                                <input
                                  type="text"
                                  value={t.capNhanBaoCao}
                                  onChange={(e) =>
                                    setTaskDrafts((prev) =>
                                      prev.map((x) => (x.id === t.id ? { ...x, capNhanBaoCao: e.target.value } : x))
                                    )
                                  }
                                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={handleConfirmRegister}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <FileCheck2 className="h-4 w-4" />
                    <span>{confirming ? 'Đang ghi sổ...' : 'XÁC NHẬN VÀ GHI SỔ'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
