import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { getCurrentSchoolYear, getSchoolYearOptions } from '../lib/incomingHelpers';
import type { IncomingStatsSummary } from '../types';

interface IncomingStatsViewProps {
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const IncomingStatsView: React.FC<IncomingStatsViewProps> = ({ onNotify }) => {
  const [schoolYear, setSchoolYear] = useState<string>(getCurrentSchoolYear());
  const [stats, setStats] = useState<IncomingStatsSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (schoolYear) params.set('namHoc', schoolYear);
      const res = await apiFetch<{ ok: boolean; stats: IncomingStatsSummary }>(
        `/api/incoming/stats?${params.toString()}`
      );
      setStats(res.stats);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được báo cáo thống kê công văn đến.');
    } finally {
      setLoading(false);
    }
  }, [schoolYear, onNotify]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const maxMonthCount = Math.max(1, ...(stats?.byMonth || []).map((m) => m.count));

  const kpiCards = stats
    ? [
        { label: 'Tổng số công văn đến', value: stats.totalIncoming, tone: 'text-slate-900' },
        { label: 'Công văn đến trong tháng', value: stats.incomingThisMonth, tone: 'text-blue-700' },
        { label: 'Chờ xác nhận ghi sổ', value: stats.pendingConfirmation, tone: 'text-amber-700' },
        { label: 'Nhiệm vụ chưa hoàn thành', value: stats.incompleteTasks, tone: 'text-indigo-700' },
        { label: 'Báo cáo sắp đến hạn', value: stats.upcomingReports, tone: 'text-sky-700' },
        { label: 'Báo cáo hôm nay đến hạn', value: stats.dueTodayReports, tone: 'text-orange-700' },
        { label: 'Báo cáo quá hạn', value: stats.overdueReports, tone: 'text-red-700' },
        { label: 'Báo cáo đã nộp / hoàn thành', value: stats.submittedReports, tone: 'text-emerald-700' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Báo cáo thống kê công văn đến &amp; tiến độ báo cáo
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Số liệu thực tế tổng hợp từ Google Sheets theo năm học {schoolYear || 'Tất cả'}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={schoolYear}
            onChange={(e) => setSchoolYear(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            {getSchoolYearOptions().map((sy) => (
              <option key={sy} value={sy}>
                Năm học {sy}
              </option>
            ))}
            <option value="">Tất cả năm học</option>
          </select>
          <button
            type="button"
            onClick={loadStats}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Cập nhật
          </button>
        </div>
      </div>

      {loading && !stats ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Đang tổng hợp số liệu...
        </div>
      ) : (
        stats && (
          <>
            {/* 8 KPI Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {kpiCards.map((k) => (
                <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-medium text-slate-600">{k.label}</p>
                  <p className={`tabular-nums mt-1.5 text-3xl font-bold ${k.tone}`}>{k.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Monthly Incoming Volume */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-bold text-slate-900">Số lượng công văn đến theo tháng</h3>
                <div className="mt-4 space-y-2">
                  {stats.byMonth.map((m) => (
                    <div key={m.month} className="flex items-center gap-3 text-xs">
                      <span className="tabular-nums w-16 font-medium text-slate-600">Tháng {m.month}</span>
                      <div className="h-4 flex-1 overflow-hidden rounded bg-slate-100">
                        <div
                          className="h-full bg-blue-700 transition-all"
                          style={{ width: `${Math.round((m.count / maxMonthCount) * 100)}%` }}
                        />
                      </div>
                      <span className="tabular-nums w-8 text-right font-bold text-slate-800">{m.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* By Agency */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-bold text-slate-900">Theo cơ quan ban hành</h3>
                {stats.byAgency.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">Chưa có dữ liệu công văn đến đã ghi sổ.</p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100 text-xs">
                    {stats.byAgency.map((ag) => (
                      <div key={ag.coQuan} className="flex items-center justify-between py-2">
                        <span className="font-medium text-slate-800">{ag.coQuan}</span>
                        <span className="tabular-nums font-bold text-blue-700">{ag.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* By Department / Assignee */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">
                Tiến độ thực hiện theo bộ phận / người phụ trách
              </h3>
              {stats.byDepartment.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">Chưa có nhiệm vụ được phân công trong năm học.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                        <th className="px-3 py-2.5">Bộ phận / Cá nhân phụ trách</th>
                        <th className="px-3 py-2.5 text-center">Tổng nhiệm vụ</th>
                        <th className="px-3 py-2.5 text-center">Đã hoàn thành</th>
                        <th className="px-3 py-2.5 text-center">Quá hạn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stats.byDepartment.map((dept) => (
                        <tr key={dept.boPhan}>
                          <td className="px-3 py-2.5 font-medium text-slate-900">{dept.boPhan}</td>
                          <td className="tabular-nums px-3 py-2.5 text-center font-semibold">{dept.total}</td>
                          <td className="tabular-nums px-3 py-2.5 text-center font-semibold text-emerald-700">
                            {dept.completed}
                          </td>
                          <td className="tabular-nums px-3 py-2.5 text-center font-semibold text-red-700">
                            {dept.overdue}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      )}
    </div>
  );
};
