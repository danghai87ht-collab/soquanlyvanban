import express, { Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as XLSX from 'xlsx';
import {
  callAppsScript,
  extractGoogleResourceId,
  getRuntimeConfigPublic,
  isAppsScriptConfigured,
  resetPersistedRuntimeConfig,
  updateRuntimeConfig,
  validateAppsScriptUrl,
} from './appsScriptClient.ts';
import {
  AuthenticatedRequest,
  getBootstrapAdminEmail,
  loadFirebaseProjectId,
  requireRole,
  verifyRequestAuth,
} from './auth.ts';
import { buildExcelRegisterBuffer, parseUploadedExcelBuffer } from './excelService.ts';
import { generateRegisterPdfBuffer, hasBundledNotoFonts } from './pdfGenerator.ts';
import { formatVnDateOnly } from './dateFormat.ts';
import { toIsoDateOnly } from './numberPoolEngine.ts';
import { registerIncomingRoutes } from './incomingRoutes.ts';
import type {
  AutoReserveConfig,
  CapSoRecord,
  DanhMucItem,
  DashboardStats,
  KhoSoRecord,
  LichSuGiuSoRecord,
  MatchingHeldResult,
  NhatKyItem,
  ReservePreviewResult,
  SaoLuuItem,
  SystemConfig,
  SystemDiagnostics,
  SystemStatus,
  VanBanRecord,
} from '../src/types.ts';

const scopeMutexQueues = new Map<string, Promise<unknown>>();

export async function withScopeLock<T>(scopeKey: string, task: () => Promise<T>): Promise<T> {
  const prev = scopeMutexQueues.get(scopeKey) || Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => next);
  scopeMutexQueues.set(scopeKey, chained);

  await prev;
  try {
    return await task();
  } finally {
    release();
    if (scopeMutexQueues.get(scopeKey) === chained) {
      scopeMutexQueues.delete(scopeKey);
    }
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveProjectFile(...segments: string[]): string | null {
  const candidates = [
    path.resolve(process.cwd(), ...segments),
    path.resolve(__dirname, '..', ...segments),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function normalizeDocumentDates(doc: VanBanRecord): VanBanRecord {
  return {
    ...doc,
    ngayVb: formatVnDateOnly(doc.ngayVb),
    ngayChuyen: formatVnDateOnly(doc.ngayChuyen),
  };
}

function sanitizeString(val: unknown, maxLen = 1000): string {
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

function parseDocDateForSort(dateStr: string): number {
  const s = String(dateStr || '').trim();
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
  }
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])).getTime();
  }
  return 0;
}

function sortDocumentsOfficial(docs: VanBanRecord[]): VanBanRecord[] {
  return [...docs].sort((a, b) => {
    const tA = parseDocDateForSort(a.ngayVb);
    const tB = parseDocDateForSort(b.ngayVb);
    if (tA !== tB) return tA - tB;
    const nA = parseInt(String(a.soVb).replace(/\D/g, ''), 10) || 0;
    const nB = parseInt(String(b.soVb).replace(/\D/g, ''), 10) || 0;
    return nA - nB;
  });
}

async function getSystemStatusObject(actorEmail = 'system@local', actorName = 'Hệ thống'): Promise<SystemStatus> {
  const pub = getRuntimeConfigPublic();
  const checkedAt = new Date().toISOString();

  if (!isAppsScriptConfigured()) {
    return {
      connected: false,
      configured: false,
      initialized: false,
      spreadsheetId: pub.spreadsheetId,
      spreadsheetUrl: '',
      driveFolderId: pub.driveFolderId,
      driveFolderUrl: '',
      subfolders: {},
      message: 'Chưa cấu hình APPS_SCRIPT_URL hoặc APPS_SCRIPT_SECRET. Vui lòng vào Cài đặt hệ thống để thiết lập và kiểm tra kết nối 1 lần.',
      checkedAt,
      persistedConfigActive: pub.persistedConfigActive,
      lastConnectedAt: pub.lastConnectedAt,
    };
  }

  try {
    const ping = await callAppsScript<{
      ok: boolean;
      initialized: boolean;
      spreadsheetId: string;
      spreadsheetUrl: string;
      driveFolderId: string;
      driveFolderUrl: string;
      subfolders: Record<string, string>;
    }>(
      'ping',
      {
        spreadsheetId: pub.spreadsheetId || undefined,
        driveFolderId: pub.driveFolderId || undefined,
      },
      { email: actorEmail, name: actorName }
    );

    if (ping.spreadsheetId || ping.driveFolderId || ping.initialized) {
      updateRuntimeConfig({
        spreadsheetId: ping.spreadsheetId || undefined,
        driveFolderId: ping.driveFolderId || undefined,
        lastConnectedAt: ping.initialized ? checkedAt : undefined,
      });
    }

    const updatedPub = getRuntimeConfigPublic();
    return {
      connected: true,
      configured: true,
      initialized: Boolean(ping.initialized),
      spreadsheetId: ping.spreadsheetId || updatedPub.spreadsheetId || '',
      spreadsheetUrl: ping.spreadsheetUrl || '',
      driveFolderId: ping.driveFolderId || updatedPub.driveFolderId || '',
      driveFolderUrl: ping.driveFolderUrl || '',
      subfolders: ping.subfolders || {},
      message: ping.initialized
        ? 'Đã tự động kết nối Google Apps Script, Google Sheets và Google Drive.'
        : 'Đã kết nối Google Apps Script, nhưng chưa khởi tạo thư mục Google Drive và file CSDL Google Sheets.',
      checkedAt,
      persistedConfigActive: updatedPub.persistedConfigActive,
      lastConnectedAt: updatedPub.lastConnectedAt || (ping.initialized ? checkedAt : ''),
    };
  } catch (err: any) {
    return {
      connected: false,
      configured: true,
      initialized: false,
      spreadsheetId: pub.spreadsheetId,
      spreadsheetUrl: '',
      driveFolderId: pub.driveFolderId,
      driveFolderUrl: '',
      subfolders: {},
      message: err?.message || 'Không thể tự động kết nối tới Google Apps Script.',
      checkedAt,
      persistedConfigActive: pub.persistedConfigActive,
      lastConnectedAt: pub.lastConnectedAt,
    };
  }
}

