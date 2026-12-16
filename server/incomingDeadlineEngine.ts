import { formatVnDateOnly } from './dateFormat.ts';
import { toIsoDateOnly } from './numberPoolEngine.ts';
import type {
  DeadlineAlertLevel,
  IncomingDocRecord,
  IncomingStatsSummary,
  IncomingTaskRecord,
} from '../src/types.ts';

export function getVnTodayIso(referenceDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(referenceDate);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export function getVnCurrentMonthYear(referenceDate: Date = new Date()): { month: number; year: number } {
  const iso = getVnTodayIso(referenceDate);
  return {
    year: Number(iso.slice(0, 4)),
    month: Number(iso.slice(5, 7)),
  };
}

export function computeDaysRemaining(dueDateInput: string, todayIso: string = getVnTodayIso()): number | null {
  const dueIso = toIsoDateOnly(dueDateInput);
  if (!dueIso) return null;

  const [dy, dm, dd] = dueIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const dueUtc = Date.UTC(dy, dm - 1, dd);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((dueUtc - todayUtc) / 86_400_000);
}

export function formatCountdownLabel(daysRemaining: number | null, isCompleted: boolean): string {
  if (isCompleted) return 'Đã hoàn thành';
  if (daysRemaining === null) return 'Không có hạn';
  if (daysRemaining > 0) return `Còn ${daysRemaining} ngày`;
  if (daysRemaining === 0) return 'Hôm nay đến hạn';
  return `Đã quá hạn ${Math.abs(daysRemaining)} ngày`;
}

export function isTaskCompletedStatus(status: string): boolean {
  return status === 'Đã hoàn thành' || status === 'Đã nộp báo cáo';
}

export function classifyDeadlineAlert(
  daysRemaining: number | null,
  status: string,
  reminderDays: number[] = [7, 3, 1]
): DeadlineAlertLevel {
  if (isTaskCompletedStatus(status)) return 'HOAN_THANH';
  if (daysRemaining === null) return 'BINH_THUONG';
  if (daysRemaining < 0 || status === 'Quá hạn') return 'QUA_HAN';
  if (daysRemaining === 0) return 'HAN_CUOI';

  const sorted = [...reminderDays].filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  const urgentThreshold = sorted[0] ?? 1;
  const mediumThreshold = sorted[1] ?? 3;
  const upcomingThreshold = sorted[sorted.length - 1] ?? 7;

  if (daysRemaining <= urgentThreshold) return 'HAN_CUOI';
  if (daysRemaining <= mediumThreshold) return 'CAN_UU_TIEN';
  if (daysRemaining <= upcomingThreshold) return 'SAP_DEN_HAN';
  return 'BINH_THUONG';
}

export function enrichTaskWithCountdown(
  task: IncomingTaskRecord,
  reminderDays: number[] = [7, 3, 1],
  todayIso: string = getVnTodayIso()
): IncomingTaskRecord {
  const completed = isTaskCompletedStatus(task.trangThai);
  const effectiveDue = task.coYeuCauBaoCao && task.hanBaoCao ? task.hanBaoCao : task.hanHoanThanh;
  const daysRemaining = effectiveDue ? computeDaysRemaining(effectiveDue, todayIso) : null;
  const alertLevel = classifyDeadlineAlert(daysRemaining, task.trangThai, reminderDays);

  let effectiveStatus = task.trangThai;
  if (!completed && task.trangThai !== 'Tạm dừng' && daysRemaining !== null && daysRemaining < 0) {
    effectiveStatus = 'Quá hạn';
  }

  return {
    ...task,
    trangThai: effectiveStatus,
    hanHoanThanh: formatVnDateOnly(task.hanHoanThanh),
    hanBaoCao: formatVnDateOnly(task.hanBaoCao),
    ngayGiao: formatVnDateOnly(task.ngayGiao),
    daysRemaining,
    countdownText: formatCountdownLabel(daysRemaining, completed),
    alertLevel,
  };
}

export function deriveSchoolYearFromDate(dateInput: string): string {
  const iso = toIsoDateOnly(dateInput);
  if (!iso) {
    const { month, year } = getVnCurrentMonthYear();
    return month >= 8 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
  }
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  return m >= 8 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

export function computeIncomingStats(options: {
  docs: IncomingDocRecord[];
  tasks: IncomingTaskRecord[];
  schoolYear: string;
  reminderDays?: number[];
  todayIso?: string;
}): IncomingStatsSummary {
  const todayIso = options.todayIso || getVnTodayIso();
  const currentYm = todayIso.slice(0, 7); // YYYY-MM
  const reminderDays = options.reminderDays || [7, 3, 1];
  const maxUpcomingDays = Math.max(7, ...reminderDays);

  const activeDocs = options.docs.filter((d) => d.trangThai !== 'DA_HUY');
  const yearDocs = options.schoolYear
    ? activeDocs.filter((d) => d.namHoc === options.schoolYear)
    : activeDocs;

  const confirmedDocs = yearDocs.filter((d) => d.trangThai === 'DA_GHI_SO');
  const pendingDocs = yearDocs.filter((d) => d.trangThai === 'CHO_XAC_NHAN');

  const incomingThisMonth = yearDocs.filter((d) => {
    const iso = toIsoDateOnly(d.ngayNhan);
    return iso ? iso.slice(0, 7) === currentYm : false;
  }).length;

  const docIdsInScope = new Set(yearDocs.map((d) => d.maHoSo));
  const scopedTasks = options.tasks
    .filter((t) => !options.schoolYear || docIdsInScope.has(t.maHoSo) || t.namHoc === options.schoolYear)
    .map((t) => enrichTaskWithCountdown(t, reminderDays, todayIso));

  let incompleteTasks = 0;
  let upcomingReports = 0;
  let dueTodayReports = 0;
  let overdueReports = 0;
  let submittedReports = 0;

  const deptMap = new Map<string, { boPhan: string; total: number; completed: number; overdue: number }>();

  for (const t of scopedTasks) {
    const completed = isTaskCompletedStatus(t.trangThai);
    if (!completed) incompleteTasks += 1;
    if (t.coYeuCauBaoCao && (t.trangThai === 'Đã nộp báo cáo' || t.trangThai === 'Đã hoàn thành')) {
      submittedReports += 1;
    }

    if (!completed && t.daysRemaining !== null && t.daysRemaining !== undefined) {
      if (t.daysRemaining < 0) overdueReports += 1;
      else if (t.daysRemaining === 0) dueTodayReports += 1;
      else if (t.daysRemaining <= maxUpcomingDays) upcomingReports += 1;
    }

    const deptKey = (t.nguoiPhuTrach || t.doiTuongThucHien || 'Chưa phân công').trim();
    const cur = deptMap.get(deptKey) || { boPhan: deptKey, total: 0, completed: 0, overdue: 0 };
    cur.total += 1;
    if (completed) cur.completed += 1;
    if (!completed && t.daysRemaining !== null && t.daysRemaining !== undefined && t.daysRemaining < 0) {
      cur.overdue += 1;
    }
    deptMap.set(deptKey, cur);
  }

  const monthCounts = new Map<number, number>();
  for (let m = 1; m <= 12; m++) monthCounts.set(m, 0);

  const agencyMap = new Map<string, number>();

  for (const d of confirmedDocs) {
    const iso = toIsoDateOnly(d.ngayNhan);
    if (iso) {
      const m = Number(iso.slice(5, 7));
      if (m >= 1 && m <= 12) monthCounts.set(m, (monthCounts.get(m) || 0) + 1);
    }
    const agency = (d.coQuanBanHanh || 'Chưa xác định').trim();
    agencyMap.set(agency, (agencyMap.get(agency) || 0) + 1);
  }

  const byMonth = Array.from(monthCounts.entries()).map(([month, count]) => ({ month, count }));
  const byAgency = Array.from(agencyMap.entries())
    .map(([coQuan, count]) => ({ coQuan, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
  const byDepartment = Array.from(deptMap.values()).sort((a, b) => b.total - a.total);

  return {
    schoolYear: options.schoolYear,
    totalIncoming: confirmedDocs.length,
    incomingThisMonth,
    pendingConfirmation: pendingDocs.length,
    totalTasks: scopedTasks.length,
    incompleteTasks,
    upcomingReports,
    dueTodayReports,
    overdueReports,
    submittedReports,
    byMonth,
    byAgency,
    byDepartment,
  };
}
