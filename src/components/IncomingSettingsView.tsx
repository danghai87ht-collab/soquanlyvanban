import React, { useCallback, useEffect, useState } from 'react';
import { Save, CheckCircle2, AlertTriangle, FolderTree, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { getCurrentSchoolYear, getSchoolYearOptions } from '../lib/incomingHelpers';
import type { IncomingModuleConfig, UserRole } from '../types';

interface IncomingSettingsViewProps {
  userRole: UserRole;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const IncomingSettingsView: React.FC<IncomingSettingsViewProps> = ({ userRole, onNotify }) => {
  const isAdmin = userRole === 'ADMIN';

  const [config, setConfig] = useState<IncomingModuleConfig>({
    reminderDays: [7, 3, 1],
    defaultSchoolYear: getCurrentSchoolYear(),
    autoAiAnalyzeOnUpload: true,
    defaultReceiver: 'Văn thư Trường TH&THCS Ba Vì',
  });
  const [reminderDaysText, setReminderDaysText] = useState<string>('7, 3, 1');
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        config: IncomingModuleConfig;
        geminiConfigured: boolean;
      }>('/api/incoming/config');
      if (res.config) {
        setConfig(res.config);
        setReminderDaysText((res.config.reminderDays || [7, 3, 1]).join(', '));
      }
      setGeminiConfigured(Boolean(res.geminiConfigured));
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được cấu hình phân hệ công văn đến.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleSave = async () => {
    const parsedDays = reminderDaysText
      .split(/[,;\s]+/)
      .map((s) => Math.trunc(Number(s)))
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= 60);

    if (parsedDays.length === 0) {
      onNotify('error', 'Vui lòng nhập ít nhất một mốc ngày nhắc hợp lệ (ví dụ: 7, 3, 1).');
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch<{ ok: boolean; config: IncomingModuleConfig }>(
        '/api/incoming/config',
        {
          method: 'PUT',
          body: JSON.stringify({
            ...config,
            reminderDays: parsedDays,
          }),
        }
      );
      setConfig(res.config);
      setReminderDaysText((res.config.reminderDays || parsedDays).join(', '));
      onNotify('success', 'Đã lưu cấu hình phân hệ Công văn đến.');
    } catch (err: any) {
      onNotify('error', err?.message || 'Lưu cấu hình thất bại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="font-display text-2xl font-bold text-slate-900">
          Cài đặt phân hệ Công văn đến &amp; Hướng dẫn kết nối
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Thiết lập mốc nhắc hạn báo cáo, năm học mặc định, quy tắc lưu trữ Google Drive và kiểm tra trạng thái AI server-side.
        </p>
      </div>

      {/* Gemini Server Status (boolean only - never exposes secret/key) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            {geminiConfigured ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-700" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-700" />
            )}
            <div>
              <p className="text-sm font-bold text-slate-900">
                Dịch vụ AI/OCR phân tích công văn (Gemini trên máy chủ backend)
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {geminiConfigured
                  ? 'Đã cấu hình GEMINI_API_KEY an toàn trên biến môi trường máy chủ. Khóa bí mật không bao giờ hiển thị hoặc gửi ra trình duyệt.'
                  : 'Chưa cấu hình GEMINI_API_KEY trên môi trường máy chủ. Khi tải file lên Drive vẫn lưu bình thường, nhưng cần khai báo GEMINI_API_KEY ở biến môi trường server để chạy phân tích AI tự động.'}
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-bold ${
              geminiConfigured ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {geminiConfigured ? 'ĐÃ SẴN SÀNG' : 'CHƯA CẤU HÌNH'}
          </span>
        </div>
      </div>

      {/* Config Form */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">Tham số vận hành phân hệ</h3>
        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Đang tải cấu hình...</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mốc nhắc trước hạn (ngày, cách nhau bằng dấu phẩy)
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={reminderDaysText}
                onChange={(e) => setReminderDaysText(e.target.value)}
                placeholder="7, 3, 1"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Mặc định: 7, 3, 1 (nhắc trước 7 ngày, 3 ngày, 1 ngày và đúng ngày đến hạn).
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Năm học mặc định</label>
              <select
                disabled={!isAdmin}
                value={config.defaultSchoolYear}
                onChange={(e) => setConfig({ ...config, defaultSchoolYear: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
              >
                {getSchoolYearOptions().map((sy) => (
                  <option key={sy} value={sy}>
                    {sy}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Người nhận mặc định trên sổ</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={config.defaultReceiver}
                onChange={(e) => setConfig({ ...config, defaultReceiver: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>

            <div className="flex items-center pt-5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={config.autoAiAnalyzeOnUpload}
                  onChange={(e) => setConfig({ ...config, autoAiAnalyzeOnUpload: e.target.checked })}
                />
                <span>Tự động chạy AI phân tích ngay khi tải công văn đến</span>
              </label>
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu cài đặt phân hệ'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Drive Tree & Setup Guide */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FolderTree className="h-4 w-4 text-blue-700" />
            <span>Cấu trúc thư mục Google Drive tự động</span>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
{`[Thư mục gốc Drive hiện tại]
└── QUẢN LÝ VĂN BẢN
    └── CÔNG VĂN ĐẾN
        └── NĂM HỌC ${config.defaultSchoolYear}
            └── 2026
                └── THÁNG 12
                    ├── File công văn gốc
                    └── Báo cáo và tài liệu liên quan`}
          </pre>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <span>Hướng dẫn triển khai &amp; cấp quyền đầy đủ</span>
          </div>
          <ol className="mt-3 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-700">
            <li>
              <strong>Cập nhật Google Apps Script:</strong> Dán toàn bộ nội dung mới từ <code>apps-script/Code.gs</code> vào dự án Apps Script hiện tại, nhấn <em>Deploy → Manage deployments → Edit → New version</em> (Execute as: Me, Who has access: Anyone).
            </li>
            <li>
              <strong>Khởi tạo 5 sheet mới an toàn:</strong> Sau khi Deploy lại Web App, mở mục <em>Cài đặt → Kiểm tra kết nối</em> hoặc gọi <em>Khởi tạo Drive &amp; Sheets</em>; hệ thống tự động tạo bổ sung <code>CONG_VAN_DEN</code>, <code>PHAN_TICH_CONG_VAN</code>, <code>NHIEM_VU_BAO_CAO</code>, <code>FILE_LUU_TRU</code>, <code>NHAC_HAN</code> mà không đụng dữ liệu công văn đi hiện có.
            </li>
            <li>
              <strong>Quyền Google Drive &amp; Sheets:</strong> Tài khoản Google chạy Web App cần có quyền <em>Editor</em> đối với file CSDL Google Sheets và thư mục gốc Google Drive để tạo thư mục năm học và lưu file đính kèm.
            </li>
            <li>
              <strong>Biến môi trường máy chủ:</strong> Đảm bảo <code>APPS_SCRIPT_URL</code>, <code>APPS_SCRIPT_SECRET</code> và <code>GEMINI_API_KEY</code> được cấu hình trên môi trường server (hoặc Vercel Environment Variables), không đặt trong code frontend.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
};
