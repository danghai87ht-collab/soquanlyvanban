export type UserRole = 'ADMIN' | 'VAN_THU' | 'LANH_DAO' | 'NGUOI_THUC_HIEN' | 'NGUOI_DUNG';
export type UserStatus = 'HOAT_DONG' | 'KHOA';
export type CapSoStatus = 'DANG_GIU' | 'DA_BAN_HANH' | 'DA_HUY' | 'DA_GIAI_PHONG';
export type KhoSoStatus = 'CON_TRONG' | 'DA_GIU' | 'DA_SU_DUNG' | 'DA_HUY' | 'DA_GIAI_PHONG';
export type CatalogGroup =
  | 'LOAI_SO'
  | 'KY_HIEU_VB'
  | 'NGUOI_KY'
  | 'NOI_NHAN'
  | 'DON_VI_LUU'
  | 'NGUOI_LAP_SO'
  | 'THU_TRUONG_DON_VI';

export interface AppUser {
  email: string;
  hoTen: string;
  vaiTro: UserRole;
  trangThai: UserStatus;
  ngayTao: string;
  nguoiTao: string;
}

export interface OutgoingAttachmentItem {
  fileId: string;
  fileName: string;
  url: string;
  uploadedAt?: string;
  uploadedBy?: string;
  mimeType?: string;
  size?: number;
}

export interface VanBanRecord {
  id: string;
  stt: number;
  soVb: string;
  kyHieuVb: string;
  ngayVb: string; // DD/MM/YYYY
  tenLoaiTrichYeu: string;
  nguoiKy: string;
  noiNhan: string;
  donViNguoiNhanBanLuu: string;
  soLuongBan: string;
  ngayChuyen: string;
  ghiChu: string;
  loaiSo: string; // Mã loại sổ or Tên loại sổ (we store Mã loại sổ for consistency and map display name)
  namBanHanh: number;
  ngayDuKien: string; // YYYY-MM-DD or DD/MM/YYYY
  trangThai: string; // 'DA_BAN_HANH' | 'IMPORT_EXCEL' | 'DA_HUY'
  nguoiTao: string;
  ngayTao: string;
  nguoiCapNhat: string;
  ngayCapNhat: string;
  idCapSo: string;
  hasAttachment?: string; // 'Có' | 'Không'
  attachmentFileIds?: string;
  attachmentFileNames?: string;
  attachmentUrls?: string;
  attachmentUploadTime?: string;
  attachmentUploadedBy?: string;
  attachments?: OutgoingAttachmentItem[];
}

export type AutoReserveMilestone = 'NGAY_15' | 'NGAY_28';
export type AutoReserveMethod = 'TU_DONG' | 'THU_CONG';
export type AutoReserveHistoryStatus = 'THANH_CONG' | 'LOI' | 'BO_QUA';

export interface CapSoRecord {
  idCapSo: string;
  loaiSo: string;
  namBanHanh: number;
  soVb: string;
  kyHieuVb: string;
  ngayDuKien: string;
  nguoiCap: string;
  emailNguoiCap: string;
  thoiDiemCap: string;
  trangThai: CapSoStatus;
  idVanBan: string;
  lyDoHuy: string;
  thoiDiemHuy: string;
  ngayGiuSo?: string;
  mocGiuSo?: AutoReserveMilestone | '';
  phuongThuc?: AutoReserveMethod | '';
  idLich?: string;
}

