import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  AlertTriangle,
  ExternalLink,
  Upload,
  BellRing,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  ACCEPTED_INCOMING_EXTENSIONS,
  alertLevelMeta,
  getCurrentSchoolYear,
  getSchoolYearOptions,
  readFileAsBase64,
} from '../lib/incomingHelpers';
import type { IncomingTaskRecord, IncomingTaskStatus, UserRole } from '../types';

interface IncomingDeadlinesViewProps {
  userRole: UserRole;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const IncomingDeadlinesView: React.FC<IncomingDeadlinesViewProps> = ({ userRole, onNotify }) => {
  const canUpdate = userRole !== 'NGUOI_DUNG';

  const [schoolYear, setSchoolYear] = useState<string>(getCurrentSchoolYear());
  const [alertFilter, setAlertFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [reportFilter, setReportFilter] = useState<string>('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('');
  const [agencyFilter, setAgencyFilter] = useState<string>('');
  const [receiverFilter, setReceiverFilter] = useState<string>('');
  const [searchText, setSearchText] = useState<string>('');

  const [tasks, setTasks] = useState<IncomingTaskRecord[]>([]);
  const [reminderDays, setReminderDays] = useState<number[]>([7, 3, 1]);
  const [loading, setLoading] = useState<boolean>(false);
  const [uploadingId, setUploadingId] = useState<string>('');

  const loadDeadlines = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (schoolYear) params.set('namHoc', schoolYear);
      if (alertFilter) params.set('alertLevel', alertFilter);
      if (statusFilter) params.set('trangThai', statusFilter);
      if (reportFilter) params.set('coYeuCauBaoCao', reportFilter);
      if (assigneeFilter.trim()) params.set('nguoiPhuTrach', assigneeFilter.trim());
      if (agencyFilter.trim()) params.set('coQuanBanHanh', agencyFilter.trim());
      if (receiverFilter.trim()) params.set('capNhanBaoCao', receiverFilter.trim());
      if (searchText.trim()) params.set('q', searchText.trim());
      params.set('sort', 'deadline');

      const res = await apiFetch<{
        ok: boolean;
        items: IncomingTaskRecord[];
        reminderDays?: number[];
      }>(`/api/incoming/tasks?${params.toString()}`);

      setTasks(res.items || []);
      if (res.reminderDays) setReminderDays(res.reminderDays);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được bảng hạn báo cáo.');
    } finally {
      setLoading(false);
    }
  }, [
    schoolYear,
    alertFilter,
    statusFilter,
    reportFilter,
    assigneeFilter,
    agencyFilter,
    receiverFilter,
    searchText,
    onNotify,
  ]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadDeadlines();
    }, 180);
    return () => clearTimeout(t);
  }, [loadDeadlines]);

  const handleQuickProgress = async (task: IncomingTaskRecord, nextStatus: IncomingTaskStatus) => {
    try {
      await apiFetch(`/api/incoming/tasks/${encodeURIComponent(task.maNhiemVu)}`, {
        method: 'PUT',
        body: JSON.stringify({ trangThai: nextStatus }),
      });
      onNotify('success', `Đã cập nhật "${task.tenNhiemVu}" → ${nextStatus}.`);
      loadDeadlines();
    } catch (err: any) {
      onNotify('error', err?.message || 'Cập nhật tiến độ thất bại.');
    }
  };

  const handleUploadReport = async (task: IncomingTaskRecord, file: File | undefined) => {
    if (!file) return;
    setUploadingId(task.maNhiemVu);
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
          moTa: `Nộp báo cáo: ${task.tenNhiemVu}`,
          markSubmitted: true,
        }),
      });
      onNotify('success', `Đã nộp báo cáo "${encoded.fileName}" lên Google Drive.`);
      loadDeadlines();
    } catch (err: any) {
      onNotify('error', err?.message || 'Tải báo cáo thất bại.');
    } finally {
      setUploadingId('');
    }
  };

  const handleAckReminder = async (task: IncomingTaskRecord) => {
    try {
      await apiFetch('/api/incoming/reminders/ack', {
        method: 'POST',
        body: JSON.stringify({
          maNhiemVu: task.maNhiemVu,
          maHoSo: task.maHoSo,
          hanBaoCao: task.hanBaoCao || task.hanHoanThanh,
          mocNhac: task.alertLevel || 'NHAC_TRUC_TIEP',
          ghiChu: `Đã nhắc việc trực tiếp (${task.countdownText})`,
        }),
      });
      onNotify('success', `Đã ghi nhận nhắc hạn cho ${task.nguoiPhuTrach || task.maNhiemVu}.`);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không ghi nhận được lịch sử nhắc hạn.');
    }
  };

  const overdueCount = tasks.filter((t) => t.alertLevel === 'QUA_HAN').length;
  const dueTodayCount = tasks.filter((t) => t.daysRemaining === 0 && t.alertLevel !== 'HOAN_THANH').length;
  const urgentCount = tasks.filter(
    (t) => t.alertLevel === 'HAN_CUOI' || t.alertLevel === 'CAN_UU_TIEN' || t.alertLevel === 'SAP_DEN_HAN'
  ).length;
  const doneCount = tasks.filter((t) => t.alertLevel === 'HOAN_THANH').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Hạn báo cáo &amp; nhắc việc (Múi giờ Việt Nam)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Đếm ngược thời gian thực theo Asia/Ho_Chi_Minh · Mốc cảnh báo đang áp dụng: trước{' '}
            <strong className="tabular-nums">{reminderDays.join(', ')}</strong> ngày.
          </p>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setAlertFilter(alertFilter === 'QUA_HAN' ? '' : 'QUA_HAN')}
          className={`rounded-xl border p-4 text-left transition ${
            alertFilter === 'QUA_HAN' ? 'border-red-500 bg-red-50' : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-xs font-semibold text-red-700">Quá hạn</p>
          <p className="tabular-nums mt-1 text-2xl font-bold text-red-800">{overdueCount}</p>
        </button>

        <button
          type="button"
          onClick={() => setAlertFilter(alertFilter === 'HAN_CUOI' ? '' : 'HAN_CUOI')}
          className={`rounded-xl border p-4 text-left transition ${
            alertFilter === 'HAN_CUOI' ? 'border-orange-500 bg-orange-50' : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-xs font-semibold text-orange-700">Hôm nay / Hạn cuối</p>
          <p className="tabular-nums mt-1 text-2xl font-bold text-orange-800">{dueTodayCount}</p>
        </button>

        <button
          type="button"
          onClick={() => setAlertFilter(alertFilter === 'SAP_DEN_HAN' ? '' : 'SAP_DEN_HAN')}
          className={`rounded-xl border p-4 text-left transition ${
            alertFilter === 'SAP_DEN_HAN' ? 'border-amber-500 bg-amber-50' : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-xs font-semibold text-amber-700">Sắp đến hạn / Ưu tiên</p>
          <p className="tabular-nums mt-1 text-2xl font-bold text-amber-800">{urgentCount}</p>
        </button>

        <button
          type="button"
          onClick={() => setAlertFilter(alertFilter === 'HOAN_THANH' ? '' : 'HOAN_THANH')}
          className={`rounded-xl border p-4 text-left transition ${
            alertFilter === 'HOAN_THANH' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-xs font-semibold text-emerald-700">Đã hoàn thành / Đã nộp</p>
          <p className="tabular-nums mt-1 text-2xl font-bold text-emerald-800">{doneCount}</p>
        </button>
      </div>

      {/* Full Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600">Tìm kiếm</label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Số CV, nhiệm vụ..."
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
          <label className="block text-xs font-semibold text-slate-600">Mức độ cảnh báo</label>
          <select
            value={alertFilter}
            onChange={(e) => setAlertFilter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả mức cảnh báo</option>
            <option value="QUA_HAN">Quá hạn</option>
            <option value="HAN_CUOI">Hạn cuối</option>
            <option value="CAN_UU_TIEN">Cần ưu tiên</option>
            <option value="SAP_DEN_HAN">Sắp đến hạn</option>
            <option value="BINH_THUONG">Bình thường</option>
            <option value="HOAN_THANH">Hoàn thành</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600">Yêu cầu báo cáo</label>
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
        <div>
          <label className="block text-xs font-semibold text-slate-600">Người phụ trách</label>
          <input
            type="text"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            placeholder="Lọc người/tổ phụ trách"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600">Cấp nhận báo cáo</label>
          <input
            type="text"
            value={receiverFilter}
            onChange={(e) => setReceiverFilter(e.target.value)}
            placeholder="VD: Phòng GD&ĐT, Sở GD..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600">Cơ quan ban hành</label>
          <input
            type="text"
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value)}
            placeholder="Lọc cơ quan ban hành"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600">Trạng thái tiến độ</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả</option>
            <option value="Chưa thực hiện">Chưa thực hiện</option>
            <option value="Đang thực hiện">Đang thực hiện</option>
            <option value="Chờ tổng hợp">Chờ tổng hợp</option>
            <option value="Chờ duyệt">Chờ duyệt</option>
            <option value="Đã hoàn thành">Đã hoàn thành</option>
            <option value="Đã nộp báo cáo">Đã nộp báo cáo</option>
            <option value="Quá hạn">Quá hạn</option>
            <option value="Tạm dừng">Tạm dừng</option>
          </select>
        </div>
      </div>

      {/* Countdown Cards */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Đang tính toán hạn báo cáo theo giờ Việt Nam...
          </div>
        ) : tasks.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Không có nhiệm vụ hoặc hạn báo cáo nào khớp bộ lọc.
          </div>
        ) : (
          tasks.map((task) => {
            const meta = alertLevelMeta(task.alertLevel);
            const dueDateStr = task.coYeuCauBaoCao && task.hanBaoCao ? task.hanBaoCao : task.hanHoanThanh;
            return (
              <div
                key={task.maNhiemVu}
                className={`rounded-xl border p-4 ${meta.borderClass} ${
                  task.alertLevel === 'QUA_HAN' ? 'bg-red-50/40' : 'bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1 font-bold ${meta.textClass}`}>
                        {task.alertLevel === 'QUA_HAN' ? (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {meta.label}: {task.countdownText}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="tabular-nums font-semibold text-slate-800">
                        Hạn: {dueDateStr || 'Không có hạn'}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600">
                        CV {task.soCv || task.maHoSo} ({task.coQuanBanHanh || 'Chưa rõ'})
                      </span>
                    </div>

                    <h3 className="mt-1 text-base font-bold text-slate-900">{task.tenNhiemVu}</h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Phụ trách: <strong>{task.nguoiPhuTrach || task.doiTuongThucHien || 'Chưa phân công'}</strong>
                      {task.capNhanBaoCao ? ` · Nộp cho: ${task.capNhanBaoCao}` : ''} · Trạng thái:{' '}
                      <strong>{task.trangThai}</strong>
                    </p>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {task.urlFileGoc && (
                      <a
                        href={task.urlFileGoc}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Mở công văn gốc
                      </a>
                    )}
                    {canUpdate && task.alertLevel !== 'HOAN_THANH' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickProgress(
                              task,
                              task.coYeuCauBaoCao ? 'Đã nộp báo cáo' : 'Đã hoàn thành'
                            )
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-blue-800 hover:bg-blue-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Cập nhật hoàn thành
                        </button>

                        <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-emerald-800 hover:bg-emerald-100">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{uploadingId === task.maNhiemVu ? 'Đang tải...' : 'Tải báo cáo lên'}</span>
                          <input
                            type="file"
                            accept={ACCEPTED_INCOMING_EXTENSIONS}
                            disabled={uploadingId === task.maNhiemVu}
                            onChange={(e) => {
                              handleUploadReport(task, e.target.files?.[0]);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => handleAckReminder(task)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50"
                        >
                          <BellRing className="h-3.5 w-3.5" /> Ghi nhận nhắc
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
