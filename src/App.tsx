import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Home,
  FilePlus2,
  Search,
  BookOpen,
  Printer,
  Tags,
  Users,
  History,
  HardDriveDownload,
  Settings,
  Menu,
  X,
  BookmarkPlus,
  FilePlus,
  Archive,
  ListOrdered,
  ShieldAlert,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  CalendarClock,
  Inbox,
  Sparkles,
  ClipboardCheck,
  BellRing,
  FolderArchive,
  BarChart3,
  SlidersHorizontal,
} from 'lucide-react';
import { testFirestoreConnection } from './lib/firebase';
import { apiFetch } from './lib/api';
import { ToastContainer, ToastMessage } from './components/Toast';
import { DashboardView } from './components/DashboardView';
import { DocumentFormView } from './components/DocumentFormView';
import { SearchView } from './components/SearchView';
import { RegisterBookView } from './components/RegisterBookView';
import { PrintRegisterView } from './components/PrintRegisterView';
import { CatalogManagerView } from './components/CatalogManagerView';
import { UserManagerView } from './components/UserManagerView';
import { AuditLogView } from './components/AuditLogView';
import { BackupView } from './components/BackupView';
import { SettingsView } from './components/SettingsView';
import { ReserveNumbersView } from './components/ReserveNumbersView';
import { SupplementNumberView } from './components/SupplementNumberView';
import { AutoReserveManagerView } from './components/AutoReserveManagerView';
import {
  CancelledNumbersView,
  HeldPoolView,
  NumberHistoryView,
} from './components/NumberPoolViews';
import { IncomingRegisterView } from './components/IncomingRegisterView';
import { IncomingUploadAiView } from './components/IncomingUploadAiView';
import { IncomingTasksView } from './components/IncomingTasksView';
import { IncomingDeadlinesView } from './components/IncomingDeadlinesView';
import { IncomingArchiveView } from './components/IncomingArchiveView';
import { IncomingStatsView } from './components/IncomingStatsView';
import { IncomingSettingsView } from './components/IncomingSettingsView';
import type { CapSoRecord, DanhMucItem, KhoSoRecord, SystemStatus, UserRole, VanBanRecord } from './types';

interface AuthMeResponse {
  ok: boolean;
  user: {
    uid: string;
    email: string;
    name: string;
    picture?: string;
    role: UserRole;
  };
  systemStatus: SystemStatus;
}

type NavKey =
  | 'trang-chu'
  | 'nhap-van-ban'
  | 'giu-so'
  | 'quan-ly-giu-so'
  | 'bo-sung-so'
  | 'kho-so-da-giu'
  | 'lich-su-cap-so'
  | 'so-da-huy'
  | 'tra-cuu'
  | 'so-theo-doi'
  | 'in-dong-so'
  | 'danh-muc'
  | 'nguoi-dung'
  | 'nhat-ky'
  | 'sao-luu'
  | 'cai-dat'
  | 'so-cong-van-den'
  | 'tai-cong-van-den'
  | 'nhiem-vu-cong-van'
  | 'han-bao-cao'
  | 'kho-luu-tru'
  | 'thong-ke-cvd'
  | 'cai-dat-cvd';

const DEFAULT_ADMIN_USER: AuthMeResponse['user'] = {
  uid: 'admin-direct',
  email: 'danghai87ht@gmail.com',
  name: 'Quản trị viên hệ thống',
  role: 'ADMIN',
};

