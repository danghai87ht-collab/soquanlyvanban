import type { DeadlineAlertLevel, IncomingUrgencyLevel } from '../types';

export type SyncState = 'IDLE' | 'SAVING' | 'SAVED' | 'ERROR';

export function getCurrentSchoolYear(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return m >= 8 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

export function getSchoolYearOptions(): string[] {
  const nowY = new Date().getFullYear();
  const start = Math.min(2024, nowY - 2);
  const end = Math.max(2028, nowY + 2);
  const list: string[] = [];
  for (let y = start; y <= end; y++) {
    list.push(`${y}-${y + 1}`);
  }
  return list;
}

export function makeClientRequestId(prefix = 'REQ'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function readFileAsBase64(file: File): Promise<{
  fileName: string;
  mimeType: string;
  base64: string;
  size: number;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      resolve({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64,
        size: file.size,
      });
    };
    reader.onerror = () => reject(new Error(`Không đọc được tệp "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export const ACCEPTED_INCOMING_EXTENSIONS =
  '.pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.webp,.txt';

export function urgencyLabel(level?: IncomingUrgencyLevel | string): string {
  switch (level) {
    case 'HOA_TOC':
      return 'Hỏa tốc';
    case 'THUONG_KHAN':
      return 'Thượng khẩn';
    case 'KHAN':
      return 'Khẩn';
    default:
      return 'Bình thường';
  }
}

export function alertLevelMeta(level?: DeadlineAlertLevel): {
  label: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
} {
  switch (level) {
    case 'QUA_HAN':
      return {
        label: 'Quá hạn',
        textClass: 'text-red-800',
        bgClass: 'bg-red-50',
        borderClass: 'border-red-300',
      };
    case 'HAN_CUOI':
      return {
        label: 'Hạn cuối',
        textClass: 'text-orange-800',
        bgClass: 'bg-orange-50',
        borderClass: 'border-orange-300',
      };
    case 'CAN_UU_TIEN':
      return {
        label: 'Cần ưu tiên',
        textClass: 'text-amber-800',
        bgClass: 'bg-amber-50',
        borderClass: 'border-amber-300',
      };
    case 'SAP_DEN_HAN':
      return {
        label: 'Sắp đến hạn',
        textClass: 'text-sky-800',
        bgClass: 'bg-sky-50',
        borderClass: 'border-sky-300',
      };
    case 'HOAN_THANH':
      return {
        label: 'Hoàn thành',
        textClass: 'text-emerald-800',
        bgClass: 'bg-emerald-50',
        borderClass: 'border-emerald-300',
      };
    default:
      return {
        label: 'Bình thường',
        textClass: 'text-slate-700',
        bgClass: 'bg-slate-50',
        borderClass: 'border-slate-200',
      };
  }
}

export function formatVnDateToday(): string {
  const now = new Date();
  return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
}
