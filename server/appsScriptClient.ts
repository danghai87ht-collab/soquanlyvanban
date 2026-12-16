import fs from 'fs';
import path from 'path';
import { URL } from 'url';

interface RuntimeAppsScriptConfig {
  appsScriptUrl: string;
  appsScriptSecret: string;
  spreadsheetId: string;
  driveFolderId: string;
  lastConnectedAt?: string;
  persistedFromFile?: boolean;
}

const PRIMARY_CONFIG_FILE = path.resolve(process.cwd(), '.connection-config.json');
const FALLBACK_CONFIG_FILE = path.resolve('/tmp', 'so-van-ban-connection-config.json');

export function extractGoogleResourceId(raw: string, kind: 'sheet' | 'folder' | 'any' = 'any'): string {
  const s = String(raw || '').trim();
  if (!s) return '';

  if (kind === 'sheet' || kind === 'any') {
    const sheetMatch = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,})/);
    if (sheetMatch) return sheetMatch[1];
  }
  if (kind === 'folder' || kind === 'any') {
    const folderMatch = s.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (folderMatch) return folderMatch[1];
  }
  const openIdMatch = s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (openIdMatch) return openIdMatch[1];

  // If someone accidentally pasted a non-ID URL we couldn't parse, leave cleaned token or empty if clearly URL
  if (/^https?:\/\//i.test(s)) {
    const genericId = s.match(/([a-zA-Z0-9_-]{20,})/);
    return genericId ? genericId[1] : s;
  }
  return s.replace(/^\/+|\/+$/g, '');
}

function readPersistedConfigFile(): Partial<RuntimeAppsScriptConfig> | null {
  for (const filePath of [PRIMARY_CONFIG_FILE, FALLBACK_CONFIG_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt or unreadable file and try fallback
    }
  }
  return null;
}

function writePersistedConfigFile(cfg: RuntimeAppsScriptConfig): boolean {
  const payload = JSON.stringify(
    {
      appsScriptUrl: cfg.appsScriptUrl,
      appsScriptSecret: cfg.appsScriptSecret,
      spreadsheetId: cfg.spreadsheetId,
      driveFolderId: cfg.driveFolderId,
      lastConnectedAt: cfg.lastConnectedAt || '',
      updatedAt: new Date().toISOString(),
    },
    null,
    2
  );

  for (const filePath of [PRIMARY_CONFIG_FILE, FALLBACK_CONFIG_FILE]) {
    try {
      fs.writeFileSync(filePath, payload, { encoding: 'utf-8', mode: 0o600 });
      return true;
    } catch {
      // Try next writable location
    }
  }
  return false;
}

function buildInitialConfig(): RuntimeAppsScriptConfig {
  const envUrl = (process.env.APPS_SCRIPT_URL || '').trim();
  const envSecret = (process.env.APPS_SCRIPT_SECRET || '').trim();
  const envSheetId = extractGoogleResourceId(process.env.GOOGLE_SPREADSHEET_ID || '', 'sheet');
  const envFolderId = extractGoogleResourceId(process.env.GOOGLE_DRIVE_FOLDER_ID || '', 'folder');

  const persisted = readPersistedConfigFile();
  const persistedUrl = persisted?.appsScriptUrl ? String(persisted.appsScriptUrl).trim() : '';
  const persistedSecret = persisted?.appsScriptSecret ? String(persisted.appsScriptSecret).trim() : '';
  const persistedSheetId = persisted?.spreadsheetId
    ? extractGoogleResourceId(String(persisted.spreadsheetId), 'sheet')
    : '';
  const persistedFolderId = persisted?.driveFolderId
    ? extractGoogleResourceId(String(persisted.driveFolderId), 'folder')
    : '';

  return {
    appsScriptUrl: persistedUrl || envUrl,
    appsScriptSecret: persistedSecret || envSecret,
    spreadsheetId: persistedSheetId || envSheetId,
    driveFolderId: persistedFolderId || envFolderId,
    lastConnectedAt: persisted?.lastConnectedAt ? String(persisted.lastConnectedAt) : undefined,
    persistedFromFile: Boolean(persisted && (persistedUrl || persistedSecret || persistedSheetId || persistedFolderId)),
  };
}

