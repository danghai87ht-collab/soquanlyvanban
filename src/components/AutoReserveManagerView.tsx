import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Play,
  PlusCircle,
  RefreshCw,
  Save,
  SlidersHorizontal,
  XCircle,
  AlertTriangle,
  History,
  Clock,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ConfirmDialog } from './ConfirmDialog';
import type {
  AutoReserveConfig,
  AutoReserveMilestone,
  CapSoRecord,
  DanhMucItem,
  LichSuGiuSoRecord,
  UserRole,
} from '../types';

interface AutoReserveManagerViewProps {
  catalogs: DanhMucItem[];
  defaultYear: number;
  userRole: UserRole;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const PRESET_QUANTITIES: Array<1 | 3 | 5 | 10 | 20> = [1, 3, 5, 10, 20];

function formatDateVn(isoOrVn?: string): string {
  const s = String(isoOrVn || '').trim();
  if (!s) return '—';
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return s;
}

function getVnNowYearMonth(): { year: number; month: number; todayIso: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === 'year')?.value || new Date().getFullYear());
  const m = Number(parts.find((p) => p.type === 'month')?.value || new Date().getMonth() + 1);
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return {
    year: y,
    month: m,
    todayIso: `${y}-${String(m).padStart(2, '0')}-${d}`,
  };
}

