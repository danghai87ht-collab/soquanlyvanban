import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Edit3,
  Upload,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Quote,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  ACCEPTED_INCOMING_EXTENSIONS,
  alertLevelMeta,
  getCurrentSchoolYear,
  getSchoolYearOptions,
  readFileAsBase64,
  SyncState,
} from '../lib/incomingHelpers';
import type { IncomingTaskRecord, IncomingTaskStatus, UserRole } from '../types';

const TASK_STATUS_OPTIONS: IncomingTaskStatus[] = [
  'Chưa thực hiện',
  'Đang thực hiện',
  'Chờ tổng hợp',
  'Chờ duyệt',
  'Đã hoàn thành',
  'Đã nộp báo cáo',
  'Quá hạn',
  'Tạm dừng',
];

interface IncomingTasksViewProps {
  userRole: UserRole;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const IncomingTasksView: React.FC<IncomingTasksViewProps> = ({ userRole, onNotify }) => {
  const canUpdate = userRole !== 'NGUOI_DUNG';

  const [schoolYear, setSchoolYear] = useState<string>(getCurrentSchoolYear());
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [reportFilter, setReportFilter] = useState<string>('');
  const [searchText, setSearchText] = useState<string>('');

  const [tasks, setTasks] = useState<IncomingTaskRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [syncState, setSyncState] = useState<SyncState>('IDLE');

  const [editingTask, setEditingTask] = useState<IncomingTaskRecord | null>(null);
  const [savingTask, setSavingTask] = useState<boolean>(false);
  const [uploadingTaskId, setUploadingTaskId] = useState<string>('');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (schoolYear) params.set('namHoc', schoolYear);
      if (statusFilter) params.set('trangThai', statusFilter);
      if (reportFilter) params.set('coYeuCauBaoCao', reportFilter);
      if (searchText.trim()) params.set('q', searchText.trim());
      params.set('sort', 'deadline');

      const res = await apiFetch<{ ok: boolean; items: IncomingTaskRecord[] }>(
        `/api/incoming/tasks?${params.toString()}`
      );
      setTasks(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được danh mục nhiệm vụ công văn đến.');
    } finally {
      setLoading(false);
    }
  }, [schoolYear, statusFilter, reportFilter, searchText, onNotify]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadTasks();
    }, 180);
    return () => clearTimeout(t);
  }, [loadTasks]);

  const handleQuickStatusChange = async (task: IncomingTaskRecord, nextStatus: IncomingTaskStatus) => {
    if (!canUpdate) return;
    setSyncState('SAVING');
    try {
      await apiFetch(`/api/incoming/tasks/${encodeURIComponent(task.maNhiemVu)}`, {
        method: 'PUT',
        body: JSON.stringify({ trangThai: nextStatus }),
      });
      setSyncState('SAVED');
      onNotify('success', `Đã cập nhật trạng thái "${nextStatus}".`);
      loadTasks();
    } catch (err: any) {
      setSyncState('ERROR');
      onNotify('error', err?.message || 'Cập nhật trạng thái thất bại.');
    }
  };

  const handleSaveEdit = async () => {
    if (!editingTask) return;
    setSavingTask(true);
    setSyncState('SAVING');
    try {
      await apiFetch(`/api/incoming/tasks/${encodeURIComponent(editingTask.maNhiemVu)}`, {
        method: 'PUT',
        body: JSON.stringify({
          tenNhiemVu: editingTask.tenNhiemVu,
          noiDungYeuCau: editingTask.noiDungYeuCau,
          doiTuongThucHien: editingTask.doiTuongThucHien,
          nguoiPhuTrach: editingTask.nguoiPhuTrach,
          boPhanPhoiHop: editingTask.boPhanPhoiHop,
          capNhanBaoCao: editingTask.capNhanBaoCao,
          hanHoanThanh: editingTask.hanHoanThanh,
          hanBaoCao: editingTask.coYeuCauBaoCao ? editingTask.hanBaoCao : '',
          coYeuCauBaoCao: editingTask.coYeuCauBaoCao,
          trangThai: editingTask.trangThai,
          ghiChu: editingTask.ghiChu,
        }),
      });
      setSyncState('SAVED');
      setEditingTask(null);
      onNotify('success', 'Đã lưu thay đổi nhiệm vụ lên Google Sheets.');
      loadTasks();
    } catch (err: any) {
      setSyncState('ERROR');
      onNotify('error', err?.message || 'Lưu nhiệm vụ thất bại.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleUploadReport = async (task: IncomingTaskRecord, file: File | undefined) => {
    if (!file || !canUpdate) return;
    setUploadingTaskId(task.maNhiemVu);
    setSyncState('SAVING');
    try {
      const encoded = await readFileAsBase64(file);
      await apiFetch('/api/incoming/tasks/upload-report', {
        method: 'POST',
        body: JSON.stringify({
          maHoSo: task.maHoSo,
          maNhiemVu: task.maNhiemVu,
          fileName: encoded.fileName,
          mimeType: encoded.mimeType,
          base64: encoded.base64,
          loaiFile: 'BAO_CAO',
          moTa: `Báo cáo / tài liệu nhiệm vụ: ${task.tenNhiemVu}`,
          markSubmitted: task.coYeuCauBaoCao,
        }),
      });
      setSyncState('SAVED');
      onNotify('success', `Đã lưu "${encoded.fileName}" vào Google Drive.`);
      loadTasks();
    } catch (err: any) {
      setSyncState('ERROR');
      onNotify('error', err?.message || 'Tải tệp báo cáo thất bại.');
    } finally {
      setUploadingTaskId('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Danh mục nhiệm vụ &amp; hạn báo cáo
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Giao việc, phân công người phụ trách, theo dõi 8 trạng thái xử lý và đính kèm file báo cáo nộp lên Google Drive.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          {syncState === 'SAVING' && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Đang lưu...
            </span>
          )}
          {syncState === 'SAVED' && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Đã lưu thành công
            </span>
          )}
          {syncState === 'ERROR' && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
              <AlertCircle className="h-3.5 w-3.5" /> Lưu thất bại – thử lại
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <label className="block text-xs font-semibold text-slate-600">Tìm kiếm nhiệm vụ</label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tên nhiệm vụ, người phụ trách, số CV, cơ quan..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm"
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
          <label className="block text-xs font-semibold text-slate-600">Trạng thái</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả trạng thái</option>
            {TASK_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600">Loại báo cáo</label>
          <select
            value={reportFilter}
            onChange={(e) => setReportFilter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả</option>
            <option value="true">Có yêu cầu báo cáo</option>
            <option value="false">Không yêu cầu báo cáo</option>
          </select>
        </div>
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Đang tải danh sách nhiệm vụ...
          </div>
        ) : tasks.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Chưa có nhiệm vụ nào khớp bộ lọc.
          </div>
        ) : (
          tasks.map((task) => {
            const meta = alertLevelMeta(task.alertLevel);
            return (
              <div
                key={task.maNhiemVu}
                className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-tabular font-semibold text-blue-700">{task.maNhiemVu}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-medium text-slate-600">
                        CV {task.soCv || task.maHoSo} ({task.coQuanBanHanh || 'Chưa rõ'})
                      </span>
                      <span className={`font-semibold ${meta.textClass}`}>
                        [{task.countdownText || meta.label}]
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">{task.tenNhiemVu}</h3>
                    {task.noiDungYeuCau && (
                      <p className="mt-1 text-sm text-slate-600">{task.noiDungYeuCau}</p>
                    )}

                    <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs text-slate-600 sm:grid-cols-3 lg:grid-cols-4">
                      <span>
                        Người phụ trách: <strong className="text-slate-900">{task.nguoiPhuTrach || task.doiTuongThucHien || 'Chưa phân công'}</strong>
                      </span>
                      <span>
                        Phối hợp: <strong className="text-slate-800">{task.boPhanPhoiHop || '—'}</strong>
                      </span>
                      <span>
                        {task.coYeuCauBaoCao ? (
                          <>
                            Hạn báo cáo:{' '}
                            <strong className="tabular-nums text-slate-900">{task.hanBaoCao || 'Chưa ghi rõ'}</strong>
                            {task.capNhanBaoCao ? ` → ${task.capNhanBaoCao}` : ''}
                          </>
                        ) : (
                          <span>
                            Hạn thực hiện:{' '}
                            <strong className="tabular-nums text-slate-900">{task.hanHoanThanh || 'Không giới hạn ngày'}</strong>
                          </span>
                        )}
                      </span>
                      <span>
                        Báo cáo: <strong>{task.coYeuCauBaoCao ? 'Bắt buộc nộp' : 'Không yêu cầu'}</strong>
                      </span>
                    </div>

                    {task.nguonTrichDan && (
                      <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
                        <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="italic">&ldquo;{task.nguonTrichDan}&rdquo;</span>
                      </p>
                    )}

                    {task.fileBaoCao && task.fileBaoCao.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-700">Tài liệu đã nộp:</span>
                        {task.fileBaoCao.map((f) => (
                          <a
                            key={f.maFile}
                            href={f.urlDrive}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 hover:bg-emerald-100"
                          >
                            <ExternalLink className="h-3 w-3" /> {f.tenFile}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right controls */}
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    {canUpdate ? (
                      <select
                        value={task.trangThai}
                        onChange={(e) => handleQuickStatusChange(task, e.target.value as IncomingTaskStatus)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                      >
                        {TASK_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs font-semibold text-slate-700">{task.trangThai}</span>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      {task.urlFileGoc && (
                        <a
                          href={task.urlFileGoc}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> CV gốc
                        </a>
                      )}
                      {canUpdate && (
                        <>
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{uploadingTaskId === task.maNhiemVu ? 'Đang tải...' : 'Tải báo cáo'}</span>
                            <input
                              type="file"
                              accept={ACCEPTED_INCOMING_EXTENSIONS}
                              disabled={uploadingTaskId === task.maNhiemVu}
                              onChange={(e) => {
                                handleUploadReport(task, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setEditingTask({ ...task })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Giao việc / Sửa
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Phân công &amp; cập nhật nhiệm vụ ({editingTask.maNhiemVu})
              </h3>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Tên nhiệm vụ</label>
                <input
                  type="text"
                  value={editingTask.tenNhiemVu}
                  onChange={(e) => setEditingTask({ ...editingTask, tenNhiemVu: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Nội dung yêu cầu</label>
                <textarea
                  rows={2}
                  value={editingTask.noiDungYeuCau}
                  onChange={(e) => setEditingTask({ ...editingTask, noiDungYeuCau: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Người phụ trách</label>
                <input
                  type="text"
                  value={editingTask.nguoiPhuTrach}
                  onChange={(e) => setEditingTask({ ...editingTask, nguoiPhuTrach: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Bộ phận phối hợp</label>
                <input
                  type="text"
                  value={editingTask.boPhanPhoiHop}
                  onChange={(e) => setEditingTask({ ...editingTask, boPhanPhoiHop: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Hạn hoàn thành (DD/MM/YYYY)</label>
                <input
                  type="text"
                  value={editingTask.hanHoanThanh}
                  onChange={(e) => setEditingTask({ ...editingTask, hanHoanThanh: e.target.value })}
                  placeholder="DD/MM/YYYY"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Trạng thái</label>
                <select
                  value={editingTask.trangThai}
                  onChange={(e) => setEditingTask({ ...editingTask, trangThai: e.target.value as IncomingTaskStatus })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {TASK_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={editingTask.coYeuCauBaoCao}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        coYeuCauBaoCao: e.target.checked,
                        hanBaoCao: e.target.checked ? editingTask.hanBaoCao : '',
                      })
                    }
                  />
                  <span>Có yêu cầu nộp báo cáo</span>
                </label>
              </div>
              {editingTask.coYeuCauBaoCao && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Hạn báo cáo (DD/MM/YYYY)</label>
                    <input
                      type="text"
                      value={editingTask.hanBaoCao}
                      onChange={(e) => setEditingTask({ ...editingTask, hanBaoCao: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Cấp nhận báo cáo</label>
                    <input
                      type="text"
                      value={editingTask.capNhanBaoCao}
                      onChange={(e) => setEditingTask({ ...editingTask, capNhanBaoCao: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Ghi chú</label>
                <input
                  type="text"
                  value={editingTask.ghiChu}
                  onChange={(e) => setEditingTask({ ...editingTask, ghiChu: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={savingTask}
                onClick={handleSaveEdit}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {savingTask ? 'Đang lưu...' : 'Lưu cập nhật'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