const runtimeConfig: RuntimeAppsScriptConfig = buildInitialConfig();

const ALLOWED_SCRIPT_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

export function validateAppsScriptUrl(rawUrl: string): { valid: boolean; reason?: string; normalized?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: false, reason: 'URL Web App không được để trống.' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, reason: 'Apps Script Web App URL bắt buộc phải dùng giao thức HTTPS.' };
    }
    if (!ALLOWED_SCRIPT_HOSTS.has(parsed.hostname.toLowerCase())) {
      return { valid: false, reason: 'URL chỉ được phép trỏ tới domain chính thức script.google.com.' };
    }
    if (!parsed.pathname.includes('/macros/s/') || !parsed.pathname.endsWith('/exec')) {
      return { valid: false, reason: 'URL Web App Google Apps Script phải có dạng .../macros/s/.../exec.' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, reason: 'Định dạng URL không hợp lệ.' };
  }
}

export function getRuntimeConfigPublic() {
  return {
    appsScriptUrl: runtimeConfig.appsScriptUrl,
    hasAppsScriptUrl: Boolean(runtimeConfig.appsScriptUrl),
    hasAppsScriptSecret: Boolean(runtimeConfig.appsScriptSecret),
    spreadsheetId: runtimeConfig.spreadsheetId,
    driveFolderId: runtimeConfig.driveFolderId,
    persistedConfigActive: Boolean(runtimeConfig.persistedFromFile),
    lastConnectedAt: runtimeConfig.lastConnectedAt || '',
  };
}

export function isAppsScriptConfigured(): boolean {
  return Boolean(runtimeConfig.appsScriptUrl && runtimeConfig.appsScriptSecret);
}

export function updateRuntimeConfig(
  partial: {
    appsScriptUrl?: string;
    appsScriptSecret?: string;
    spreadsheetId?: string;
    driveFolderId?: string;
    lastConnectedAt?: string;
  },
  persistToDisk = true
) {
  let changed = false;

  if (partial.appsScriptUrl !== undefined && partial.appsScriptUrl.trim() !== '') {
    const check = validateAppsScriptUrl(partial.appsScriptUrl);
    if (!check.valid) {
      throw new Error(check.reason || 'URL Apps Script không hợp lệ.');
    }
    if (runtimeConfig.appsScriptUrl !== check.normalized!) {
      runtimeConfig.appsScriptUrl = check.normalized!;
      changed = true;
    }
  }
  if (partial.appsScriptSecret !== undefined && partial.appsScriptSecret.trim() !== '') {
    const sec = partial.appsScriptSecret.trim();
    if (runtimeConfig.appsScriptSecret !== sec) {
      runtimeConfig.appsScriptSecret = sec;
      changed = true;
    }
  }
  if (partial.spreadsheetId !== undefined) {
    const cleaned = extractGoogleResourceId(partial.spreadsheetId, 'sheet');
    if (runtimeConfig.spreadsheetId !== cleaned) {
      runtimeConfig.spreadsheetId = cleaned;
      changed = true;
    }
  }
  if (partial.driveFolderId !== undefined) {
    const cleaned = extractGoogleResourceId(partial.driveFolderId, 'folder');
    if (runtimeConfig.driveFolderId !== cleaned) {
      runtimeConfig.driveFolderId = cleaned;
      changed = true;
    }
  }
  if (partial.lastConnectedAt !== undefined && partial.lastConnectedAt.trim() !== '') {
    runtimeConfig.lastConnectedAt = partial.lastConnectedAt.trim();
    changed = true;
  }

  if (persistToDisk && (changed || !runtimeConfig.persistedFromFile)) {
    const saved = writePersistedConfigFile(runtimeConfig);
    if (saved) {
      runtimeConfig.persistedFromFile = true;
    }
  }
}