export const AutoReserveManagerView: React.FC<AutoReserveManagerViewProps> = ({
  catalogs,
  defaultYear,
  userRole,
  onDataChanged,
  onNotify,
}) => {
  const vnNow = useMemo(() => getVnNowYearMonth(), []);
  const bookOptions = useMemo(
    () => catalogs.filter((c) => c.nhom === 'LOAI_SO' && c.trangThai === 'HOAT_DONG'),
    [catalogs]
  );
  const bookMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of catalogs) {
      if (c.nhom === 'LOAI_SO') map[c.ma] = c.ten;
    }
    return map;
  }, [catalogs]);

  // Config state
  const [config, setConfig] = useState<AutoReserveConfig>({
    enabled: false,
    milestones: ['NGAY_15', 'NGAY_28'],
    defaultQuantity: 5,
    customQuantity: null,
    loaiSo: 'VB_NHA_TRUONG',
    nam: defaultYear || vnNow.year,
    kyHieuVb: '',
    hourVn: 8,
  });
  const [customQtyText, setCustomQtyText] = useState<string>('');
  const [loadingConfig, setLoadingConfig] = useState<boolean>(true);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [installingTrigger, setInstallingTrigger] = useState<boolean>(false);
  const [triggerInstruction, setTriggerInstruction] = useState<string>('');

  // Test run state
  const [testMonth, setTestMonth] = useState<number>(vnNow.month);
  const [testYear, setTestYear] = useState<number>(defaultYear || vnNow.year);
  const [testMilestone, setTestMilestone] = useState<'BOTH' | 'NGAY_15' | 'NGAY_28'>('NGAY_15');
  const [runningTest, setRunningTest] = useState<boolean>(false);
  const [lastRunSummary, setLastRunSummary] = useState<string>('');

  // Manual "GIỮ SỐ NGAY" state
  const [manualBook, setManualBook] = useState<string>('VB_NHA_TRUONG');
  const [manualNgayDuKien, setManualNgayDuKien] = useState<string>(vnNow.todayIso);
  const [manualPresetQty, setManualPresetQty] = useState<1 | 3 | 5 | 10 | 20>(5);
  const [manualCustomQty, setManualCustomQty] = useState<string>('');
  const [manualKyHieu, setManualKyHieu] = useState<string>('');
  const [manualLyDo, setManualLyDo] = useState<string>('');
  const [runningManual, setRunningManual] = useState<boolean>(false);

  // Table & History state
  const [heldList, setHeldList] = useState<CapSoRecord[]>([]);
  const [historyList, setHistoryList] = useState<LichSuGiuSoRecord[]>([]);
  const [loadingTables, setLoadingTables] = useState<boolean>(false);

  // Filters for held list
  const [filterYear, setFilterYear] = useState<string>(String(defaultYear || vnNow.year));
  const [filterLoaiSo, setFilterLoaiSo] = useState<string>('ALL');
  const [filterNgayGiu, setFilterNgayGiu] = useState<string>('');
  const [filterMocGiu, setFilterMocGiu] = useState<string>('ALL');
  const [filterTrangThai, setFilterTrangThai] = useState<string>('ALL');
  const [filterPhuongThuc, setFilterPhuongThuc] = useState<string>('ALL');

  // Cancel held number dialog
  const [cancelTarget, setCancelTarget] = useState<CapSoRecord | null>(null);
  const [cancelling, setCancelling] = useState<boolean>(false);

  useEffect(() => {
    if (bookOptions.length > 0 && !bookOptions.some((b) => b.ma === manualBook)) {
      setManualBook(bookOptions[0].ma);
    }
  }, [bookOptions, manualBook]);

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true);
    try {
      const res = await apiFetch<{ ok: boolean; config: AutoReserveConfig }>('/api/auto-reserve/config');
      if (res.config) {
        setConfig(res.config);
        setCustomQtyText(res.config.customQuantity ? String(res.config.customQuantity) : '');
        setTestYear(res.config.nam || vnNow.year);
      }
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được cấu hình giữ số tự động.');
    } finally {
      setLoadingConfig(false);
    }
  }, [onNotify, vnNow.year]);

  const loadTables = useCallback(async () => {
    setLoadingTables(true);
    try {
      const params = new URLSearchParams();
      if (filterYear !== 'ALL') params.set('year', filterYear);
      if (filterLoaiSo !== 'ALL') params.set('loaiSo', filterLoaiSo);
      if (filterNgayGiu) params.set('ngayGiuSo', filterNgayGiu);
      if (filterMocGiu !== 'ALL') params.set('mocGiuSo', filterMocGiu);
      if (filterTrangThai !== 'ALL') params.set('status', filterTrangThai);
      if (filterPhuongThuc !== 'ALL') params.set('phuongThuc', filterPhuongThuc);

      const histParams = new URLSearchParams();
      if (filterYear !== 'ALL') histParams.set('year', filterYear);
      if (filterLoaiSo !== 'ALL') histParams.set('loaiSo', filterLoaiSo);

      const [heldRes, histRes] = await Promise.all([
        apiFetch<{ ok: boolean; items: CapSoRecord[] }>(`/api/numbering/held?${params.toString()}`),
        apiFetch<{ ok: boolean; items: LichSuGiuSoRecord[] }>(`/api/auto-reserve/history?${histParams.toString()}`),
      ]);
      setHeldList(heldRes.items || []);
      setHistoryList(histRes.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được danh sách giữ số.');
    } finally {
      setLoadingTables(false);
    }
  }, [filterLoaiSo, filterMocGiu, filterNgayGiu, filterPhuongThuc, filterTrangThai, filterYear, onNotify]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const effectiveAutoQty = useMemo(() => {
    const parsed = parseInt(customQtyText.trim(), 10);
    if (customQtyText.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
    return config.defaultQuantity;
  }, [config.defaultQuantity, customQtyText]);

  const effectiveManualQty = useMemo(() => {
    const parsed = parseInt(manualCustomQty.trim(), 10);
    if (manualCustomQty.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
    return manualPresetQty;
  }, [manualCustomQty, manualPresetQty]);

  const milestoneMode: 'NGAY_15' | 'NGAY_28' | 'BOTH' = useMemo(() => {
    const has15 = config.milestones.includes('NGAY_15');
    const has28 = config.milestones.includes('NGAY_28');
    if (has15 && has28) return 'BOTH';
    if (has28) return 'NGAY_28';
    return 'NGAY_15';
  }, [config.milestones]);

  const setMilestoneMode = (mode: 'NGAY_15' | 'NGAY_28' | 'BOTH') => {
    const next: AutoReserveMilestone[] =
      mode === 'BOTH' ? ['NGAY_15', 'NGAY_28'] : mode === 'NGAY_28' ? ['NGAY_28'] : ['NGAY_15'];
    setConfig((prev) => ({ ...prev, milestones: next }));
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    let customQuantity: number | null = null;
    if (customQtyText.trim() !== '') {
      const parsed = Math.trunc(Number(customQtyText.trim()));
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100) {
        onNotify('error', 'Số lượng giữ tùy chọn phải là số nguyên từ 1 đến 100.');
        return;
      }
      customQuantity = parsed;
    }

    setSavingConfig(true);
    try {
      const res = await apiFetch<{ ok: boolean; config: AutoReserveConfig }>('/api/auto-reserve/config', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: config.enabled,
          milestones: config.milestones,
          defaultQuantity: config.defaultQuantity,
          customQuantity,
          loaiSo: config.loaiSo,
          nam: config.nam,
          kyHieuVb: config.kyHieuVb,
        }),
      });
      if (res.config) {
        setConfig(res.config);
        setCustomQtyText(res.config.customQuantity ? String(res.config.customQuantity) : '');
      }
      onNotify('success', 'Đã lưu cấu hình giữ số văn bản tự động vào Google Sheets.');
    } catch (err: any) {
      onNotify('error', err?.message || 'Lưu cấu hình giữ số tự động thất bại.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleInstallTrigger = async () => {
    setInstallingTrigger(true);
    setTriggerInstruction('');
    try {
      const res = await apiFetch<{
        ok: boolean;
        message?: string;
        instructions?: string;
        error?: string;
      }>('/api/auto-reserve/install-trigger', {
        method: 'POST',
      });
      if (res.ok) {
        onNotify('success', res.message || 'Đã cài đặt Trigger 08:00 (Asia/Ho_Chi_Minh) thành công.');
      } else {
        setTriggerInstruction(
          res.instructions ||
            'Vào script.google.com -> Triggers -> Add Trigger -> Hàm: autoReserveMonthlyTrigger -> Nguồn: Time-driven -> Day timer -> 8am to 9am (Asia/Ho_Chi_Minh).'
        );
        onNotify('info', res.error || 'Vui lòng cài đặt Trigger thủ công trong Google Apps Script theo hướng dẫn hiển thị.');
      }
    } catch (err: any) {
      setTriggerInstruction(
        'Vào script.google.com -> Triggers -> Add Trigger -> Hàm: autoReserveMonthlyTrigger -> Nguồn: Time-driven -> Day timer -> 8am to 9am (GMT+07:00 Asia/Ho_Chi_Minh).'
      );
      onNotify('info', err?.message || 'Cần tạo Trigger trực tiếp trong Google Apps Script.');
    } finally {
      setInstallingTrigger(false);
    }
  };

  const handleRunTest = async () => {
    setRunningTest(true);
    setLastRunSummary('');
    try {
      const res = await apiFetch<{
        ok: boolean;
        error?: string;
        runs?: Array<{
          milestone: string;
          ngayGiu: string;
          ngayDuKien: string;
          result: {
            ok: boolean;
            skipped?: boolean;
            alreadyExecuted?: boolean;
            existingHistory?: LichSuGiuSoRecord;
            danhSachSo?: string;
            message?: string;
            error?: string;
          };
        }>;
      }>('/api/auto-reserve/run', {
        method: 'POST',
        body: JSON.stringify({
          loaiSo: config.loaiSo,
          nam: testYear,
          thang: testMonth,
          mocGiu: testMilestone === 'BOTH' ? undefined : testMilestone,
          soLuong: effectiveAutoQty,
        }),
      });

      const msgs = (res.runs || []).map((r) => {
        if (r.result.alreadyExecuted) {
          return `${r.milestone} (${formatDateVn(r.ngayGiu)}): Đã chạy trước đó (${r.result.existingHistory?.danhSachSo || 'bỏ qua để chống trùng'}).`;
        }
        if (r.result.ok) {
          return `${r.milestone} (${formatDateVn(r.ngayGiu)} -> dự kiến ${formatDateVn(r.ngayDuKien)}): Đã giữ các số ${r.result.danhSachSo}.`;
        }
        return `${r.milestone}: Lỗi — ${r.result.error || 'Không rõ'}`;
      });
      const summary = msgs.join(' | ');
      setLastRunSummary(summary);
      if (res.ok) {
        onNotify('success', summary || 'Đã chạy thử lịch giữ số tự động.');
        loadTables();
        onDataChanged();
      } else {
        onNotify('error', res.error || summary || 'Chạy thử lịch giữ số gặp lỗi.');
        loadTables();
      }
    } catch (err: any) {
      onNotify('error', err?.message || 'Chạy thử lịch giữ số thất bại.');
    } finally {
      setRunningTest(false);
    }
  };

  const handleManualHold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBook || !manualNgayDuKien) {
      onNotify('error', 'Vui lòng chọn loại sổ và ngày dự kiến ban hành.');
      return;
    }
    if (effectiveManualQty < 1 || effectiveManualQty > 100) {
      onNotify('error', 'Số lượng giữ phải từ 1 đến 100.');
      return;
    }

    setRunningManual(true);
    try {
      const res = await apiFetch<{ ok: boolean; danhSachSo?: string }>('/api/auto-reserve/manual', {
        method: 'POST',
        body: JSON.stringify({
          loaiSo: manualBook,
          ngayDuKien: manualNgayDuKien,
          ngayGiuSo: vnNow.todayIso,
          soLuong: effectiveManualQty,
          kyHieuVb: manualKyHieu,
          lyDo: manualLyDo || `Giữ số thủ công cho ngày dự kiến ${formatDateVn(manualNgayDuKien)}`,
        }),
      });
      onNotify(
        'success',
        `Đã giữ ${effectiveManualQty} số (${res.danhSachSo || ''}) cho ngày dự kiến ${formatDateVn(manualNgayDuKien)}.`
      );
      setManualLyDo('');
      loadTables();
      onDataChanged();
    } catch (err: any) {
      onNotify('error', err?.message || 'Giữ số ngay thất bại.');
      loadTables();
    } finally {
      setRunningManual(false);
    }
  };

  const handleConfirmCancel = async (reason?: string) => {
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
      onNotify('success', `Đã hủy số ${cancelTarget.soVb}. Số này được lưu trạng thái ĐÃ HỦY và không bao giờ cấp lại.`);
      setCancelTarget(null);
      loadTables();
      onDataChanged();
    } catch (err: any) {
      onNotify('error', err?.message || 'Hủy số thất bại.');
    } finally {
      setCancelling(false);
    }
  };

  const yearChoices = useMemo(() => {
    const base = vnNow.year;
    const set = new Set<number>([base - 1, base, base + 1, base + 2, defaultYear]);
    return Array.from(set).sort((a, b) => a - b);
  }, [defaultYear, vnNow.year]);

  const heldCountActive = useMemo(
    () => heldList.filter((x) => x.trangThai === 'DANG_GIU').length,
    [heldList]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Quản lý giữ số văn bản
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Thiết lập lịch giữ số văn bản tự động theo mốc ngày 15 / 28 hằng tháng (08:00 GMT+07), giữ số ngay thủ công và theo dõi danh sách số đã giữ.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadConfig();
            loadTables();
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${loadingTables ? 'animate-spin' : ''}`} />
          <span>Làm mới dữ liệu</span>
        </button>
      </div>

      {/* Top Grid: Admin Auto-Reserve Config + Manual Hold "GIỮ SỐ NGAY" */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Section 1: Giữ số văn bản tự động theo lịch */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <CalendarClock className="h-5 w-5 text-blue-700" />
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Giữ số văn bản tự động theo lịch
                </h3>
                <p className="text-xs text-slate-500">
                  Chạy tự động lúc 08:00 (Asia/Ho_Chi_Minh) · Áp dụng cả cuối tuần và ngày lễ · Không cấp trùng
                </p>
              </div>
            </div>

            {userRole === 'ADMIN' ? (
              <button
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  config.enabled
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-slate-100 text-slate-700'
                }`}
              >
                <span>{config.enabled ? 'Đang BẬT tự động' : 'Đang TẮT tự động'}</span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-slate-600">
                {config.enabled ? 'Trạng thái: Đang BẬT' : 'Trạng thái: Đang TẮT'}
              </span>
            )}
          </div>

          {loadingConfig ? (
            <div className="py-10 text-center text-sm text-slate-500">Đang tải cấu hình giữ số tự động...</div>
          ) : (
            <form onSubmit={handleSaveConfig} className="mt-5 space-y-5">
              {/* Mốc thời gian */}
              <div>
                <label className="block text-sm font-medium text-slate-700">Mốc thời gian giữ số hằng tháng</label>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    { key: 'NGAY_15' as const, label: 'Sau ngày 15 hằng tháng', sub: 'Giữ ngày 15 · Dự kiến 16' },
                    { key: 'NGAY_28' as const, label: 'Sau ngày 28 hằng tháng', sub: 'Giữ ngày 28 · Dự kiến 29' },
                    { key: 'BOTH' as const, label: 'Cả ngày 15 và ngày 28', sub: '2 đợt tự động / tháng' },
                  ].map((opt) => {
                    const active = milestoneMode === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={userRole !== 'ADMIN'}
                        onClick={() => setMilestoneMode(opt.key)}
                        className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        } disabled:cursor-not-allowed disabled:opacity-60`}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Loại sổ & Năm áp dụng */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700">Loại sổ áp dụng</label>
                  <select
                    value={config.loaiSo}
                    disabled={userRole !== 'ADMIN'}
                    onChange={(e) => setConfig((prev) => ({ ...prev, loaiSo: e.target.value }))}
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
                  <label className="block text-sm font-medium text-slate-700">Năm áp dụng</label>
                  <select
                    value={config.nam}
                    disabled={userRole !== 'ADMIN'}
                    onChange={(e) => setConfig((prev) => ({ ...prev, nam: Number(e.target.value) }))}
                    className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
                  >
                    {yearChoices.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Số lượng mặc định & Số lượng tùy chọn */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Số lượng giữ mặc định (mỗi đợt)
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {PRESET_QUANTITIES.map((qty) => {
                      const active = config.defaultQuantity === qty && customQtyText.trim() === '';
                      return (
                        <button
                          key={qty}
                          type="button"
                          disabled={userRole !== 'ADMIN'}
                          onClick={() => {
                            setConfig((prev) => ({ ...prev, defaultQuantity: qty, customQuantity: null }));
                            setCustomQtyText('');
                          }}
                          className={`font-mono-tabular rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
                            active
                              ? 'border-blue-700 bg-blue-700 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {String(qty).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Số lượng giữ tùy chọn (ưu tiên nếu nhập)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    disabled={userRole !== 'ADMIN'}
                    value={customQtyText}
                    onChange={(e) => setCustomQtyText(e.target.value)}
                    placeholder={`Để trống để dùng mặc định (${String(config.defaultQuantity).padStart(2, '0')} số)`}
                    className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <span>
                  Số lượng thực tế sẽ giữ mỗi đợt:{' '}
                  <strong className="font-mono-tabular text-blue-800">
                    {String(effectiveAutoQty).padStart(2, '0')} số
                  </strong>{' '}
                  {customQtyText.trim() !== '' ? '(theo số lượng tùy chọn)' : '(theo mức mặc định)'}
                </span>
                <span className="font-mono-tabular text-slate-500">08:00 · Asia/Ho_Chi_Minh</span>
              </div>

              {userRole === 'ADMIN' && (
                <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Save className="h-4 w-4" />
                    <span>{savingConfig ? 'Đang lưu...' : 'Lưu cấu hình'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={installingTrigger}
                    onClick={handleInstallTrigger}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Clock className="h-4 w-4 text-blue-700" />
                    <span>{installingTrigger ? 'Đang cài Trigger...' : 'Cài Trigger 08:00 (VN)'}</span>
                  </button>
                </div>
              )}

              {triggerInstruction && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                  <strong>Hướng dẫn cài Trigger trên Google Apps Script:</strong> {triggerInstruction}
                </div>
              )}

              {/* Chạy thử lịch giữ số */}
              {userRole === 'ADMIN' && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold text-slate-800">Chạy thử / Thực thi lịch giữ số ngay</p>
                  <div className="mt-2.5 flex flex-wrap items-end gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">Mốc chạy thử</label>
                      <select
                        value={testMilestone}
                        onChange={(e) => setTestMilestone(e.target.value as 'BOTH' | 'NGAY_15' | 'NGAY_28')}
                        className="mt-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="NGAY_15">Sau ngày 15</option>
                        <option value="NGAY_28">Sau ngày 28</option>
                        <option value="BOTH">Cả ngày 15 & 28</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">Tháng</label>
                      <select
                        value={testMonth}
                        onChange={(e) => setTestMonth(Number(e.target.value))}
                        className="font-mono-tabular mt-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                          <option key={m} value={m}>
                            Tháng {String(m).padStart(2, '0')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">Năm</label>
                      <select
                        value={testYear}
                        onChange={(e) => setTestYear(Number(e.target.value))}
                        className="font-mono-tabular mt-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        {yearChoices.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={runningTest}
                      onClick={handleRunTest}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-700 bg-white px-3.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{runningTest ? 'Đang chạy thử...' : 'Chạy thử lịch giữ số'}</span>
                    </button>
                  </div>

                  {lastRunSummary && (
                    <p className="mt-2.5 text-xs text-slate-700">{lastRunSummary}</p>
                  )}
                </div>
              )}
            </form>
          )}
        </section>

        {/* Section 2: GIỮ SỐ NGAY (Manual batch hold) */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <PlusCircle className="h-5 w-5 text-blue-700" />
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Giữ số ngay (Thủ công)
              </h3>
              <p className="text-xs text-slate-500">
                Giữ trước một dãy số liên tiếp cho ngày dự kiến ban hành cụ thể
              </p>
            </div>
          </div>

          {userRole === 'NGUOI_DUNG' ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Tài khoản chỉ có quyền xem, không thể thực hiện giữ số thủ công.
            </div>
          ) : (
            <form onSubmit={handleManualHold} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Loại sổ <span className="text-red-600">*</span>
                </label>
                <select
                  value={manualBook}
                  onChange={(e) => setManualBook(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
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
                  value={manualNgayDuKien}
                  onChange={(e) => setManualNgayDuKien(e.target.value)}
                  className="font-mono-tabular mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Số lượng giữ</label>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {PRESET_QUANTITIES.map((qty) => {
                    const active = manualPresetQty === qty && manualCustomQty.trim() === '';
                    return (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => {
                          setManualPresetQty(qty);
                          setManualCustomQty('');
                        }}
                        className={`font-mono-tabular rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-blue-700 bg-blue-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {String(qty).padStart(2, '0')}
                      </button>
                    );
                  })}
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={manualCustomQty}
                    onChange={(e) => setManualCustomQty(e.target.value)}
                    placeholder="Tùy chọn..."
                    className="font-mono-tabular w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Ký hiệu VB (tùy chọn)</label>
                <input
                  type="text"
                  value={manualKyHieu}
                  onChange={(e) => setManualKyHieu(e.target.value)}
                  placeholder="Mặc định theo loại sổ nếu để trống"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Lý do giữ số</label>
                <input
                  type="text"
                  value={manualLyDo}
                  onChange={(e) => setManualLyDo(e.target.value)}
                  placeholder="Ví dụ: Chuẩn bị ban hành bộ quyết định cuối tháng..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={runningManual}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <PlusCircle className="h-4 w-4" />
                <span>
                  {runningManual
                    ? 'Đang kiểm tra kho số & giữ số...'
                    : `GIỮ SỐ NGAY (${String(effectiveManualQty).padStart(2, '0')} số)`}
                </span>
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Section 3: Danh sách số đã giữ (11 cột chính xác + bộ lọc) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-blue-700" />
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Danh sách số văn bản đã giữ ({heldList.length} · Đang giữ: {heldCountActive})
              </h3>
              <p className="text-xs text-slate-500">
                Hiển thị đầy đủ số giữ tự động theo lịch và giữ thủ công · Số đã hủy tuyệt đối không cấp lại
              </p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <label className="block text-xs font-medium text-slate-600">Năm</label>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="ALL">Tất cả năm</option>
              {yearChoices.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Loại sổ</label>
            <select
              value={filterLoaiSo}
              onChange={(e) => setFilterLoaiSo(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="ALL">Tất cả loại sổ</option>
              {bookOptions.map((b) => (
                <option key={b.id} value={b.ma}>
                  {b.ten}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Ngày giữ số</label>
            <input
              type="date"
              value={filterNgayGiu}
              onChange={(e) => setFilterNgayGiu(e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Mốc giữ số</label>
            <select
              value={filterMocGiu}
              onChange={(e) => setFilterMocGiu(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="ALL">Tất cả mốc</option>
              <option value="NGAY_15">Sau ngày 15</option>
              <option value="NGAY_28">Sau ngày 28</option>
              <option value="NONE">Không theo mốc (Thủ công)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Trạng thái</label>
            <select
              value={filterTrangThai}
              onChange={(e) => setFilterTrangThai(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="DANG_GIU">Đang giữ</option>
              <option value="DA_BAN_HANH">Đã ban hành</option>
              <option value="DA_HUY">Đã hủy</option>
              <option value="DA_GIAI_PHONG">Đã giải phóng</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Phương thức</label>
            <select
              value={filterPhuongThuc}
              onChange={(e) => setFilterPhuongThuc(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="ALL">Tự động & Thủ công</option>
              <option value="TU_DONG">Tự động</option>
              <option value="THU_CONG">Thủ công</option>
            </select>
          </div>
        </div>

        {/* 11-column table */}
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">STT</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Loại sổ</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Năm</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Mốc giữ số</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Ngày giữ số</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Ngày dự kiến ban hành</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Số văn bản</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Ký hiệu</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Trạng thái</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Phương thức giữ</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Người giữ</th>
                {userRole !== 'NGUOI_DUNG' && (
                  <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Thao tác</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingTables ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-slate-500">
                    Đang tải danh sách số đã giữ...
                  </td>
                </tr>
              ) : heldList.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-slate-500">
                    Chưa có số văn bản nào khớp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                heldList.map((item, idx) => {
                  const bookName = bookMap[item.loaiSo] || item.loaiSo;
                  const mocLabel =
                    item.mocGiuSo === 'NGAY_15'
                      ? 'Sau ngày 15'
                      : item.mocGiuSo === 'NGAY_28'
                      ? 'Sau ngày 28'
                      : 'Thủ công';
                  const methodLabel = item.phuongThuc === 'TU_DONG' ? 'Tự động' : 'Thủ công';
                  return (
                    <tr key={item.idCapSo} className="hover:bg-slate-50/70">
                      <td className="font-mono-tabular px-3 py-2.5 text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-800">{bookName}</td>
                      <td className="font-mono-tabular px-3 py-2.5 text-slate-700">{item.namBanHanh}</td>
                      <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{mocLabel}</td>
                      <td className="font-mono-tabular px-3 py-2.5 text-slate-700 whitespace-nowrap">
                        {formatDateVn(item.ngayGiuSo || item.thoiDiemCap.slice(0, 10))}
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {formatDateVn(item.ngayDuKien)}
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5 text-sm font-bold text-blue-800">
                        {item.soVb}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{item.kyHieuVb || '—'}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {item.trangThai === 'DANG_GIU' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <Clock className="h-3.5 w-3.5" />
                            Đang giữ
                          </span>
                        )}
                        {item.trangThai === 'DA_BAN_HANH' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã ban hành
                          </span>
                        )}
                        {item.trangThai === 'DA_HUY' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                            <XCircle className="h-3.5 w-3.5" />
                            Đã hủy
                          </span>
                        )}
                        {item.trangThai === 'DA_GIAI_PHONG' && (
                          <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                            Đã giải phóng
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{methodLabel}</td>
                      <td className="px-3 py-2.5 text-slate-600">{item.nguoiCap || item.emailNguoiCap}</td>
                      {userRole !== 'NGUOI_DUNG' && (
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {item.trangThai === 'DANG_GIU' ? (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(item)}
                              className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              Hủy số
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 4: Lịch sử giữ số tự động (LICH_SU_GIU_SO) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <History className="h-5 w-5 text-blue-700" />
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Lịch sử giữ số tự động & thủ công ({historyList.length})
            </h3>
            <p className="text-xs text-slate-500">
              Nhật ký từng lần chạy lịch tự động hoặc giữ số theo đợt từ sheet LICH_SU_GIU_SO
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">ID lịch</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Thời gian thực hiện</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Loại sổ</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Năm</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Mốc giữ</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Ngày giữ</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Ngày dự kiến</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Số lượng</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Danh sách số</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Phương thức</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Trạng thái</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Nguyên nhân lỗi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {historyList.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-slate-500">
                    Chưa có lịch sử giữ số tự động nào được ghi nhận.
                  </td>
                </tr>
              ) : (
                historyList.map((h) => (
                  <tr key={h.idLich} className="hover:bg-slate-50/70">
                    <td className="font-mono-tabular px-3 py-2.5 font-medium text-slate-700 whitespace-nowrap">
                      {h.idLich}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-slate-600 whitespace-nowrap">
                      {h.thoiGianThucHien}
                    </td>
                    <td className="px-3 py-2.5 text-slate-800">{bookMap[h.loaiSo] || h.loaiSo}</td>
                    <td className="font-mono-tabular px-3 py-2.5 text-slate-700">{h.nam}</td>
                    <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                      {h.mocGiu === 'NGAY_15'
                        ? 'Sau ngày 15'
                        : h.mocGiu === 'NGAY_28'
                        ? 'Sau ngày 28'
                        : 'Thủ công'}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-slate-700 whitespace-nowrap">
                      {formatDateVn(h.ngayGiu)}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-slate-700 whitespace-nowrap">
                      {formatDateVn(h.ngayDuKien)}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 font-semibold text-slate-900">
                      {String(h.soLuong).padStart(2, '0')}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 font-semibold text-blue-800">
                      {h.danhSachSo || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                      {h.phuongThuc === 'TU_DONG' ? 'Tự động' : 'Thủ công'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {h.trangThai === 'THANH_CONG' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Thành công
                        </span>
                      ) : h.trangThai === 'LOI' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Lỗi
                        </span>
                      ) : (
                        <span className="text-slate-600">{h.trangThai}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-red-700">{h.nguyenNhanLoi || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        danger
        requireReason
        title={`Xác nhận hủy số đã giữ ${cancelTarget?.soVb || ''}`}
        description="Số văn bản sau khi hủy sẽ chuyển sang trạng thái ĐÃ HỦY trong CAP_SO và KHO_SO, tuyệt đối không cấp lại cho văn bản khác."
        confirmLabel="Xác nhận hủy số"
        reasonLabel="Lý do hủy số"
        reasonPlaceholder="Ví dụ: Không phát sinh văn bản trong đợt này..."
        busy={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};
