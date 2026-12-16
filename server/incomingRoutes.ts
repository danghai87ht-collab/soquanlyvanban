import { Express, Response } from 'express';
import { AppsScriptResponseError, callAppsScript } from './appsScriptClient.ts';
import { AuthenticatedRequest, requireRole } from './auth.ts';
import { formatVnDateOnly } from './dateFormat.ts';
import {
  analyzeIncomingDocumentWithAi,
  hasGeminiApiKey,
  inferMimeTypeFromFileName,
} from './incomingAiService.ts';
import {
  computeIncomingStats,
  deriveSchoolYearFromDate,
  enrichTaskWithCountdown,
  getVnTodayIso,
} from './incomingDeadlineEngine.ts';
import { buildIncomingExcelBuffer, generateIncomingPdfBuffer } from './incomingExportService.ts';
import { toIsoDateOnly } from './numberPoolEngine.ts';
import type {
  AppUser,
  DanhMucItem,
  IncomingArchiveFileRecord,
  IncomingDocRecord,
  IncomingModuleConfig,
  IncomingReminderRecord,
  IncomingStaffOption,
  IncomingTaskRecord,
  PhanTichCongVanRecord,
  SystemConfig,
} from '../src/types.ts';

const MAX_RAW_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per uploaded file

function sanitizeStr(val: unknown, maxLen = 1000): string {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function normalizeSearchVi(str: string): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function parseDateMs(dateStr: string): number {
  const iso = toIsoDateOnly(dateStr);
  if (!iso) return 0;
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function normalizeIncomingDoc(doc: IncomingDocRecord): IncomingDocRecord {
  return {
    ...doc,
    ngayBanHanh: formatVnDateOnly(doc.ngayBanHanh),
    ngayNhan: formatVnDateOnly(doc.ngayNhan),
  };
}

export function registerIncomingRoutes(
  app: Express,
  withScopeLock: <T>(scopeKey: string, task: () => Promise<T>) => Promise<T>
) {
  // 1. List & filter incoming documents ("SỔ THEO DÕI CÔNG VĂN GỬI ĐẾN")
  app.get(
    '/api/incoming/documents',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const namHoc = sanitizeStr(req.query.namHoc, 20);
        const trangThai = sanitizeStr(req.query.trangThai, 32);
        const coQuanFilter = sanitizeStr(req.query.coQuanBanHanh, 160);
        const phuongThucFilter = sanitizeStr(req.query.phuongThucNhap, 32);
        const monthFilter = req.query.month ? Number(req.query.month) : undefined;
        const q = sanitizeStr(req.query.q, 200);
        const sortBy = sanitizeStr(req.query.sort, 32) || 'stt';

        const raw = await callAppsScript<{ ok: boolean; items: IncomingDocRecord[] }>(
          'listIncomingDocuments',
          { namHoc: namHoc || undefined, trangThai: trangThai || undefined },
          { email: user.email, name: user.name }
        );

        let items = (raw.items || []).map(normalizeIncomingDoc);

        // Distinct agency list before filtering by agency
        const agencySet = new Set<string>();
        items.forEach((d) => {
          if (d.coQuanBanHanh && d.coQuanBanHanh !== 'Chưa xác định trong công văn') {
            agencySet.add(d.coQuanBanHanh);
          }
        });

        if (monthFilter && Number.isFinite(monthFilter) && monthFilter >= 1 && monthFilter <= 12) {
          items = items.filter((d) => {
            const iso = toIsoDateOnly(d.ngayNhan);
            return iso ? Number(iso.slice(5, 7)) === monthFilter : false;
          });
        }

        if (coQuanFilter) {
          const cqNorm = normalizeSearchVi(coQuanFilter);
          items = items.filter((d) => normalizeSearchVi(d.coQuanBanHanh).includes(cqNorm));
        }

        if (phuongThucFilter === 'NHAP_TRUC_TIEP' || phuongThucFilter === 'TAI_FILE_AI') {
          items = items.filter((d) => (d.phuongThucNhap || (d.driveFileId ? 'TAI_FILE_AI' : 'NHAP_TRUC_TIEP')) === phuongThucFilter);
        }

        if (q) {
          const qNorm = normalizeSearchVi(q);
          items = items.filter((d) =>
            normalizeSearchVi(
              [
                d.maHoSo,
                d.soCv,
                d.kyHieuCv,
                `${d.soCv}${d.kyHieuCv}`,
                d.ngayBanHanh,
                d.coQuanBanHanh,
                d.noiDung,
                d.ngayNhan,
                d.nguoiNhan,
                d.nguoiTrienKhai,
                d.ghiChu,
              ].join(' ')
            ).includes(qNorm)
          );
        }

        if (sortBy === 'ngayNhan') {
          items = [...items].sort((a, b) => parseDateMs(a.ngayNhan) - parseDateMs(b.ngayNhan) || a.stt - b.stt);
        } else if (sortBy === 'ngayNhanDesc') {
          items = [...items].sort((a, b) => parseDateMs(b.ngayNhan) - parseDateMs(a.ngayNhan) || b.stt - a.stt);
        } else if (sortBy === 'ngayBanHanh') {
          items = [...items].sort((a, b) => parseDateMs(a.ngayBanHanh) - parseDateMs(b.ngayBanHanh) || a.stt - b.stt);
        } else if (sortBy === 'ngayBanHanhDesc') {
          items = [...items].sort((a, b) => parseDateMs(b.ngayBanHanh) - parseDateMs(a.ngayBanHanh) || b.stt - a.stt);
        } else {
          items = [...items].sort((a, b) => (a.stt || 999999) - (b.stt || 999999));
        }

        res.json({
          ok: true,
          total: items.length,
          items,
          agencies: Array.from(agencySet).sort((a, b) => a.localeCompare(b, 'vi')),
        });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Không tải được sổ công văn đến.' });
      }
    }
  );

  // 2. Get full incoming dossier (document + AI analysis + tasks + Drive files)
  app.get(
    '/api/incoming/documents/:maHoSo',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const maHoSo = sanitizeStr(req.params.maHoSo, 64);
        if (!maHoSo) return res.status(400).json({ ok: false, error: 'Thiếu mã hồ sơ.' });

        const [detailRes, cfgRes] = await Promise.all([
          callAppsScript<{
            ok: boolean;
            doc: IncomingDocRecord;
            analysis: PhanTichCongVanRecord | null;
            tasks: IncomingTaskRecord[];
            files: IncomingArchiveFileRecord[];
          }>('getIncomingDocumentDetail', { maHoSo }, { email: user.email, name: user.name }),
          callAppsScript<{ ok: boolean; config: IncomingModuleConfig }>(
            'getIncomingConfig',
            {},
            { email: user.email, name: user.name }
          ).catch(() => ({ ok: true, config: { reminderDays: [7, 3, 1], defaultSchoolYear: deriveSchoolYearFromDate(getVnTodayIso()), autoAiAnalyzeOnUpload: true, defaultReceiver: 'Văn thư Trường TH&THCS Ba Vì' } })),
        ]);

        const reminderDays = cfgRes.config?.reminderDays || [7, 3, 1];
        const todayIso = getVnTodayIso();

        res.json({
          ok: true,
          doc: normalizeIncomingDoc(detailRes.doc),
          analysis: detailRes.analysis,
          tasks: (detailRes.tasks || []).map((t) => enrichTaskWithCountdown(t, reminderDays, todayIso)),
          files: detailRes.files || [],
        });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Không tải được chi tiết hồ sơ công văn đến.' });
      }
    }
  );

  // 3. Upload incoming document file to Drive (never overwrites) + run Gemini AI/OCR analysis
  app.post(
    '/api/incoming/upload',
    requireRole('ADMIN', 'VAN_THU'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const body = req.body || {};
        const fileName = sanitizeStr(body.fileName, 260);
        const base64 = String(body.base64 || '').trim();
        const mimeType = inferMimeTypeFromFileName(fileName, sanitizeStr(body.mimeType, 160));
        const clientRequestId = sanitizeStr(body.clientRequestId, 128);
        const runAiRequested = body.runAi !== false;

        if (!fileName || !base64) {
          return res.status(400).json({ ok: false, error: 'Vui lòng chọn file công văn hợp lệ.' });
        }

        const rawBuf = Buffer.from(base64, 'base64');
        if (rawBuf.length === 0) {
          return res.status(400).json({ ok: false, error: 'File tải lên bị rỗng.' });
        }
        if (rawBuf.length > MAX_RAW_FILE_BYTES) {
          return res.status(400).json({ ok: false, error: 'Dung lượng file vượt quá giới hạn 20MB mỗi tệp.' });
        }

        const cfgRes = await callAppsScript<{ ok: boolean; config: IncomingModuleConfig }>(
          'getIncomingConfig',
          {},
          { email: user.email, name: user.name }
        ).catch(() => ({
          ok: true,
          config: {
            reminderDays: [7, 3, 1],
            defaultSchoolYear: deriveSchoolYearFromDate(getVnTodayIso()),
            autoAiAnalyzeOnUpload: true,
            defaultReceiver: 'Văn thư Trường TH&THCS Ba Vì',
          },
        }));

        const cfg = cfgRes.config;
        const ngayNhan = sanitizeStr(body.ngayNhan, 32) || formatVnDateOnly(getVnTodayIso());
        const schoolYear = sanitizeStr(body.schoolYear, 20) || cfg.defaultSchoolYear || deriveSchoolYearFromDate(ngayNhan);
        const nguoiNhan = sanitizeStr(body.nguoiNhan, 160) || cfg.defaultReceiver || 'Văn thư Trường TH&THCS Ba Vì';

        let aiAnalysis = null;
        let aiError = '';
        if (runAiRequested && cfg.autoAiAnalyzeOnUpload !== false) {
          try {
            const aiRes = await analyzeIncomingDocumentWithAi({
              fileName,
              mimeType,
              base64,
            });
            aiAnalysis = aiRes.analysis;
          } catch (err: any) {
            aiError = err?.message || 'Không thể phân tích AI tự động.';
          }
        }

        const uploadRes = await withScopeLock(`INCOMING_UPLOAD:${schoolYear}`, () =>
          callAppsScript<{
            ok: boolean;
            doc: IncomingDocRecord;
            fileRecord: IncomingArchiveFileRecord;
            driveFolderUrl: string;
          }>(
            'uploadIncomingDocument',
            {
              fileName,
              mimeType,
              base64,
              schoolYear,
              ngayNhan,
              nguoiNhan,
              aiAnalysis,
            },
            { email: user.email, name: user.name },
            clientRequestId || undefined
          )
        );

        res.json({
          ok: true,
          doc: normalizeIncomingDoc(uploadRes.doc),
          fileRecord: uploadRes.fileRecord,
          driveFolderUrl: uploadRes.driveFolderUrl,
          aiAnalysis,
          aiError: aiError || undefined,
          geminiConfigured: hasGeminiApiKey(),
        });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Tải công văn đến lên Google Drive thất bại.' });
      }
    }
  );

  // 4. Re-run Gemini AI analysis on a selected file for an existing CHO_XAC_NHAN dossier
  app.post(
    '/api/incoming/reanalyze',
    requireRole('ADMIN', 'VAN_THU'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const body = req.body || {};
        const maHoSo = sanitizeStr(body.maHoSo, 64);
        const fileName = sanitizeStr(body.fileName, 260);
        const base64 = String(body.base64 || '').trim();
        const mimeType = inferMimeTypeFromFileName(fileName, sanitizeStr(body.mimeType, 160));

        if (!maHoSo || !fileName || !base64) {
          return res.status(400).json({ ok: false, error: 'Thiếu mã hồ sơ hoặc dữ liệu tệp để phân tích lại.' });
        }

        const aiRes = await analyzeIncomingDocumentWithAi({ fileName, mimeType, base64 });
        await callAppsScript(
          'saveIncomingAnalysis',
          { maHoSo, aiAnalysis: aiRes.analysis },
          { email: user.email, name: user.name }
        );

        res.json({ ok: true, aiAnalysis: aiRes.analysis });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Phân tích AI lại thất bại.' });
      }
    }
  );

  // 5. Confirm & record incoming document officially ("XÁC NHẬN VÀ GHI SỔ") -> generates STT & creates tasks + reminders
  app.post(
    '/api/incoming/confirm',
    requireRole('ADMIN', 'VAN_THU'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const body = req.body || {};
        const maHoSo = sanitizeStr(body.maHoSo, 64);
        const noiDung = sanitizeStr(body.noiDung, 2000);
        const namHoc = sanitizeStr(body.namHoc, 20);
        const clientRequestId = sanitizeStr(body.clientRequestId, 128);

        if (!maHoSo) return res.status(400).json({ ok: false, error: 'Thiếu mã hồ sơ công văn đến.' });
        if (!noiDung) return res.status(400).json({ ok: false, error: 'Nội dung công văn không được để trống.' });

        const ngayBanHanhRaw = sanitizeStr(body.ngayBanHanh, 32);
        if (ngayBanHanhRaw && !toIsoDateOnly(ngayBanHanhRaw)) {
          return res.status(400).json({ ok: false, error: 'Ngày ban hành không đúng định dạng ngày hợp lệ.' });
        }
        const ngayNhanRaw = sanitizeStr(body.ngayNhan, 32);
        if (ngayNhanRaw && !toIsoDateOnly(ngayNhanRaw)) {
          return res.status(400).json({ ok: false, error: 'Ngày nhận không đúng định dạng ngày hợp lệ.' });
        }

        const payload = {
          maHoSo,
          soCv: sanitizeStr(body.soCv, 80),
          kyHieuCv: sanitizeStr(body.kyHieuCv, 100),
          ngayBanHanh: ngayBanHanhRaw ? formatVnDateOnly(ngayBanHanhRaw) : '',
          coQuanBanHanh: sanitizeStr(body.coQuanBanHanh, 240),
          noiDung,
          ngayNhan: ngayNhanRaw ? formatVnDateOnly(ngayNhanRaw) : formatVnDateOnly(getVnTodayIso()),
          nguoiNhan: sanitizeStr(body.nguoiNhan, 160),
          nguoiTrienKhai: sanitizeStr(body.nguoiTrienKhai, 300),
          ghiChu: sanitizeStr(body.ghiChu, 500),
          namHoc: namHoc || undefined,
          allowDuplicateOverride: Boolean(body.allowDuplicateOverride),
          aiAnalysis: body.aiAnalysis || undefined,
          tasks: Array.isArray(body.tasks) ? body.tasks : [],
          clientRequestId: clientRequestId || undefined,
        };

        const result = await withScopeLock(`INCOMING_CONFIRM:${namHoc || 'DEFAULT'}`, () =>
          callAppsScript<any>('confirmIncomingDocument', payload, { email: user.email, name: user.name }, clientRequestId || undefined)
        );

        res.json({
          ...result,
          doc: result.doc ? normalizeIncomingDoc(result.doc) : undefined,
        });
      } catch (err: any) {
        if (err instanceof AppsScriptResponseError && err.payload?.duplicateWarning) {
          return res.status(409).json({
            ok: false,
            duplicateWarning: true,
            duplicateDoc: err.payload.duplicateDoc,
            error: err.message || 'Phát hiện công văn có khả năng trùng.',
          });
        }
        res.status(409).json({ ok: false, error: err?.message || 'Xác nhận ghi sổ công văn đến thất bại.' });
      }
    }
  );

  // 5b. List active staff & units for direct incoming entry selectors (available to incoming roles without exposing admin RBAC)
  app.get(
    '/api/incoming/staff-options',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const [usersRes, catalogsRes] = await Promise.all([
          callAppsScript<{ ok: boolean; users: AppUser[] }>('listUsers', {}, { email: user.email, name: user.name }).catch(
            () => ({ ok: true, users: [] as AppUser[] })
          ),
          callAppsScript<{ ok: boolean; items: DanhMucItem[] }>('listCatalogs', {}, { email: user.email, name: user.name }).catch(
            () => ({ ok: true, items: [] as DanhMucItem[] })
          ),
        ]);

        const roleLabelMap: Record<string, string> = {
          ADMIN: 'Quản trị viên',
          VAN_THU: 'Văn thư',
          LANH_DAO: 'Lãnh đạo / Ban giám hiệu',
          NGUOI_THUC_HIEN: 'Cán bộ / Giáo viên thực hiện',
          NGUOI_DUNG: 'Tra cứu',
        };
        const catalogGroupMap: Record<string, string> = {
          NGUOI_KY: 'Lãnh đạo / Người ký',
          NGUOI_LAP_SO: 'Văn thư / Người lập sổ',
          THU_TRUONG_DON_VI: 'Thủ trưởng đơn vị',
          DON_VI_LUU: 'Tổ chuyên môn / Bộ phận',
        };

        const seen = new Set<string>();
        const options: IncomingStaffOption[] = [];

        for (const u of usersRes.users || []) {
          if (u.trangThai && u.trangThai !== 'HOAT_DONG') continue;
          const name = sanitizeStr(u.hoTen || u.email, 160);
          if (!name) continue;
          const key = normalizeSearchVi(name);
          if (seen.has(key)) continue;
          seen.add(key);
          options.push({
            name,
            roleLabel: roleLabelMap[u.vaiTro] || u.vaiTro,
            source: 'USER',
          });
        }

        for (const c of catalogsRes.items || []) {
          if (c.trangThai !== 'HOAT_DONG') continue;
          if (!catalogGroupMap[c.nhom]) continue;
          const name = sanitizeStr(c.ten, 160);
          if (!name) continue;
          const key = normalizeSearchVi(name);
          if (seen.has(key)) continue;
          seen.add(key);
          options.push({
            name,
            roleLabel: catalogGroupMap[c.nhom],
            source: 'CATALOG',
          });
        }

        options.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
        res.json({ ok: true, items: options });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh sách cán bộ, giáo viên.' });
      }
    }
  );

  // 5c. Direct incoming document entry & register save without requiring file upload
  app.post(
    '/api/incoming/direct',
    requireRole('ADMIN', 'VAN_THU'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const body = req.body || {};
        const requestedAction = sanitizeStr(body.action, 64);
        if (requestedAction && requestedAction !== 'createIncomingDocumentDirect') {
          return res.status(400).json({ ok: false, error: `Action không hợp lệ cho endpoint nhập trực tiếp: ${requestedAction}` });
        }

        const soCv = sanitizeStr(body.soCv ?? body.soCongVan, 80);
        const kyHieuCv = sanitizeStr(body.kyHieuCv ?? body.kyHieuCongVan, 100);
        const ngayBanHanhRaw = sanitizeStr(body.ngayBanHanh, 32);
        const coQuanBanHanh = sanitizeStr(body.coQuanBanHanh, 240);
        const noiDung = sanitizeStr(body.noiDung ?? body.noiDungCongVan, 2000);
        const ngayNhanRaw = sanitizeStr(body.ngayNhan, 32);
        const nguoiNhan = sanitizeStr(body.nguoiNhan, 160);
        const nguoiTrienKhai = sanitizeStr(body.nguoiTrienKhai, 300);
        const ghiChu = sanitizeStr(body.ghiChu, 500);
        const namHoc = sanitizeStr(body.namHoc, 20);
        const clientRequestId = sanitizeStr(body.clientRequestId, 128);

        if (!coQuanBanHanh) {
          return res.status(400).json({ ok: false, error: 'Cơ quan ban hành không được để trống.' });
        }
        if (!noiDung) {
          return res.status(400).json({ ok: false, error: 'Nội dung công văn không được để trống.' });
        }
        if (ngayBanHanhRaw && !toIsoDateOnly(ngayBanHanhRaw)) {
          return res.status(400).json({ ok: false, error: 'Ngày ban hành không đúng định dạng ngày hợp lệ.' });
        }
        if (!ngayNhanRaw || !toIsoDateOnly(ngayNhanRaw)) {
          return res.status(400).json({ ok: false, error: 'Ngày nhận công văn không được để trống và phải đúng định dạng.' });
        }

        const rawTasks = Array.isArray(body.tasks) ? body.tasks : [];
        const sanitizedTasks: Record<string, unknown>[] = [];
        for (const t of rawTasks) {
          if (!t || typeof t !== 'object') continue;
          const tenNhiemVu = sanitizeStr(t.tenNhiemVu, 300);
          const hanHoanThanhRaw = sanitizeStr(t.hanHoanThanh, 32);
          const hanBaoCaoRaw = sanitizeStr(t.hanBaoCao, 32);
          const coYeuCauBaoCao = Boolean(t.coYeuCauBaoCao);

          if (!tenNhiemVu && !coYeuCauBaoCao && !hanHoanThanhRaw && !hanBaoCaoRaw) {
            continue;
          }
          if (hanHoanThanhRaw && !toIsoDateOnly(hanHoanThanhRaw)) {
            return res.status(400).json({ ok: false, error: 'Hạn thực hiện nhiệm vụ không đúng định dạng ngày.' });
          }
          if (hanBaoCaoRaw && !toIsoDateOnly(hanBaoCaoRaw)) {
            return res.status(400).json({ ok: false, error: 'Hạn nộp báo cáo không đúng định dạng ngày.' });
          }

          sanitizedTasks.push({
            tenNhiemVu: tenNhiemVu || 'Nhiệm vụ triển khai công văn đến',
            noiDungYeuCau: sanitizeStr(t.noiDungYeuCau, 2000) || noiDung,
            doiTuongThucHien: sanitizeStr(t.doiTuongThucHien, 240) || nguoiTrienKhai,
            nguoiPhuTrach: sanitizeStr(t.nguoiPhuTrach, 160) || nguoiTrienKhai,
            boPhanPhoiHop: sanitizeStr(t.boPhanPhoiHop, 240),
            capNhanBaoCao: coYeuCauBaoCao ? sanitizeStr(t.capNhanBaoCao, 240) : '',
            hanHoanThanh: hanHoanThanhRaw ? formatVnDateOnly(hanHoanThanhRaw) : '',
            hanBaoCao: coYeuCauBaoCao && hanBaoCaoRaw ? formatVnDateOnly(hanBaoCaoRaw) : '',
            coYeuCauBaoCao,
            ghiChu: sanitizeStr(t.ghiChu, 500),
          });
        }

        const ngayNhanFormatted = formatVnDateOnly(ngayNhanRaw);
        const resolvedSchoolYear =
          namHoc || deriveSchoolYearFromDate(toIsoDateOnly(ngayNhanFormatted) || getVnTodayIso());

        const payload = {
          soCv,
          soCongVan: soCv,
          kyHieuCv,
          ngayBanHanh: ngayBanHanhRaw ? formatVnDateOnly(ngayBanHanhRaw) : '',
          coQuanBanHanh,
          noiDung,
          noiDungCongVan: noiDung,
          ngayNhan: ngayNhanFormatted,
          nguoiNhan,
          nguoiTrienKhai,
          ghiChu,
          namHoc: resolvedSchoolYear,
          driveFileId: '',
          urlFileGoc: '',
          tenFileGoc: '',
          allowDuplicateOverride: Boolean(body.allowDuplicateOverride),
          tasks: sanitizedTasks,
          clientRequestId,
        };

        const result = await withScopeLock(`INCOMING_DIRECT:${resolvedSchoolYear}`, () =>
          callAppsScript<{ ok: boolean; doc: IncomingDocRecord; tasks: IncomingTaskRecord[] }>(
            'createIncomingDocumentDirect',
            payload,
            { email: user.email, name: user.name },
            clientRequestId || undefined
          )
        );

        const cfgRes = await callAppsScript<{ ok: boolean; config: IncomingModuleConfig }>(
          'getIncomingConfig',
          {},
          { email: user.email, name: user.name }
        ).catch(() => ({
          ok: true,
          config: {
            reminderDays: [7, 3, 1],
            defaultSchoolYear: resolvedSchoolYear,
            autoAiAnalyzeOnUpload: true,
            defaultReceiver: 'Văn thư Trường TH&THCS Ba Vì',
          },
        }));
        const reminderDays = cfgRes.config?.reminderDays || [7, 3, 1];
        const todayIso = getVnTodayIso();

        return res.json({
          ok: true,
          doc: result.doc ? normalizeIncomingDoc(result.doc) : undefined,
          tasks: (result.tasks || []).map((t) => enrichTaskWithCountdown(t, reminderDays, todayIso)),
        });
      } catch (err: any) {
        if (err instanceof AppsScriptResponseError && err.payload?.duplicateWarning) {
          return res.status(409).json({
            ok: false,
            duplicateWarning: true,
            duplicateDoc: err.payload.duplicateDoc,
            error: err.message || 'Phát hiện công văn có khả năng trùng.',
          });
        }
        if (
          err instanceof AppsScriptResponseError &&
          String(err.message || '').includes('Action không được hỗ trợ')
        ) {
          return res.status(400).json({
            ok: false,
            code: 'APPS_SCRIPT_OUTDATED',
            action: 'createIncomingDocumentDirect',
            error:
              'Google Apps Script Web App đang chạy phiên bản Code.gs cũ chưa có action "createIncomingDocumentDirect". Vui lòng vào Cài đặt hệ thống -> Sao chép mã Code.gs mới -> dán vào script.google.com và chọn Deploy (Triển khai bản mới).',
          });
        }
        return res.status(400).json({ ok: false, error: err?.message || 'Lưu công văn đến trực tiếp thất bại.' });
      }
    }
  );

  // 5d. Attach supplemental file (CONG_VAN_GOC / BAO_CAO / PHU_LUC) to an existing dossier without duplicating the doc
  app.post(
    '/api/incoming/documents/:maHoSo/attach-file',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const maHoSo = sanitizeStr(req.params.maHoSo, 64);
        const body = req.body || {};
        const fileName = sanitizeStr(body.fileName, 260);
        const base64 = String(body.base64 || '').trim();
        const mimeType = inferMimeTypeFromFileName(fileName, sanitizeStr(body.mimeType, 160));
        const loaiFile =
          body.loaiFile === 'BAO_CAO' || body.loaiFile === 'PHU_LUC' ? body.loaiFile : 'CONG_VAN_GOC';
        const moTa = sanitizeStr(body.moTa, 400);
        const replacePrimary = Boolean(body.replacePrimary);

        if (!maHoSo || !fileName || !base64) {
          return res.status(400).json({ ok: false, error: 'Thiếu mã hồ sơ hoặc tệp đính kèm cần bổ sung.' });
        }
        if (loaiFile === 'CONG_VAN_GOC' && !['ADMIN', 'VAN_THU'].includes(user.role)) {
          return res.status(403).json({
            ok: false,
            error: 'Chỉ Admin hoặc Văn thư mới được bổ sung tệp công văn gốc của hồ sơ.',
          });
        }

        const buf = Buffer.from(base64, 'base64');
        if (buf.length === 0 || buf.length > MAX_RAW_FILE_BYTES) {
          return res.status(400).json({ ok: false, error: 'Tệp đính kèm không hợp lệ hoặc vượt quá 20MB.' });
        }

        const result = await withScopeLock(`INCOMING_ATTACH:${maHoSo}`, () =>
          callAppsScript<{
            ok: boolean;
            doc: IncomingDocRecord;
            fileRecord: IncomingArchiveFileRecord;
          }>(
            'attachIncomingDocumentFile',
            {
              maHoSo,
              fileName,
              mimeType,
              base64,
              loaiFile,
              moTa,
              replacePrimary,
            },
            { email: user.email, name: user.name }
          )
        );

        return res.json({
          ok: true,
          doc: result.doc ? normalizeIncomingDoc(result.doc) : undefined,
          fileRecord: result.fileRecord,
        });
      } catch (err: any) {
        return res.status(400).json({ ok: false, error: err?.message || 'Bổ sung tệp đính kèm thất bại.' });
      }
    }
  );

  // 6. Update an incoming document register entry
  app.put(
    '/api/incoming/documents/:maHoSo',
    requireRole('ADMIN', 'VAN_THU'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const maHoSo = sanitizeStr(req.params.maHoSo, 64);
        const body = req.body || {};

        if (!maHoSo) return res.status(400).json({ ok: false, error: 'Thiếu mã hồ sơ.' });

        if (body.ngayBanHanh !== undefined && sanitizeStr(body.ngayBanHanh, 32) && !toIsoDateOnly(body.ngayBanHanh)) {
          return res.status(400).json({ ok: false, error: 'Ngày ban hành không hợp lệ.' });
        }
        if (body.ngayNhan !== undefined && sanitizeStr(body.ngayNhan, 32) && !toIsoDateOnly(body.ngayNhan)) {
          return res.status(400).json({ ok: false, error: 'Ngày nhận không hợp lệ.' });
        }

        const soCvVal = body.soCv !== undefined ? body.soCv : body.soCongVan;
        const kyHieuVal = body.kyHieuCv !== undefined ? body.kyHieuCv : body.kyHieuCongVan;
        const noiDungVal = body.noiDung !== undefined ? body.noiDung : body.noiDungCongVan;

        const result = await callAppsScript<{ ok: boolean; doc: IncomingDocRecord }>(
          'updateIncomingDocument',
          {
            maHoSo,
            soCv: soCvVal !== undefined ? sanitizeStr(soCvVal, 80) : undefined,
            kyHieuCv: kyHieuVal !== undefined ? sanitizeStr(kyHieuVal, 100) : undefined,
            ngayBanHanh: body.ngayBanHanh !== undefined ? formatVnDateOnly(body.ngayBanHanh) : undefined,
            coQuanBanHanh: body.coQuanBanHanh !== undefined ? sanitizeStr(body.coQuanBanHanh, 240) : undefined,
            noiDung: noiDungVal !== undefined ? sanitizeStr(noiDungVal, 2000) : undefined,
            ngayNhan: body.ngayNhan !== undefined ? formatVnDateOnly(body.ngayNhan) : undefined,
            nguoiNhan: body.nguoiNhan !== undefined ? sanitizeStr(body.nguoiNhan, 160) : undefined,
            nguoiTrienKhai: body.nguoiTrienKhai !== undefined ? sanitizeStr(body.nguoiTrienKhai, 300) : undefined,
            ghiChu: body.ghiChu !== undefined ? sanitizeStr(body.ghiChu, 500) : undefined,
            namHoc: body.namHoc !== undefined ? sanitizeStr(body.namHoc, 20) : undefined,
          },
          { email: user.email, name: user.name }
        );

        res.json({ ok: true, doc: normalizeIncomingDoc(result.doc) });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Cập nhật công văn đến thất bại.' });
      }
    }
  );

  // 7. Cancel incoming document entry
  app.post(
    '/api/incoming/documents/:maHoSo/cancel',
    requireRole('ADMIN', 'VAN_THU'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const maHoSo = sanitizeStr(req.params.maHoSo, 64);
        const lyDo = sanitizeStr(req.body?.lyDo, 500);
        if (!maHoSo) return res.status(400).json({ ok: false, error: 'Thiếu mã hồ sơ.' });
        if (!lyDo) return res.status(400).json({ ok: false, error: 'Vui lòng nhập lý do hủy hồ sơ công văn đến.' });

        const result = await callAppsScript(
          'cancelIncomingDocument',
          { maHoSo, lyDo },
          { email: user.email, name: user.name }
        );
        res.json(result);
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Hủy hồ sơ công văn đến thất bại.' });
      }
    }
  );

  // 8. List tasks with real-time VN deadline countdown & filtering
  app.get(
    '/api/incoming/tasks',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const namHoc = sanitizeStr(req.query.namHoc, 20);
        const trangThai = sanitizeStr(req.query.trangThai, 40);
        const alertLevel = sanitizeStr(req.query.alertLevel, 32);
        const coYeuCauBaoCao = sanitizeStr(req.query.coYeuCauBaoCao, 16);
        const nguoiPhuTrach = sanitizeStr(req.query.nguoiPhuTrach, 160);
        const capNhanBaoCao = sanitizeStr(req.query.capNhanBaoCao, 160);
        const coQuanBanHanh = sanitizeStr(req.query.coQuanBanHanh, 160);
        const q = sanitizeStr(req.query.q, 200);
        const sortBy = sanitizeStr(req.query.sort, 32) || 'deadline';

        const [tasksRes, cfgRes] = await Promise.all([
          callAppsScript<{ ok: boolean; items: IncomingTaskRecord[] }>(
            'listIncomingTasks',
            { namHoc: namHoc || undefined },
            { email: user.email, name: user.name }
          ),
          callAppsScript<{ ok: boolean; config: IncomingModuleConfig }>(
            'getIncomingConfig',
            {},
            { email: user.email, name: user.name }
          ).catch(() => ({
            ok: true,
            config: {
              reminderDays: [7, 3, 1],
              defaultSchoolYear: deriveSchoolYearFromDate(getVnTodayIso()),
              autoAiAnalyzeOnUpload: true,
              defaultReceiver: 'Văn thư Trường TH&THCS Ba Vì',
            },
          })),
        ]);

        const reminderDays = cfgRes.config?.reminderDays || [7, 3, 1];
        const todayIso = getVnTodayIso();

        let items = (tasksRes.items || []).map((t) => enrichTaskWithCountdown(t, reminderDays, todayIso));

        if (trangThai) {
          items = items.filter((t) => t.trangThai === trangThai);
        }
        if (alertLevel) {
          items = items.filter((t) => t.alertLevel === alertLevel);
        }
        if (coYeuCauBaoCao === 'true') {
          items = items.filter((t) => t.coYeuCauBaoCao);
        } else if (coYeuCauBaoCao === 'false') {
          items = items.filter((t) => !t.coYeuCauBaoCao);
        }
        if (nguoiPhuTrach) {
          const norm = normalizeSearchVi(nguoiPhuTrach);
          items = items.filter((t) =>
            normalizeSearchVi([t.nguoiPhuTrach, t.doiTuongThucHien, t.boPhanPhoiHop].join(' ')).includes(norm)
          );
        }
        if (capNhanBaoCao) {
          const norm = normalizeSearchVi(capNhanBaoCao);
          items = items.filter((t) => normalizeSearchVi(t.capNhanBaoCao).includes(norm));
        }
        if (coQuanBanHanh) {
          const norm = normalizeSearchVi(coQuanBanHanh);
          items = items.filter((t) => normalizeSearchVi(t.coQuanBanHanh || '').includes(norm));
        }
        if (q) {
          const norm = normalizeSearchVi(q);
          items = items.filter((t) =>
            normalizeSearchVi(
              [
                t.maNhiemVu,
                t.maHoSo,
                t.soCv,
                t.coQuanBanHanh,
                t.tenCongVan,
                t.tenNhiemVu,
                t.noiDungYeuCau,
                t.doiTuongThucHien,
                t.nguoiPhuTrach,
                t.boPhanPhoiHop,
                t.capNhanBaoCao,
                t.ghiChu,
              ].join(' ')
            ).includes(norm)
          );
        }

        if (sortBy === 'deadline') {
          items = [...items].sort((a, b) => {
            const aDone = a.alertLevel === 'HOAN_THANH' ? 1 : 0;
            const bDone = b.alertLevel === 'HOAN_THANH' ? 1 : 0;
            if (aDone !== bDone) return aDone - bDone;
            const da = a.daysRemaining === null || a.daysRemaining === undefined ? 99999 : a.daysRemaining;
            const db = b.daysRemaining === null || b.daysRemaining === undefined ? 99999 : b.daysRemaining;
            return da - db;
          });
        }

        res.json({ ok: true, items, reminderDays });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh sách nhiệm vụ công văn đến.' });
      }
    }
  );

  // 9. Update incoming task / deadline / assignee / status
  app.put(
    '/api/incoming/tasks/:maNhiemVu',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const maNhiemVu = sanitizeStr(req.params.maNhiemVu, 64);
        const body = req.body || {};
        if (!maNhiemVu) return res.status(400).json({ ok: false, error: 'Thiếu mã nhiệm vụ.' });

        if (body.hanHoanThanh && !toIsoDateOnly(body.hanHoanThanh)) {
          return res.status(400).json({ ok: false, error: 'Hạn hoàn thành không đúng định dạng ngày.' });
        }
        if (body.hanBaoCao && !toIsoDateOnly(body.hanBaoCao)) {
          return res.status(400).json({ ok: false, error: 'Hạn báo cáo không đúng định dạng ngày.' });
        }

        const result = await callAppsScript<{ ok: boolean; task: IncomingTaskRecord }>(
          'updateIncomingTask',
          {
            maNhiemVu,
            tenNhiemVu: body.tenNhiemVu !== undefined ? sanitizeStr(body.tenNhiemVu, 300) : undefined,
            noiDungYeuCau: body.noiDungYeuCau !== undefined ? sanitizeStr(body.noiDungYeuCau, 2000) : undefined,
            doiTuongThucHien: body.doiTuongThucHien !== undefined ? sanitizeStr(body.doiTuongThucHien, 240) : undefined,
            nguoiPhuTrach: body.nguoiPhuTrach !== undefined ? sanitizeStr(body.nguoiPhuTrach, 160) : undefined,
            boPhanPhoiHop: body.boPhanPhoiHop !== undefined ? sanitizeStr(body.boPhanPhoiHop, 240) : undefined,
            capNhanBaoCao: body.capNhanBaoCao !== undefined ? sanitizeStr(body.capNhanBaoCao, 240) : undefined,
            hanHoanThanh: body.hanHoanThanh !== undefined ? formatVnDateOnly(body.hanHoanThanh) : undefined,
            hanBaoCao: body.hanBaoCao !== undefined ? formatVnDateOnly(body.hanBaoCao) : undefined,
            coYeuCauBaoCao: body.coYeuCauBaoCao !== undefined ? Boolean(body.coYeuCauBaoCao) : undefined,
            trangThai: body.trangThai !== undefined ? sanitizeStr(body.trangThai, 40) : undefined,
            ghiChu: body.ghiChu !== undefined ? sanitizeStr(body.ghiChu, 500) : undefined,
          },
          { email: user.email, name: user.name }
        );

        res.json({ ok: true, task: enrichTaskWithCountdown(result.task) });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Cập nhật nhiệm vụ thất bại.' });
      }
    }
  );

  // 10. Upload report or supporting attachment for an incoming document / task to Google Drive
  app.post(
    '/api/incoming/tasks/upload-report',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const body = req.body || {};
        const maHoSo = sanitizeStr(body.maHoSo, 64);
        const maNhiemVu = sanitizeStr(body.maNhiemVu, 64);
        const fileName = sanitizeStr(body.fileName, 260);
        const base64 = String(body.base64 || '').trim();
        const mimeType = inferMimeTypeFromFileName(fileName, sanitizeStr(body.mimeType, 160));
        const loaiFile = body.loaiFile === 'PHU_LUC' ? 'PHU_LUC' : 'BAO_CAO';
        const moTa = sanitizeStr(body.moTa, 400);
        const markSubmitted = Boolean(body.markSubmitted);

        if (!maHoSo || !fileName || !base64) {
          return res.status(400).json({ ok: false, error: 'Thiếu mã hồ sơ hoặc file báo cáo tải lên.' });
        }
        const buf = Buffer.from(base64, 'base64');
        if (buf.length === 0 || buf.length > MAX_RAW_FILE_BYTES) {
          return res.status(400).json({ ok: false, error: 'File báo cáo không hợp lệ hoặc vượt quá 20MB.' });
        }

        const result = await withScopeLock(`INCOMING_REPORT:${maHoSo}`, () =>
          callAppsScript(
            'uploadTaskReportFile',
            {
              maHoSo,
              maNhiemVu,
              fileName,
              mimeType,
              base64,
              loaiFile,
              moTa,
              markSubmitted,
            },
            { email: user.email, name: user.name }
          )
        );
        res.json(result);
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Tải file báo cáo lên Google Drive thất bại.' });
      }
    }
  );

  // 11. Archive files view ("Kho lưu trữ công văn")
  app.get(
    '/api/incoming/archive',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const namHoc = sanitizeStr(req.query.namHoc, 20);
        const loaiFile = sanitizeStr(req.query.loaiFile, 24);
        const maHoSo = sanitizeStr(req.query.maHoSo, 64);
        const q = sanitizeStr(req.query.q, 200);

        const raw = await callAppsScript<{
          ok: boolean;
          items: (IncomingArchiveFileRecord & { soCv?: string; noiDung?: string; namHoc?: string })[];
        }>(
          'listArchiveFiles',
          {
            namHoc: namHoc || undefined,
            loaiFile: loaiFile || undefined,
            maHoSo: maHoSo || undefined,
          },
          { email: user.email, name: user.name }
        );

        let items = raw.items || [];
        if (q) {
          const norm = normalizeSearchVi(q);
          items = items.filter((f) =>
            normalizeSearchVi(
              [f.tenFile, f.maHoSo, f.maFile, f.soCv, f.noiDung, f.moTa, f.thuMucDrive, f.nguoiTaiLen].join(' ')
            ).includes(norm)
          );
        }

        res.json({ ok: true, items });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Không tải được kho lưu trữ công văn.' });
      }
    }
  );

  // 12. Reminders log
  app.get(
    '/api/incoming/reminders',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const maHoSo = sanitizeStr(req.query.maHoSo, 64);
        const maNhiemVu = sanitizeStr(req.query.maNhiemVu, 64);
        const result = await callAppsScript<{ ok: boolean; items: IncomingReminderRecord[] }>(
          'listReminders',
          { maHoSo: maHoSo || undefined, maNhiemVu: maNhiemVu || undefined },
          { email: user.email, name: user.name }
        );
        res.json(result);
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Không tải được nhật ký nhắc hạn.' });
      }
    }
  );

  app.post(
    '/api/incoming/reminders/ack',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const body = req.body || {};
        const maNhiemVu = sanitizeStr(body.maNhiemVu, 64);
        if (!maNhiemVu) return res.status(400).json({ ok: false, error: 'Thiếu mã nhiệm vụ.' });

        const result = await callAppsScript(
          'recordReminderSent',
          {
            maNhiemVu,
            maHoSo: sanitizeStr(body.maHoSo, 64),
            hanBaoCao: sanitizeStr(body.hanBaoCao, 32),
            mocNhac: sanitizeStr(body.mocNhac, 40) || 'NHAC_TRUC_TIEP',
            ghiChu: sanitizeStr(body.ghiChu, 300),
          },
          { email: user.email, name: user.name }
        );
        res.json(result);
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Ghi nhận nhắc hạn thất bại.' });
      }
    }
  );

  // 13. Statistics dashboard for incoming documents & deadlines ("Báo cáo thống kê")
  app.get(
    '/api/incoming/stats',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const cfgRes = await callAppsScript<{ ok: boolean; config: IncomingModuleConfig }>(
          'getIncomingConfig',
          {},
          { email: user.email, name: user.name }
        ).catch(() => ({
          ok: true,
          config: {
            reminderDays: [7, 3, 1],
            defaultSchoolYear: deriveSchoolYearFromDate(getVnTodayIso()),
            autoAiAnalyzeOnUpload: true,
            defaultReceiver: 'Văn thư Trường TH&THCS Ba Vì',
          },
        }));

        const schoolYear = sanitizeStr(req.query.namHoc, 20) || cfgRes.config.defaultSchoolYear;

        const [docsRes, tasksRes] = await Promise.all([
          callAppsScript<{ ok: boolean; items: IncomingDocRecord[] }>(
            'listIncomingDocuments',
            { namHoc: schoolYear || undefined },
            { email: user.email, name: user.name }
          ),
          callAppsScript<{ ok: boolean; items: IncomingTaskRecord[] }>(
            'listIncomingTasks',
            { namHoc: schoolYear || undefined },
            { email: user.email, name: user.name }
          ),
        ]);

        const stats = computeIncomingStats({
          docs: (docsRes.items || []).map(normalizeIncomingDoc),
          tasks: tasksRes.items || [],
          schoolYear,
          reminderDays: cfgRes.config.reminderDays,
        });

        res.json({ ok: true, stats });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Không tải được thống kê công văn đến.' });
      }
    }
  );

  // 14. Module settings ("Cài đặt phân hệ")
  app.get(
    '/api/incoming/config',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const result = await callAppsScript<{ ok: boolean; config: IncomingModuleConfig }>(
          'getIncomingConfig',
          {},
          { email: user.email, name: user.name }
        );
        res.json({
          ok: true,
          config: result.config,
          geminiConfigured: hasGeminiApiKey(),
        });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Không tải được cấu hình phân hệ công văn đến.' });
      }
    }
  );

  app.put(
    '/api/incoming/config',
    requireRole('ADMIN'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const body = req.body || {};
        const reminderDays = Array.isArray(body.reminderDays)
          ? body.reminderDays
              .map((d: unknown) => Math.trunc(Number(d)))
              .filter((d: number) => Number.isFinite(d) && d >= 0 && d <= 60)
          : [7, 3, 1];
        if (reminderDays.length === 0) {
          return res.status(400).json({ ok: false, error: 'Phải có ít nhất một mốc ngày nhắc trước hạn (0-60 ngày).' });
        }

        const defaultSchoolYear = sanitizeStr(body.defaultSchoolYear, 20);
        if (!/^\d{4}-\d{4}$/.test(defaultSchoolYear)) {
          return res.status(400).json({ ok: false, error: 'Năm học mặc định phải theo định dạng YYYY-YYYY (ví dụ 2026-2027).' });
        }

        const result = await callAppsScript<{ ok: boolean; config: IncomingModuleConfig }>(
          'saveIncomingConfig',
          {
            reminderDays,
            defaultSchoolYear,
            autoAiAnalyzeOnUpload: body.autoAiAnalyzeOnUpload !== false,
            defaultReceiver: sanitizeStr(body.defaultReceiver, 160) || 'Văn thư Trường TH&THCS Ba Vì',
          },
          { email: user.email, name: user.name }
        );

        res.json({ ok: true, config: result.config, geminiConfigured: hasGeminiApiKey() });
      } catch (err: any) {
        res.status(400).json({ ok: false, error: err?.message || 'Lưu cấu hình phân hệ thất bại.' });
      }
    }
  );

  // 15. Export 9-column SỔ THEO DÕI CÔNG VĂN GỬI ĐẾN to Excel & PDF
  app.post(
    '/api/incoming/export/excel',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const schoolYear = sanitizeStr(req.body?.namHoc, 20) || deriveSchoolYearFromDate(getVnTodayIso());
        const saveToDrive = Boolean(req.body?.saveToDrive);

        const [docsRes, cfgRes] = await Promise.all([
          callAppsScript<{ ok: boolean; items: IncomingDocRecord[] }>(
            'listIncomingDocuments',
            { namHoc: schoolYear, trangThai: 'DA_GHI_SO' },
            { email: user.email, name: user.name }
          ),
          callAppsScript<{ ok: boolean; config: SystemConfig }>('getConfig', {}, { email: user.email, name: user.name }),
        ]);

        const docs = (docsRes.items || [])
          .map(normalizeIncomingDoc)
          .sort((a, b) => (a.stt || 999999) - (b.stt || 999999));

        const excelBuffer = buildIncomingExcelBuffer({
          tenTruong: cfgRes.config?.tenTruong || 'TRƯỜNG TH&THCS BA VÌ',
          schoolYear,
          documents: docs,
        });

        const safeFileName = `SO_CONG_VAN_DEN_NAM_HOC_${schoolYear}.xlsx`;

        if (saveToDrive) {
          if (!['ADMIN', 'VAN_THU'].includes(user.role)) {
            return res.status(403).json({ ok: false, error: 'Chỉ Admin hoặc Văn thư mới được lưu Excel lên Google Drive.' });
          }
          const uploadRes = await callAppsScript(
            'uploadDriveFile',
            {
              fileName: safeFileName,
              mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              targetFolderKey: 'EXCEL_XUAT_DU_LIEU',
              base64Data: excelBuffer.toString('base64'),
              logAction: 'XUAT_EXCEL_CVD_DRIVE',
            },
            { email: user.email, name: user.name }
          );
          return res.json(uploadRes);
        }

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
        return res.send(excelBuffer);
      } catch (err: any) {
        return res.status(400).json({ ok: false, error: err?.message || 'Xuất Excel sổ công văn đến thất bại.' });
      }
    }
  );

  app.post(
    '/api/incoming/export/pdf',
    requireRole('ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.authUser!;
        const schoolYear = sanitizeStr(req.body?.namHoc, 20) || deriveSchoolYearFromDate(getVnTodayIso());
        const saveToDrive = Boolean(req.body?.saveToDrive);

        const [docsRes, cfgRes] = await Promise.all([
          callAppsScript<{ ok: boolean; items: IncomingDocRecord[] }>(
            'listIncomingDocuments',
            { namHoc: schoolYear, trangThai: 'DA_GHI_SO' },
            { email: user.email, name: user.name }
          ),
          callAppsScript<{ ok: boolean; config: SystemConfig }>('getConfig', {}, { email: user.email, name: user.name }),
        ]);

        const docs = (docsRes.items || [])
          .map(normalizeIncomingDoc)
          .sort((a, b) => (a.stt || 999999) - (b.stt || 999999));

        const cfg = cfgRes.config;
        const pdfBuffer = await generateIncomingPdfBuffer({
          coQuanChuQuan: cfg?.coQuanChuQuan || 'UBND XÃ BA VÌ',
          tenTruong: cfg?.tenTruong || 'TRƯỜNG TH&THCS BA VÌ',
          schoolYear,
          nguoiLapSo: cfg?.nguoiLapSo || '',
          thuTruongDonVi: cfg?.thuTruongDonVi || '',
          documents: docs,
        });

        const safeFileName = `SO_CONG_VAN_DEN_NAM_HOC_${schoolYear}.pdf`;

        if (saveToDrive) {
          if (!['ADMIN', 'VAN_THU'].includes(user.role)) {
            return res.status(403).json({ ok: false, error: 'Chỉ Admin hoặc Văn thư mới được lưu PDF lên Google Drive.' });
          }
          const uploadRes = await callAppsScript(
            'uploadDriveFile',
            {
              fileName: safeFileName,
              mimeType: 'application/pdf',
              targetFolderKey: 'PDF_SO_THEO_DOI',
              base64Data: pdfBuffer.toString('base64'),
              logAction: 'XUAT_PDF_CVD_DRIVE',
            },
            { email: user.email, name: user.name }
          );
          return res.json(uploadRes);
        }

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
        return res.send(pdfBuffer);
      } catch (err: any) {
        return res.status(400).json({ ok: false, error: err?.message || 'Xuất PDF sổ công văn đến thất bại.' });
      }
    }
  );
}