export function resetPersistedRuntimeConfig() {
  for (const filePath of [PRIMARY_CONFIG_FILE, FALLBACK_CONFIG_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Ignore unlink errors
    }
  }
  runtimeConfig.appsScriptUrl = (process.env.APPS_SCRIPT_URL || '').trim();
  runtimeConfig.appsScriptSecret = (process.env.APPS_SCRIPT_SECRET || '').trim();
  runtimeConfig.spreadsheetId = extractGoogleResourceId(process.env.GOOGLE_SPREADSHEET_ID || '', 'sheet');
  runtimeConfig.driveFolderId = extractGoogleResourceId(process.env.GOOGLE_DRIVE_FOLDER_ID || '', 'folder');
  runtimeConfig.lastConnectedAt = undefined;
  runtimeConfig.persistedFromFile = false;
}

export interface ActorInfo {
  email: string;
  name: string;
}

// In-memory idempotency cache for critical mutations (e.g., issueNumber, saveDocument)
const idempotencyCache = new Map<string, { expiresAt: number; resultPromise: Promise<any> }>();

function cleanupIdempotencyCache() {
  const now = Date.now();
  for (const [k, v] of idempotencyCache.entries()) {
    if (v.expiresAt < now) {
      idempotencyCache.delete(k);
    }
  }
}

export async function callAppsScript<T = any>(
  action: string,
  data: Record<string, any> = {},
  actor: ActorInfo = { email: 'system@local', name: 'Hệ thống' },
  idempotencyKey?: string
): Promise<T> {
  if (!runtimeConfig.appsScriptUrl || !runtimeConfig.appsScriptSecret) {
    throw new Error('Chưa cấu hình APPS_SCRIPT_URL hoặc APPS_SCRIPT_SECRET trên backend.');
  }

  const urlCheck = validateAppsScriptUrl(runtimeConfig.appsScriptUrl);
  if (!urlCheck.valid) {
    throw new Error(urlCheck.reason || 'APPS_SCRIPT_URL không hợp lệ.');
  }

  if (idempotencyKey) {
    cleanupIdempotencyCache();
    const cacheKey = `${actor.email}:${action}:${idempotencyKey}`;
    const cached = idempotencyCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.resultPromise as Promise<T>;
    }

    const promise = executeAppsScriptPost<T>(urlCheck.normalized!, action, data, actor);
    idempotencyCache.set(cacheKey, {
      expiresAt: Date.now() + 60_000,
      resultPromise: promise,
    });
    try {
      return await promise;
    } catch (err) {
      // Do not cache failed attempts so user can retry safely
      idempotencyCache.delete(cacheKey);
      throw err;
    }
  }

  return executeAppsScriptPost<T>(urlCheck.normalized!, action, data, actor);
}

export class AppsScriptResponseError extends Error {
  payload: Record<string, any>;
  constructor(message: string, payload: Record<string, any> = {}) {
    super(message);
    this.name = 'AppsScriptResponseError';
    this.payload = payload;
  }
}

async function executeAppsScriptPost<T>(
  url: string,
  action: string,
  data: Record<string, any>,
  actor: ActorInfo
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      redirect: 'follow',
      signal: controller.signal,
      body: JSON.stringify({
        secret: runtimeConfig.appsScriptSecret,
        action,
        data,
        actor,
      }),
    });

    const text = await response.text();
    let parsed: any;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(
        `Google Apps Script trả về định dạng không phải JSON (HTTP ${response.status}). Hãy kiểm tra lại quyền triển khai "Anyone" của Web App.`
      );
    }

    if (!response.ok || !parsed || parsed.ok === false) {
      throw new AppsScriptResponseError(
        parsed?.error || `Lỗi Google Apps Script (HTTP ${response.status}).`,
        parsed && typeof parsed === 'object' ? parsed : {}
      );
    }

    return parsed as T;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Kết nối tới Google Apps Script bị quá thời gian (timeout 30s). Vui lòng thử lại.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