export default function App() {
  const [sessionUser, setSessionUser] = useState<AuthMeResponse['user']>(DEFAULT_ADMIN_USER);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);

  const [activeTab, setActiveTab] = useState<NavKey>('trang-chu');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeYear, setActiveYear] = useState<number>(new Date().getFullYear());

  const [catalogs, setCatalogs] = useState<DanhMucItem[]>([]);
  const [recentDocs, setRecentDocs] = useState<VanBanRecord[]>([]);
  const [resumeCapSo, setResumeCapSo] = useState<CapSoRecord | null>(null);
  const [selectedSupplementSo, setSelectedSupplementSo] = useState<KhoSoRecord | null>(null);
  const [selectedIncomingMaHoSo, setSelectedIncomingMaHoSo] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [checkingConnection, setCheckingConnection] = useState<boolean>(true);
  const [connectionChecked, setConnectionChecked] = useState<boolean>(false);
  const [showConnectionAlertModal, setShowConnectionAlertModal] = useState<boolean>(false);
  const [autoDiagnoseOnOpen, setAutoDiagnoseOnOpen] = useState<boolean>(false);

  const verifyInFlightRef = useRef<Promise<void> | null>(null);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const loadSharedData = useCallback(async (status: SystemStatus | null) => {
    if (!status?.connected || !status?.initialized) return;
    try {
      const [catRes, docRes] = await Promise.all([
        apiFetch<{ ok: boolean; items: DanhMucItem[] }>('/api/catalogs'),
        apiFetch<{ ok: boolean; items: VanBanRecord[] }>('/api/documents?page=1&pageSize=100&sort=newest'),
      ]);
      setCatalogs(catRes.items || []);
      setRecentDocs(docRes.items || []);
    } catch {
      // Handled per-view
    }
  }, []);

  const verifyBackendSession = useCallback(
    async (isStartupCheck = false) => {
      if (verifyInFlightRef.current) {
        return verifyInFlightRef.current;
      }
      const task = (async () => {
        setCheckingConnection(true);
        try {
          const res = await apiFetch<AuthMeResponse>('/api/auth/me');
          if (res.user) setSessionUser(res.user);
          setSystemStatus(res.systemStatus);
          const ready = Boolean(res.systemStatus?.connected && res.systemStatus?.initialized);
          if (ready) {
            setShowConnectionAlertModal(false);
            await loadSharedData(res.systemStatus);
            if (!isStartupCheck) {
              notify('success', 'Đã tự động kết nối lại thành công với CSDL Google Sheets.');
            }
          } else if (isStartupCheck) {
            setShowConnectionAlertModal(true);
            notify('error', 'Phần mềm chưa tự động kết nối được với CSDL. Vui lòng kiểm tra kết nối!');
          }
        } catch (err: any) {
          const fallbackStatus: SystemStatus = {
            connected: false,
            configured: false,
            initialized: false,
            spreadsheetId: '',
            spreadsheetUrl: '',
            driveFolderId: '',
            driveFolderUrl: '',
            subfolders: {},
            message: err?.message || 'Không kết nối được tới máy chủ backend để kiểm tra CSDL.',
            checkedAt: new Date().toISOString(),
          };
          setSystemStatus(fallbackStatus);
          if (isStartupCheck) {
            setShowConnectionAlertModal(true);
            notify('error', 'Chưa kết nối được với CSDL hệ thống. Vui lòng kiểm tra kết nối!');
          }
        } finally {
          setCheckingConnection(false);
          setConnectionChecked(true);
          verifyInFlightRef.current = null;
        }
      })();
      verifyInFlightRef.current = task;
      return task;
    },
    [loadSharedData, notify]
  );

  useEffect(() => {
    testFirestoreConnection();
    verifyBackendSession(true);
  }, [verifyBackendSession]);

  const navItems: {
    key: NavKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    roles: UserRole[];
    group: 'OUTGOING' | 'INCOMING' | 'SYSTEM';
  }[] = [
    { key: 'trang-chu', label: 'Trang chủ', icon: Home, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'], group: 'OUTGOING' },
    { key: 'nhap-van-ban', label: 'Nhập văn bản', icon: FilePlus2, roles: ['ADMIN', 'VAN_THU'], group: 'OUTGOING' },
    { key: 'giu-so', label: 'Giữ số văn bản', icon: BookmarkPlus, roles: ['ADMIN', 'VAN_THU'], group: 'OUTGOING' },
    { key: 'quan-ly-giu-so', label: 'Quản lý giữ số văn bản', icon: CalendarClock, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_DUNG'], group: 'OUTGOING' },
    { key: 'bo-sung-so', label: 'Bổ sung số văn bản', icon: FilePlus, roles: ['ADMIN', 'VAN_THU'], group: 'OUTGOING' },
    { key: 'kho-so-da-giu', label: 'Kho số đã giữ', icon: Archive, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_DUNG'], group: 'OUTGOING' },
    { key: 'lich-su-cap-so', label: 'Lịch sử cấp số', icon: ListOrdered, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_DUNG'], group: 'OUTGOING' },
    { key: 'so-da-huy', label: 'Quản lý số đã hủy', icon: ShieldAlert, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_DUNG'], group: 'OUTGOING' },
    { key: 'tra-cuu', label: 'Tra cứu văn bản', icon: Search, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'], group: 'OUTGOING' },
    { key: 'so-theo-doi', label: 'Sổ theo dõi', icon: BookOpen, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'], group: 'OUTGOING' },
    { key: 'in-dong-so', label: 'In và đóng sổ', icon: Printer, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_DUNG'], group: 'OUTGOING' },
    // 7 new incoming documents + AI + deadlines views
    { key: 'so-cong-van-den', label: 'Sổ công văn đến', icon: Inbox, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'], group: 'INCOMING' },
    { key: 'tai-cong-van-den', label: 'Tải công văn và AI phân tích', icon: Sparkles, roles: ['ADMIN', 'VAN_THU'], group: 'INCOMING' },
    { key: 'nhiem-vu-cong-van', label: 'Nhiệm vụ được giao', icon: ClipboardCheck, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'], group: 'INCOMING' },
    { key: 'han-bao-cao', label: 'Hạn báo cáo và nhắc việc', icon: BellRing, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'], group: 'INCOMING' },
    { key: 'kho-luu-tru', label: 'Kho lưu trữ công văn', icon: FolderArchive, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'], group: 'INCOMING' },
    { key: 'thong-ke-cvd', label: 'Báo cáo thống kê', icon: BarChart3, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN', 'NGUOI_DUNG'], group: 'INCOMING' },
    { key: 'cai-dat-cvd', label: 'Cài đặt phân hệ', icon: SlidersHorizontal, roles: ['ADMIN', 'VAN_THU', 'LANH_DAO'], group: 'INCOMING' },
    // System administration
    { key: 'danh-muc', label: 'Quản lý danh mục', icon: Tags, roles: ['ADMIN', 'VAN_THU'], group: 'SYSTEM' },
    { key: 'nguoi-dung', label: 'Quản lý người dùng', icon: Users, roles: ['ADMIN'], group: 'SYSTEM' },
    { key: 'nhat-ky', label: 'Nhật ký thao tác', icon: History, roles: ['ADMIN'], group: 'SYSTEM' },
    { key: 'sao-luu', label: 'Sao lưu dữ liệu', icon: HardDriveDownload, roles: ['ADMIN'], group: 'SYSTEM' },
    { key: 'cai-dat', label: 'Cài đặt', icon: Settings, roles: ['ADMIN'], group: 'SYSTEM' },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(sessionUser.role));
  const isTabAllowed = visibleNav.some((item) => item.key === activeTab);
  const currentLabel = navItems.find((i) => i.key === activeTab)?.label || 'Trang chủ';
  const isDbReady = Boolean(systemStatus?.connected && systemStatus?.initialized);

  const handleSelectTab = (key: string) => {
    if (!visibleNav.some((item) => item.key === key)) {
      setActiveTab('trang-chu');
      setMobileMenuOpen(false);
      notify('error', 'Bạn không có quyền truy cập chức năng này.');
      return;
    }
    setActiveTab(key as NavKey);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar Desktop + Mobile Drawer */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold tracking-wide text-blue-700">UBND XÃ BA VÌ</p>
            <h1 className="font-display text-sm font-bold text-slate-900">TRƯỜNG TH&THCS BA VÌ</h1>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {(['OUTGOING', 'INCOMING', 'SYSTEM'] as const).map((groupKey) => {
            const groupItems = visibleNav.filter((i) => i.group === groupKey);
            if (groupItems.length === 0) return null;
            const groupLabel =
              groupKey === 'OUTGOING'
                ? 'Văn bản đi & Cấp số'
                : groupKey === 'INCOMING'
                  ? 'Công văn đến & AI'
                  : 'Hệ thống';
            return (
              <div key={groupKey} className={groupKey !== 'OUTGOING' ? 'pt-3' : ''}>
                <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  {groupLabel}
                </p>
                <div className="space-y-0.5">
                  {groupItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleSelectTab(item.key)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                          active
                            ? 'bg-blue-700 text-white'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{sessionUser.name}</p>
            <p className="truncate text-xs text-slate-500">
              {sessionUser.email} · {sessionUser.role}
            </p>
          </div>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="hidden font-medium text-slate-500 sm:inline">
                Sổ theo dõi ban hành văn bản
              </span>
              <span className="hidden text-slate-400 sm:inline">/</span>
              <span className="font-semibold text-slate-900">{currentLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {checkingConnection ? (
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-700" />
                <span className="hidden sm:inline">Đang tự động kết nối CSDL...</span>
              </span>
            ) : isDbReady ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">CSDL: Đã tự động kết nối</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAutoDiagnoseOnOpen(true);
                  setShowConnectionAlertModal(false);
                  setActiveTab('cai-dat');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 hover:bg-amber-100"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                <span>Chưa kết nối CSDL · Kiểm tra ngay</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-[1360px] p-4 sm:p-6">
          {connectionChecked && !checkingConnection && !isDbReady && activeTab !== 'cai-dat' && (
            <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">
                    Phần mềm chưa tự động kết nối được với CSDL Google Sheets / Google Drive.
                  </p>
                  <p className="text-xs text-amber-900">
                    {systemStatus?.message || 'Vui lòng vào Cài đặt hệ thống để kiểm tra kết nối và lưu cấu hình 1 lần.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => verifyBackendSession(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Thử kết nối lại</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoDiagnoseOnOpen(true);
                    setShowConnectionAlertModal(false);
                    setActiveTab('cai-dat');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Kiểm tra kết nối (Cài đặt)</span>
                </button>
              </div>
            </div>
          )}
          {!isTabAllowed ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
              <p className="font-semibold text-red-800">Không có quyền truy cập chức năng này.</p>
              <button
                type="button"
                onClick={() => setActiveTab('trang-chu')}
                className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Quay về Trang chủ
              </button>
            </div>
          ) : (
            <>
          {activeTab === 'trang-chu' && (
            <DashboardView
              year={activeYear}
              onYearChange={setActiveYear}
              systemStatus={systemStatus}
              userRole={sessionUser.role}
              onNavigate={handleSelectTab}
              onNotify={notify}
            />
          )}

          {activeTab === 'nhap-van-ban' && sessionUser.role !== 'NGUOI_DUNG' && (
            <DocumentFormView
              catalogs={catalogs}
              recentDocs={recentDocs}
              userRole={sessionUser.role}
              resumeCapSo={resumeCapSo}
              onClearResume={() => setResumeCapSo(null)}
              onSavedSuccess={() => loadSharedData(systemStatus)}
              onNotify={notify}
            />
          )}

          {activeTab === 'giu-so' && sessionUser.role !== 'NGUOI_DUNG' && (
            <ReserveNumbersView
              catalogs={catalogs}
              defaultYear={activeYear}
              userRole={sessionUser.role}
              onReservedSuccess={() => loadSharedData(systemStatus)}
              onJumpToSupplement={(rec) => {
                setSelectedSupplementSo(rec);
                setActiveTab('bo-sung-so');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'quan-ly-giu-so' && (
            <AutoReserveManagerView
              catalogs={catalogs}
              defaultYear={activeYear}
              userRole={sessionUser.role}
              onDataChanged={() => loadSharedData(systemStatus)}
              onNotify={notify}
            />
          )}

          {activeTab === 'bo-sung-so' && sessionUser.role !== 'NGUOI_DUNG' && (
            <SupplementNumberView
              catalogs={catalogs}
              preselectedRecord={selectedSupplementSo}
              onClearPreselected={() => setSelectedSupplementSo(null)}
              onSupplementedSuccess={() => loadSharedData(systemStatus)}
              onNotify={notify}
            />
          )}

          {activeTab === 'kho-so-da-giu' && (
            <HeldPoolView
              catalogs={catalogs}
              defaultYear={activeYear}
              userRole={sessionUser.role}
              onNotify={notify}
              onDataChanged={() => loadSharedData(systemStatus)}
              onJumpToSupplement={(rec) => {
                setSelectedSupplementSo(rec);
                setActiveTab('bo-sung-so');
              }}
            />
          )}

          {activeTab === 'lich-su-cap-so' && (
            <NumberHistoryView
              catalogs={catalogs}
              defaultYear={activeYear}
              userRole={sessionUser.role}
              onNotify={notify}
              onDataChanged={() => loadSharedData(systemStatus)}
            />
          )}

          {activeTab === 'so-da-huy' && (
            <CancelledNumbersView
              catalogs={catalogs}
              defaultYear={activeYear}
              userRole={sessionUser.role}
              onNotify={notify}
              onDataChanged={() => loadSharedData(systemStatus)}
            />
          )}

          {activeTab === 'tra-cuu' && (
            <SearchView
              catalogs={catalogs}
              userRole={sessionUser.role}
              defaultYear={activeYear}
              onNotify={notify}
              onDocUpdated={() => loadSharedData(systemStatus)}
            />
          )}

          {activeTab === 'so-theo-doi' && (
            <RegisterBookView
              catalogs={catalogs}
              userRole={sessionUser.role}
              defaultYear={activeYear}
              onResumeCapSo={(cap) => {
                setResumeCapSo(cap);
                setActiveTab('nhap-van-ban');
              }}
              onDataChanged={() => loadSharedData(systemStatus)}
              onNotify={notify}
            />
          )}

          {activeTab === 'in-dong-so' && (
            <PrintRegisterView
              catalogs={catalogs}
              defaultYear={activeYear}
              userRole={sessionUser.role}
              onNotify={notify}
            />
          )}

          {activeTab === 'danh-muc' && sessionUser.role !== 'NGUOI_DUNG' && (
            <CatalogManagerView
              catalogs={catalogs}
              userRole={sessionUser.role}
              onChanged={() => loadSharedData(systemStatus)}
              onNotify={notify}
            />
          )}

          {activeTab === 'nguoi-dung' && sessionUser.role === 'ADMIN' && (
            <UserManagerView currentUserEmail={sessionUser.email} onNotify={notify} />
          )}

          {activeTab === 'nhat-ky' && sessionUser.role === 'ADMIN' && <AuditLogView onNotify={notify} />}

          {activeTab === 'sao-luu' && sessionUser.role === 'ADMIN' && (
            <BackupView defaultYear={activeYear} onNotify={notify} />
          )}

          {activeTab === 'cai-dat' && sessionUser.role === 'ADMIN' && (
            <SettingsView
              systemStatus={systemStatus}
              autoTriggerDiagnose={autoDiagnoseOnOpen}
              onAutoDiagnoseConsumed={() => setAutoDiagnoseOnOpen(false)}
              onStatusUpdated={() => verifyBackendSession(false)}
              onNotify={notify}
            />
          )}

          {activeTab === 'so-cong-van-den' && (
            <IncomingRegisterView
              userRole={sessionUser.role}
              onJumpToUpload={(maHoSo) => {
                setSelectedIncomingMaHoSo(maHoSo || null);
                setActiveTab('tai-cong-van-den');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'tai-cong-van-den' && ['ADMIN', 'VAN_THU'].includes(sessionUser.role) && (
            <IncomingUploadAiView
              userRole={sessionUser.role}
              preselectedMaHoSo={selectedIncomingMaHoSo}
              onClearPreselected={() => setSelectedIncomingMaHoSo(null)}
              onConfirmedSuccess={() => loadSharedData(systemStatus)}
              onNotify={notify}
            />
          )}

          {activeTab === 'nhiem-vu-cong-van' && (
            <IncomingTasksView userRole={sessionUser.role} onNotify={notify} />
          )}

          {activeTab === 'han-bao-cao' && (
            <IncomingDeadlinesView userRole={sessionUser.role} onNotify={notify} />
          )}

          {activeTab === 'kho-luu-tru' &&
            ['ADMIN', 'VAN_THU', 'LANH_DAO', 'NGUOI_THUC_HIEN'].includes(sessionUser.role) && (
              <IncomingArchiveView onNotify={notify} />
            )}

          {activeTab === 'thong-ke-cvd' && <IncomingStatsView onNotify={notify} />}

          {activeTab === 'cai-dat-cvd' &&
            ['ADMIN', 'VAN_THU', 'LANH_DAO'].includes(sessionUser.role) && (
              <IncomingSettingsView userRole={sessionUser.role} onNotify={notify} />
            )}
            </>
          )}
        </main>
      </div>

      {showConnectionAlertModal && connectionChecked && !checkingConnection && !isDbReady && activeTab !== 'cai-dat' && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-amber-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Cần kiểm tra kết nối cơ sở dữ liệu
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Khi khởi động, phần mềm chưa thể tự động kết nối hoàn chỉnh tới CSDL Google Sheets và Google Drive.
                </p>
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
                  <strong>Chi tiết:</strong>{' '}
                  {systemStatus?.message || 'Chưa có cấu hình Google Apps Script hoặc chưa khởi tạo Google Sheets/Drive.'}
                </div>
                <p className="mt-2.5 text-xs text-slate-500">
                  Chỉ cần cấu hình và kiểm tra kết nối thành công 1 lần trong mục Cài đặt hệ thống, các lần mở phần mềm sau sẽ tự động kết nối.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConnectionAlertModal(false)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Để sau
              </button>
              <button
                type="button"
                onClick={() => verifyBackendSession(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Thử kết nối lại</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoDiagnoseOnOpen(true);
                  setShowConnectionAlertModal(false);
                  setActiveTab('cai-dat');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Kiểm tra kết nối ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