export function createApiApp() {
  const app = express();

  app.use(express.json({ limit: '30mb' }));
  app.use((req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  // Public minimal health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'so-theo-doi-van-ban-ba-vi', timestamp: new Date().toISOString() });
  });

  // All /api/* routes run under default ADMIN session context
  app.use('/api', verifyRequestAuth);

  // Current active admin session + real connection status (never exposes secrets)
  app.get('/api/auth/me', async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const status = await getSystemStatusObject(user.email, user.name);

    res.json({
      ok: true,
      user,
      systemStatus: status,
      bootstrapAdminEmail: getBootstrapAdminEmail(),
    });
  });

  app.get('/api/system/status', async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const status = await getSystemStatusObject(user.email, user.name);
    res.json({ ok: true, status });
  });

  // Real end-to-end backend diagnostic check (ADMIN only, never returns secrets/tokens)
  app.post('/api/system/diagnose', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const startedAt = Date.now();
    const user = req.authUser!;
    const now = new Date();
    const checkedAt = now.toISOString();
    const checkedAtVn = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now);

    const runtime = getRuntimeConfigPublic();

    // 1. Direct Admin Access & Firebase config status
    let firebaseProjectId = '';
    let firebaseConfigValid = false;
    try {
      firebaseProjectId = loadFirebaseProjectId();
      firebaseConfigValid = Boolean(firebaseProjectId && firebaseProjectId !== 'remixed-project-id');
    } catch {
      firebaseConfigValid = false;
    }

    const firebaseDiag: SystemDiagnostics['firebase'] = {
      ok: true,
      label: 'Chế độ truy cập Quản trị (Không cần đăng nhập)',
      detail: firebaseConfigValid
        ? `Đang chạy trực tiếp với quyền ${user.role} (${user.email}) · Firebase Project ${firebaseProjectId}.`
        : `Đang chạy trực tiếp với quyền ${user.role} (${user.email}).`,
      projectId: firebaseProjectId,
      tokenVerified: true,
      verifiedEmail: user.email,
    };

    // 2. PDF Noto Serif font availability
    const hasPdfFonts = hasBundledNotoFonts();
    const pdfDiag: SystemDiagnostics['pdfExport'] = {
      ok: true,
      label: 'Module xuất PDF Tiếng Việt (A4 ngang)',
      detail: hasPdfFonts
        ? 'Sẵn sàng (Font Unicode Noto Serif nhúng sẵn + PDFKit A4 ngang).'
        : 'Sẵn sàng với font chuẩn PDFKit (không tìm thấy file font Noto Serif nhúng sẵn).',
      actionHint: hasPdfFonts
        ? undefined
        : 'Kiểm tra thư mục server/fonts/ có đủ NotoSerif-Regular.ttf và NotoSerif-Bold.ttf.',
    };

    // 3. Environment variables presence (boolean only - never leak values of secrets/tokens)
    const envVars: SystemDiagnostics['envVars'] = {
      APPS_SCRIPT_URL: runtime.hasAppsScriptUrl,
      APPS_SCRIPT_SECRET: runtime.hasAppsScriptSecret,
      BOOTSTRAP_ADMIN_EMAIL: Boolean(process.env.BOOTSTRAP_ADMIN_EMAIL || getBootstrapAdminEmail()),
      GOOGLE_SPREADSHEET_ID: Boolean(runtime.spreadsheetId),
      GOOGLE_DRIVE_FOLDER_ID: Boolean(runtime.driveFolderId),
    };

    const urlValidation = runtime.appsScriptUrl
      ? validateAppsScriptUrl(runtime.appsScriptUrl)
      : { valid: false, reason: 'Chưa nhập Apps Script Web App URL.' };

    // If Apps Script URL or Secret is missing/invalid, return real negative diagnostic immediately
    if (!runtime.hasAppsScriptUrl || !urlValidation.valid || !runtime.hasAppsScriptSecret) {
      const missingParts: string[] = [];
      if (!runtime.hasAppsScriptUrl) missingParts.push('APPS_SCRIPT_URL');
      else if (!urlValidation.valid) missingParts.push(`APPS_SCRIPT_URL không hợp lệ (${urlValidation.reason})`);
      if (!runtime.hasAppsScriptSecret) missingParts.push('APPS_SCRIPT_SECRET');

      const diagnostics: SystemDiagnostics = {
        overallOk: false,
        checkedAt,
        checkedAtVn,
        latencyMs: Date.now() - startedAt,
        firebase: firebaseDiag,
        appsScript: {
          ok: false,
          label: 'Google Apps Script Web App & Secret',
          detail: `Chưa sẵn sàng: thiếu hoặc sai ${missingParts.join(', ')}.`,
          actionHint:
            'Triển khai apps-script/Code.gs thành Web App (Execute as: Me, Who has access: Anyone), cấu hình APPS_SCRIPT_SECRET trong Script Properties và khai báo biến môi trường trên máy chủ (hoặc Vercel Environment Variables).',
          urlConfigured: runtime.hasAppsScriptUrl,
          urlValid: urlValidation.valid,
          secretConfigured: runtime.hasAppsScriptSecret,
          reachable: false,
        },
        googleSheets: {
          ok: false,
          label: 'Cơ sở dữ liệu Google Sheets',
          detail: 'Chưa thể kiểm tra vì Google Apps Script chưa được kết nối.',
          actionHint: 'Kết nối Apps Script trước, sau đó nhấn Khởi tạo Drive & Sheets.',
          spreadsheetId: runtime.spreadsheetId,
          spreadsheetUrl: '',
          sheetsFound: [],
          missingSheets: [
            'VAN_BAN',
            'CAP_SO',
            'KHO_SO',
            'LICH_SU_GIU_SO',
            'DANH_MUC',
            'NGUOI_DUNG',
            'NHAT_KY',
            'CAU_HINH',
            'SAO_LUU',
            'CONG_VAN_DEN',
            'PHAN_TICH_CONG_VAN',
            'NHIEM_VU_BAO_CAO',
            'FILE_LUU_TRU',
            'NHAC_HAN',
          ],
          vanBanRows: 0,
          capSoRows: 0,
          nguoiDungRows: 0,
        },
        googleDrive: {
          ok: false,
          label: 'Lưu trữ Google Drive',
          detail: 'Chưa thể kiểm tra vì Google Apps Script chưa được kết nối.',
          actionHint: 'Kết nối Apps Script trước, sau đó nhấn Khởi tạo Drive & Sheets.',
          driveFolderId: runtime.driveFolderId,
          driveFolderUrl: '',
          subfoldersFound: [],
          missingSubfolders: ['DATABASE', 'PDF_SO_THEO_DOI', 'EXCEL_XUAT_DU_LIEU', 'SAO_LUU', 'FILE_DINH_KEM'],
        },
        numbering: {
          ok: false,
          label: 'Bộ cấp số chống trùng (LockService)',
          detail: 'Chưa thể kiểm tra vì Google Apps Script chưa được kết nối.',
          actionHint: 'Hoàn tất kết nối Apps Script và khởi tạo sheet CAP_SO.',
          lockServiceOk: false,
          sampleNextNumber: '',
        },
        pdfExport: pdfDiag,
        envVars,
      };
      return res.json({ ok: true, diagnostics });
    }

    // 4. Perform real HTTP POST to Google Apps Script 'diagnose' (with safe probe fallback for earlier Code.gs deployments)
    try {
      let remote: {
        ok: boolean;
        appsScriptVersion?: string;
        legacyProbe?: boolean;
        capabilities?: {
          incomingModule?: boolean;
          incomingDirect?: boolean;
          incomingAttachFile?: boolean;
        };
        googleSheets: {
          ok: boolean;
          spreadsheetId: string;
          spreadsheetUrl: string;
          sheetsFound: string[];
          missingSheets: string[];
          vanBanRows: number;
          capSoRows: number;
          nguoiDungRows: number;
          error?: string;
        };
        googleDrive: {
          ok: boolean;
          driveFolderId: string;
          driveFolderUrl: string;
          subfoldersFound: string[];
          missingSubfolders: string[];
          error?: string;
        };
        numbering: {
          ok: boolean;
          lockServiceOk: boolean;
          sampleNextNumber: string;
          error?: string;
        };
      };

      try {
        remote = await callAppsScript(
          'diagnose',
          {
            spreadsheetId: runtime.spreadsheetId || undefined,
            driveFolderId: runtime.driveFolderId || undefined,
          },
          { email: user.email, name: user.name }
        );
      } catch (diagErr: any) {
        const msg = String(diagErr?.message || '');
        if (!msg.includes('Action không được hỗ trợ')) {
          throw diagErr;
        }

        // Fallback real checks using standard Code.gs actions (ping, listDocuments, listUsers, suggestNumber)
        const expectedSubfolders = ['DATABASE', 'PDF_SO_THEO_DOI', 'EXCEL_XUAT_DU_LIEU', 'SAO_LUU', 'FILE_DINH_KEM'];
        const ping = await callAppsScript<{
          ok: boolean;
          initialized: boolean;
          spreadsheetId: string;
          spreadsheetUrl: string;
          driveFolderId: string;
          driveFolderUrl: string;
          subfolders: Record<string, string>;
        }>(
          'ping',
          {
            spreadsheetId: runtime.spreadsheetId || undefined,
            driveFolderId: runtime.driveFolderId || undefined,
          },
          { email: user.email, name: user.name }
        );

        let docsCount = 0;
        let usersCount = 0;
        let sheetsReadOk = false;
        let sheetsErr = '';
        try {
          const [docsRes, usersRes] = await Promise.all([
            callAppsScript<{ ok: boolean; documents: unknown[] }>('listDocuments', {}, { email: user.email, name: user.name }),
            callAppsScript<{ ok: boolean; users: unknown[] }>('listUsers', {}, { email: user.email, name: user.name }),
          ]);
          docsCount = (docsRes.documents || []).length;
          usersCount = (usersRes.users || []).length;
          sheetsReadOk = true;
        } catch (e: any) {
          sheetsErr = e?.message || 'Không đọc được dữ liệu Google Sheets.';
        }

        let sampleNextNumber = '';
        let numberingOk = false;
        let numberingErr = '';
        try {
          const curYear = new Date().getFullYear();
          const sug = await callAppsScript<{ ok: boolean; suggestedNumber?: string }>(
            'suggestNumber',
            { loaiSo: 'VB_NHA_TRUONG', namBanHanh: curYear },
            { email: user.email, name: user.name }
          );
          sampleNextNumber = `${sug.suggestedNumber || '01'} (Sổ nhà trường ${curYear})`;
          numberingOk = true;
        } catch (e: any) {
          numberingErr = e?.message || 'Bộ cấp số chưa sẵn sàng.';
        }

        const foundSubs = expectedSubfolders.filter((name) => Boolean(ping.subfolders && ping.subfolders[name]));
        const missingSubs = expectedSubfolders.filter((name) => !foundSubs.includes(name));

        remote = {
          ok: true,
          appsScriptVersion: '1.x (tương thích)',
          legacyProbe: true,
          googleSheets: {
            ok: Boolean(ping.initialized && sheetsReadOk),
            spreadsheetId: ping.spreadsheetId || '',
            spreadsheetUrl: ping.spreadsheetUrl || '',
            sheetsFound: sheetsReadOk ? ['VAN_BAN', 'CAP_SO', 'DANH_MUC', 'NGUOI_DUNG', 'NHAT_KY', 'CAU_HINH', 'SAO_LUU'] : [],
            missingSheets: [],
            vanBanRows: docsCount,
            capSoRows: 0,
            nguoiDungRows: usersCount,
            error: sheetsErr || (!ping.initialized ? 'Chưa khởi tạo file CSDL Google Sheets.' : undefined),
          },
          googleDrive: {
            ok: Boolean(ping.driveFolderId && foundSubs.length > 0),
            driveFolderId: ping.driveFolderId || '',
            driveFolderUrl: ping.driveFolderUrl || '',
            subfoldersFound: foundSubs,
            missingSubfolders: missingSubs,
            error: !ping.driveFolderId ? 'Chưa có thư mục gốc trên Google Drive.' : undefined,
          },
          numbering: {
            ok: numberingOk,
            lockServiceOk: numberingOk,
            sampleNextNumber,
            error: numberingErr || undefined,
          },
        };
      }

      if (remote.googleSheets?.spreadsheetId || remote.googleDrive?.driveFolderId) {
        updateRuntimeConfig({
          spreadsheetId: remote.googleSheets?.spreadsheetId || undefined,
          driveFolderId: remote.googleDrive?.driveFolderId || undefined,
          lastConnectedAt: checkedAt,
        });
      }

      const sheetsOk = Boolean(remote.googleSheets?.ok);
      const driveOk = Boolean(remote.googleDrive?.ok);
      const numberingOk = Boolean(remote.numbering?.ok);
      const overallOk = firebaseDiag.ok && sheetsOk && driveOk && numberingOk && pdfDiag.ok;

      const diagnostics: SystemDiagnostics = {
        overallOk,
        checkedAt,
        checkedAtVn,
        latencyMs: Date.now() - startedAt,
        firebase: firebaseDiag,
        appsScript: {
          ok: true,
          label: 'Google Apps Script Web App & Secret',
          detail: `Đã kết nối & xác thực secret thành công (phiên bản Code.gs ${remote.appsScriptVersion || '1.x'}, độ trễ ${Date.now() - startedAt} ms).`,
          actionHint: remote.legacyProbe
            ? 'Lưu ý: Web App trên script.google.com đang chạy bản Code.gs cũ. Nên dán lại apps-script/Code.gs mới và Deploy bản mới để bật đầy đủ kiểm tra 14 sheet & Công văn đến.'
            : !remote.capabilities?.incomingDirect
              ? 'Lưu ý: Web App trên script.google.com chưa có action "createIncomingDocumentDirect" (cần bản Code.gs 2.1). Hãy sao chép mã Code.gs mới bên dưới, dán vào script.google.com và chọn Deploy → Manage deployments → Edit → New version.'
              : undefined,
          urlConfigured: true,
          urlValid: true,
          secretConfigured: true,
          reachable: true,
        },
        googleSheets: {
          ok: sheetsOk,
          label: 'Cơ sở dữ liệu Google Sheets',
          detail: sheetsOk
            ? `Đọc/ghi sẵn sàng (${remote.googleSheets.sheetsFound.length}/${remote.googleSheets.sheetsFound.length + (remote.googleSheets.missingSheets?.length || 0)} sheet) · ${remote.googleSheets.vanBanRows} văn bản, ${remote.googleSheets.nguoiDungRows} người dùng.`
            : remote.googleSheets?.error || 'Chưa khởi tạo đủ 8 sheet trong CSDL_SO_THEO_DOI_CONG_VAN_BA_VI.',
          actionHint: sheetsOk
            ? undefined
            : 'Nhấn nút "Khởi tạo Drive & Sheets" hoặc kiểm tra quyền chỉnh sửa file Google Sheets của tài khoản chạy Apps Script.',
          spreadsheetId: remote.googleSheets?.spreadsheetId || '',
          spreadsheetUrl: remote.googleSheets?.spreadsheetUrl || '',
          sheetsFound: remote.googleSheets?.sheetsFound || [],
          missingSheets: remote.googleSheets?.missingSheets || [],
          vanBanRows: remote.googleSheets?.vanBanRows || 0,
          capSoRows: remote.googleSheets?.capSoRows || 0,
          nguoiDungRows: remote.googleSheets?.nguoiDungRows || 0,
        },
        googleDrive: {
          ok: driveOk,
          label: 'Lưu trữ Google Drive',
          detail: driveOk
            ? `Thư mục gốc & đủ ${remote.googleDrive.subfoldersFound.length}/5 thư mục con đang hoạt động.`
            : remote.googleDrive?.error || 'Thiếu thư mục Google Drive hoặc chưa cấp quyền DriveApp.',
          actionHint: driveOk
            ? undefined
            : 'Nhấn nút "Khởi tạo Drive & Sheets" hoặc cấp quyền Google Drive khi Deploy Web App.',
          driveFolderId: remote.googleDrive?.driveFolderId || '',
          driveFolderUrl: remote.googleDrive?.driveFolderUrl || '',
          subfoldersFound: remote.googleDrive?.subfoldersFound || [],
          missingSubfolders: remote.googleDrive?.missingSubfolders || [],
        },
        numbering: {
          ok: numberingOk,
          label: 'Bộ cấp số chống trùng (LockService)',
          detail: numberingOk
            ? `Hoạt động bình thường · Số gợi ý tiếp theo: ${remote.numbering.sampleNextNumber}.`
            : remote.numbering?.error || 'Bộ cấp số chưa sẵn sàng.',
          actionHint: numberingOk
            ? undefined
            : 'Đảm bảo sheet CAP_SO và VAN_BAN đã được khởi tạo và Code.gs không bị lỗi.',
          lockServiceOk: Boolean(remote.numbering?.lockServiceOk),
          sampleNextNumber: remote.numbering?.sampleNextNumber || '',
        },
        pdfExport: pdfDiag,
        envVars: {
          ...envVars,
          GOOGLE_SPREADSHEET_ID: Boolean(remote.googleSheets?.spreadsheetId),
          GOOGLE_DRIVE_FOLDER_ID: Boolean(remote.googleDrive?.driveFolderId),
        },
      };

      return res.json({ ok: true, diagnostics });
    } catch (err: any) {
      const errMsg = err?.message || 'Không thể kết nối tới Google Apps Script.';
      const diagnostics: SystemDiagnostics = {
        overallOk: false,
        checkedAt,
        checkedAtVn,
        latencyMs: Date.now() - startedAt,
        firebase: firebaseDiag,
        appsScript: {
          ok: false,
          label: 'Google Apps Script Web App & Secret',
          detail: errMsg,
          actionHint:
            'Kiểm tra lại: (1) Đã dán Code.gs bản mới nhất và nhấn Deploy → New deployment chưa? (2) Quyền truy cập Web App là "Anyone"? (3) APPS_SCRIPT_SECRET trên backend khớp với Script Properties?',
          urlConfigured: runtime.hasAppsScriptUrl,
          urlValid: urlValidation.valid,
          secretConfigured: runtime.hasAppsScriptSecret,
          reachable: false,
        },
        googleSheets: {
          ok: false,
          label: 'Cơ sở dữ liệu Google Sheets',
          detail: 'Không kiểm tra được do Apps Script phản hồi lỗi.',
          spreadsheetId: runtime.spreadsheetId,
          spreadsheetUrl: '',
          sheetsFound: [],
          missingSheets: [],
          vanBanRows: 0,
          capSoRows: 0,
          nguoiDungRows: 0,
        },
        googleDrive: {
          ok: false,
          label: 'Lưu trữ Google Drive',
          detail: 'Không kiểm tra được do Apps Script phản hồi lỗi.',
          driveFolderId: runtime.driveFolderId,
          driveFolderUrl: '',
          subfoldersFound: [],
          missingSubfolders: [],
        },
        numbering: {
          ok: false,
          label: 'Bộ cấp số chống trùng (LockService)',
          detail: 'Không kiểm tra được do Apps Script phản hồi lỗi.',
          lockServiceOk: false,
          sampleNextNumber: '',
        },
        pdfExport: pdfDiag,
        envVars,
      };
      return res.json({ ok: true, diagnostics });
    }
  });

  // Return Code.gs content for Admin deployment instructions
  app.get('/api/system/apps-script-code', requireRole('ADMIN'), (_req, res) => {
    const codePath = resolveProjectFile('apps-script', 'Code.gs');
    if (!codePath) {
      return res.status(404).json({ ok: false, error: 'Không tìm thấy file apps-script/Code.gs.' });
    }
    const code = fs.readFileSync(codePath, 'utf-8');
    return res.json({ ok: true, code });
  });

  // Initialize Google Drive folder tree & CSDL_SO_THEO_DOI_CONG_VAN_BA_VI
  app.post('/api/system/init', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const pub = getRuntimeConfigPublic();
      const result = await callAppsScript(
        'initSystem',
        {
          spreadsheetId: sanitizeString(req.body?.spreadsheetId || pub.spreadsheetId, 128),
          driveFolderId: sanitizeString(req.body?.driveFolderId || pub.driveFolderId, 128),
          appsScriptUrl: pub.appsScriptUrl,
        },
        { email: user.email, name: user.name }
      );
      if (result.spreadsheetId || result.driveFolderId) {
        updateRuntimeConfig({
          spreadsheetId: result.spreadsheetId,
          driveFolderId: result.driveFolderId,
        });
      }
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Khởi tạo hệ thống thất bại.' });
    }
  });

  // Dashboard statistics
  app.get('/api/dashboard', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = Number(req.query.year) || new Date().getFullYear();
      const result = await callAppsScript<{ ok: boolean; stats: DashboardStats }>(
        'getDashboard',
        { year },
        { email: user.email, name: user.name }
      );
      if (result.stats?.recentDocuments) {
        result.stats.recentDocuments = result.stats.recentDocuments.map(normalizeDocumentDates);
      }
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được dữ liệu trang chủ.' });
    }
  });

  // Suggest next unused document number
  app.get('/api/numbering/suggest', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const loaiSo = sanitizeString(req.query.loaiSo, 80);
      const namBanHanh = Math.trunc(Number(req.query.namBanHanh));
      if (!loaiSo || !Number.isFinite(namBanHanh) || namBanHanh < 2000 || namBanHanh > 2100) {
        return res.status(400).json({ ok: false, error: 'Loại sổ hoặc năm ban hành (2000-2100) không hợp lệ.' });
      }
      const result = await callAppsScript(
        'suggestNumber',
        { loaiSo, namBanHanh },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không gợi ý được số văn bản.' });
    }
  });

  // Issue number atomically via Apps Script LockService
  app.post('/api/numbering/issue', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const loaiSo = sanitizeString(req.body?.loaiSo, 80);
      const ngayDuKienRaw = sanitizeString(req.body?.ngayDuKien, 32);
      const ngayDuKienIso = toIsoDateOnly(ngayDuKienRaw);
      const kyHieuVb = sanitizeString(req.body?.kyHieuVb, 80);
      const requestedYear = req.body?.namBanHanh ? Math.trunc(Number(req.body.namBanHanh)) : undefined;
      const clientRequestId = sanitizeString(req.body?.clientRequestId, 128);

      if (!loaiSo) return res.status(400).json({ ok: false, error: 'Vui lòng chọn loại sổ.' });
      if (!ngayDuKienIso) {
        return res.status(400).json({ ok: false, error: 'Ngày dự kiến ban hành phải đúng định dạng và bắt buộc trước khi cấp số.' });
      }

      const dateYear = Number(ngayDuKienIso.slice(0, 4));
      if (!Number.isFinite(dateYear) || dateYear < 2000 || dateYear > 2100) {
        return res.status(400).json({ ok: false, error: 'Năm của ngày dự kiến ban hành không hợp lệ (2000-2100).' });
      }
      if (requestedYear !== undefined && requestedYear !== dateYear) {
        return res.status(400).json({
          ok: false,
          error: `Năm ban hành (${requestedYear}) không khớp với năm của ngày dự kiến (${dateYear}).`,
        });
      }

      const result = await withScopeLock(`NUMBERING:${loaiSo}:${dateYear}`, () =>
        callAppsScript<{ ok: boolean; capSo: CapSoRecord }>(
          'issueNumber',
          {
            loaiSo,
            ngayDuKien: ngayDuKienIso,
            kyHieuVb,
            namBanHanh: dateYear,
            clientRequestId: clientRequestId || undefined,
          },
          { email: user.email, name: user.name },
          clientRequestId || undefined
        )
      );
      res.json(result);
    } catch (err: any) {
      res.status(409).json({ ok: false, error: err?.message || 'Cấp số thất bại.' });
    }
  });

  // List held / cancelled / issued numbers from CAP_SO
  app.get('/api/numbering/held', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const namBanHanh = req.query.year ? Number(req.query.year) : undefined;
      const trangThai = req.query.status ? sanitizeString(req.query.status, 32) : undefined;
      const loaiSo = req.query.loaiSo ? sanitizeString(req.query.loaiSo, 80) : undefined;
      const ngayGiuSo = req.query.ngayGiuSo ? toIsoDateOnly(sanitizeString(req.query.ngayGiuSo, 32)) : undefined;
      const mocGiuSo = req.query.mocGiuSo ? sanitizeString(req.query.mocGiuSo, 32) : undefined;
      const phuongThuc = req.query.phuongThuc ? sanitizeString(req.query.phuongThuc, 32) : undefined;
      const result = await callAppsScript<{ ok: boolean; items: CapSoRecord[] }>(
        'listHeldNumbers',
        { namBanHanh, trangThai, loaiSo, ngayGiuSo, mocGiuSo, phuongThuc },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh sách cấp số.' });
    }
  });

  // Lookup held numbers matching book & expected issue date (for DocumentFormView)
  app.get('/api/numbering/matching-held', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const loaiSo = sanitizeString(req.query.loaiSo, 80);
      const ngayDuKienRaw = sanitizeString(req.query.ngayDuKien, 32);
      const ngayDuKien = ngayDuKienRaw ? toIsoDateOnly(ngayDuKienRaw) : '';
      if (!loaiSo) {
        return res.status(400).json({ ok: false, error: 'Thiếu loại sổ.' });
      }
      if (ngayDuKienRaw && !ngayDuKien) {
        return res.status(400).json({ ok: false, error: 'Ngày dự kiến ban hành không hợp lệ.' });
      }
      const result = await callAppsScript<{ ok: boolean } & MatchingHeldResult>(
        'listMatchingHeldNumbers',
        { loaiSo, ngayDuKien },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không kiểm tra được kho số đã giữ.' });
    }
  });

  // =======================================================================
  // GIỮ SỐ VĂN BẢN TỰ ĐỘNG THEO LỊCH & GIỮ SỐ NGAY
  // =======================================================================

  app.get('/api/auto-reserve/config', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const result = await callAppsScript<{ ok: boolean; config: AutoReserveConfig }>(
        'getAutoReserveConfig',
        {},
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được cấu hình giữ số tự động.' });
    }
  });

  app.put('/api/auto-reserve/config', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};
      const enabled = Boolean(body.enabled);
      const rawMilestones = Array.isArray(body.milestones) ? body.milestones : [];
      const milestones = rawMilestones.filter((m: unknown) => m === 'NGAY_15' || m === 'NGAY_28');
      if (milestones.length === 0) {
        return res.status(400).json({ ok: false, error: 'Vui lòng chọn ít nhất một mốc thời gian (Ngày 15 hoặc Ngày 28).' });
      }
      const defaultQuantity = [1, 3, 5, 10, 20].includes(Number(body.defaultQuantity)) ? Number(body.defaultQuantity) : 5;
      let customQuantity: number | null = null;
      if (body.customQuantity !== null && body.customQuantity !== undefined && String(body.customQuantity).trim() !== '') {
        const parsed = Math.trunc(Number(body.customQuantity));
        if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100) {
          return res.status(400).json({ ok: false, error: 'Số lượng giữ tùy chọn phải là số nguyên từ 1 đến 100.' });
        }
        customQuantity = parsed;
      }
      const loaiSo = sanitizeString(body.loaiSo, 80);
      if (!loaiSo) return res.status(400).json({ ok: false, error: 'Vui lòng chọn loại sổ áp dụng.' });
      const nam = Math.trunc(Number(body.nam));
      if (!Number.isFinite(nam) || nam < 2000 || nam > 2100) {
        return res.status(400).json({ ok: false, error: 'Năm áp dụng phải từ 2000 đến 2100.' });
      }

      const result = await callAppsScript<{ ok: boolean; config: AutoReserveConfig }>(
        'saveAutoReserveConfig',
        {
          enabled,
          milestones,
          defaultQuantity,
          customQuantity,
          loaiSo,
          nam,
          kyHieuVb: sanitizeString(body.kyHieuVb, 80),
        },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Lưu cấu hình giữ số tự động thất bại.' });
    }
  });

  app.post('/api/auto-reserve/run', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};
      const loaiSo = body.loaiSo ? sanitizeString(body.loaiSo, 80) : undefined;
      const nam = body.nam ? Math.trunc(Number(body.nam)) : undefined;
      const thang = body.thang ? Math.trunc(Number(body.thang)) : undefined;
      const mocGiu = body.mocGiu === 'NGAY_15' || body.mocGiu === 'NGAY_28' ? body.mocGiu : undefined;
      const soLuong = body.soLuong ? Math.trunc(Number(body.soLuong)) : undefined;

      if (nam !== undefined && (!Number.isFinite(nam) || nam < 2000 || nam > 2100)) {
        return res.status(400).json({ ok: false, error: 'Năm chạy thử không hợp lệ (2000-2100).' });
      }
      if (thang !== undefined && (!Number.isFinite(thang) || thang < 1 || thang > 12)) {
        return res.status(400).json({ ok: false, error: 'Tháng chạy thử phải từ 1 đến 12.' });
      }
      if (soLuong !== undefined && (!Number.isFinite(soLuong) || soLuong < 1 || soLuong > 100)) {
        return res.status(400).json({ ok: false, error: 'Số lượng giữ phải từ 1 đến 100.' });
      }

      const scopeKey = `NUMBERING:${loaiSo || 'AUTO'}:${nam || new Date().getFullYear()}`;
      const result = await withScopeLock(scopeKey, () =>
        callAppsScript(
          'runAutoReserveNow',
          { loaiSo, nam, thang, mocGiu, soLuong },
          { email: user.email, name: user.name }
        )
      );
      res.json(result);
    } catch (err: any) {
      res.status(409).json({ ok: false, error: err?.message || 'Chạy thử lịch giữ số tự động thất bại.' });
    }
  });

  app.post('/api/auto-reserve/manual', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};
      const loaiSo = sanitizeString(body.loaiSo, 80);
      const ngayDuKien = toIsoDateOnly(sanitizeString(body.ngayDuKien, 32));
      const ngayGiuSo = body.ngayGiuSo ? toIsoDateOnly(sanitizeString(body.ngayGiuSo, 32)) : undefined;
      const soLuong = Math.trunc(Number(body.soLuong) || 5);
      const kyHieuVb = sanitizeString(body.kyHieuVb, 80);
      const lyDo = sanitizeString(body.lyDo, 500);

      if (!loaiSo) return res.status(400).json({ ok: false, error: 'Vui lòng chọn loại sổ.' });
      if (!ngayDuKien) return res.status(400).json({ ok: false, error: 'Vui lòng chọn ngày dự kiến ban hành hợp lệ.' });
      if (!Number.isFinite(soLuong) || soLuong < 1 || soLuong > 100) {
        return res.status(400).json({ ok: false, error: 'Số lượng giữ phải từ 1 đến 100.' });
      }

      const year = Number(ngayDuKien.slice(0, 4));
      const result = await withScopeLock(`NUMBERING:${loaiSo}:${year}`, () =>
        callAppsScript(
          'manualHoldBatch',
          { loaiSo, ngayDuKien, ngayGiuSo, soLuong, kyHieuVb, lyDo },
          { email: user.email, name: user.name }
        )
      );
      res.json(result);
    } catch (err: any) {
      res.status(409).json({ ok: false, error: err?.message || 'Giữ số thủ công thất bại.' });
    }
  });

  app.get('/api/auto-reserve/history', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const nam = req.query.year ? Number(req.query.year) : undefined;
      const loaiSo = req.query.loaiSo ? sanitizeString(req.query.loaiSo, 80) : undefined;
      const mocGiu = req.query.mocGiu ? sanitizeString(req.query.mocGiu, 32) : undefined;
      const phuongThuc = req.query.phuongThuc ? sanitizeString(req.query.phuongThuc, 32) : undefined;
      const result = await callAppsScript<{ ok: boolean; items: LichSuGiuSoRecord[] }>(
        'listAutoReserveHistory',
        { nam, loaiSo, mocGiu, phuongThuc },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được lịch sử giữ số tự động.' });
    }
  });

  app.post('/api/auto-reserve/install-trigger', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const result = await callAppsScript(
        'setupAutoReserveTrigger',
        {},
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({
        ok: false,
        manualRequired: true,
        error: err?.message || 'Không thể tự động tạo Trigger qua Web App. Vui lòng tạo Trigger trực tiếp trong Google Apps Script.',
      });
    }
  });

  // Cancel held number with required reason
  app.post('/api/numbering/cancel', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const idCapSo = sanitizeString(req.body?.idCapSo, 80);
      const lyDoHuy = sanitizeString(req.body?.lyDoHuy, 500);
      if (!idCapSo) return res.status(400).json({ ok: false, error: 'Thiếu ID cấp số.' });
      if (!lyDoHuy) return res.status(400).json({ ok: false, error: 'Phải nhập lý do hủy số.' });

      const result = await callAppsScript(
        'cancelNumber',
        { idCapSo, lyDoHuy },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Hủy số thất bại.' });
    }
  });

  // =======================================================================
  // KHO SỐ ĐỘC LẬP, GIỮ SỐ & BỔ SUNG SỐ VĂN BẢN
  // =======================================================================

  // Preview consecutive numbers to reserve + detect backward-date conflicts
  app.post('/api/kho-so/reserve-preview', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const loaiSo = sanitizeString(req.body?.loaiSo, 80);
      const ngayGiuSo = toIsoDateOnly(sanitizeString(req.body?.ngayGiuSo, 32));
      const soLuong = Math.trunc(Number(req.body?.soLuong) || 0);
      const startNumber = req.body?.startNumber ? Math.trunc(Number(req.body.startNumber)) : undefined;

      if (!loaiSo) return res.status(400).json({ ok: false, error: 'Vui lòng chọn loại sổ văn bản.' });
      if (!ngayGiuSo) return res.status(400).json({ ok: false, error: 'Vui lòng chọn ngày cần giữ số hợp lệ.' });
      if (soLuong < 1 || soLuong > 100) {
        return res.status(400).json({ ok: false, error: 'Số lượng số cần giữ phải từ 1 đến 100.' });
      }
      if (startNumber !== undefined && startNumber <= 0) {
        return res.status(400).json({ ok: false, error: 'Số bắt đầu phải là số nguyên dương.' });
      }

      const result = await callAppsScript<{ ok: boolean; preview: ReservePreviewResult }>(
        'previewReserveNumbers',
        { loaiSo, ngayGiuSo, soLuong, startNumber },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không kiểm tra được đề xuất giữ số.' });
    }
  });

  // Confirm & lock reserved numbers atomically into KHO_SO
  app.post('/api/kho-so/reserve', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const loaiSo = sanitizeString(req.body?.loaiSo, 80);
      const ngayGiuSo = toIsoDateOnly(sanitizeString(req.body?.ngayGiuSo, 32));
      const soLuong = Math.trunc(Number(req.body?.soLuong) || 0);
      const lyDo = sanitizeString(req.body?.lyDo || req.body?.ghiChu, 500);
      const kyHieuVb = sanitizeString(req.body?.kyHieuVb, 100);
      const startNumber = req.body?.startNumber ? Math.trunc(Number(req.body.startNumber)) : undefined;
      const clientRequestId = sanitizeString(req.body?.clientRequestId, 128);

      if (!loaiSo) return res.status(400).json({ ok: false, error: 'Vui lòng chọn loại sổ văn bản.' });
      if (!ngayGiuSo) return res.status(400).json({ ok: false, error: 'Vui lòng chọn ngày cần giữ số hợp lệ.' });
      if (soLuong < 1 || soLuong > 100) {
        return res.status(400).json({ ok: false, error: 'Số lượng số cần giữ phải từ 1 đến 100.' });
      }
      if (!lyDo) return res.status(400).json({ ok: false, error: 'Vui lòng nhập ghi chú hoặc lý do giữ số.' });
      if (startNumber !== undefined && startNumber <= 0) {
        return res.status(400).json({ ok: false, error: 'Số bắt đầu phải là số nguyên dương.' });
      }

      const year = Number(ngayGiuSo.slice(0, 4));
      const result = await withScopeLock(`NUMBERING:${loaiSo}:${year}`, () =>
        callAppsScript<{ ok: boolean; items: KhoSoRecord[]; preview: ReservePreviewResult }>(
          'reserveNumbers',
          {
            loaiSo,
            ngayGiuSo,
            soLuong,
            lyDo,
            kyHieuVb,
            startNumber,
            clientRequestId: clientRequestId || undefined,
          },
          { email: user.email, name: user.name },
          clientRequestId || undefined
        )
      );
      res.json(result);
    } catch (err: any) {
      res.status(409).json({ ok: false, error: err?.message || 'Giữ số văn bản thất bại.' });
    }
  });

  // List KHO_SO records with filters (year, book, date, month, status, search q)
  app.get('/api/kho-so', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const nam = req.query.year ? Number(req.query.year) : undefined;
      const loaiSo = req.query.loaiSo ? sanitizeString(req.query.loaiSo, 80) : undefined;
      const trangThai = req.query.status ? sanitizeString(req.query.status, 32) : undefined;
      const ngayGiuSo = req.query.ngayGiuSo ? toIsoDateOnly(sanitizeString(req.query.ngayGiuSo, 32)) : undefined;
      const thang = req.query.month ? Number(req.query.month) : undefined;
      const q = sanitizeString(req.query.q, 200);

      const raw = await callAppsScript<{ ok: boolean; items: KhoSoRecord[] }>(
        'listKhoSo',
        { nam, loaiSo, trangThai, ngayGiuSo, thang },
        { email: user.email, name: user.name }
      );

      let items = (raw.items || []).map((r) => ({
        ...r,
        ngayBanHanh: formatVnDateOnly(r.ngayBanHanh),
      }));

      if (q) {
        const qNorm = normalizeSearchVi(q);
        items = items.filter((r) =>
          normalizeSearchVi(
            [
              r.soVb,
              r.kyHieuVb,
              r.ngayGiuSo,
              formatVnDateOnly(r.ngayGiuSo),
              r.ngayBanHanh,
              r.nguoiGiuSo,
              r.nguoiSuDung,
              r.lyDo,
              r.ghiChu,
              r.idVanBan,
              r.idSo,
            ].join(' ')
          ).includes(qNorm)
        );
      }

      res.json({ ok: true, items });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được kho số văn bản.' });
    }
  });

  // Supplement a document onto a specific held number for that exact date
  app.post('/api/kho-so/supplement', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};
      const idSo = sanitizeString(body.idSo, 80);
      const ngayBanHanhRaw = sanitizeString(body.ngayBanHanh, 32);
      const ngayBanHanhIso = toIsoDateOnly(ngayBanHanhRaw);
      const tenLoaiTrichYeu = sanitizeString(body.tenLoaiTrichYeu, 1000);
      const loaiSo = sanitizeString(body.loaiSo, 80);
      const clientRequestId = sanitizeString(body.clientRequestId || body.id, 128);

      if (!idSo) return res.status(400).json({ ok: false, error: 'Vui lòng chọn số văn bản đã giữ.' });
      if (!ngayBanHanhIso) {
        return res.status(400).json({ ok: false, error: 'Vui lòng chọn ngày ban hành thực tế hợp lệ.' });
      }
      if (!tenLoaiTrichYeu) {
        return res.status(400).json({ ok: false, error: 'Tên loại và trích yếu nội dung văn bản là bắt buộc.' });
      }

      const year = Number(ngayBanHanhIso.slice(0, 4));
      const scopeKey = `NUMBERING:${loaiSo || 'ALL'}:${year}`;
      const result = await withScopeLock(scopeKey, () =>
        callAppsScript<{ ok: boolean; document: VanBanRecord }>(
          'supplementDocument',
          {
            id: clientRequestId || undefined,
            clientRequestId: clientRequestId || undefined,
            idSo,
            ngayBanHanh: ngayBanHanhIso,
            kyHieuVb: sanitizeString(body.kyHieuVb, 100),
            tenLoaiTrichYeu,
            nguoiKy: sanitizeString(body.nguoiKy, 160),
            noiNhan: sanitizeString(body.noiNhan, 300),
            donViNguoiNhanBanLuu: sanitizeString(body.donViNguoiNhanBanLuu, 200),
            soLuongBan: sanitizeString(body.soLuongBan, 32),
            ngayChuyen: formatVnDateOnly(sanitizeString(body.ngayChuyen, 32)),
            ghiChu: sanitizeString(body.ghiChu, 500),
          },
          { email: user.email, name: user.name },
          clientRequestId || idSo
        )
      );
      res.json(result);
    } catch (err: any) {
      res.status(409).json({ ok: false, error: err?.message || 'Bổ sung số văn bản thất bại.' });
    }
  });

  // Release an unused reserved number (ADMIN ONLY!)
  app.post('/api/kho-so/:idSo/release', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const idSo = sanitizeString(req.params.idSo, 80);
      const lyDo = sanitizeString(req.body?.lyDo, 500);
      if (!idSo) return res.status(400).json({ ok: false, error: 'Thiếu ID số.' });
      if (!lyDo) return res.status(400).json({ ok: false, error: 'Quản trị viên phải nhập lý do giải phóng số.' });

      const result = await callAppsScript(
        'releaseNumber',
        { idSo, lyDo },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Giải phóng số thất bại.' });
    }
  });

  // Cancel a reserved number in KHO_SO (never reusable)
  app.post('/api/kho-so/:idSo/cancel', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const idSo = sanitizeString(req.params.idSo, 80);
      const lyDo = sanitizeString(req.body?.lyDo || req.body?.lyDoHuy, 500);
      if (!idSo) return res.status(400).json({ ok: false, error: 'Thiếu ID số.' });
      if (!lyDo) return res.status(400).json({ ok: false, error: 'Phải nhập lý do hủy số.' });

      const result = await callAppsScript(
        'cancelKhoSoNumber',
        { idSo, lyDo },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Hủy số thất bại.' });
    }
  });

  // List & search documents (supports Vietnamese accent-insensitive partial match + pagination)
  app.get('/api/documents', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = req.query.year ? Number(req.query.year) : undefined;
      const loaiSo = req.query.loaiSo ? sanitizeString(req.query.loaiSo, 80) : undefined;
      const thang = req.query.month ? Number(req.query.month) : undefined;
      const trangThai = req.query.status ? sanitizeString(req.query.status, 32) : undefined;
      const q = sanitizeString(req.query.q, 200);
      const nguoiKyFilter = sanitizeString(req.query.nguoiKy, 120);
      const noiNhanFilter = sanitizeString(req.query.noiNhan, 120);
      const sortMode = sanitizeString(req.query.sort, 32); // 'official' | 'newest'
      const page = Math.max(1, Number(req.query.page) || 1);
      const pageSize = req.query.all === '1'
        ? 5000
        : Math.min(5000, Math.max(1, Number(req.query.pageSize) || 25));

      const raw = await callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
        'listDocuments',
        { namBanHanh: year, loaiSo, thang, trangThai },
        { email: user.email, name: user.name }
      );

      let filtered = (raw.documents || []).map(normalizeDocumentDates);

      if (q) {
        const qNorm = normalizeSearchVi(q);
        filtered = filtered.filter((doc) => {
          const hay = normalizeSearchVi(
            [
              doc.soVb,
              doc.kyHieuVb,
              `${doc.soVb}${doc.kyHieuVb}`,
              doc.ngayVb,
              doc.tenLoaiTrichYeu,
              doc.nguoiKy,
              doc.noiNhan,
              doc.donViNguoiNhanBanLuu,
              doc.ghiChu,
              doc.loaiSo,
              String(doc.namBanHanh),
            ].join(' ')
          );
          return hay.includes(qNorm);
        });
      }

      if (nguoiKyFilter) {
        const nkNorm = normalizeSearchVi(nguoiKyFilter);
        filtered = filtered.filter((d) => normalizeSearchVi(d.nguoiKy).includes(nkNorm));
      }
      if (noiNhanFilter) {
        const nnNorm = normalizeSearchVi(noiNhanFilter);
        filtered = filtered.filter((d) => normalizeSearchVi(d.noiNhan).includes(nnNorm));
      }

      if (sortMode === 'newest') {
        filtered = [...filtered].reverse();
      } else {
        filtered = sortDocumentsOfficial(filtered);
      }

      // Re-index STT sequentially starting from 1 for display
      const renumbered = filtered.map((d, idx) => ({ ...d, stt: idx + 1 }));
      const total = renumbered.length;
      const start = (page - 1) * pageSize;
      const items = renumbered.slice(start, start + pageSize);

      res.json({
        ok: true,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        items,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh sách văn bản.' });
    }
  });

  // Save new document (requires issued idCapSo & deduplicates repeated clicks)
  app.post('/api/documents', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};
      const idCapSo = sanitizeString(body.idCapSo, 80);
      const tenLoaiTrichYeu = sanitizeString(body.tenLoaiTrichYeu, 1000);
      const ngayVb = sanitizeString(body.ngayVb, 32);
      const loaiSo = sanitizeString(body.loaiSo, 80);
      const clientRequestId = sanitizeString(body.clientRequestId || body.id, 128);

      if (!idCapSo) {
        return res.status(400).json({ ok: false, error: 'Chưa lấy số văn bản. Không thể lưu khi chưa có ID cấp số.' });
      }
      if (!tenLoaiTrichYeu) {
        return res.status(400).json({ ok: false, error: 'Tên loại và trích yếu nội dung văn bản là bắt buộc.' });
      }
      const ngayVbIso = toIsoDateOnly(ngayVb);
      if (!ngayVb || !ngayVbIso) {
        return res.status(400).json({ ok: false, error: 'Ngày/tháng văn bản là bắt buộc và phải đúng định dạng ngày.' });
      }
      const docYear = Number(ngayVbIso.slice(0, 4));
      if (!Number.isFinite(docYear) || docYear < 2000 || docYear > 2100) {
        return res.status(400).json({ ok: false, error: 'Năm của ngày ban hành văn bản không hợp lệ (2000-2100).' });
      }

      const rawNgayChuyen = sanitizeString(body.ngayChuyen, 32);
      if (rawNgayChuyen && !toIsoDateOnly(rawNgayChuyen)) {
        return res.status(400).json({ ok: false, error: 'Ngày chuyển không đúng định dạng ngày hợp lệ.' });
      }

      const allowCrossYearOverride = Boolean(body.allowCrossYearOverride) && user.role === 'ADMIN';
      const allowCrossDateOverride = Boolean(body.allowCrossDateOverride);

      const ngayVbFormatted = formatVnDateOnly(ngayVbIso);
      const ngayChuyenFormatted = rawNgayChuyen ? formatVnDateOnly(rawNgayChuyen) : '';

      const result = await callAppsScript<{ ok: boolean; document: VanBanRecord }>(
        'saveDocument',
        {
          id: clientRequestId || undefined,
          idCapSo,
          loaiSo,
          kyHieuVb: sanitizeString(body.kyHieuVb, 100),
          ngayVb: ngayVbFormatted,
          tenLoaiTrichYeu,
          nguoiKy: sanitizeString(body.nguoiKy, 160),
          noiNhan: sanitizeString(body.noiNhan, 300),
          donViNguoiNhanBanLuu: sanitizeString(body.donViNguoiNhanBanLuu, 200),
          soLuongBan: sanitizeString(body.soLuongBan, 32),
          ngayChuyen: ngayChuyenFormatted,
          ghiChu: sanitizeString(body.ghiChu, 500),
          allowCrossYearOverride,
          allowCrossDateOverride,
          isAdmin: user.role === 'ADMIN',
        },
        { email: user.email, name: user.name },
        clientRequestId || idCapSo
      );

      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Lưu văn bản thất bại.' });
    }
  });

  // Update existing document
  app.put('/api/documents/:id', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const id = sanitizeString(req.params.id, 80);
      const body = req.body || {};

      let formattedNgayVb: string | undefined;
      if (body.ngayVb !== undefined) {
        const rawNgayVb = sanitizeString(body.ngayVb, 32);
        const iso = toIsoDateOnly(rawNgayVb);
        if (!iso) {
          return res.status(400).json({ ok: false, error: 'Ngày/tháng văn bản không đúng định dạng (dd/MM/yyyy hoặc yyyy-MM-dd).' });
        }
        formattedNgayVb = formatVnDateOnly(iso);
      }

      let formattedNgayChuyen: string | undefined;
      if (body.ngayChuyen !== undefined) {
        const rawNgayChuyen = sanitizeString(body.ngayChuyen, 32);
        if (rawNgayChuyen) {
          const isoChuyen = toIsoDateOnly(rawNgayChuyen);
          if (!isoChuyen) {
            return res.status(400).json({ ok: false, error: 'Ngày chuyển không đúng định dạng ngày hợp lệ.' });
          }
          formattedNgayChuyen = formatVnDateOnly(isoChuyen);
        } else {
          formattedNgayChuyen = '';
        }
      }

      let normalizedSoVb: string | undefined;
      if (body.soVb !== undefined) {
        const rawSo = sanitizeString(body.soVb, 32);
        if (!/^\d+$/.test(rawSo) || Number(rawSo) < 1) {
          return res.status(400).json({ ok: false, error: 'Số văn bản phải là số nguyên dương lớn hơn 0.' });
        }
        normalizedSoVb = rawSo;
      }

      const result = await callAppsScript(
        'updateDocument',
        {
          id,
          soVb: normalizedSoVb,
          kyHieuVb: body.kyHieuVb !== undefined ? sanitizeString(body.kyHieuVb, 100) : undefined,
          ngayVb: formattedNgayVb,
          tenLoaiTrichYeu: body.tenLoaiTrichYeu !== undefined ? sanitizeString(body.tenLoaiTrichYeu, 1000) : undefined,
          nguoiKy: body.nguoiKy !== undefined ? sanitizeString(body.nguoiKy, 160) : undefined,
          noiNhan: body.noiNhan !== undefined ? sanitizeString(body.noiNhan, 300) : undefined,
          donViNguoiNhanBanLuu: body.donViNguoiNhanBanLuu !== undefined ? sanitizeString(body.donViNguoiNhanBanLuu, 200) : undefined,
          soLuongBan: body.soLuongBan !== undefined ? sanitizeString(body.soLuongBan, 32) : undefined,
          ngayChuyen: formattedNgayChuyen,
          ghiChu: body.ghiChu !== undefined ? sanitizeString(body.ghiChu, 500) : undefined,
          lyDoSua: sanitizeString(body.lyDoSua, 500),
          isAdmin: user.role === 'ADMIN',
          allowCrossYearOverride: Boolean(body.allowCrossYearOverride) && user.role === 'ADMIN',
        },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Cập nhật văn bản thất bại.' });
    }
  });

  // Cancel a document (marks doc DA_HUY & preserves number in KHO_SO as DA_HUY so never reused)
  app.post('/api/documents/:id/cancel', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const id = sanitizeString(req.params.id, 80);
      const lyDoHuy = sanitizeString(req.body?.lyDoHuy || req.body?.lyDo, 500);
      if (!id) return res.status(400).json({ ok: false, error: 'Thiếu ID văn bản.' });
      if (!lyDoHuy) return res.status(400).json({ ok: false, error: 'Phải nhập lý do khi hủy văn bản.' });

      const result = await callAppsScript(
        'cancelDocument',
        { id, lyDoHuy },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Hủy văn bản thất bại.' });
    }
  });

  // Delete a document (removes row from VAN_BAN but preserves number in KHO_SO as DA_HUY so never reused)
  app.delete('/api/documents/:id', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const id = sanitizeString(req.params.id, 80);
      const lyDoXoa = sanitizeString(req.body?.lyDoXoa || req.body?.lyDo || req.query.lyDoXoa, 500);
      if (!id) return res.status(400).json({ ok: false, error: 'Thiếu ID văn bản.' });
      if (!lyDoXoa) return res.status(400).json({ ok: false, error: 'Phải nhập lý do khi xóa văn bản.' });

      const result = await callAppsScript(
        'deleteDocument',
        { id, lyDoXoa },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Xóa văn bản thất bại.' });
    }
  });

  app.get('/api/documents/:id/history', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const id = sanitizeString(req.params.id, 80);
      const result = await callAppsScript('getDocumentHistory', { id }, { email: user.email, name: user.name });
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được lịch sử văn bản.' });
    }
  });

  // Catalogs (DANH_MUC)
  app.get('/api/catalogs', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const result = await callAppsScript<{ ok: boolean; items: DanhMucItem[] }>(
        'listCatalogs',
        {},
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh mục.' });
    }
  });

  app.post('/api/catalogs', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};
      const result = await callAppsScript(
        'saveCatalog',
        {
          id: sanitizeString(body.id, 64),
          nhom: sanitizeString(body.nhom, 40),
          ten: sanitizeString(body.ten, 200),
          ma: sanitizeString(body.ma, 64),
          kyHieuMacDinh: sanitizeString(body.kyHieuMacDinh, 80),
          nguoiKyMacDinh: sanitizeString(body.nguoiKyMacDinh, 160),
          trangThai: sanitizeString(body.trangThai || 'HOAT_DONG', 20),
          thuTu: Number(body.thuTu) || 1,
          ghiChu: sanitizeString(body.ghiChu, 300),
        },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Lưu danh mục thất bại.' });
    }
  });

  app.patch('/api/catalogs/:id/status', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const id = sanitizeString(req.params.id, 64);
      const trangThai = req.body?.trangThai === 'AN' ? 'AN' : 'HOAT_DONG';
      const result = await callAppsScript(
        'toggleCatalogStatus',
        { id, trangThai },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Cập nhật trạng thái danh mục thất bại.' });
    }
  });

  // Users & RBAC (ADMIN only)
  app.get('/api/users', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const result = await callAppsScript('listUsers', {}, { email: user.email, name: user.name });
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được danh sách người dùng.' });
    }
  });

  app.post('/api/users', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const hoTen = sanitizeString(req.body?.hoTen, 160);
      const vaiTro = sanitizeString(req.body?.vaiTro, 32);
      const trangThai = sanitizeString(req.body?.trangThai || 'HOAT_DONG', 32);

      if (!email || !email.includes('@')) {
        return res.status(400).json({ ok: false, error: 'Email không hợp lệ.' });
      }
      if (email === user.email && (vaiTro !== 'ADMIN' || trangThai !== 'HOAT_DONG')) {
        return res.status(400).json({ ok: false, error: 'Không thể tự hạ quyền hoặc khóa chính tài khoản quản trị của bạn.' });
      }

      const result = await callAppsScript(
        'saveUser',
        { email, hoTen, vaiTro, trangThai },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Lưu người dùng thất bại.' });
    }
  });

  // Audit logs (ADMIN only)
  app.get('/api/logs', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const limit = Math.min(1000, Math.max(10, Number(req.query.limit) || 300));
      const result = await callAppsScript<{ ok: boolean; logs: NhatKyItem[] }>(
        'listLogs',
        { limit },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được nhật ký thao tác.' });
    }
  });

  // Excel import preview & confirm
  app.post('/api/import/preview', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const fileName = sanitizeString(req.body?.fileName || 'import.xlsx', 200);
      const base64Data = String(req.body?.base64Data || '');
      const overrideYear = req.body?.overrideYear ? Number(req.body.overrideYear) : undefined;
      if (!base64Data) {
        return res.status(400).json({ ok: false, error: 'Thiếu dữ liệu file Excel.' });
      }

      const existing = await callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
        'listDocuments',
        {},
        { email: user.email, name: user.name }
      );
      const buffer = Buffer.from(base64Data, 'base64');
      const preview = parseUploadedExcelBuffer(buffer, fileName, existing.documents || [], overrideYear);
      res.json({ ok: true, preview });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không đọc được file Excel.' });
    }
  });

  app.post('/api/import/confirm', requireRole('ADMIN', 'VAN_THU'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      const syncCapSo = Boolean(req.body?.syncCapSo) && user.role === 'ADMIN';
      if (rows.length === 0) {
        return res.status(400).json({ ok: false, error: 'Không có dòng hợp lệ để nhập.' });
      }

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i] || {};
        const loaiSo = sanitizeString(row.loaiSo, 80);
        const nam = Math.trunc(Number(row.namBanHanh));
        const soNum = parseInt(String(row.soVb || '').replace(/\D/g, ''), 10);
        const trichYeu = sanitizeString(row.tenLoaiTrichYeu, 1000);
        if (!loaiSo || !Number.isFinite(nam) || nam < 2000 || nam > 2100 || !Number.isFinite(soNum) || soNum < 1 || !trichYeu) {
          return res.status(400).json({
            ok: false,
            error: `Dòng nhập liệu thứ ${i + 1} thiếu loại sổ, năm (2000-2100), số văn bản hợp lệ hoặc trích yếu nội dung.`,
          });
        }
      }

      const result = await callAppsScript(
        'importDocuments',
        { rows, syncCapSo },
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Nhập dữ liệu Excel thất bại.' });
    }
  });

  // PDF generation (download OR save directly to Google Drive PDF_SO_THEO_DOI)
  app.post('/api/export/pdf', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = Number(req.body?.year) || new Date().getFullYear();
      const loaiSo = sanitizeString(req.body?.loaiSo || 'VB_NHA_TRUONG', 80);
      const bookTitle = sanitizeString(req.body?.bookTitle || 'SỔ THEO DÕI BAN HÀNH VĂN BẢN', 200);
      const fromDate = sanitizeString(req.body?.fromDate, 20);
      const toDate = sanitizeString(req.body?.toDate, 20);
      const includeNotes = req.body?.includeNotes !== false;
      const saveToDrive = Boolean(req.body?.saveToDrive);

      const [docsRes, cfgRes] = await Promise.all([
        callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
          'listDocuments',
          { namBanHanh: year, loaiSo },
          { email: user.email, name: user.name }
        ),
        callAppsScript<{ ok: boolean; config: SystemConfig }>('getConfig', {}, { email: user.email, name: user.name }),
      ]);

      let docs = sortDocumentsOfficial((docsRes.documents || []).map(normalizeDocumentDates));
      if (fromDate) {
        const minTs = parseDocDateForSort(fromDate);
        if (minTs) docs = docs.filter((d) => parseDocDateForSort(d.ngayVb) >= minTs);
      }
      if (toDate) {
        const maxTs = parseDocDateForSort(toDate);
        if (maxTs) docs = docs.filter((d) => parseDocDateForSort(d.ngayVb) <= maxTs);
      }

      const cfg = cfgRes.config;
      const dateRangeLabel =
        fromDate || toDate
          ? `Từ ngày ${fromDate ? formatVnDateOnly(fromDate) : '...'} đến ngày ${toDate ? formatVnDateOnly(toDate) : '...'}`
          : undefined;

      const pdfBuffer = await generateRegisterPdfBuffer({
        coQuanChuQuan: cfg.coQuanChuQuan || 'UBND XÃ BA VÌ',
        tenTruong: cfg.tenTruong || 'TRƯỜNG TH&THCS BA VÌ',
        bookTitle,
        year,
        dateRangeLabel,
        includeNotes,
        nguoiLapSo: cfg.nguoiLapSo || '',
        thuTruongDonVi: cfg.thuTruongDonVi || '',
        documents: docs,
      });

      const safeFileName = `SO_THEO_DOI_${loaiSo}_NAM_${year}.pdf`;

      if (saveToDrive) {
        if (!['ADMIN', 'VAN_THU'].includes(user.role)) {
          return res.status(403).json({ ok: false, error: 'Chỉ Admin hoặc Văn thư mới được lưu PDF vào Google Drive.' });
        }
        const uploadRes = await callAppsScript(
          'uploadDriveFile',
          {
            fileName: safeFileName,
            mimeType: 'application/pdf',
            targetFolderKey: 'PDF_SO_THEO_DOI',
            base64Data: pdfBuffer.toString('base64'),
            logAction: 'XUAT_PDF_DRIVE',
          },
          { email: user.email, name: user.name }
        );
        return res.json(uploadRes);
      }

      callAppsScript(
        'appendLog',
        {
          hanhDong: 'XUAT_PDF',
          loaiDuLieu: 'SO_THEO_DOI',
          idDuLieu: `${loaiSo}_${year}`,
          noiDung: `Xuất PDF ${bookTitle} năm ${year} (${docs.length} văn bản)`,
        },
        { email: user.email, name: user.name }
      ).catch(() => {});

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
      return res.send(pdfBuffer);
    } catch (err: any) {
      return res.status(400).json({ ok: false, error: err?.message || 'Xuất PDF thất bại.' });
    }
  });

  // Excel export (download OR save directly to Google Drive EXCEL_XUAT_DU_LIEU)
  app.post('/api/export/excel', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = Number(req.body?.year) || new Date().getFullYear();
      const loaiSo = sanitizeString(req.body?.loaiSo || 'VB_NHA_TRUONG', 80);
      const bookTitle = sanitizeString(req.body?.bookTitle || 'SỔ THEO DÕI BAN HÀNH VĂN BẢN', 200);
      const includeNotes = req.body?.includeNotes !== false;
      const saveToDrive = Boolean(req.body?.saveToDrive);

      const [docsRes, cfgRes] = await Promise.all([
        callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
          'listDocuments',
          { namBanHanh: year, loaiSo },
          { email: user.email, name: user.name }
        ),
        callAppsScript<{ ok: boolean; config: SystemConfig }>('getConfig', {}, { email: user.email, name: user.name }),
      ]);

      const docs = sortDocumentsOfficial((docsRes.documents || []).map(normalizeDocumentDates));
      const cfg = cfgRes.config;

      const excelBuffer = buildExcelRegisterBuffer({
        coQuanChuQuan: cfg.coQuanChuQuan || 'UBND XÃ BA VÌ',
        tenTruong: cfg.tenTruong || 'TRƯỜNG TH&THCS BA VÌ',
        bookTitle,
        year,
        includeNotes,
        documents: docs,
      });

      const safeFileName = `SO_THEO_DOI_${loaiSo}_NAM_${year}.xlsx`;

      if (saveToDrive) {
        if (!['ADMIN', 'VAN_THU'].includes(user.role)) {
          return res.status(403).json({ ok: false, error: 'Chỉ Admin hoặc Văn thư mới được lưu Excel vào Google Drive.' });
        }
        const uploadRes = await callAppsScript(
          'uploadDriveFile',
          {
            fileName: safeFileName,
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            targetFolderKey: 'EXCEL_XUAT_DU_LIEU',
            base64Data: excelBuffer.toString('base64'),
            logAction: 'XUAT_EXCEL_DRIVE',
          },
          { email: user.email, name: user.name }
        );
        return res.json(uploadRes);
      }

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
      return res.send(excelBuffer);
    } catch (err: any) {
      return res.status(400).json({ ok: false, error: err?.message || 'Xuất Excel thất bại.' });
    }
  });

  // Log direct browser print event
  app.post('/api/print/log', async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const year = Number(req.body?.year) || new Date().getFullYear();
    const loaiSo = sanitizeString(req.body?.loaiSo, 80);
    await callAppsScript(
      'appendLog',
      {
        hanhDong: 'IN_SO',
        loaiDuLieu: 'SO_THEO_DOI',
        idDuLieu: `${loaiSo}_${year}`,
        noiDung: `In trực tiếp sổ ${loaiSo} năm ${year}`,
      },
      { email: user.email, name: user.name }
    ).catch(() => {});
    res.json({ ok: true });
  });

  // Backups (ADMIN only)
  app.get('/api/backup', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const result = await callAppsScript<{ ok: boolean; backups: SaoLuuItem[] }>(
        'listBackups',
        {},
        { email: user.email, name: user.name }
      );
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không tải được lịch sử sao lưu.' });
    }
  });

  app.post('/api/backup', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const year = req.body?.year ? String(req.body.year) : 'TAT_CA';
      const mode = sanitizeString(req.body?.mode || 'DRIVE_COPY', 32); // 'DRIVE_COPY' | 'EXCEL_DOWNLOAD'
      const ghiChu = sanitizeString(req.body?.ghiChu, 300);

      if (mode === 'EXCEL_DOWNLOAD') {
        const docsRes = await callAppsScript<{ ok: boolean; documents: VanBanRecord[] }>(
          'listDocuments',
          year !== 'TAT_CA' ? { namBanHanh: Number(year) } : {},
          { email: user.email, name: user.name }
        );
        const capRes = await callAppsScript<{ ok: boolean; items: CapSoRecord[] }>(
          'listHeldNumbers',
          year !== 'TAT_CA' ? { namBanHanh: Number(year) } : {},
          { email: user.email, name: user.name }
        );
        const khoRes = await callAppsScript<{ ok: boolean; items: KhoSoRecord[] }>(
          'listKhoSo',
          year !== 'TAT_CA' ? { nam: Number(year) } : {},
          { email: user.email, name: user.name }
        );

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(docsRes.documents || []), 'VAN_BAN');
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(capRes.items || []), 'CAP_SO');
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(
            (khoRes.items || []).map((k) => ({
              ...k,
              lichSuThaoTac: JSON.stringify(k.lichSuThaoTac || []),
            }))
          ),
          'KHO_SO'
        );
        const buf = Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));

        const now = new Date();
        const stamp = `${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, '0')}_${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
        const fileName = `BACKUP_SO_VAN_BAN_NAM_${year}_${stamp}.xlsx`;

        await callAppsScript(
          'appendLog',
          {
            hanhDong: 'SAO_LUU_EXCEL',
            loaiDuLieu: 'SAO_LUU',
            idDuLieu: fileName,
            noiDung: `Tải file Excel sao lưu (${year})`,
          },
          { email: user.email, name: user.name }
        ).catch(() => {});

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        return res.send(buf);
      }

      const result = await callAppsScript(
        'createBackup',
        { year, type: 'GOOGLE_SHEETS_COPY', ghiChu },
        { email: user.email, name: user.name }
      );
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ ok: false, error: err?.message || 'Sao lưu dữ liệu thất bại.' });
    }
  });

  // Configuration (ADMIN only, never returns secret value!)
  app.get('/api/config', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const runtime = getRuntimeConfigPublic();

    if (!isAppsScriptConfigured()) {
      return res.json({
        ok: true,
        config: {
          tenTruong: 'TRƯỜNG TH&THCS BA VÌ',
          coQuanChuQuan: 'UBND XÃ BA VÌ',
          diaChiTruong: '',
          nguoiLapSo: 'Văn thư Trường TH&THCS Ba Vì',
          thuTruongDonVi: 'Nguyễn Đức Bình',
          spreadsheetId: runtime.spreadsheetId,
          driveFolderId: runtime.driveFolderId,
          appsScriptUrl: runtime.appsScriptUrl,
          quyTacDanhSo: 'SMALLEST_UNUSED',
          allowedEmails: getBootstrapAdminEmail(),
          hasAppsScriptSecret: runtime.hasAppsScriptSecret,
          hasAppsScriptUrl: runtime.hasAppsScriptUrl,
          persistedConfigActive: runtime.persistedConfigActive,
          lastConnectedAt: runtime.lastConnectedAt,
        },
      });
    }

    try {
      const sheetCfg = await callAppsScript<{ ok: boolean; config: SystemConfig }>(
        'getConfig',
        {},
        { email: user.email, name: user.name }
      );
      return res.json({
        ok: true,
        config: {
          ...sheetCfg.config,
          appsScriptUrl: runtime.appsScriptUrl || sheetCfg.config.appsScriptUrl,
          spreadsheetId: runtime.spreadsheetId || extractGoogleResourceId(sheetCfg.config.spreadsheetId, 'sheet'),
          driveFolderId: runtime.driveFolderId || extractGoogleResourceId(sheetCfg.config.driveFolderId, 'folder'),
          hasAppsScriptSecret: runtime.hasAppsScriptSecret,
          hasAppsScriptUrl: runtime.hasAppsScriptUrl,
          persistedConfigActive: runtime.persistedConfigActive,
          lastConnectedAt: runtime.lastConnectedAt,
        },
      });
    } catch {
      return res.json({
        ok: true,
        config: {
          tenTruong: 'TRƯỜNG TH&THCS BA VÌ',
          coQuanChuQuan: 'UBND XÃ BA VÌ',
          diaChiTruong: '',
          nguoiLapSo: 'Văn thư Trường TH&THCS Ba Vì',
          thuTruongDonVi: 'Nguyễn Đức Bình',
          spreadsheetId: runtime.spreadsheetId,
          driveFolderId: runtime.driveFolderId,
          appsScriptUrl: runtime.appsScriptUrl,
          quyTacDanhSo: 'SMALLEST_UNUSED',
          allowedEmails: getBootstrapAdminEmail(),
          hasAppsScriptSecret: runtime.hasAppsScriptSecret,
          hasAppsScriptUrl: runtime.hasAppsScriptUrl,
          persistedConfigActive: runtime.persistedConfigActive,
          lastConnectedAt: runtime.lastConnectedAt,
        },
      });
    }
  });

  app.put('/api/config', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body || {};

      if (body.appsScriptUrl) {
        const check = validateAppsScriptUrl(body.appsScriptUrl);
        if (!check.valid) {
          return res.status(400).json({ ok: false, error: check.reason });
        }
      }

      const cleanSpreadsheetId =
        body.spreadsheetId !== undefined ? extractGoogleResourceId(sanitizeString(body.spreadsheetId, 300), 'sheet') : undefined;
      const cleanDriveFolderId =
        body.driveFolderId !== undefined ? extractGoogleResourceId(sanitizeString(body.driveFolderId, 300), 'folder') : undefined;

      // Persist connection config on server disk so subsequent sessions auto-connect
      updateRuntimeConfig({
        appsScriptUrl: body.appsScriptUrl !== undefined ? sanitizeString(body.appsScriptUrl, 500) : undefined,
        appsScriptSecret: body.appsScriptSecret ? sanitizeString(body.appsScriptSecret, 256) : undefined,
        spreadsheetId: cleanSpreadsheetId,
        driveFolderId: cleanDriveFolderId,
      });

      const status = await getSystemStatusObject(user.email, user.name);
      if (status.connected && status.initialized) {
        await callAppsScript(
          'saveConfig',
          {
            tenTruong: sanitizeString(body.tenTruong || 'TRƯỜNG TH&THCS BA VÌ', 200),
            coQuanChuQuan: sanitizeString(body.coQuanChuQuan || 'UBND XÃ BA VÌ', 200),
            diaChiTruong: sanitizeString(body.diaChiTruong, 300),
            nguoiLapSo: sanitizeString(body.nguoiLapSo, 160),
            thuTruongDonVi: sanitizeString(body.thuTruongDonVi, 160),
            spreadsheetId: sanitizeString(cleanSpreadsheetId || status.spreadsheetId, 128),
            driveFolderId: sanitizeString(cleanDriveFolderId || status.driveFolderId, 128),
            appsScriptUrl: sanitizeString(body.appsScriptUrl, 500),
            quyTacDanhSo: body.quyTacDanhSo === 'MAX_PLUS_ONE' ? 'MAX_PLUS_ONE' : 'SMALLEST_UNUSED',
            allowedEmails: sanitizeString(body.allowedEmails, 1000),
          },
          { email: user.email, name: user.name }
        );
      }

      res.json({ ok: true, status });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Lưu cấu hình thất bại.' });
    }
  });

  app.post('/api/config/reset-connection', requireRole('ADMIN'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      resetPersistedRuntimeConfig();
      const status = await getSystemStatusObject(user.email, user.name);
      res.json({ ok: true, status });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Không khôi phục được cấu hình mặc định.' });
    }
  });

  registerIncomingRoutes(app, withScopeLock);

  return app;
}