export interface AutoReserveConfig {
  enabled: boolean;
  milestones: AutoReserveMilestone[];
  defaultQuantity: 1 | 3 | 5 | 10 | 20;
  customQuantity: number | null;
  loaiSo: string;
  nam: number;
  kyHieuVb: string;
  hourVn: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface LichSuGiuSoRecord {
  idLich: string;
  loaiSo: string;
  nam: number;
  mocGiu: string;
  ngayGiu: string;
  ngayDuKien: string;
  soLuong: number;
  danhSachSo: string;
  phuongThuc: AutoReserveMethod;
  thoiGianThucHien: string;
  trangThai: AutoReserveHistoryStatus;
  nguyenNhanLoi: string;
}

export interface MatchingHeldResult {
  loaiSo: string;
  ngayDuKien: string;
  namBanHanh: number;
  exactMatches: CapSoRecord[];
  otherDateHeld: CapSoRecord[];
}

export interface KhoSoHistoryEntry {
  thoiGian: string;
  nguoiThucHien: string;
  email: string;
  hanhDong: string;
  trangThaiTruoc: string;
  trangThaiSau: string;
  ghiChu: string;
}

export interface KhoSoRecord {
  idSo: string;
  loaiSo: string;
  soThuTu: number;
  soVb: string;
  nam: number;
  ngayGiuSo: string; // YYYY-MM-DD
  ngayBanHanh: string; // DD/MM/YYYY
  idVanBan: string;
  trangThai: KhoSoStatus;
  nguoiGiuSo: string;
  nguoiSuDung: string;
  thoiGianTao: string;
  thoiGianCap: string;
  lyDo: string;
  ghiChu: string;
  kyHieuVb: string;
  lichSuThaoTac: KhoSoHistoryEntry[];
}

export interface ReserveConflictItem {
  soThuTu: number;
  soVb: string;
  trangThai: KhoSoStatus;
  ngayLienQuan: string; // DD/MM/YYYY
  lyDo: string;
}

export interface ReservePreviewResult {
  valid: boolean;
  loaiSo: string;
  nam: number;
  ngayGiuSo: string; // YYYY-MM-DD
  ngayGiuSoVn: string; // DD/MM/YYYY
  soLuong: number;
  proposedNumbers: { soThuTu: number; soVb: string }[];
  conflicts: ReserveConflictItem[];
  warningMessage: string;
}

export interface DanhMucItem {
  id: string;
  nhom: CatalogGroup;
  ten: string;
  ma: string;
  kyHieuMacDinh: string;
  nguoiKyMacDinh: string;
  trangThai: 'HOAT_DONG' | 'AN';
  thuTu: number;
  ghiChu: string;
}

export interface NhatKyItem {
  id: string;
  thoiGian: string;
  emailNguoiDung: string;
  hoTen: string;
  hanhDong: string;
  loaiDuLieu: string;
  idDuLieu: string;
  noiDung: string;
  duLieuTruoc: string;
  duLieuSau: string;
}

export interface SaoLuuItem {
  id: string;
  thoiGian: string;
  tenFile: string;
  loaiSaoLuu: string;
  nam: string;
  driveFileId: string;
  driveUrl: string;
  nguoiThucHien: string;
  ghiChu: string;
}

export interface SystemConfig {
  tenTruong: string;
  coQuanChuQuan: string;
  diaChiTruong: string;
  nguoiLapSo: string;
  thuTruongDonVi: string;
  spreadsheetId: string;
  driveFolderId: string;
  appsScriptUrl: string;
  quyTacDanhSo: 'SMALLEST_UNUSED' | 'MAX_PLUS_ONE';
  allowedEmails: string;
  hasAppsScriptSecret?: boolean;
  hasAppsScriptUrl?: boolean;
  persistedConfigActive?: boolean;
  lastConnectedAt?: string;
}

export interface SystemStatus {
  connected: boolean;
  configured: boolean;
  initialized: boolean;
  spreadsheetId: string;
  spreadsheetUrl: string;
  driveFolderId: string;
  driveFolderUrl: string;
  subfolders: Record<string, string>;
  message: string;
  checkedAt: string;
  persistedConfigActive?: boolean;
  lastConnectedAt?: string;
}

export interface DiagnosticCheckItem {
  ok: boolean;
  label: string;
  detail: string;
  actionHint?: string;
}

export interface SystemDiagnostics {
  overallOk: boolean;
  checkedAt: string;
  checkedAtVn: string;
  latencyMs: number;
  firebase: DiagnosticCheckItem & {
    projectId: string;
    tokenVerified: boolean;
    verifiedEmail: string;
  };
  appsScript: DiagnosticCheckItem & {
    urlConfigured: boolean;
    urlValid: boolean;
    secretConfigured: boolean;
    reachable: boolean;
  };
  googleSheets: DiagnosticCheckItem & {
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheetsFound: string[];
    missingSheets: string[];
    vanBanRows: number;
    capSoRows: number;
    nguoiDungRows: number;
  };
  googleDrive: DiagnosticCheckItem & {
    driveFolderId: string;
    driveFolderUrl: string;
    subfoldersFound: string[];
    missingSubfolders: string[];
  };
  numbering: DiagnosticCheckItem & {
    lockServiceOk: boolean;
    sampleNextNumber: string;
  };
  pdfExport: DiagnosticCheckItem;
  envVars: {
    APPS_SCRIPT_URL: boolean;
    APPS_SCRIPT_SECRET: boolean;
    BOOTSTRAP_ADMIN_EMAIL: boolean;
    GOOGLE_SPREADSHEET_ID: boolean;
    GOOGLE_DRIVE_FOLDER_ID: boolean;
  };
}

export interface DashboardStats {
  year: number;
  totalInYear: number;
  issuedInYear: number;
  heldNumbers: number;
  cancelledNumbers: number;
  byMonth: { month: number; count: number }[];
  byBookType: { loaiSo: string; tenSo: string; count: number }[];
  recentDocuments: VanBanRecord[];
}

export interface ImportRowPreview {
  rowIndex: number;
  sheetName: string;
  loaiSo: string;
  namBanHanh: number;
  stt: string;
  soVb: string;
  kyHieuVb: string;
  ngayVb: string;
  tenLoaiTrichYeu: string;
  nguoiKy: string;
  noiNhan: string;
  donViNguoiNhanBanLuu: string;
  soLuongBan: string;
  ngayChuyen: string;
  ghiChu: string;
  status: 'VALID' | 'DUPLICATE' | 'ERROR';
  reason?: string;
}

export interface ImportPreviewResult {
  fileName: string;
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  errorRows: number;
  rows: ImportRowPreview[];
}

// =========================================================================
// PHÂN HỆ QUẢN LÝ CÔNG VĂN ĐẾN – AI PHÂN TÍCH VÀ NHẮC HẠN BÁO CÁO
// =========================================================================

export type IncomingDocStatus = 'CHO_XAC_NHAN' | 'DA_GHI_SO' | 'DA_HUY';
export type IncomingEntryMethod = 'NHAP_TRUC_TIEP' | 'TAI_FILE_AI';
export type IncomingUrgencyLevel = 'BINH_THUONG' | 'KHAN' | 'THUONG_KHAN' | 'HOA_TOC';
export type IncomingTaskStatus =
  | 'Chưa thực hiện'
  | 'Đang thực hiện'
  | 'Chờ tổng hợp'
  | 'Chờ duyệt'
  | 'Đã hoàn thành'
  | 'Đã nộp báo cáo'
  | 'Quá hạn'
  | 'Tạm dừng';

export type DeadlineAlertLevel =
  | 'BINH_THUONG'
  | 'SAP_DEN_HAN'
  | 'CAN_UU_TIEN'
  | 'HAN_CUOI'
  | 'QUA_HAN'
  | 'HOAN_THANH';

export interface IncomingStaffOption {
  name: string;
  roleLabel?: string;
  email?: string;
  source: 'USER' | 'CATALOG';
}

export interface IncomingTaskReportFile {
  maFile: string;
  tenFile: string;
  driveFileId: string;
  urlDrive: string;
  ngayTaiLen: string;
  nguoiTaiLen: string;
  moTa?: string;
}

export interface IncomingDocRecord {
  maHoSo: string;
  stt: number;
  soCv: string;
  kyHieuCv: string;
  ngayBanHanh: string; // DD/MM/YYYY
  coQuanBanHanh: string;
  noiDung: string;
  ngayNhan: string; // DD/MM/YYYY
  nguoiNhan: string;
  nguoiTrienKhai: string;
  ghiChu: string;
  trangThai: IncomingDocStatus;
  driveFileId: string;
  urlFileGoc: string;
  tenFileGoc?: string;
  phuongThucNhap?: IncomingEntryMethod;
  namHoc: string; // e.g. '2026-2027'
  nguoiTaiLen: string;
  thoiGianTao: string;
  thoiGianCapNhat: string;
}

export interface AiExtractedAssignee {
  tenDoiTuong: string;
  laSuyLuan: boolean;
  canCu: string;
}

export interface AiDetectedTask {
  tenNhiemVu: string;
  noiDungYeuCau: string;
  doiTuongThucHien: string;
  nguoiPhuTrachDeXuat: string;
  boPhanPhoiHop: string;
  thoiHanThucHien: string; // DD/MM/YYYY or ''
  coYeuCauBaoCao: boolean;
  tenBaoCao: string;
  doiTuongLapBaoCao: string;
  nguoiTongHop: string;
  capNhanBaoCao: string;
  hanCuoiBaoCao: string; // DD/MM/YYYY or ''
  hinhThucGui: string;
  bieuMauKemTheo: string;
  mocTrungGian: string[];
  doanTrichNguon: string;
  laSuyLuan: boolean;
}

export interface AiReportRequirement {
  coYeuCau: boolean;
  tenBaoCao: string;
  doiTuongLap: string;
  boPhanTongHop: string;
  capNhanBaoCao: string;
  hanCuoi: string; // DD/MM/YYYY or ''
  hinhThucGui: string;
  hoSoKemTheo: string;
  noiDungYeuCau: string;
  ghiChu: string;
}

export interface AiSourceQuote {
  truongThongTin: string;
  doanVanBanGoc: string;
}

export interface AiIncomingAnalysisResult {
  soCv: string;
  kyHieuCv: string;
  ngayBanHanh: string;
  coQuanBanHanh: string;
  trichYeu: string;
  ngayNhan: string;
  nguoiTiepNhan: string;
  doiTuongThucHien: AiExtractedAssignee[];
  nhiemVuTruong: AiDetectedTask[];
  coYeuCauBaoCao: boolean;
  baoCaoPhaiNop: AiReportRequirement;
  mocThoiGianTrungGian: string[];
  mucDoKhan: IncomingUrgencyLevel;
  noiDungLuuY: string;
  canKiemTra: boolean;
  lyDoCanKiemTra: string;
  mucDoTinCay: 'CAO' | 'TRUNG_BINH' | 'THAP';
  phanBietThongTin: {
    ghiTrucTiep: string[];
    aiSuyLuan: string[];
  };
  doanTrichCanCu: AiSourceQuote[];
}

export interface PhanTichCongVanRecord {
  maPhanTich: string;
  maHoSo: string;
  noiDungTrichXuat: AiIncomingAnalysisResult | null;
  doiTuongThucHien: string;
  nhiemVuJson: AiDetectedTask[];
  yeuCauBaoCaoJson: AiReportRequirement | null;
  coYeuCauBaoCao: boolean;
  thoiHanThucHien: string;
  hanBaoCao: string;
  coQuanNhanBaoCao: string;
  hinhThucGui: string;
  hoSoKemTheo: string;
  mucDoKhan: IncomingUrgencyLevel;
  doanTrichNguon: string;
  mucDoTinCay: string;
  canKiemTra: boolean;
  trangThaiXacNhan: 'CHO_XAC_NHAN' | 'DA_XAC_NHAN';
  nguoiXacNhan: string;
  thoiGianXacNhan: string;
}

export interface IncomingTaskRecord {
  maNhiemVu: string;
  maHoSo: string;
  tenCongVan: string;
  tenNhiemVu: string;
  noiDungYeuCau: string;
  doiTuongThucHien: string;
  nguoiPhuTrach: string;
  boPhanPhoiHop: string;
  capNhanBaoCao: string;
  ngayGiao: string;
  hanHoanThanh: string; // DD/MM/YYYY or ''
  hanBaoCao: string; // DD/MM/YYYY or ''
  coYeuCauBaoCao: boolean;
  trangThai: IncomingTaskStatus;
  fileBaoCao: IncomingTaskReportFile[];
  nguonTrichDan: string;
  ghiChu: string;
  thoiGianCapNhat: string;
  // Computed server-side countdown fields (Asia/Ho_Chi_Minh)
  daysRemaining?: number | null;
  countdownText?: string;
  alertLevel?: DeadlineAlertLevel;
  soCv?: string;
  coQuanBanHanh?: string;
  urlFileGoc?: string;
  namHoc?: string;
}

export interface IncomingArchiveFileRecord {
  maFile: string;
  maHoSo: string;
  maNhiemVu: string;
  tenFile: string;
  loaiFile: 'CONG_VAN_GOC' | 'BAO_CAO' | 'PHU_LUC';
  driveFileId: string;
  urlDrive: string;
  ngayTaiLen: string;
  nguoiTaiLen: string;
  moTa: string;
  thuMucDrive: string;
}

export interface IncomingReminderRecord {
  maNhacHan: string;
  maNhiemVu: string;
  maHoSo: string;
  hanBaoCao: string;
  mocNhac: string;
  thoiGianNhac: string;
  trangThaiNhac: string;
  lichSuGuiNhac: string;
  capNhatLuc: string;
}

export interface IncomingModuleConfig {
  reminderDays: number[];
  defaultSchoolYear: string;
  autoAiAnalyzeOnUpload: boolean;
  defaultReceiver: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface IncomingStatsSummary {
  schoolYear: string;
  totalIncoming: number;
  incomingThisMonth: number;
  pendingConfirmation: number;
  totalTasks: number;
  incompleteTasks: number;
  upcomingReports: number;
  dueTodayReports: number;
  overdueReports: number;
  submittedReports: number;
  byMonth: { month: number; count: number }[];
  byAgency: { coQuan: string; count: number }[];
  byDepartment: { boPhan: string; total: number; completed: number; overdue: number }[];
}

