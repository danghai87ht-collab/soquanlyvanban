import type {
  KhoSoHistoryEntry,
  KhoSoRecord,
  KhoSoStatus,
  ReserveConflictItem,
  ReservePreviewResult,
} from '../src/types.ts';
import { formatVnDateOnly } from './dateFormat.ts';

export const LOCKED_KHO_SO_STATUSES = new Set<KhoSoStatus>(['DA_GIU', 'DA_SU_DUNG', 'DA_HUY']);

export function toIsoDateOnly(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(val);
    const y = parts.find((p) => p.type === 'year')?.value || '';
    const m = parts.find((p) => p.type === 'month')?.value || '';
    const d = parts.find((p) => p.type === 'day')?.value || '';
    return y && m && d ? `${y}-${m}-${d}` : '';
  }
  const s = String(val).trim();
  if (!s) return '';
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const vn = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+.*)?$/);
  if (vn) {
    return `${vn[3]}-${vn[2].padStart(2, '0')}-${vn[1].padStart(2, '0')}`;
  }
  return '';
}

export function formatDocNumber(num: number): string {
  const n = Math.trunc(num);
  if (!Number.isFinite(n) || n <= 0) return String(num);
  return n < 10 ? `0${n}` : String(n);
}

export function parseDocNumberInt(val: unknown): number {
  const digits = String(val ?? '').replace(/\D/g, '');
  if (!digits) return 0;
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getEffectiveRecordIsoDate(rec: Pick<KhoSoRecord, 'trangThai' | 'ngayGiuSo' | 'ngayBanHanh'>): string {
  if (rec.trangThai === 'DA_SU_DUNG') {
    return toIsoDateOnly(rec.ngayBanHanh) || toIsoDateOnly(rec.ngayGiuSo);
  }
  if (rec.trangThai === 'DA_GIU') {
    return toIsoDateOnly(rec.ngayGiuSo) || toIsoDateOnly(rec.ngayBanHanh);
  }
  return toIsoDateOnly(rec.ngayBanHanh) || toIsoDateOnly(rec.ngayGiuSo);
}

export function calculateReserveProposal(params: {
  records: KhoSoRecord[];
  loaiSo: string;
  ngayGiuSo: string;
  soLuong: number;
  startNumber?: number;
}): ReservePreviewResult {
  const loaiSo = String(params.loaiSo || '').trim();
  const ngayGiuSoIso = toIsoDateOnly(params.ngayGiuSo);
  const ngayGiuSoVn = formatVnDateOnly(ngayGiuSoIso);
  const soLuong = Math.trunc(Number(params.soLuong) || 0);

  if (!loaiSo) {
    return {
      valid: false,
      loaiSo,
      nam: 0,
      ngayGiuSo: ngayGiuSoIso,
      ngayGiuSoVn,
      soLuong,
      proposedNumbers: [],
      conflicts: [],
      warningMessage: 'Vui lòng chọn loại sổ văn bản.',
    };
  }
  if (!ngayGiuSoIso) {
    return {
      valid: false,
      loaiSo,
      nam: 0,
      ngayGiuSo: '',
      ngayGiuSoVn: '',
      soLuong,
      proposedNumbers: [],
      conflicts: [],
      warningMessage: 'Vui lòng chọn ngày cần giữ số hợp lệ.',
    };
  }
  if (soLuong < 1 || soLuong > 100) {
    return {
      valid: false,
      loaiSo,
      nam: Number(ngayGiuSoIso.slice(0, 4)),
      ngayGiuSo: ngayGiuSoIso,
      ngayGiuSoVn,
      soLuong,
      proposedNumbers: [],
      conflicts: [],
      warningMessage: 'Số lượng số cần giữ phải từ 1 đến 100.',
    };
  }

  const nam = Number(ngayGiuSoIso.slice(0, 4));
  const scopedActive = params.records.filter(
    (r) =>
      String(r.loaiSo) === loaiSo &&
      Number(r.nam) === nam &&
      LOCKED_KHO_SO_STATUSES.has(r.trangThai)
  );

  const byNumber = new Map<number, KhoSoRecord>();
  let maxOnOrBefore = 0;
  let maxMissingDate = 0;

  for (const r of scopedActive) {
    const n = r.soThuTu || parseDocNumberInt(r.soVb);
    if (n <= 0) continue;
    byNumber.set(n, r);
    const recIso = getEffectiveRecordIsoDate(r);
    if (!recIso) {
      if (n > maxMissingDate) maxMissingDate = n;
    } else if (recIso <= ngayGiuSoIso) {
      if (n > maxOnOrBefore) maxOnOrBefore = n;
    }
  }

  const autoStart = Math.max(maxOnOrBefore, maxMissingDate) + 1;
  const startNum =
    params.startNumber && Number.isFinite(params.startNumber) && params.startNumber > 0
      ? Math.trunc(params.startNumber)
      : autoStart;

  const proposedNumbers: { soThuTu: number; soVb: string }[] = [];
  for (let i = 0; i < soLuong; i++) {
    const n = startNum + i;
    proposedNumbers.push({ soThuTu: n, soVb: formatDocNumber(n) });
  }

  const conflicts: ReserveConflictItem[] = [];
  let laterConflictDateVn = '';

  // 1. Check each candidate number directly against active numbers in (loaiSo, nam)
  for (const cand of proposedNumbers) {
    const existing = byNumber.get(cand.soThuTu);
    if (existing) {
      const existingIso = getEffectiveRecordIsoDate(existing);
      const existingVn = formatVnDateOnly(existingIso) || existing.ngayBanHanh || formatVnDateOnly(existing.ngayGiuSo);
      const isLater = Boolean(existingIso && existingIso > ngayGiuSoIso);
      if (isLater && !laterConflictDateVn) {
        laterConflictDateVn = existingVn;
      }
      conflicts.push({
        soThuTu: cand.soThuTu,
        soVb: cand.soVb,
        trangThai: existing.trangThai,
        ngayLienQuan: existingVn,
        lyDo: isLater
          ? `Số ${cand.soVb} đã được ${existing.trangThai === 'DA_GIU' ? 'giữ' : existing.trangThai === 'DA_HUY' ? 'hủy' : 'cấp'} cho văn bản ngày ${existingVn}.`
          : `Số ${cand.soVb} đã tồn tại ở trạng thái ${existing.trangThai} (${existingVn || 'không rõ ngày'}).`,
      });
    }
  }

  // 2. Check chronological ordering: cannot assign a number >= any number already allocated on a strictly later date
  if (conflicts.length === 0) {
    const laterRecords = scopedActive
      .map((r) => ({ rec: r, iso: getEffectiveRecordIsoDate(r), num: r.soThuTu || parseDocNumberInt(r.soVb) }))
      .filter((x) => x.iso && x.iso > ngayGiuSoIso && x.num > 0)
      .sort((a, b) => a.num - b.num);

    if (laterRecords.length > 0) {
      const earliestLater = laterRecords[0];
      const laterVn = formatVnDateOnly(earliestLater.iso);
      for (const cand of proposedNumbers) {
        if (cand.soThuTu >= earliestLater.num) {
          if (!laterConflictDateVn) laterConflictDateVn = laterVn;
          conflicts.push({
            soThuTu: cand.soThuTu,
            soVb: cand.soVb,
            trangThai: earliestLater.rec.trangThai,
            ngayLienQuan: laterVn,
            lyDo: `Số dự kiến ${cand.soVb} lớn hơn hoặc bằng số ${formatDocNumber(earliestLater.num)} đã cấp cho ngày sau (${laterVn}).`,
          });
        }
      }
    }
  }

  if (conflicts.length > 0) {
    const warningMessage = laterConflictDateVn
      ? `CẢNH BÁO: Các số dự kiến giữ đã được cấp cho văn bản ngày ${laterConflictDateVn}. Không được sử dụng lại hoặc thay đổi số đã cấp. Vui lòng chọn ngày khác hoặc phương án số khác.`
      : `CẢNH BÁO: Số dự kiến giữ bị trùng với số đã cấp hoặc đang giữ trong sổ. Không được sử dụng lại hoặc thay đổi số đã cấp.`;

    return {
      valid: false,
      loaiSo,
      nam,
      ngayGiuSo: ngayGiuSoIso,
      ngayGiuSoVn,
      soLuong,
      proposedNumbers,
      conflicts,
      warningMessage,
    };
  }

  return {
    valid: true,
    loaiSo,
    nam,
    ngayGiuSo: ngayGiuSoIso,
    ngayGiuSoVn,
    soLuong,
    proposedNumbers,
    conflicts: [],
    warningMessage: '',
  };
}

export function validateSupplementSelection(params: {
  records: KhoSoRecord[];
  targetIdSo: string;
  ngayBanHanh: string;
}): { ok: true; target: KhoSoRecord } | { ok: false; error: string } {
  const target = params.records.find((r) => r.idSo === params.targetIdSo);
  if (!target) {
    return { ok: false, error: 'Không tìm thấy số văn bản trong kho số (KHO_SO).' };
  }
  if (target.trangThai === 'DA_SU_DUNG') {
    return { ok: false, error: `Số ${target.soVb} đã được sử dụng cho văn bản khác (${target.idVanBan}).` };
  }
  if (target.trangThai === 'DA_HUY') {
    return { ok: false, error: `Số ${target.soVb} đã bị hủy, tuyệt đối không được cấp lại.` };
  }
  if (target.trangThai === 'DA_GIAI_PHONG') {
    return { ok: false, error: `Số ${target.soVb} đã được giải phóng, không nằm trong danh sách số đang giữ.` };
  }
  if (target.trangThai !== 'DA_GIU' || target.idVanBan) {
    return { ok: false, error: `Số ${target.soVb} không ở trạng thái ĐÃ GIỮ hợp lệ.` };
  }

  const issueIso = toIsoDateOnly(params.ngayBanHanh);
  const heldIso = toIsoDateOnly(target.ngayGiuSo);
  if (!issueIso) {
    return { ok: false, error: 'Ngày ban hành thực tế của văn bản không hợp lệ.' };
  }
  if (heldIso && issueIso !== heldIso) {
    return {
      ok: false,
      error: `Số ${target.soVb} được giữ cho ngày ${formatVnDateOnly(heldIso)}, không khớp với ngày ban hành đã chọn (${formatVnDateOnly(issueIso)}).`,
    };
  }

  const targetNum = target.soThuTu || parseDocNumberInt(target.soVb);
  const sameScope = params.records.filter(
    (r) =>
      r.idSo !== target.idSo &&
      String(r.loaiSo) === String(target.loaiSo) &&
      Number(r.nam) === Number(target.nam) &&
      LOCKED_KHO_SO_STATUSES.has(r.trangThai)
  );

  for (const other of sameScope) {
    const otherNum = other.soThuTu || parseDocNumberInt(other.soVb);
    if (otherNum === targetNum) {
      return {
        ok: false,
        error: `Phát hiện trùng số ${target.soVb} trong kho số (${other.trangThai}).`,
      };
    }
    const otherIso = getEffectiveRecordIsoDate(other);
    if (otherIso && otherNum < targetNum && otherIso > issueIso) {
      const laterVn = formatVnDateOnly(otherIso);
      return {
        ok: false,
        error: `CẢNH BÁO: Không thể bổ sung số ${target.soVb} cho ngày ${formatVnDateOnly(issueIso)} vì số nhỏ hơn (${formatDocNumber(otherNum)}) đã cấp cho ngày sau (${laterVn}).`,
      };
    }
  }

  return { ok: true, target };
}

export function appendKhoHistory(
  existing: KhoSoHistoryEntry[],
  entry: KhoSoHistoryEntry
): KhoSoHistoryEntry[] {
  return [...(Array.isArray(existing) ? existing : []), entry];
}
