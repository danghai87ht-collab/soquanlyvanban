import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Request, Response, NextFunction } from 'express';
import type { UserRole } from '../src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function resolveFirebaseConfigPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(__dirname, '..', 'firebase-applet-config.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function loadFirebaseProjectId(): string {
  const envProjectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  if (envProjectId && envProjectId !== 'remixed-project-id') {
    return envProjectId;
  }

  const configPath = resolveFirebaseConfigPath();
  if (!configPath) {
    throw new Error('Thiếu file firebase-applet-config.json hoặc biến môi trường FIREBASE_PROJECT_ID.');
  }
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  if (!raw.projectId || raw.projectId === 'remixed-project-id') {
    throw new Error('Firebase chưa được cấu hình hợp lệ.');
  }
  return raw.projectId;
}

export function getBootstrapAdminEmail(): string {
  return (process.env.BOOTSTRAP_ADMIN_EMAIL || 'danghai87ht@gmail.com').toLowerCase().trim();
}

export interface AuthenticatedUser {
  uid: string;
  email: string;
  name: string;
  picture?: string;
  role: UserRole;
  status: 'HOAT_DONG' | 'KHOA';
  source: 'GOOGLE_SHEETS' | 'BOOTSTRAP';
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

export async function verifyRequestAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const adminEmail = getBootstrapAdminEmail();
  req.authUser = {
    uid: 'admin-direct',
    email: adminEmail,
    name: 'Quản trị viên hệ thống',
    role: 'ADMIN',
    status: 'HOAT_DONG',
    source: 'BOOTSTRAP',
  };
  return next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const user = req.authUser;
    if (!user) {
      return res.status(401).json({ ok: false, error: 'Chưa xác thực.' });
    }
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({
        ok: false,
        error: `Bạn không có quyền thực hiện thao tác này. Yêu cầu vai trò: ${allowedRoles.join(' hoặc ')}.`,
      });
    }
    return next();
  };
}
