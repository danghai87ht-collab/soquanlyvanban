/**
 * GOOGLE APPS SCRIPT - CODE.GS
 * HỆ THỐNG SỔ THEO DÕI BAN HÀNH VĂN BẢN - TRƯỜNG TH&THCS BA VÌ
 *
 * HƯỚNG DẪN CÀI ĐẶT NHANH:
 * 1. Truy cập https://script.google.com và tạo dự án mới tên: "AppsScript_SoTheoDoiVanBan_BaVi".
 * 2. Dán toàn bộ mã nguồn file này vào Code.gs và nhấn Lưu.
 * 3. Vào Cài đặt dự án (biểu tượng bánh răng) -> Thuộc tính tập lệnh (Script Properties):
 *    - Thêm thuộc tính: APPS_SCRIPT_SECRET = <chuỗi bí mật mạnh của bạn>
 *    - (Tùy chọn) Thêm SPREADSHEET_ID nếu muốn dùng file Google Sheets có sẵn.
 *    - (Tùy chọn) Thêm DRIVE_FOLDER_ID nếu muốn dùng thư mục Drive có sẵn.
 * 4. Nhấn Triển khai (Deploy) -> Tùy chọn triển khai mới (New deployment) -> Loại: Ứng dụng web (Web app):
 *    - Thực thi dưới dạng (Execute as): Tôi (Me)
 *    - Ai có quyền truy cập (Who has access): Bất kỳ ai (Anyone) - lưu ý endpoint luôn kiểm tra APPS_SCRIPT_SECRET!
 * 5. Sao chép URL Ứng dụng web (/exec) và dán vào biến môi trường APPS_SCRIPT_URL trên backend Node.js (cùng với APPS_SCRIPT_SECRET).
 */

var ROOT_FOLDER_NAME = 'SO THEO DOI CONG VAN - TH&THCS BA VI';
var SPREADSHEET_NAME = 'CSDL_SO_THEO_DOI_CONG_VAN_BA_VI';
var SUBFOLDER_NAMES = [
  'DATABASE',
  'PDF_SO_THEO_DOI',
  'EXCEL_XUAT_DU_LIEU',
  'SAO_LUU',
  'FILE_DINH_KEM'
];

var SHEET_HEADERS = {
  VAN_BAN: [
    'ID', 'STT', 'SO_VB', 'KY_HIEU_VB', 'NGAY_VB', 'TEN_LOAI_TRICH_YEU',
    'NGUOI_KY', 'NOI_NHAN', 'DON_VI_NGUOI_NHAN_BAN_LUU', 'SO_LUONG_BAN',
    'NGAY_CHUYEN', 'GHI_CHU', 'LOAI_SO', 'NAM_BAN_HANH', 'NGAY_DU_KIEN',
    'TRANG_THAI', 'NGUOI_TAO', 'NGAY_TAO', 'NGUOI_CAP_NHAT', 'NGAY_CAP_NHAT', 'ID_CAP_SO',
    'HAS_ATTACHMENT', 'ATTACHMENT_FILE_IDS', 'ATTACHMENT_FILE_NAMES', 'ATTACHMENT_URLS',
    'ATTACHMENT_UPLOAD_TIME', 'ATTACHMENT_UPLOADED_BY'
  ],
  CAP_SO: [
    'ID_CAP_SO', 'LOAI_SO', 'NAM_BAN_HANH', 'SO_VB', 'KY_HIEU_VB',
    'NGAY_DU_KIEN', 'NGUOI_CAP', 'EMAIL_NGUOI_CAP', 'THOI_DIEM_CAP',
    'TRANG_THAI', 'ID_VAN_BAN', 'LY_DO_HUY', 'THOI_DIEM_HUY',
    'NGAY_GIU_SO', 'MOC_GIU_SO', 'PHUONG_THUC', 'ID_LICH'
  ],
  DANH_MUC: [
    'ID', 'NHOM', 'TEN', 'MA', 'KY_HIEU_MAC_DINH', 'NGUOI_KY_MAC_DINH',
    'TRANG_THAI', 'THU_TU', 'GHI_CHU'
  ],
  NGUOI_DUNG: [
    'EMAIL', 'HO_TEN', 'VAI_TRO', 'TRANG_THAI', 'NGAY_TAO', 'NGUOI_TAO'
  ],
  NHAT_KY: [
    'ID', 'THOI_GIAN', 'EMAIL_NGUOI_DUNG', 'HO_TEN', 'HANH_DONG',
    'LOAI_DU_LIEU', 'ID_DU_LIEU', 'NOI_DUNG', 'DU_LIEU_TRUOC', 'DU_LIEU_SAU'
  ],
  CAU_HINH: [
    'KEY', 'VALUE', 'UPDATED_AT', 'UPDATED_BY'
  ],
  SAO_LUU: [
    'ID', 'THOI_GIAN', 'TEN_FILE', 'LOAI_SAO_LUU', 'NAM',
    'DRIVE_FILE_ID', 'DRIVE_URL', 'NGUOI_THUC_HIEN', 'GHI_CHU'
  ],
  KHO_SO: [
    'ID_SO', 'LOAI_SO', 'SO_THU_TU', 'SO_VB', 'NAM',
    'NGAY_GIU_SO', 'NGAY_BAN_HANH', 'ID_VAN_BAN', 'TRANG_THAI',
    'NGUOI_GIU_SO', 'NGUOI_SU_DUNG', 'THOI_GIAN_TAO', 'THOI_GIAN_CAP',
    'LY_DO', 'GHI_CHU', 'KY_HIEU_VB', 'LICH_SU_THAO_TAC'
  ],
  LICH_SU_GIU_SO: [
    'ID_LICH', 'LOAI_SO', 'NAM', 'MOC_GIU', 'NGAY_GIU', 'NGAY_DU_KIEN',
    'SO_LUONG', 'DANH_SACH_SO', 'PHUONG_THUC', 'THOI_GIAN_THUC_HIEN',
    'TRANG_THAI', 'NGUYEN_NHAN_LOI'
  ],
  CONG_VAN_DEN: [
    'MA_HO_SO', 'STT', 'SO_CV', 'KY_HIEU_CV', 'NGAY_BAN_HANH', 'CO_QUAN_BAN_HANH',
    'NOI_DUNG', 'NGAY_NHAN', 'NGUOI_NHAN', 'NGUOI_TRIEN_KHAI', 'GHI_CHU', 'TRANG_THAI',
    'DRIVE_FILE_ID', 'URL_FILE_GOC', 'NAM_HOC', 'NGUOI_TAI_LEN', 'THOI_GIAN_TAO', 'THOI_GIAN_CAP_NHAT',
    'TEN_FILE_GOC', 'PHUONG_THUC_NHAP'
  ],
  PHAN_TICH_CONG_VAN: [
    'MA_PHAN_TICH', 'MA_HO_SO', 'NOI_DUNG_TRICH_XUAT_JSON', 'DOI_TUONG_THUC_HIEN',
    'NHIEM_VU_JSON', 'YEU_CAU_BAO_CAO_JSON', 'CO_YEU_CAU_BAO_CAO', 'THOI_HAN_THUC_HIEN',
    'HAN_BAO_CAO', 'CO_QUAN_NHAN_BAO_CAO', 'HINH_THUC_GUI', 'HO_SO_KEM_THEO',
    'MUC_DO_KHAN', 'DOAN_TRICH_NGUON', 'MUC_DO_TIN_CAY', 'CAN_KIEM_TRA',
    'TRANG_THAI_XAC_NHAN', 'NGUOI_XAC_NHAN', 'THOI_GIAN_XAC_NHAN'
  ],
  NHIEM_VU_BAO_CAO: [
    'MA_NHIEM_VU', 'MA_HO_SO', 'TEN_CONG_VAN', 'TEN_NHIEM_VU', 'NOI_DUNG_YEU_CAU',
    'DOI_TUONG_THUC_HIEN', 'NGUOI_PHU_TRACH', 'BO_PHAN_PHOI_HOP', 'CAP_NHAN_BAO_CAO',
    'NGAY_GIAO', 'HAN_HOAN_THANH', 'HAN_BAO_CAO', 'CO_YEU_CAU_BAO_CAO', 'TRANG_THAI',
    'FILE_BAO_CAO_JSON', 'NGUON_TRICH_DAN', 'GHI_CHU', 'THOI_GIAN_CAP_NHAT'
  ],
  FILE_LUU_TRU: [
    'MA_FILE', 'MA_HO_SO', 'MA_NHIEM_VU', 'TEN_FILE', 'LOAI_FILE',
    'DRIVE_FILE_ID', 'URL_DRIVE', 'NGAY_TAI_LEN', 'NGUOI_TAI_LEN', 'MO_TA', 'THU_MUC_DRIVE'
  ],
  NHAC_HAN: [
    'MA_NHAC_HAN', 'MA_NHIEM_VU', 'MA_HO_SO', 'HAN_BAO_CAO', 'MOC_NHAC',
    'THOI_GIAN_NHAC', 'TRANG_THAI_NHAC', 'LICH_SU_GUI_NHAC', 'CAP_NHAT_LUC'
  ]
};

var CAP_SO_FIELDS = [
  'idCapSo', 'loaiSo', 'namBanHanh', 'soVb', 'kyHieuVb', 'ngayDuKien',
  'nguoiCap', 'emailNguoiCap', 'thoiDiemCap', 'trangThai', 'idVanBan', 'lyDoHuy', 'thoiDiemHuy',
  'ngayGiuSo', 'mocGiuSo', 'phuongThuc', 'idLich'
];

function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'SO THEO DOI BAN HANH VAN BAN - TRUONG TH&THCS BA VI',
    status: 'READY'
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Thiếu nội dung yêu cầu (postData).' });
    }

    var payload = JSON.parse(e.postData.contents);
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('APPS_SCRIPT_SECRET');
    if (!expectedSecret) {
      return jsonResponse_({
        ok: false,
        error: 'Chưa cấu hình APPS_SCRIPT_SECRET trong Script Properties của Google Apps Script.'
      });
    }
    if (!payload.secret || !safeEqual_(String(payload.secret), String(expectedSecret))) {
      return jsonResponse_({ ok: false, error: 'Xác thực secret không hợp lệ.' });
    }

    var action = normalizeText_(payload.action);
    var data = payload.data || {};
    var actor = payload.actor || { email: 'system@local', name: 'Hệ thống' };

    switch (action) {
      case 'ping':
        return jsonResponse_(handlePing_(data));
      case 'diagnose':
        return jsonResponse_(handleDiagnose_(data));
      case 'initSystem':
        return jsonResponse_(handleInitSystem_(data, actor));
      case 'getUserByEmail':
        return jsonResponse_(handleGetUserByEmail_(data));
      case 'getDashboard':
        return jsonResponse_(handleGetDashboard_(data));
      case 'suggestNumber':
        return jsonResponse_(handleSuggestNumber_(data));
      case 'issueNumber':
        return jsonResponse_(handleIssueNumber_(data, actor));
      case 'cancelNumber':
        return jsonResponse_(handleCancelNumber_(data, actor));
      case 'listHeldNumbers':
        return jsonResponse_(handleListHeldNumbers_(data));
      case 'saveDocument':
        return jsonResponse_(handleSaveDocument_(data, actor));
      case 'updateDocument':
        return jsonResponse_(handleUpdateDocument_(data, actor));
      case 'listDocuments':
        return jsonResponse_(handleListDocuments_(data));
      case 'getDocumentHistory':
        return jsonResponse_(handleGetDocumentHistory_(data));
      case 'listCatalogs':
        return jsonResponse_(handleListCatalogs_());
      case 'saveCatalog':
        return jsonResponse_(handleSaveCatalog_(data, actor));
      case 'toggleCatalogStatus':
        return jsonResponse_(handleToggleCatalogStatus_(data, actor));
      case 'listUsers':
        return jsonResponse_(handleListUsers_());
      case 'saveUser':
        return jsonResponse_(handleSaveUser_(data, actor));
      case 'listLogs':
        return jsonResponse_(handleListLogs_(data));
      case 'appendLog':
        return jsonResponse_(handleAppendLog_(data, actor));
      case 'getConfig':
        return jsonResponse_(handleGetConfig_());
      case 'saveConfig':
        return jsonResponse_(handleSaveConfig_(data, actor));
      case 'importDocuments':
        return jsonResponse_(handleImportDocuments_(data, actor));
      case 'uploadDriveFile':
        return jsonResponse_(handleUploadDriveFile_(data, actor));
      case 'listBackups':
        return jsonResponse_(handleListBackups_());
      case 'createBackup':
        return jsonResponse_(handleCreateBackup_(data, actor));
      case 'previewReserveNumbers':
        return jsonResponse_(handlePreviewReserveNumbers_(data));
      case 'reserveNumbers':
        return jsonResponse_(handleReserveNumbers_(data, actor));
      case 'listKhoSo':
        return jsonResponse_(handleListKhoSo_(data));
      case 'supplementDocument':
        return jsonResponse_(handleSupplementDocument_(data, actor));
      case 'releaseNumber':
        return jsonResponse_(handleReleaseNumber_(data, actor));
      case 'cancelKhoSoNumber':
        return jsonResponse_(handleCancelKhoSoNumber_(data, actor));
      case 'cancelDocument':
        return jsonResponse_(handleCancelDocument_(data, actor));
      case 'deleteDocument':
        return jsonResponse_(handleDeleteDocument_(data, actor));
      case 'getAutoReserveConfig':
        return jsonResponse_(handleGetAutoReserveConfig_());
      case 'saveAutoReserveConfig':
        return jsonResponse_(handleSaveAutoReserveConfig_(data, actor));
      case 'runAutoReserveNow':
        return jsonResponse_(handleRunAutoReserveNow_(data, actor));
      case 'manualHoldBatch':
        return jsonResponse_(handleManualHoldBatch_(data, actor));
      case 'listAutoReserveHistory':
        return jsonResponse_(handleListAutoReserveHistory_(data));
      case 'setupAutoReserveTrigger':
        return jsonResponse_(handleSetupAutoReserveTrigger_(data, actor));
      case 'listMatchingHeldNumbers':
        return jsonResponse_(handleListMatchingHeldNumbers_(data));
      case 'uploadIncomingDocument':
        return jsonResponse_(handleUploadIncomingDocument_(data, actor));
      case 'saveIncomingAnalysis':
        return jsonResponse_(handleSaveIncomingAnalysis_(data, actor));
      case 'confirmIncomingDocument':
        return jsonResponse_(handleConfirmIncomingDocument_(data, actor));
      case 'createIncomingDocumentDirect':
        return jsonResponse_(handleCreateIncomingDocumentDirect_(data, actor));
      case 'attachIncomingDocumentFile':
        return jsonResponse_(handleAttachIncomingDocumentFile_(data, actor));
      case 'listIncomingDocuments':
        return jsonResponse_(handleListIncomingDocuments_(data));
      case 'getIncomingDocumentDetail':
        return jsonResponse_(handleGetIncomingDocumentDetail_(data));
      case 'updateIncomingDocument':
        return jsonResponse_(handleUpdateIncomingDocument_(data, actor));
      case 'cancelIncomingDocument':
        return jsonResponse_(handleCancelIncomingDocument_(data, actor));
      case 'listIncomingTasks':
        return jsonResponse_(handleListIncomingTasks_(data));
      case 'updateIncomingTask':
        return jsonResponse_(handleUpdateIncomingTask_(data, actor));
      case 'uploadTaskReportFile':
        return jsonResponse_(handleUploadTaskReportFile_(data, actor));
      case 'listArchiveFiles':
        return jsonResponse_(handleListArchiveFiles_(data));
      case 'listReminders':
        return jsonResponse_(handleListReminders_(data));
      case 'recordReminderSent':
        return jsonResponse_(handleRecordReminderSent_(data, actor));
      case 'getIncomingConfig':
        return jsonResponse_(handleGetIncomingConfig_());
      case 'saveIncomingConfig':
        return jsonResponse_(handleSaveIncomingConfig_(data, actor));
      case 'uploadOutgoingAttachmentFile':
        return jsonResponse_(handleUploadOutgoingAttachmentFile_(data, actor));
      case 'addOutgoingDocumentAttachments':
        return jsonResponse_(handleAddOutgoingDocumentAttachments_(data, actor));
      case 'replaceOutgoingDocumentAttachment':
        return jsonResponse_(handleReplaceOutgoingDocumentAttachment_(data, actor));
      case 'deleteOutgoingDocumentAttachment':
        return jsonResponse_(handleDeleteOutgoingDocumentAttachment_(data, actor));
      case 'getOutgoingAttachmentContent':
        return jsonResponse_(handleGetOutgoingAttachmentContent_(data));
      default:
        return jsonResponse_({ ok: false, error: 'Action không được hỗ trợ: ' + action });
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function safeEqual_(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function nowIso_() {
  return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss');
}

function getVnTodayParts_(overrideNow) {
  var d = overrideNow ? new Date(overrideNow) : new Date();
  var iso = Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  return {
    year: parseInt(iso.slice(0, 4), 10),
    month: parseInt(iso.slice(5, 7), 10),
    day: parseInt(iso.slice(8, 10), 10),
    iso: iso,
    vn: iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4)
  };
}

function addDaysIso_(isoDate, days) {
  var m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  var dt = new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10) + Number(days || 0)));
  return dt.getUTCFullYear() + '-' + formatNumber2_(dt.getUTCMonth() + 1) + '-' + formatNumber2_(dt.getUTCDate());
}

function computeMilestoneDates_(year, month, milestone) {
  var dayNum = milestone === 'NGAY_15' ? 15 : 28;
  var ngayGiu = Number(year) + '-' + formatNumber2_(Number(month)) + '-' + formatNumber2_(dayNum);
  var ngayDuKien = addDaysIso_(ngayGiu, 1);
  return {
    ngayGiu: ngayGiu,
    ngayDuKien: ngayDuKien,
    namBanHanh: parseInt(ngayDuKien.slice(0, 4), 10)
  };
}

function formatNumber2_(n) {
  var num = parseInt(n, 10);
  if (isNaN(num)) return String(n);
  return num < 10 ? '0' + num : String(num);
}

function normalizeText_(str) {
  return String(str || '').trim();
}

function extractGoogleId_(raw) {
  var s = String(raw || '').trim();
  if (!s) return '';
  var sheetMatch = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,})/);
  if (sheetMatch) return sheetMatch[1];
  var folderMatch = s.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch) return folderMatch[1];
  var idParam = s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idParam) return idParam[1];
  return s.replace(/^\/+|\/+$/g, '');
}

function formatSheetDateOnly_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy');
  }
  var s = String(val).trim();
  if (!s) return '';
  var vnMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+.*)?$/);
  if (vnMatch) {
    return formatNumber2_(vnMatch[1]) + '/' + formatNumber2_(vnMatch[2]) + '/' + vnMatch[3];
  }
  var isoDateOnly = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) {
    return isoDateOnly[3] + '/' + isoDateOnly[2] + '/' + isoDateOnly[1];
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(s) || /GMT/i.test(s)) {
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return Utilities.formatDate(parsed, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy');
    }
  }
  var sqlDate = s.match(/^(\d{4})-(\d{2})-(\d{2})\s+\d{2}:\d{2}/);
  if (sqlDate) {
    return sqlDate[3] + '/' + sqlDate[2] + '/' + sqlDate[1];
  }
  return s;
}

function formatSheetInputDate_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s) || /GMT/i.test(s)) {
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return Utilities.formatDate(parsed, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    }
  }
  var vnMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (vnMatch) {
    return vnMatch[3] + '-' + formatNumber2_(vnMatch[2]) + '-' + formatNumber2_(vnMatch[1]);
  }
  return s;
}

function getOrCreateFolder_(parentFolder, name) {
  var it = parentFolder.getFoldersByName(name);
  if (it.hasNext()) {
    return it.next();
  }
  return parentFolder.createFolder(name);
}

function ensureDriveFolders_(preferredRootId) {
  var props = PropertiesService.getScriptProperties();
  var rootId = extractGoogleId_(preferredRootId) || extractGoogleId_(props.getProperty('DRIVE_FOLDER_ID'));
  var rootFolder = null;

  if (rootId) {
    try {
      rootFolder = DriveApp.getFolderById(rootId);
      // Verify it's not trashed
      if (rootFolder.isTrashed()) {
        rootFolder = null;
      }
    } catch (e) {
      rootFolder = null;
    }
  }

  if (!rootFolder) {
    var existing = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
    if (existing.hasNext()) {
      rootFolder = existing.next();
    } else {
      rootFolder = DriveApp.createFolder(ROOT_FOLDER_NAME);
    }
  }

  props.setProperty('DRIVE_FOLDER_ID', rootFolder.getId());

  var subfolders = {};
  for (var i = 0; i < SUBFOLDER_NAMES.length; i++) {
    var subName = SUBFOLDER_NAMES[i];
    var sub = getOrCreateFolder_(rootFolder, subName);
    subfolders[subName] = sub.getId();
  }

  return {
    rootFolder: rootFolder,
    rootFolderId: rootFolder.getId(),
    rootFolderUrl: rootFolder.getUrl(),
    subfolders: subfolders
  };
}

function openSpreadsheet_(preferredSpreadsheetId, createIfMissing, driveInfo) {
  var props = PropertiesService.getScriptProperties();
  var ssId = extractGoogleId_(preferredSpreadsheetId) || extractGoogleId_(props.getProperty('SPREADSHEET_ID'));
  var ss = null;

  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (e) {
      ss = null;
    }
  }

  if (!ss && driveInfo && driveInfo.subfolders && driveInfo.subfolders.DATABASE) {
    var dbFolder = DriveApp.getFolderById(driveInfo.subfolders.DATABASE);
    var files = dbFolder.getFilesByName(SPREADSHEET_NAME);
    if (files.hasNext()) {
      var file = files.next();
      ss = SpreadsheetApp.openById(file.getId());
    }
  }

  if (!ss && !createIfMissing) {
    return null;
  }

  if (!ss && createIfMissing) {
    ss = SpreadsheetApp.create(SPREADSHEET_NAME);
    var fileCreated = DriveApp.getFileById(ss.getId());
    var targetDbFolder = DriveApp.getFolderById(driveInfo.subfolders.DATABASE);
    fileCreated.moveTo(targetDbFolder);
  }

  if (ss) {
    props.setProperty('SPREADSHEET_ID', ss.getId());
  }
  return ss;
}

function ensureExtendedSheets_(ss) {
  var vbSheet = ss.getSheetByName('VAN_BAN');
  if (vbSheet) {
    var vbHeaders = SHEET_HEADERS.VAN_BAN;
    if (vbSheet.getLastRow() === 0) {
      vbSheet.getRange(1, 1, 1, vbHeaders.length).setValues([vbHeaders]);
      vbSheet.getRange(1, 1, 1, vbHeaders.length).setFontWeight('bold').setBackground('#e2e8f0');
      vbSheet.setFrozenRows(1);
    } else {
      var vbLastCol = vbSheet.getLastColumn();
      if (vbLastCol < vbHeaders.length) {
        var vbMissing = vbHeaders.slice(vbLastCol);
        vbSheet.getRange(1, vbLastCol + 1, 1, vbMissing.length).setValues([vbMissing]);
        vbSheet.getRange(1, vbLastCol + 1, 1, vbMissing.length).setFontWeight('bold').setBackground('#e2e8f0');
      }
    }
  }

  var capSheet = ss.getSheetByName('CAP_SO');
  if (capSheet) {
    var capHeaders = SHEET_HEADERS.CAP_SO;
    if (capSheet.getLastRow() === 0) {
      capSheet.getRange(1, 1, 1, capHeaders.length).setValues([capHeaders]);
      capSheet.getRange(1, 1, 1, capHeaders.length).setFontWeight('bold').setBackground('#e2e8f0');
      capSheet.setFrozenRows(1);
    } else {
      var lastCol = capSheet.getLastColumn();
      if (lastCol < capHeaders.length) {
        var missingHeaders = capHeaders.slice(lastCol);
        capSheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]);
        capSheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setFontWeight('bold').setBackground('#e2e8f0');
      }
    }
  }

  var extNames = [
    'LICH_SU_GIU_SO',
    'CONG_VAN_DEN',
    'PHAN_TICH_CONG_VAN',
    'NHIEM_VU_BAO_CAO',
    'FILE_LUU_TRU',
    'NHAC_HAN'
  ];
  for (var e = 0; e < extNames.length; e++) {
    var shName = extNames[e];
    var sh = ss.getSheetByName(shName);
    if (!sh) {
      sh = ss.insertSheet(shName);
    }
    var hdrs = SHEET_HEADERS[shName];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, hdrs.length).setValues([hdrs]);
      sh.getRange(1, 1, 1, hdrs.length).setFontWeight('bold').setBackground('#e2e8f0');
      sh.setFrozenRows(1);
    } else {
      var extLastCol = sh.getLastColumn();
      if (extLastCol < hdrs.length) {
        var extMissing = hdrs.slice(extLastCol);
        sh.getRange(1, extLastCol + 1, 1, extMissing.length).setValues([extMissing]);
        sh.getRange(1, extLastCol + 1, 1, extMissing.length).setFontWeight('bold').setBackground('#e2e8f0');
      }
    }
  }
}

function ensureSheetsStructure_(ss, adminEmail, adminName, driveInfo, appsScriptUrl) {
  var sheetNames = Object.keys(SHEET_HEADERS);
  for (var i = 0; i < sheetNames.length; i++) {
    var name = sheetNames[i];
    var headers = SHEET_HEADERS[name];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e2e8f0');
      sheet.setFrozenRows(1);
    }
  }
  ensureExtendedSheets_(ss);

  // Remove default Sheet1/Trang tính1 if unused and all 7 sheets exist
  var defaultNames = ['Sheet1', 'Trang tính1'];
  for (var d = 0; d < defaultNames.length; d++) {
    var defSheet = ss.getSheetByName(defaultNames[d]);
    if (defSheet && ss.getSheets().length > 1 && defSheet.getLastRow() <= 1) {
      try { ss.deleteSheet(defSheet); } catch (e) {}
    }
  }

  // Seed DANH_MUC if only header exists
  var dmSheet = ss.getSheetByName('DANH_MUC');
  if (dmSheet.getLastRow() <= 1) {
    var seedCatalogs = [
      ['DM-LS-01', 'LOAI_SO', 'Sổ văn bản nhà trường', 'VB_NHA_TRUONG', '/QĐ-TH&THCSBV', 'Nguyễn Đức Bình', 'HOAT_DONG', 1, 'Sổ văn bản hành chính chung của nhà trường'],
      ['DM-LS-02', 'LOAI_SO', 'Sổ văn bản kiểm tra nội bộ', 'VB_KTNB', '/BB-KTNB', 'Nguyễn Đức Bình', 'HOAT_DONG', 2, 'Sổ theo dõi văn bản Ban Kiểm tra nội bộ'],
      ['DM-LS-03', 'LOAI_SO', 'Sổ văn bản Đảng bộ trường', 'VB_DANG_BO', '/QĐ-ĐU', '', 'HOAT_DONG', 3, 'Sổ theo dõi văn bản Đảng bộ trường'],
      ['DM-LS-04', 'LOAI_SO', 'Sổ văn bản Chi bộ 1', 'VB_CHI_BO_1', '/NQ-CB1', '', 'HOAT_DONG', 4, 'Sổ theo dõi văn bản Chi bộ 1'],

      ['DM-KH-01', 'KY_HIEU_VB', '/QĐ-TH&THCSBV', 'QD', '', '', 'HOAT_DONG', 1, 'Quyết định'],
      ['DM-KH-02', 'KY_HIEU_VB', '/KH-TH&THCSBV', 'KH', '', '', 'HOAT_DONG', 2, 'Kế hoạch'],
      ['DM-KH-03', 'KY_HIEU_VB', '/CV-TH&THCSBV', 'CV', '', '', 'HOAT_DONG', 3, 'Công văn'],
      ['DM-KH-04', 'KY_HIEU_VB', '/BC-TH&THCSBV', 'BC', '', '', 'HOAT_DONG', 4, 'Báo cáo'],
      ['DM-KH-05', 'KY_HIEU_VB', '/TB-TH&THCSBV', 'TB', '', '', 'HOAT_DONG', 5, 'Thông báo'],
      ['DM-KH-06', 'KY_HIEU_VB', '/TTr-TH&THCSBV', 'TTr', '', '', 'HOAT_DONG', 6, 'Tờ trình'],
      ['DM-KH-07', 'KY_HIEU_VB', '/BB-KTNB', 'BB_KTNB', '', '', 'HOAT_DONG', 7, 'Biên bản KTNB'],
      ['DM-KH-08', 'KY_HIEU_VB', '/QĐ-ĐU', 'QD_DU', '', '', 'HOAT_DONG', 8, 'Quyết định Đảng ủy'],
      ['DM-KH-09', 'KY_HIEU_VB', '/NQ-CB1', 'NQ_CB1', '', '', 'HOAT_DONG', 9, 'Nghị quyết Chi bộ 1'],

      ['DM-NK-01', 'NGUOI_KY', 'Nguyễn Đức Bình', 'NDB', '', '', 'HOAT_DONG', 1, 'Hiệu trưởng'],
      ['DM-NN-01', 'NOI_NHAN', 'UBND xã Ba Vì', 'UBND_BV', '', '', 'HOAT_DONG', 1, ''],
      ['DM-NN-02', 'NOI_NHAN', 'Phòng GD&ĐT', 'PGD', '', '', 'HOAT_DONG', 2, ''],
      ['DM-NN-03', 'NOI_NHAN', 'Các tổ chuyên môn, bộ phận', 'TCM', '', '', 'HOAT_DONG', 3, ''],
      ['DM-NN-04', 'NOI_NHAN', 'Lưu VT', 'LUU_VT', '', '', 'HOAT_DONG', 4, ''],

      ['DM-DL-01', 'DON_VI_LUU', 'Văn thư nhà trường', 'VT', '', '', 'HOAT_DONG', 1, ''],
      ['DM-DL-02', 'DON_VI_LUU', 'Tổ Văn phòng', 'VP', '', '', 'HOAT_DONG', 2, ''],

      ['DM-NLS-01', 'NGUOI_LAP_SO', 'Văn thư Trường TH&THCS Ba Vì', 'VT_NLS', '', '', 'HOAT_DONG', 1, ''],
      ['DM-TT-01', 'THU_TRUONG_DON_VI', 'Nguyễn Đức Bình', 'TT_NDB', '', '', 'HOAT_DONG', 1, '']
    ];
    dmSheet.getRange(2, 1, seedCatalogs.length, 9).setValues(seedCatalogs);
  }

  // Seed NGUOI_DUNG if empty
  var userSheet = ss.getSheetByName('NGUOI_DUNG');
  if (userSheet.getLastRow() <= 1 && adminEmail) {
    userSheet.appendRow([
      String(adminEmail).toLowerCase().trim(),
      adminName || 'Quản trị viên hệ thống',
      'ADMIN',
      'HOAT_DONG',
      nowIso_(),
      'SYSTEM_INIT'
    ]);
  }

  // Seed CAU_HINH if empty
  var cfgSheet = ss.getSheetByName('CAU_HINH');
  if (cfgSheet.getLastRow() <= 1) {
    var now = nowIso_();
    var initialCfg = [
      ['TEN_TRUONG', 'TRƯỜNG TH&THCS BA VÌ', now, adminEmail || 'SYSTEM'],
      ['CO_QUAN_CHU_QUAN', 'UBND XÃ BA VÌ', now, adminEmail || 'SYSTEM'],
      ['DIA_CHI_TRUONG', 'Xã Ba Vì, Huyện Ba Vì, TP. Hà Nội', now, adminEmail || 'SYSTEM'],
      ['NGUOI_LAP_SO', 'Văn thư Trường TH&THCS Ba Vì', now, adminEmail || 'SYSTEM'],
      ['THU_TRUONG_DON_VI', 'Nguyễn Đức Bình', now, adminEmail || 'SYSTEM'],
      ['SPREADSHEET_ID', ss.getId(), now, adminEmail || 'SYSTEM'],
      ['DRIVE_FOLDER_ID', driveInfo ? driveInfo.rootFolderId : '', now, adminEmail || 'SYSTEM'],
      ['APPS_SCRIPT_URL', appsScriptUrl || '', now, adminEmail || 'SYSTEM'],
      ['QUY_TAC_DANH_SO', 'SMALLEST_UNUSED', now, adminEmail || 'SYSTEM'],
      ['ALLOWED_EMAILS', adminEmail || '', now, adminEmail || 'SYSTEM']
    ];
    cfgSheet.getRange(2, 1, initialCfg.length, 4).setValues(initialCfg);
  }
}

function getSpreadsheetOrThrow_() {
  var props = PropertiesService.getScriptProperties();
  var ssId = props.getProperty('SPREADSHEET_ID');
  var folderId = props.getProperty('DRIVE_FOLDER_ID');
  var ss = null;
  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (e) { ss = null; }
  }
  if (!ss && folderId) {
    var driveInfo = ensureDriveFolders_(folderId);
    ss = openSpreadsheet_(null, false, driveInfo);
  }
  if (!ss) {
    throw new Error('Hệ thống Google Sheets chưa được khởi tạo. Quản trị viên vui lòng chạy Khởi tạo hệ thống trong mục Cài đặt.');
  }
  ensureExtendedSheets_(ss);
  return ss;
}

function readSheetObjects_(sheet, keys) {
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var readCols = Math.min(keys.length, Math.max(1, sheet.getLastColumn()));
  var values = sheet.getRange(2, 1, lastRow - 1, readCols).getValues();
  var list = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var obj = { _rowIndex: i + 2 };
    for (var j = 0; j < keys.length; j++) {
      obj[keys[j]] = j < readCols && row[j] !== undefined && row[j] !== null ? row[j] : '';
    }
    list.push(obj);
  }
  return list;
}

function appendLogInternal_(ss, actor, hanhDong, loaiDuLieu, idDuLieu, noiDung, truoc, sau) {
  var sheet = ss.getSheetByName('NHAT_KY');
  if (!sheet) return;
  var id = 'LOG-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  sheet.appendRow([
    id,
    nowIso_(),
    actor.email || '',
    actor.name || '',
    hanhDong,
    loaiDuLieu,
    idDuLieu || '',
    noiDung || '',
    truoc ? (typeof truoc === 'string' ? truoc : JSON.stringify(truoc)) : '',
    sau ? (typeof sau === 'string' ? sau : JSON.stringify(sau)) : ''
  ]);
}

function handlePing_(data) {
  var props = PropertiesService.getScriptProperties();
  var incomingSsId = data && data.spreadsheetId ? extractGoogleId_(data.spreadsheetId) : '';
  var incomingFolderId = data && data.driveFolderId ? extractGoogleId_(data.driveFolderId) : '';
  var ssId = incomingSsId || extractGoogleId_(props.getProperty('SPREADSHEET_ID')) || '';
  var folderId = incomingFolderId || extractGoogleId_(props.getProperty('DRIVE_FOLDER_ID')) || '';

  if (incomingSsId) props.setProperty('SPREADSHEET_ID', incomingSsId);
  if (incomingFolderId) props.setProperty('DRIVE_FOLDER_ID', incomingFolderId);

  var ss = null;
  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (e) { ss = null; }
  }
  var rootFolder = null;
  if (folderId) {
    try { rootFolder = DriveApp.getFolderById(folderId); } catch (e) { rootFolder = null; }
  }

  var subfolders = {};
  if (rootFolder) {
    for (var i = 0; i < SUBFOLDER_NAMES.length; i++) {
      var it = rootFolder.getFoldersByName(SUBFOLDER_NAMES[i]);
      if (it.hasNext()) subfolders[SUBFOLDER_NAMES[i]] = it.next().getId();
    }
  }

  return {
    ok: true,
    initialized: !!(ss && rootFolder),
    spreadsheetId: ss ? ss.getId() : ssId,
    spreadsheetUrl: ss ? ss.getUrl() : '',
    driveFolderId: rootFolder ? rootFolder.getId() : folderId,
    driveFolderUrl: rootFolder ? rootFolder.getUrl() : '',
    subfolders: subfolders
  };
}

function handleInitSystem_(data, actor) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var driveInfo = ensureDriveFolders_(data.driveFolderId);
    var ss = openSpreadsheet_(data.spreadsheetId, true, driveInfo);
    ensureSheetsStructure_(ss, actor.email, actor.name, driveInfo, data.appsScriptUrl);

    // Update CAU_HINH with actual IDs
    saveConfigMap_(ss, {
      SPREADSHEET_ID: ss.getId(),
      DRIVE_FOLDER_ID: driveInfo.rootFolderId,
      APPS_SCRIPT_URL: data.appsScriptUrl || ''
    }, actor.email);

    appendLogInternal_(
      ss,
      actor,
      'KHOI_TAO_HE_THONG',
      'HE_THONG',
      ss.getId(),
      'Khởi tạo thư mục Google Drive và CSDL Google Sheets cho Trường TH&THCS Ba Vì',
      null,
      { spreadsheetId: ss.getId(), driveFolderId: driveInfo.rootFolderId }
    );

    SpreadsheetApp.flush();
    return {
      ok: true,
      initialized: true,
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      driveFolderId: driveInfo.rootFolderId,
      driveFolderUrl: driveInfo.rootFolderUrl,
      subfolders: driveInfo.subfolders
    };
  } finally {
    lock.releaseLock();
  }
}

function handleGetUserByEmail_(data) {
  var email = String(data.email || '').toLowerCase().trim();
  if (!email) return { ok: false, error: 'Thiếu email.' };
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('NGUOI_DUNG');
  var users = readSheetObjects_(sheet, ['email', 'hoTen', 'vaiTro', 'trangThai', 'ngayTao', 'nguoiTao']);
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].email).toLowerCase().trim() === email) {
      return { ok: true, user: users[i], totalUsers: users.length };
    }
  }
  return { ok: true, user: null, totalUsers: users.length };
}

function getConfigMap_(ss) {
  var sheet = ss.getSheetByName('CAU_HINH');
  var rows = readSheetObjects_(sheet, ['key', 'value', 'updatedAt', 'updatedBy']);
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    map[rows[i].key] = String(rows[i].value || '');
  }
  return map;
}

function saveConfigMap_(ss, updates, updatedBy) {
  var sheet = ss.getSheetByName('CAU_HINH');
  var rows = readSheetObjects_(sheet, ['key', 'value', 'updatedAt', 'updatedBy']);
  var now = nowIso_();
  var keys = Object.keys(updates);
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    var val = updates[key] === undefined || updates[key] === null ? '' : String(updates[key]);
    var foundRow = -1;
    for (var r = 0; r < rows.length; r++) {
      if (rows[r].key === key) {
        foundRow = rows[r]._rowIndex;
        break;
      }
    }
    if (foundRow > 0) {
      sheet.getRange(foundRow, 2, 1, 3).setValues([[val, now, updatedBy || '']]);
    } else {
      sheet.appendRow([key, val, now, updatedBy || '']);
    }
  }
}

function parseYearFromDateStr_(dateStr) {
  var s = String(dateStr || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    var yIso = parseInt(s.slice(0, 4), 10);
    return isNaN(yIso) ? null : yIso;
  }
  var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+.*)?$/);
  if (m) return parseInt(m[3], 10);
  var d = new Date(s);
  if (!isNaN(d.getTime())) return d.getFullYear();
  return null;
}

function parseMonthFromDateStr_(dateStr) {
  var s = String(dateStr || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return parseInt(s.slice(5, 7), 10);
  }
  var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+.*)?$/);
  if (m) return parseInt(m[2], 10);
  return null;
}

function parsePositiveIntStrict_(val) {
  var s = String(val === undefined || val === null ? '' : val).trim();
  if (!/^\d+$/.test(s)) return null;
  var n = parseInt(s, 10);
  if (isNaN(n) || n < 1) return null;
  return n;
}

function validateActiveBookCode_(ss, loaiSo) {
  var dmSheet = ss.getSheetByName('DANH_MUC');
  if (!dmSheet) return { ok: false, error: 'Thiếu sheet DANH_MUC trong hệ thống.' };
  var rows = readSheetObjects_(dmSheet, SHEET_HEADERS.DANH_MUC);
  var foundBook = null;
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].NHOM) === 'LOAI_SO' && String(rows[i].MA) === String(loaiSo)) {
      foundBook = rows[i];
      break;
    }
  }
  if (!foundBook) {
    return { ok: false, error: 'Loại sổ "' + loaiSo + '" không tồn tại trong danh mục hệ thống (DANH_MUC).' };
  }
  if (String(foundBook.TRANG_THAI) !== 'HOAT_DONG') {
    return { ok: false, error: 'Loại sổ "' + foundBook.TEN + '" hiện đang bị ẩn/ngưng hoạt động.' };
  }
  return { ok: true, book: foundBook };
}

function getIdempotencyCached_(actionName, clientRequestId) {
  if (!clientRequestId) return null;
  try {
    var cache = CacheService.getScriptCache();
    var raw = cache.get('IDEMP_' + actionName + '_' + String(clientRequestId).slice(0, 120));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function setIdempotencyCached_(actionName, clientRequestId, resultObj) {
  if (!clientRequestId || !resultObj || !resultObj.ok) return;
  try {
    var cache = CacheService.getScriptCache();
    cache.put('IDEMP_' + actionName + '_' + String(clientRequestId).slice(0, 120), JSON.stringify(resultObj), 21600);
  } catch (e) {}
}

function computeNextNumber_(ss, loaiSo, namBanHanh, rule) {
  var capSheet = ss.getSheetByName('CAP_SO');
  var vbSheet = ss.getSheetByName('VAN_BAN');
  var khoSheet = ensureKhoSoSheetOnly_(ss);
  var capRows = readSheetObjects_(capSheet, CAP_SO_FIELDS);
  var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);
  var khoRows = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO);

  var usedSet = {};
  var maxNum = 0;

  for (var k = 0; k < khoRows.length; k++) {
    var kr = khoRows[k];
    if (String(kr.LOAI_SO) === String(loaiSo) && Number(kr.NAM) === Number(namBanHanh)) {
      var st = String(kr.TRANG_THAI || '');
      if (st === 'DA_GIU' || st === 'DA_SU_DUNG' || st === 'DA_HUY') {
        var nk = Number(kr.SO_THU_TU) || parseInt(String(kr.SO_VB).replace(/^0+/, ''), 10);
        if (!isNaN(nk) && nk > 0) {
          usedSet[nk] = true;
          if (nk > maxNum) maxNum = nk;
        }
      }
    }
  }

  for (var i = 0; i < capRows.length; i++) {
    var c = capRows[i];
    if (String(c.loaiSo) === String(loaiSo) && Number(c.namBanHanh) === Number(namBanHanh)) {
      if (String(c.trangThai) === 'DA_GIAI_PHONG') continue;
      var n = parseInt(String(c.soVb).replace(/^0+/, ''), 10);
      if (!isNaN(n) && n > 0) {
        usedSet[n] = true; // Bao gồm DANG_GIU, DA_BAN_HANH, và DA_HUY -> KHÔNG bao giờ cấp lại số đã hủy!
        if (n > maxNum) maxNum = n;
      }
    }
  }

  for (var j = 0; j < vbRows.length; j++) {
    var v = vbRows[j];
    if (String(v.LOAI_SO) === String(loaiSo) && Number(v.NAM_BAN_HANH) === Number(namBanHanh)) {
      var nv = parseInt(String(v.SO_VB).replace(/^0+/, ''), 10);
      if (!isNaN(nv) && nv > 0) {
        usedSet[nv] = true;
        if (nv > maxNum) maxNum = nv;
      }
    }
  }

  var nextNum = 1;
  if (rule === 'MAX_PLUS_ONE') {
    nextNum = maxNum + 1;
  } else {
    // SMALLEST_UNUSED: tìm số nguyên dương nhỏ nhất chưa bị khóa bởi CAP_SO, KHO_SO hoặc VAN_BAN
    while (usedSet[nextNum]) {
      nextNum++;
    }
  }

  return {
    number: nextNum,
    formatted: formatNumber2_(nextNum),
    maxIssued: maxNum,
    totalAllocated: Object.keys(usedSet).length
  };
}

function handleSuggestNumber_(data) {
  var ss = getSpreadsheetOrThrow_();
  var cfg = getConfigMap_(ss);
  var loaiSo = String(data.loaiSo || '').trim();
  var namBanHanh = parseInt(data.namBanHanh, 10);
  if (!loaiSo || isNaN(namBanHanh) || namBanHanh < 2000 || namBanHanh > 2100) {
    return { ok: false, error: 'Loại sổ hoặc năm ban hành (2000-2100) không hợp lệ.' };
  }
  var bookCheck = validateActiveBookCode_(ss, loaiSo);
  if (!bookCheck.ok) return bookCheck;

  var result = computeNextNumber_(ss, loaiSo, namBanHanh, cfg.QUY_TAC_DANH_SO || 'SMALLEST_UNUSED');
  return {
    ok: true,
    loaiSo: loaiSo,
    namBanHanh: namBanHanh,
    suggestedNumber: result.formatted,
    numericValue: result.number,
    maxIssued: result.maxIssued,
    totalAllocated: result.totalAllocated
  };
}

function handleIssueNumber_(data, actor) {
  var loaiSo = String(data.loaiSo || '').trim();
  var ngayDuKien = String(data.ngayDuKien || '').trim();
  var kyHieuVb = String(data.kyHieuVb || '').trim();
  var dateYear = parseYearFromDateStr_(ngayDuKien);
  var requestedYear = data.namBanHanh ? parseInt(data.namBanHanh, 10) : dateYear;
  var clientRequestId = normalizeText_(data.clientRequestId);

  if (!loaiSo) return { ok: false, error: 'Chưa chọn loại sổ.' };
  if (!ngayDuKien || !dateYear || dateYear < 2000 || dateYear > 2100) {
    return { ok: false, error: 'Ngày dự kiến ban hành không hợp lệ hoặc ngoài phạm vi năm 2000-2100.' };
  }
  if (requestedYear !== dateYear) {
    return {
      ok: false,
      error: 'Năm ban hành (' + requestedYear + ') không khớp với năm của ngày dự kiến (' + dateYear + ').'
    };
  }
  var namBanHanh = dateYear;

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return {
      ok: false,
      error: 'Không thể lấy khóa cấp số đồng thời (LockService timeout). Vui lòng thử lại sau vài giây.'
    };
  }

  try {
    var cached = getIdempotencyCached_('issueNumber', clientRequestId);
    if (cached) return cached;

    var ss = getSpreadsheetOrThrow_();
    var bookCheck = validateActiveBookCode_(ss, loaiSo);
    if (!bookCheck.ok) return bookCheck;

    SpreadsheetApp.flush();
    var cfg = getConfigMap_(ss);
    var nextInfo = computeNextNumber_(ss, loaiSo, namBanHanh, cfg.QUY_TAC_DANH_SO || 'SMALLEST_UNUSED');

    var idCapSo = 'CS-' + namBanHanh + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    var thoiDiemCap = nowIso_();
    var capSheet = ss.getSheetByName('CAP_SO');
    var todayVnIso = getVnTodayParts_().iso;
    var ngayDuKienIso = formatSheetInputDate_(ngayDuKien) || ngayDuKien;

    capSheet.appendRow([
      idCapSo,
      loaiSo,
      namBanHanh,
      nextInfo.formatted,
      kyHieuVb,
      ngayDuKienIso,
      actor.name || actor.email,
      actor.email,
      thoiDiemCap,
      'DANG_GIU',
      '',
      '',
      '',
      todayVnIso,
      '',
      'THU_CONG',
      ''
    ]);

    upsertKhoSoRow_(ss, {
      idSo: idCapSo,
      loaiSo: loaiSo,
      soThuTu: nextInfo.number,
      soVb: nextInfo.formatted,
      nam: namBanHanh,
      ngayGiuSo: ngayDuKienIso,
      ngayBanHanh: '',
      idVanBan: '',
      trangThai: 'DA_GIU',
      nguoiGiuSo: (actor.name || actor.email) + ' (' + actor.email + ')',
      nguoiSuDung: '',
      thoiGianTao: thoiDiemCap,
      thoiGianCap: '',
      lyDo: 'Cấp/giữ số trực tiếp từ form nhập văn bản',
      ghiChu: '',
      kyHieuVb: kyHieuVb,
      historyEntry: {
        thoiGian: thoiDiemCap,
        nguoiThucHien: actor.name || actor.email,
        email: actor.email,
        hanhDong: 'CAP_SO',
        trangThaiTruoc: 'CON_TRONG',
        trangThaiSau: 'DA_GIU',
        ghiChu: 'Lấy số ' + nextInfo.formatted + ' cho ngày ' + formatSheetDateOnly_(ngayDuKienIso)
      }
    });

    var record = {
      idCapSo: idCapSo,
      loaiSo: loaiSo,
      namBanHanh: namBanHanh,
      soVb: nextInfo.formatted,
      kyHieuVb: kyHieuVb,
      ngayDuKien: ngayDuKienIso,
      nguoiCap: actor.name || actor.email,
      emailNguoiCap: actor.email,
      thoiDiemCap: thoiDiemCap,
      trangThai: 'DANG_GIU',
      idVanBan: '',
      lyDoHuy: '',
      thoiDiemHuy: '',
      ngayGiuSo: todayVnIso,
      mocGiuSo: '',
      phuongThuc: 'THU_CONG',
      idLich: ''
    };

    appendLogInternal_(
      ss,
      actor,
      'CAP_SO',
      'CAP_SO',
      idCapSo,
      'Cấp số ' + nextInfo.formatted + ' (' + loaiSo + ' năm ' + namBanHanh + ')',
      null,
      record
    );

    SpreadsheetApp.flush();
    var responseObj = { ok: true, capSo: record };
    setIdempotencyCached_('issueNumber', clientRequestId, responseObj);
    return responseObj;
  } finally {
    lock.releaseLock();
  }
}

function handleCancelNumber_(data, actor) {
  var idCapSo = String(data.idCapSo || '').trim();
  var lyDoHuy = String(data.lyDoHuy || '').trim();
  if (!idCapSo) return { ok: false, error: 'Thiếu ID cấp số.' };
  if (!lyDoHuy) return { ok: false, error: 'Phải nhập lý do khi hủy số văn bản.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var capSheet = ss.getSheetByName('CAP_SO');
    var rows = readSheetObjects_(capSheet, CAP_SO_FIELDS);

    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].idCapSo === idCapSo) {
        target = rows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy bản ghi cấp số: ' + idCapSo };
    if (target.trangThai === 'DA_HUY') return { ok: false, error: 'Số này đã bị hủy trước đó.' };
    if (target.trangThai === 'DA_BAN_HANH') {
      return { ok: false, error: 'Số này đã gắn với văn bản ban hành, không thể hủy trực tiếp tại đây.' };
    }

    var now = nowIso_();
    capSheet.getRange(target._rowIndex, 10).setValue('DA_HUY');
    capSheet.getRange(target._rowIndex, 12).setValue(lyDoHuy);
    capSheet.getRange(target._rowIndex, 13).setValue(now);

    syncKhoSoStatusByScope_(
      ss,
      target.loaiSo,
      Number(target.namBanHanh),
      parseInt(String(target.soVb).replace(/^0+/, ''), 10),
      target.idCapSo,
      {
        trangThai: 'DA_HUY',
        lyDo: lyDoHuy,
        historyEntry: {
          thoiGian: now,
          nguoiThucHien: actor.name || actor.email,
          email: actor.email,
          hanhDong: 'HUY_SO',
          trangThaiTruoc: 'DA_GIU',
          trangThaiSau: 'DA_HUY',
          ghiChu: lyDoHuy
        }
      }
    );

    appendLogInternal_(
      ss,
      actor,
      'HUY_SO',
      'CAP_SO',
      idCapSo,
      'Hủy số ' + target.soVb + ' (' + target.loaiSo + '/' + target.namBanHanh + '): ' + lyDoHuy,
      target,
      { idCapSo: idCapSo, trangThai: 'DA_HUY', lyDoHuy: lyDoHuy, thoiDiemHuy: now }
    );

    SpreadsheetApp.flush();
    return { ok: true, idCapSo: idCapSo, thoiDiemHuy: now };
  } finally {
    lock.releaseLock();
  }
}

function mapCapSoRow_(r) {
  var ngayDuKienIso = formatSheetInputDate_(r.ngayDuKien);
  var ngayGiuIso = formatSheetInputDate_(r.ngayGiuSo) || (r.thoiDiemCap ? formatSheetInputDate_(String(r.thoiDiemCap).slice(0, 10)) : '');
  return {
    idCapSo: String(r.idCapSo || ''),
    loaiSo: String(r.loaiSo || ''),
    namBanHanh: Number(r.namBanHanh || 0),
    soVb: formatNumber2_(r.soVb || ''),
    kyHieuVb: String(r.kyHieuVb || ''),
    ngayDuKien: ngayDuKienIso,
    nguoiCap: String(r.nguoiCap || ''),
    emailNguoiCap: String(r.emailNguoiCap || ''),
    thoiDiemCap: String(r.thoiDiemCap || ''),
    trangThai: String(r.trangThai || ''),
    idVanBan: String(r.idVanBan || ''),
    lyDoHuy: String(r.lyDoHuy || ''),
    thoiDiemHuy: String(r.thoiDiemHuy || ''),
    ngayGiuSo: ngayGiuIso,
    mocGiuSo: String(r.mocGiuSo || ''),
    phuongThuc: String(r.phuongThuc || 'THU_CONG'),
    idLich: String(r.idLich || '')
  };
}

function handleListHeldNumbers_(data) {
  var ss = getSpreadsheetOrThrow_();
  var capSheet = ss.getSheetByName('CAP_SO');
  var rows = readSheetObjects_(capSheet, CAP_SO_FIELDS);
  var filterYear = data && data.namBanHanh ? Number(data.namBanHanh) : null;
  var filterStatus = data && data.trangThai ? String(data.trangThai) : null;
  var filterLoaiSo = data && data.loaiSo ? String(data.loaiSo) : null;
  var filterNgayGiu = data && data.ngayGiuSo ? formatSheetInputDate_(data.ngayGiuSo) : null;
  var filterMocGiu = data && data.mocGiuSo ? String(data.mocGiuSo) : null;
  var filterPhuongThuc = data && data.phuongThuc ? String(data.phuongThuc) : null;
  var result = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var mapped = mapCapSoRow_(rows[i]);
    if (filterYear && Number(mapped.namBanHanh) !== filterYear) continue;
    if (filterStatus && mapped.trangThai !== filterStatus) continue;
    if (filterLoaiSo && mapped.loaiSo !== filterLoaiSo) continue;
    if (filterNgayGiu && mapped.ngayGiuSo !== filterNgayGiu) continue;
    if (filterMocGiu) {
      if (filterMocGiu === 'NONE' && mapped.mocGiuSo !== '') continue;
      if (filterMocGiu !== 'NONE' && mapped.mocGiuSo !== filterMocGiu) continue;
    }
    if (filterPhuongThuc && mapped.phuongThuc !== filterPhuongThuc) continue;
    result.push(mapped);
  }
  return { ok: true, items: result };
}

function parseAttachmentCellList_(raw) {
  var s = String(raw || '').trim();
  if (!s) return [];
  if (s.charAt(0) === '[') {
    try {
      var parsed = JSON.parse(s);
      if (Array.isArray(parsed)) {
        return parsed.map(function(x) { return String(x || '').trim(); }).filter(function(x) { return x !== ''; });
      }
    } catch (e) {}
  }
  return s.split(/\r?\n/).map(function(x) { return String(x || '').trim(); }).filter(function(x) { return x !== ''; });
}

function buildOutgoingAttachmentListFromRow_(r) {
  var ids = parseAttachmentCellList_(r.ATTACHMENT_FILE_IDS);
  var names = parseAttachmentCellList_(r.ATTACHMENT_FILE_NAMES);
  var urls = parseAttachmentCellList_(r.ATTACHMENT_URLS);
  var times = parseAttachmentCellList_(r.ATTACHMENT_UPLOAD_TIME);
  var uploaders = parseAttachmentCellList_(r.ATTACHMENT_UPLOADED_BY);
  var list = [];
  for (var i = 0; i < ids.length; i++) {
    var fid = ids[i];
    if (!fid) continue;
    list.push({
      fileId: fid,
      fileName: names[i] || ('File_' + (i + 1)),
      url: urls[i] || ('https://drive.google.com/file/d/' + fid + '/view'),
      uploadedAt: times[i] || times[0] || '',
      uploadedBy: uploaders[i] || uploaders[0] || ''
    });
  }
  return list;
}

function serializeOutgoingAttachments_(list, defaultEmail, defaultTime) {
  var clean = [];
  if (Array.isArray(list)) {
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item) continue;
      var fid = normalizeText_(item.fileId);
      if (!fid) continue;
      clean.push({
        fileId: fid,
        fileName: normalizeText_(item.fileName) || ('File_' + (clean.length + 1)),
        url: normalizeText_(item.url) || ('https://drive.google.com/file/d/' + fid + '/view'),
        uploadedAt: normalizeText_(item.uploadedAt) || defaultTime || '',
        uploadedBy: normalizeText_(item.uploadedBy) || defaultEmail || ''
      });
    }
  }
  if (clean.length === 0) {
    return {
      hasAttachment: 'Không',
      fileIds: '',
      fileNames: '',
      urls: '',
      uploadTime: '',
      uploadedBy: '',
      attachments: []
    };
  }
  return {
    hasAttachment: 'Có',
    fileIds: clean.map(function(x) { return x.fileId; }).join('\n'),
    fileNames: clean.map(function(x) { return x.fileName; }).join('\n'),
    urls: clean.map(function(x) { return x.url; }).join('\n'),
    uploadTime: clean.map(function(x) { return x.uploadedAt; }).join('\n'),
    uploadedBy: clean.map(function(x) { return x.uploadedBy; }).join('\n'),
    attachments: clean
  };
}

function mapVanBanRow_(r) {
  var attachments = buildOutgoingAttachmentListFromRow_(r);
  var hasAttRaw = normalizeText_(r.HAS_ATTACHMENT);
  var hasAttachment = attachments.length > 0 ? 'Có' : (hasAttRaw === 'Có' ? 'Có' : 'Không');
  return {
    id: String(r.ID || ''),
    stt: Number(r.STT || 0),
    soVb: formatNumber2_(r.SO_VB || ''),
    kyHieuVb: String(r.KY_HIEU_VB || ''),
    ngayVb: formatSheetDateOnly_(r.NGAY_VB),
    tenLoaiTrichYeu: String(r.TEN_LOAI_TRICH_YEU || ''),
    nguoiKy: String(r.NGUOI_KY || ''),
    noiNhan: String(r.NOI_NHAN || ''),
    donViNguoiNhanBanLuu: String(r.DON_VI_NGUOI_NHAN_BAN_LUU || ''),
    soLuongBan: String(r.SO_LUONG_BAN || ''),
    ngayChuyen: formatSheetDateOnly_(r.NGAY_CHUYEN),
    ghiChu: String(r.GHI_CHU || ''),
    loaiSo: String(r.LOAI_SO || ''),
    namBanHanh: Number(r.NAM_BAN_HANH || 0),
    ngayDuKien: formatSheetInputDate_(r.NGAY_DU_KIEN),
    trangThai: String(r.TRANG_THAI || 'DA_BAN_HANH'),
    nguoiTao: String(r.NGUOI_TAO || ''),
    ngayTao: String(r.NGAY_TAO || ''),
    nguoiCapNhat: String(r.NGUOI_CAP_NHAT || ''),
    ngayCapNhat: String(r.NGAY_CAP_NHAT || ''),
    idCapSo: String(r.ID_CAP_SO || ''),
    hasAttachment: hasAttachment,
    attachmentFileIds: String(r.ATTACHMENT_FILE_IDS || ''),
    attachmentFileNames: String(r.ATTACHMENT_FILE_NAMES || ''),
    attachmentUrls: String(r.ATTACHMENT_URLS || ''),
    attachmentUploadTime: String(r.ATTACHMENT_UPLOAD_TIME || ''),
    attachmentUploadedBy: String(r.ATTACHMENT_UPLOADED_BY || ''),
    attachments: attachments
  };
}

function handleSaveDocument_(data, actor) {
  var idCapSo = String(data.idCapSo || '').trim();
  var tenLoaiTrichYeu = normalizeText_(data.tenLoaiTrichYeu);
  var ngayVb = normalizeText_(data.ngayVb);
  var loaiSo = normalizeText_(data.loaiSo);

  if (!idCapSo) return { ok: false, error: 'Chưa lấy số văn bản. Vui lòng nhấn LẤY SỐ VĂN BẢN trước khi lưu.' };
  if (!tenLoaiTrichYeu) return { ok: false, error: 'Tên loại và trích yếu nội dung văn bản là bắt buộc.' };
  if (!ngayVb) return { ok: false, error: 'Ngày/tháng văn bản là bắt buộc.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    SpreadsheetApp.flush();
    var capSheet = ss.getSheetByName('CAP_SO');
    var vbSheet = ss.getSheetByName('VAN_BAN');

    var capRows = readSheetObjects_(capSheet, CAP_SO_FIELDS);
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);

    // Chống gửi lặp theo clientId / id
    var docId = normalizeText_(data.id) || ('VB-' + Utilities.getUuid().slice(0, 10).toUpperCase());
    for (var k = 0; k < vbRows.length; k++) {
      if (String(vbRows[k].ID) === docId) {
        return { ok: true, document: mapVanBanRow_(vbRows[k]), deduplicated: true };
      }
    }

    var capTarget = null;
    for (var i = 0; i < capRows.length; i++) {
      if (capRows[i].idCapSo === idCapSo) {
        capTarget = capRows[i];
        break;
      }
    }
    if (!capTarget) return { ok: false, error: 'Mã cấp số không tồn tại trong hệ thống (CAP_SO).' };
    if (capTarget.trangThai === 'DA_HUY') return { ok: false, error: 'Số văn bản này đã bị hủy, không thể lưu.' };
    if (capTarget.trangThai !== 'DANG_GIU') {
      return { ok: false, error: 'Số văn bản này không ở trạng thái đang giữ (DANG_GIU).' };
    }
    if (loaiSo && String(capTarget.loaiSo) !== String(loaiSo)) {
      return { ok: false, error: 'Loại sổ không khớp với số đã cấp.' };
    }

    var namBanHanh = Number(capTarget.namBanHanh);
    var soInt = parsePositiveIntStrict_(capTarget.soVb);
    if (!soInt) {
      return { ok: false, error: 'Số văn bản trong bản ghi cấp số không hợp lệ.' };
    }
    var soVbFormatted = formatNumber2_(soInt);

    // Kiểm tra năm ngày ban hành
    var docYear = parseYearFromDateStr_(ngayVb);
    var docIso = formatSheetInputDate_(ngayVb);
    if (!docYear || !docIso || docYear < 2000 || docYear > 2100) {
      return { ok: false, error: 'Ngày ban hành (' + ngayVb + ') không đúng định dạng ngày hợp lệ.' };
    }
    if (docYear !== namBanHanh && !(data.allowCrossYearOverride && data.isAdmin)) {
      return {
        ok: false,
        error: 'Ngày ban hành (' + ngayVb + ') khác năm của số đã cấp (' + namBanHanh + '). Chỉ Quản trị viên mới được phép điều chỉnh có ghi nhật ký.'
      };
    }

    var capDuKienIso = formatSheetInputDate_(capTarget.ngayDuKien);
    if (capDuKienIso && docIso !== capDuKienIso && !data.allowCrossDateOverride) {
      var heldDateDisp = formatSheetDateOnly_(capTarget.ngayGiuSo) || formatSheetDateOnly_(String(capTarget.thoiDiemCap || '').slice(0, 10));
      return {
        ok: false,
        crossDateMismatch: true,
        error: 'Số ' + soVbFormatted + ' đang được giữ cho ngày dự kiến ban hành ' + formatSheetDateOnly_(capDuKienIso) +
          (heldDateDisp ? ' (ngày giữ ' + heldDateDisp + ')' : '') +
          ', khác với ngày văn bản ' + formatSheetDateOnly_(docIso) + '. Vui lòng xác nhận chuyển ngày trước khi lưu.'
      };
    }

    // Kiểm tra số chưa trùng trong VAN_BAN cùng loại sổ và năm (kể cả bản ghi đã hủy)
    for (var j = 0; j < vbRows.length; j++) {
      var existing = vbRows[j];
      if (
        String(existing.LOAI_SO) === String(capTarget.loaiSo) &&
        Number(existing.NAM_BAN_HANH) === namBanHanh &&
        formatNumber2_(existing.SO_VB) === soVbFormatted
      ) {
        return {
          ok: false,
          error: 'Phát hiện trùng số ' + soVbFormatted + ' trong sổ ' + capTarget.loaiSo + ' năm ' + namBanHanh + '.'
        };
      }
    }

    // Kiểm tra trùng trong KHO_SO với bản ghi khác ID_SO
    var khoSheetCheck = ensureKhoSoSheetOnly_(ss);
    var khoRowsCheck = readSheetObjects_(khoSheetCheck, SHEET_HEADERS.KHO_SO);
    for (var kc = 0; kc < khoRowsCheck.length; kc++) {
      var kRec = khoRowsCheck[kc];
      if (String(kRec.ID_SO) === String(idCapSo)) continue;
      if (String(kRec.LOAI_SO) !== String(capTarget.loaiSo) || Number(kRec.NAM) !== namBanHanh) continue;
      var kStatus = String(kRec.TRANG_THAI || '');
      if (kStatus !== 'DA_GIU' && kStatus !== 'DA_SU_DUNG' && kStatus !== 'DA_HUY') continue;
      if (Number(kRec.SO_THU_TU) === soInt) {
        return {
          ok: false,
          error: 'Phát hiện trùng số ' + soVbFormatted + ' trong KHO_SO (' + kStatus + ').'
        };
      }
    }

    var nextStt = 1;
    for (var s = 0; s < vbRows.length; s++) {
      if (String(vbRows[s].LOAI_SO) === String(capTarget.loaiSo) && Number(vbRows[s].NAM_BAN_HANH) === namBanHanh) {
        nextStt++;
      }
    }

    ensureExtendedSheets_(ss);
    var now = nowIso_();
    var kyHieuFinal = normalizeText_(data.kyHieuVb) || String(capTarget.kyHieuVb || '');
    var ngayVbFormatted = formatSheetDateOnly_(ngayVb);
    var ngayChuyenFormatted = formatSheetDateOnly_(data.ngayChuyen);
    var attMeta = serializeOutgoingAttachments_(data.attachments, actor.email, now);
    var rowArray = [
      docId,
      nextStt,
      soVbFormatted,
      kyHieuFinal,
      ngayVbFormatted,
      tenLoaiTrichYeu,
      normalizeText_(data.nguoiKy),
      normalizeText_(data.noiNhan),
      normalizeText_(data.donViNguoiNhanBanLuu),
      normalizeText_(data.soLuongBan),
      ngayChuyenFormatted,
      normalizeText_(data.ghiChu),
      String(capTarget.loaiSo),
      namBanHanh,
      String(capTarget.ngayDuKien || ''),
      'DA_BAN_HANH',
      actor.email,
      now,
      actor.email,
      now,
      idCapSo,
      attMeta.hasAttachment,
      attMeta.fileIds,
      attMeta.fileNames,
      attMeta.urls,
      attMeta.uploadTime,
      attMeta.uploadedBy
    ];

    vbSheet.appendRow(rowArray);

    // Cập nhật CAP_SO sang DA_BAN_HANH
    capSheet.getRange(capTarget._rowIndex, 5).setValue(kyHieuFinal);
    capSheet.getRange(capTarget._rowIndex, 10).setValue('DA_BAN_HANH');
    capSheet.getRange(capTarget._rowIndex, 11).setValue(docId);

    // Đồng bộ KHO_SO sang DA_SU_DUNG
    syncKhoSoStatusByScope_(
      ss,
      capTarget.loaiSo,
      namBanHanh,
      parseInt(String(capTarget.soVb).replace(/^0+/, ''), 10),
      idCapSo,
      {
        trangThai: 'DA_SU_DUNG',
        idVanBan: docId,
        ngayBanHanh: ngayVbFormatted,
        nguoiSuDung: (actor.name || actor.email) + ' (' + actor.email + ')',
        thoiGianCap: now,
        kyHieuVb: kyHieuFinal,
        historyEntry: {
          thoiGian: now,
          nguoiThucHien: actor.name || actor.email,
          email: actor.email,
          hanhDong: 'LUU_VAN_BAN',
          trangThaiTruoc: 'DA_GIU',
          trangThaiSau: 'DA_SU_DUNG',
          ghiChu: 'Cấp cho văn bản ' + docId + ': ' + tenLoaiTrichYeu
        }
      }
    );

    var savedObj = {
      id: docId,
      stt: nextStt,
      soVb: soVbFormatted,
      kyHieuVb: kyHieuFinal,
      ngayVb: ngayVbFormatted,
      tenLoaiTrichYeu: tenLoaiTrichYeu,
      nguoiKy: normalizeText_(data.nguoiKy),
      noiNhan: normalizeText_(data.noiNhan),
      donViNguoiNhanBanLuu: normalizeText_(data.donViNguoiNhanBanLuu),
      soLuongBan: normalizeText_(data.soLuongBan),
      ngayChuyen: ngayChuyenFormatted,
      ghiChu: normalizeText_(data.ghiChu),
      loaiSo: String(capTarget.loaiSo),
      namBanHanh: namBanHanh,
      ngayDuKien: String(capTarget.ngayDuKien || ''),
      trangThai: 'DA_BAN_HANH',
      nguoiTao: actor.email,
      ngayTao: now,
      nguoiCapNhat: actor.email,
      ngayCapNhat: now,
      idCapSo: idCapSo,
      hasAttachment: attMeta.hasAttachment,
      attachmentFileIds: attMeta.fileIds,
      attachmentFileNames: attMeta.fileNames,
      attachmentUrls: attMeta.urls,
      attachmentUploadTime: attMeta.uploadTime,
      attachmentUploadedBy: attMeta.uploadedBy,
      attachments: attMeta.attachments
    };

    appendLogInternal_(
      ss,
      actor,
      'LUU_VAN_BAN',
      'VAN_BAN',
      docId,
      'Lưu văn bản số ' + soVbFormatted + kyHieuFinal + ': ' + tenLoaiTrichYeu,
      null,
      savedObj
    );

    SpreadsheetApp.flush();
    return { ok: true, document: savedObj };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateDocument_(data, actor) {
  var docId = normalizeText_(data.id);
  if (!docId) return { ok: false, error: 'Thiếu ID văn bản.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var capSheet = ss.getSheetByName('CAP_SO');
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);

    var target = null;
    for (var i = 0; i < vbRows.length; i++) {
      if (String(vbRows[i].ID) === docId) {
        target = vbRows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy văn bản cần sửa.' };

    var beforeObj = mapVanBanRow_(target);
    var oldNumInt = parsePositiveIntStrict_(beforeObj.soVb) || parseInt(String(beforeObj.soVb).replace(/\D/g, ''), 10);
    var newNumInt = oldNumInt;
    var newSoVb = beforeObj.soVb;
    if (data.soVb !== undefined) {
      var parsedNewNum = parsePositiveIntStrict_(data.soVb);
      if (!parsedNewNum) {
        return { ok: false, error: 'Số văn bản mới phải là số nguyên dương lớn hơn 0.' };
      }
      newNumInt = parsedNewNum;
      newSoVb = formatNumber2_(parsedNewNum);
    }
    var numberChanged = newSoVb !== beforeObj.soVb;

    if (data.ngayVb !== undefined) {
      var editedYear = parseYearFromDateStr_(data.ngayVb);
      if (!editedYear || editedYear < 2000 || editedYear > 2100) {
        return { ok: false, error: 'Ngày/tháng văn bản không đúng định dạng hợp lệ.' };
      }
      if (editedYear !== beforeObj.namBanHanh && !(data.allowCrossYearOverride && data.isAdmin)) {
        return {
          ok: false,
          error: 'Ngày ban hành sau khi sửa (' + data.ngayVb + ') khác năm của sổ (' + beforeObj.namBanHanh + '). Chỉ Quản trị viên bật tùy chọn xác nhận mới được phép đổi khác năm.'
        };
      }
    }
    if (data.ngayChuyen !== undefined && normalizeText_(data.ngayChuyen) !== '') {
      var chuyenYear = parseYearFromDateStr_(data.ngayChuyen);
      if (!chuyenYear || chuyenYear < 2000 || chuyenYear > 2100) {
        return { ok: false, error: 'Ngày chuyển không đúng định dạng ngày hợp lệ.' };
      }
    }

    var capRowsAll = readSheetObjects_(capSheet, CAP_SO_FIELDS);
    var khoSheet = ensureKhoSoSheetOnly_(ss);
    var khoRows = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO);

    if (numberChanged) {
      if (!data.isAdmin) {
        return { ok: false, error: 'Không được sửa trực tiếp số văn bản đã ban hành nếu không có quyền Quản trị viên.' };
      }
      if (!normalizeText_(data.lyDoSua)) {
        return { ok: false, error: 'Quản trị viên sửa số văn bản phải nhập lý do cụ thể.' };
      }
      // Kiểm tra trùng số mới trên cả VAN_BAN, CAP_SO và KHO_SO (bao gồm số đang giữ và số đã hủy)
      for (var j = 0; j < vbRows.length; j++) {
        if (
          String(vbRows[j].ID) !== docId &&
          String(vbRows[j].LOAI_SO) === beforeObj.loaiSo &&
          Number(vbRows[j].NAM_BAN_HANH) === beforeObj.namBanHanh &&
          formatNumber2_(vbRows[j].SO_VB) === newSoVb
        ) {
          return { ok: false, error: 'Số văn bản mới (' + newSoVb + ') đã tồn tại trong sổ này.' };
        }
      }
      for (var cp = 0; cp < capRowsAll.length; cp++) {
        var capItem = capRowsAll[cp];
        if (
          String(capItem.idCapSo) !== beforeObj.idCapSo &&
          String(capItem.loaiSo) === beforeObj.loaiSo &&
          Number(capItem.namBanHanh) === beforeObj.namBanHanh &&
          String(capItem.trangThai) !== 'DA_GIAI_PHONG' &&
          formatNumber2_(capItem.soVb) === newSoVb
        ) {
          return {
            ok: false,
            error: 'Số văn bản mới (' + newSoVb + ') đang ở trạng thái ' + capItem.trangThai + ' trong bảng CAP_SO.'
          };
        }
      }
      for (var kc = 0; kc < khoRows.length; kc++) {
        var krCheck = khoRows[kc];
        if (
          String(krCheck.ID_SO) !== beforeObj.idCapSo &&
          String(krCheck.ID_VAN_BAN) !== docId &&
          String(krCheck.LOAI_SO) === beforeObj.loaiSo &&
          Number(krCheck.NAM) === Number(beforeObj.namBanHanh) &&
          Number(krCheck.SO_THU_TU) === newNumInt
        ) {
          var kSt = String(krCheck.TRANG_THAI || '');
          if (kSt === 'DA_GIU' || kSt === 'DA_SU_DUNG' || kSt === 'DA_HUY') {
            return {
              ok: false,
              error: 'Số văn bản mới (' + newSoVb + ') đã bị khóa trong KHO_SO ở trạng thái ' + kSt + '.'
            };
          }
        }
      }
      // Cập nhật CAP_SO tương ứng nếu có
      if (beforeObj.idCapSo) {
        for (var c = 0; c < capRowsAll.length; c++) {
          if (capRowsAll[c].idCapSo === beforeObj.idCapSo) {
            capSheet.getRange(capRowsAll[c]._rowIndex, 4).setValue(newSoVb);
            break;
          }
        }
      }
    }

    var now = nowIso_();
    var updated = {
      soVb: newSoVb,
      kyHieuVb: data.kyHieuVb !== undefined ? normalizeText_(data.kyHieuVb) : beforeObj.kyHieuVb,
      ngayVb: data.ngayVb !== undefined ? formatSheetDateOnly_(data.ngayVb) : beforeObj.ngayVb,
      tenLoaiTrichYeu: data.tenLoaiTrichYeu !== undefined ? normalizeText_(data.tenLoaiTrichYeu) : beforeObj.tenLoaiTrichYeu,
      nguoiKy: data.nguoiKy !== undefined ? normalizeText_(data.nguoiKy) : beforeObj.nguoiKy,
      noiNhan: data.noiNhan !== undefined ? normalizeText_(data.noiNhan) : beforeObj.noiNhan,
      donViNguoiNhanBanLuu: data.donViNguoiNhanBanLuu !== undefined ? normalizeText_(data.donViNguoiNhanBanLuu) : beforeObj.donViNguoiNhanBanLuu,
      soLuongBan: data.soLuongBan !== undefined ? normalizeText_(data.soLuongBan) : beforeObj.soLuongBan,
      ngayChuyen: data.ngayChuyen !== undefined ? formatSheetDateOnly_(data.ngayChuyen) : beforeObj.ngayChuyen,
      ghiChu: data.ghiChu !== undefined ? normalizeText_(data.ghiChu) : beforeObj.ghiChu
    };

    if (!updated.tenLoaiTrichYeu) return { ok: false, error: 'Tên loại và trích yếu không được để trống.' };

    vbSheet.getRange(target._rowIndex, 3, 1, 10).setValues([[
      updated.soVb,
      updated.kyHieuVb,
      updated.ngayVb,
      updated.tenLoaiTrichYeu,
      updated.nguoiKy,
      updated.noiNhan,
      updated.donViNguoiNhanBanLuu,
      updated.soLuongBan,
      updated.ngayChuyen,
      updated.ghiChu
    ]]);
    vbSheet.getRange(target._rowIndex, 19, 1, 2).setValues([[actor.email, now]]);

    if (numberChanged) {
      // Bảo lưu số cũ ở trạng thái DA_HUY trong KHO_SO (không giải phóng âm thầm)
      var oldKhoRow = null;
      for (var kr = 0; kr < khoRows.length; kr++) {
        if (
          String(khoRows[kr].LOAI_SO) === beforeObj.loaiSo &&
          Number(khoRows[kr].NAM) === Number(beforeObj.namBanHanh) &&
          Number(khoRows[kr].SO_THU_TU) === oldNumInt
        ) {
          oldKhoRow = khoRows[kr];
          break;
        }
      }
      var oldHistEntry = {
        thoiGian: now,
        nguoiThucHien: actor.name || actor.email,
        email: actor.email,
        hanhDong: 'ADMIN_SUA_SO_VB',
        trangThaiTruoc: oldKhoRow ? String(oldKhoRow.TRANG_THAI) : 'DA_SU_DUNG',
        trangThaiSau: 'DA_HUY',
        ghiChu: 'Admin đổi số văn bản ' + docId + ' từ ' + beforeObj.soVb + ' sang ' + updated.soVb + ' (' + data.lyDoSua + '). Số cũ được bảo lưu trạng thái DA_HUY.'
      };
      if (oldKhoRow) {
        var oldHist = parseKhoSoHistory_(oldKhoRow.LICH_SU_THAO_TAC);
        oldHist.push(oldHistEntry);
        khoSheet.getRange(oldKhoRow._rowIndex, 1).setValue('KS-OLD-' + Utilities.getUuid().slice(0, 8).toUpperCase());
        khoSheet.getRange(oldKhoRow._rowIndex, 8, 1, 2).setValues([['', 'DA_HUY']]);
        khoSheet.getRange(oldKhoRow._rowIndex, 14).setValue('Đổi số từ ' + beforeObj.soVb + ' sang ' + updated.soVb + ': ' + data.lyDoSua);
        khoSheet.getRange(oldKhoRow._rowIndex, 17).setValue(JSON.stringify(oldHist));
      } else {
        upsertKhoSoRow_(ss, {
          idSo: 'KS-OLD-' + Utilities.getUuid().slice(0, 8).toUpperCase(),
          loaiSo: beforeObj.loaiSo,
          soThuTu: oldNumInt,
          soVb: beforeObj.soVb,
          nam: beforeObj.namBanHanh,
          ngayGiuSo: formatSheetInputDate_(beforeObj.ngayVb),
          ngayBanHanh: beforeObj.ngayVb,
          idVanBan: '',
          trangThai: 'DA_HUY',
          nguoiGiuSo: beforeObj.nguoiTao || actor.email,
          nguoiSuDung: '',
          thoiGianTao: now,
          thoiGianCap: now,
          lyDo: 'Đổi số từ ' + beforeObj.soVb + ' sang ' + updated.soVb + ': ' + data.lyDoSua,
          ghiChu: '',
          kyHieuVb: beforeObj.kyHieuVb,
          historyEntry: oldHistEntry
        });
      }

      // Ghi nhận số mới vào KHO_SO ở trạng thái DA_SU_DUNG
      upsertKhoSoRow_(ss, {
        idSo: beforeObj.idCapSo || ('KS-' + beforeObj.namBanHanh + '-' + Utilities.getUuid().slice(0, 8).toUpperCase()),
        loaiSo: beforeObj.loaiSo,
        soThuTu: newNumInt,
        soVb: updated.soVb,
        nam: beforeObj.namBanHanh,
        ngayGiuSo: formatSheetInputDate_(updated.ngayVb),
        ngayBanHanh: updated.ngayVb,
        idVanBan: docId,
        trangThai: 'DA_SU_DUNG',
        nguoiGiuSo: (actor.name || actor.email) + ' (' + actor.email + ')',
        nguoiSuDung: (actor.name || actor.email) + ' (' + actor.email + ')',
        thoiGianTao: now,
        thoiGianCap: now,
        lyDo: 'Admin điều chỉnh số văn bản: ' + data.lyDoSua,
        ghiChu: updated.ghiChu,
        kyHieuVb: updated.kyHieuVb,
        historyEntry: {
          thoiGian: now,
          nguoiThucHien: actor.name || actor.email,
          email: actor.email,
          hanhDong: 'ADMIN_SUA_SO_VB',
          trangThaiTruoc: 'CON_TRONG',
          trangThaiSau: 'DA_SU_DUNG',
          ghiChu: 'Gắn số mới ' + updated.soVb + ' cho văn bản ' + docId + ' (từ số cũ ' + beforeObj.soVb + '): ' + data.lyDoSua
        }
      });
    } else if (updated.ngayVb !== beforeObj.ngayVb || updated.kyHieuVb !== beforeObj.kyHieuVb) {
      syncKhoSoStatusByScope_(ss, beforeObj.loaiSo, beforeObj.namBanHanh, oldNumInt, beforeObj.idCapSo, {
        ngayBanHanh: updated.ngayVb,
        kyHieuVb: updated.kyHieuVb,
        historyEntry: {
          thoiGian: now,
          nguoiThucHien: actor.name || actor.email,
          email: actor.email,
          hanhDong: 'SUA_VAN_BAN',
          trangThaiTruoc: 'DA_SU_DUNG',
          trangThaiSau: 'DA_SU_DUNG',
          ghiChu: 'Cập nhật thông tin văn bản ' + docId
        }
      });
    }

    appendLogInternal_(
      ss,
      actor,
      'SUA_VAN_BAN',
      'VAN_BAN',
      docId,
      'Cập nhật văn bản số ' + updated.soVb + (data.lyDoSua ? ' (Lý do: ' + data.lyDoSua + ')' : ''),
      beforeObj,
      updated
    );

    SpreadsheetApp.flush();
    return {
      ok: true,
      document: Object.assign({}, beforeObj, updated, { nguoiCapNhat: actor.email, ngayCapNhat: now })
    };
  } finally {
    lock.releaseLock();
  }
}

function handleListDocuments_(data) {
  var ss = getSpreadsheetOrThrow_();
  var vbSheet = ss.getSheetByName('VAN_BAN');
  var rows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);
  var docs = [];
  for (var i = 0; i < rows.length; i++) {
    var d = mapVanBanRow_(rows[i]);
    if (data && data.namBanHanh && Number(d.namBanHanh) !== Number(data.namBanHanh)) continue;
    if (data && data.loaiSo && d.loaiSo !== String(data.loaiSo)) continue;
    if (data && data.trangThai && d.trangThai !== String(data.trangThai)) continue;
    if (data && data.thang) {
      var m = parseMonthFromDateStr_(d.ngayVb);
      if (m !== Number(data.thang)) continue;
    }
    docs.push(d);
  }
  return { ok: true, documents: docs };
}

function handleGetDocumentHistory_(data) {
  var ss = getSpreadsheetOrThrow_();
  var logSheet = ss.getSheetByName('NHAT_KY');
  var rows = readSheetObjects_(logSheet, SHEET_HEADERS.NHAT_KY);
  var targetId = String(data.id || '');
  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i].ID_DU_LIEU) === targetId) {
      items.push({
        id: rows[i].ID,
        thoiGian: String(rows[i].THOI_GIAN),
        emailNguoiDung: rows[i].EMAIL_NGUOI_DUNG,
        hoTen: rows[i].HO_TEN,
        hanhDong: rows[i].HANH_DONG,
        loaiDuLieu: rows[i].LOAI_DU_LIEU,
        idDuLieu: rows[i].ID_DU_LIEU,
        noiDung: rows[i].NOI_DUNG,
        duLieuTruoc: String(rows[i].DU_LIEU_TRUOC || ''),
        duLieuSau: String(rows[i].DU_LIEU_SAU || '')
      });
    }
  }
  return { ok: true, items: items };
}

function handleGetDashboard_(data) {
  var ss = getSpreadsheetOrThrow_();
  var year = Number((data && data.year) || new Date().getFullYear());

  var vbRows = readSheetObjects_(ss.getSheetByName('VAN_BAN'), SHEET_HEADERS.VAN_BAN);
  var capRows = readSheetObjects_(ss.getSheetByName('CAP_SO'), CAP_SO_FIELDS);
  var dmRows = readSheetObjects_(ss.getSheetByName('DANH_MUC'), SHEET_HEADERS.DANH_MUC);

  var bookMap = {};
  for (var b = 0; b < dmRows.length; b++) {
    if (dmRows[b].NHOM === 'LOAI_SO') {
      bookMap[dmRows[b].MA] = dmRows[b].TEN;
    }
  }

  var totalInYear = 0;
  var issuedInYear = 0;
  var monthCounts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  var bookCounts = {};
  var allYearDocs = [];

  for (var i = 0; i < vbRows.length; i++) {
    var d = mapVanBanRow_(vbRows[i]);
    if (Number(d.namBanHanh) === year) {
      totalInYear++;
      if (d.trangThai !== 'DA_HUY') issuedInYear++;
      var m = parseMonthFromDateStr_(d.ngayVb);
      if (m && m >= 1 && m <= 12) {
        monthCounts[m - 1]++;
      }
      bookCounts[d.loaiSo] = (bookCounts[d.loaiSo] || 0) + 1;
      allYearDocs.push(d);
    }
  }

  var heldNumbers = 0;
  var cancelledNumbers = 0;
  for (var c = 0; c < capRows.length; c++) {
    if (Number(capRows[c].namBanHanh) === year) {
      if (capRows[c].trangThai === 'DANG_GIU') heldNumbers++;
      if (capRows[c].trangThai === 'DA_HUY') cancelledNumbers++;
    }
  }

  var byMonth = [];
  for (var mm = 0; mm < 12; mm++) {
    byMonth.push({ month: mm + 1, count: monthCounts[mm] });
  }

  var byBookType = [];
  var bookKeys = Object.keys(bookMap);
  for (var bk = 0; bk < bookKeys.length; bk++) {
    var code = bookKeys[bk];
    byBookType.push({ loaiSo: code, tenSo: bookMap[code], count: bookCounts[code] || 0 });
  }

  var recentDocuments = allYearDocs.slice(-8).reverse();

  return {
    ok: true,
    stats: {
      year: year,
      totalInYear: totalInYear,
      issuedInYear: issuedInYear,
      heldNumbers: heldNumbers,
      cancelledNumbers: cancelledNumbers,
      byMonth: byMonth,
      byBookType: byBookType,
      recentDocuments: recentDocuments
    }
  };
}

function handleListCatalogs_() {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('DANH_MUC');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.DANH_MUC);
  var items = [];
  for (var i = 0; i < rows.length; i++) {
    items.push({
      id: String(rows[i].ID),
      nhom: String(rows[i].NHOM),
      ten: String(rows[i].TEN),
      ma: String(rows[i].MA),
      kyHieuMacDinh: String(rows[i].KY_HIEU_MAC_DINH || ''),
      nguoiKyMacDinh: String(rows[i].NGUOI_KY_MAC_DINH || ''),
      trangThai: String(rows[i].TRANG_THAI || 'HOAT_DONG'),
      thuTu: Number(rows[i].THU_TU || i + 1),
      ghiChu: String(rows[i].GHI_CHU || '')
    });
  }
  return { ok: true, items: items };
}

function handleSaveCatalog_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('DANH_MUC');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.DANH_MUC);

  var id = normalizeText_(data.id);
  var nhom = normalizeText_(data.nhom);
  var ten = normalizeText_(data.ten);
  var ma = normalizeText_(data.ma) || ten.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 24);
  if (!nhom || !ten) return { ok: false, error: 'Nhóm và tên danh mục là bắt buộc.' };

  if (id) {
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].ID) === id) {
        sheet.getRange(rows[i]._rowIndex, 2, 1, 8).setValues([[
          nhom, ten, ma,
          normalizeText_(data.kyHieuMacDinh),
          normalizeText_(data.nguoiKyMacDinh),
          normalizeText_(data.trangThai) || 'HOAT_DONG',
          Number(data.thuTu || rows[i].THU_TU || 1),
          normalizeText_(data.ghiChu)
        ]]);
        appendLogInternal_(ss, actor, 'SUA_DANH_MUC', 'DANH_MUC', id, 'Cập nhật danh mục: ' + ten, rows[i], data);
        SpreadsheetApp.flush();
        return { ok: true, id: id };
      }
    }
    return { ok: false, error: 'Không tìm thấy danh mục.' };
  } else {
    var newId = 'DM-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    sheet.appendRow([
      newId, nhom, ten, ma,
      normalizeText_(data.kyHieuMacDinh),
      normalizeText_(data.nguoiKyMacDinh),
      'HOAT_DONG',
      Number(data.thuTu || rows.length + 1),
      normalizeText_(data.ghiChu)
    ]);
    appendLogInternal_(ss, actor, 'THEM_DANH_MUC', 'DANH_MUC', newId, 'Thêm danh mục: ' + ten, null, data);
    SpreadsheetApp.flush();
    return { ok: true, id: newId };
  }
}

function handleToggleCatalogStatus_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('DANH_MUC');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.DANH_MUC);
  var id = normalizeText_(data.id);
  var newStatus = data.trangThai === 'AN' ? 'AN' : 'HOAT_DONG';

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].ID) === id) {
      sheet.getRange(rows[i]._rowIndex, 7).setValue(newStatus);
      appendLogInternal_(ss, actor, newStatus === 'AN' ? 'AN_DANH_MUC' : 'HIEN_DANH_MUC', 'DANH_MUC', id, 'Đổi trạng thái danh mục ' + rows[i].TEN + ' -> ' + newStatus, rows[i], { trangThai: newStatus });
      SpreadsheetApp.flush();
      return { ok: true };
    }
  }
  return { ok: false, error: 'Không tìm thấy danh mục.' };
}

function handleListUsers_() {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('NGUOI_DUNG');
  var rows = readSheetObjects_(sheet, ['email', 'hoTen', 'vaiTro', 'trangThai', 'ngayTao', 'nguoiTao']);
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    list.push({
      email: String(rows[i].email).toLowerCase().trim(),
      hoTen: String(rows[i].hoTen || ''),
      vaiTro: String(rows[i].vaiTro || 'NGUOI_DUNG'),
      trangThai: String(rows[i].trangThai || 'HOAT_DONG'),
      ngayTao: String(rows[i].ngayTao || ''),
      nguoiTao: String(rows[i].nguoiTao || '')
    });
  }
  return { ok: true, users: list };
}

function handleSaveUser_(data, actor) {
  var email = String(data.email || '').toLowerCase().trim();
  var hoTen = normalizeText_(data.hoTen);
  var vaiTro = normalizeText_(data.vaiTro) || 'NGUOI_DUNG';
  var trangThai = normalizeText_(data.trangThai) || 'HOAT_DONG';

  if (!email || email.indexOf('@') === -1) return { ok: false, error: 'Email không hợp lệ.' };
  if (['ADMIN', 'VAN_THU', 'NGUOI_DUNG'].indexOf(vaiTro) === -1) return { ok: false, error: 'Vai trò không hợp lệ.' };

  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('NGUOI_DUNG');
  var rows = readSheetObjects_(sheet, ['email', 'hoTen', 'vaiTro', 'trangThai', 'ngayTao', 'nguoiTao']);

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email).toLowerCase().trim() === email) {
      sheet.getRange(rows[i]._rowIndex, 2, 1, 3).setValues([[hoTen || rows[i].hoTen, vaiTro, trangThai]]);
      appendLogInternal_(ss, actor, 'CAP_NHAT_NGUOI_DUNG', 'NGUOI_DUNG', email, 'Cập nhật phân quyền ' + email + ' -> ' + vaiTro + ' (' + trangThai + ')', rows[i], data);
      SpreadsheetApp.flush();
      return { ok: true };
    }
  }

  sheet.appendRow([email, hoTen || email.split('@')[0], vaiTro, trangThai, nowIso_(), actor.email]);
  appendLogInternal_(ss, actor, 'THEM_NGUOI_DUNG', 'NGUOI_DUNG', email, 'Thêm người dùng ' + email + ' (' + vaiTro + ')', null, data);
  SpreadsheetApp.flush();
  return { ok: true };
}

function handleListLogs_(data) {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('NHAT_KY');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.NHAT_KY);
  var limit = Number((data && data.limit) || 250);
  var result = [];
  for (var i = rows.length - 1; i >= 0 && result.length < limit; i--) {
    result.push({
      id: String(rows[i].ID),
      thoiGian: String(rows[i].THOI_GIAN),
      emailNguoiDung: String(rows[i].EMAIL_NGUOI_DUNG),
      hoTen: String(rows[i].HO_TEN),
      hanhDong: String(rows[i].HANH_DONG),
      loaiDuLieu: String(rows[i].LOAI_DU_LIEU),
      idDuLieu: String(rows[i].ID_DU_LIEU),
      noiDung: String(rows[i].NOI_DUNG),
      duLieuTruoc: String(rows[i].DU_LIEU_TRUOC || ''),
      duLieuSau: String(rows[i].DU_LIEU_SAU || '')
    });
  }
  return { ok: true, logs: result };
}

function handleAppendLog_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  appendLogInternal_(
    ss,
    actor,
    data.hanhDong || 'THAO_TAC',
    data.loaiDuLieu || 'HE_THONG',
    data.idDuLieu || '',
    data.noiDung || '',
    data.duLieuTruoc || null,
    data.duLieuSau || null
  );
  return { ok: true };
}

function handleGetConfig_() {
  var ss = getSpreadsheetOrThrow_();
  var map = getConfigMap_(ss);
  return {
    ok: true,
    config: {
      tenTruong: map.TEN_TRUONG || 'TRƯỜNG TH&THCS BA VÌ',
      coQuanChuQuan: map.CO_QUAN_CHU_QUAN || 'UBND XÃ BA VÌ',
      diaChiTruong: map.DIA_CHI_TRUONG || '',
      nguoiLapSo: map.NGUOI_LAP_SO || '',
      thuTruongDonVi: map.THU_TRUONG_DON_VI || '',
      spreadsheetId: map.SPREADSHEET_ID || ss.getId(),
      driveFolderId: map.DRIVE_FOLDER_ID || PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDER_ID') || '',
      appsScriptUrl: map.APPS_SCRIPT_URL || '',
      quyTacDanhSo: map.QUY_TAC_DANH_SO || 'SMALLEST_UNUSED',
      allowedEmails: map.ALLOWED_EMAILS || ''
    }
  };
}

function handleSaveConfig_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var props = PropertiesService.getScriptProperties();
  var before = getConfigMap_(ss);

  var updates = {
    TEN_TRUONG: data.tenTruong || 'TRƯỜNG TH&THCS BA VÌ',
    CO_QUAN_CHU_QUAN: data.coQuanChuQuan || 'UBND XÃ BA VÌ',
    DIA_CHI_TRUONG: data.diaChiTruong || '',
    NGUOI_LAP_SO: data.nguoiLapSo || '',
    THU_TRUONG_DON_VI: data.thuTruongDonVi || '',
    QUY_TAC_DANH_SO: data.quyTacDanhSo || 'SMALLEST_UNUSED',
    ALLOWED_EMAILS: data.allowedEmails || ''
  };
  if (data.spreadsheetId) {
    updates.SPREADSHEET_ID = data.spreadsheetId;
    props.setProperty('SPREADSHEET_ID', data.spreadsheetId);
  }
  if (data.driveFolderId) {
    updates.DRIVE_FOLDER_ID = data.driveFolderId;
    props.setProperty('DRIVE_FOLDER_ID', data.driveFolderId);
  }
  if (data.appsScriptUrl) {
    updates.APPS_SCRIPT_URL = data.appsScriptUrl;
  }

  // Tuyệt đối không lưu secret hoặc token vào sheet CAU_HINH
  saveConfigMap_(ss, updates, actor.email);
  appendLogInternal_(ss, actor, 'CAP_NHAT_CAU_HINH', 'CAU_HINH', 'CAU_HINH', 'Cập nhật cấu hình hệ thống', before, updates);
  SpreadsheetApp.flush();
  return { ok: true };
}

function handleImportDocuments_(data, actor) {
  var rowsToImport = data.rows || [];
  var syncCapSo = !!data.syncCapSo;
  if (!rowsToImport.length) return { ok: false, error: 'Không có dòng dữ liệu hợp lệ để nhập.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureKhoSoSynced_(ss);
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var capSheet = ss.getSheetByName('CAP_SO');
    var khoSheet = ss.getSheetByName('KHO_SO');
    var existingVb = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);
    var existingCap = readSheetObjects_(capSheet, CAP_SO_FIELDS);
    var existingKho = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO);

    var dupMap = {};
    for (var i = 0; i < existingVb.length; i++) {
      var key = String(existingVb[i].LOAI_SO) + '|' + Number(existingVb[i].NAM_BAN_HANH) + '|' + formatNumber2_(existingVb[i].SO_VB);
      dupMap[key] = true;
    }

    var capDupMap = {};
    for (var c = 0; c < existingCap.length; c++) {
      var ck = String(existingCap[c].loaiSo) + '|' + Number(existingCap[c].namBanHanh) + '|' + formatNumber2_(existingCap[c].soVb);
      capDupMap[ck] = true;
      if (String(existingCap[c].trangThai) !== 'DA_GIAI_PHONG') {
        dupMap[ck] = true;
      }
    }

    for (var k = 0; k < existingKho.length; k++) {
      var kSt = String(existingKho[k].TRANG_THAI || '');
      if (kSt === 'DA_GIU' || kSt === 'DA_SU_DUNG' || kSt === 'DA_HUY') {
        var kk = String(existingKho[k].LOAI_SO) + '|' + Number(existingKho[k].NAM) + '|' + formatNumber2_(existingKho[k].SO_THU_TU || existingKho[k].SO_VB);
        dupMap[kk] = true;
      }
    }

    var now = nowIso_();
    var newVbRows = [];
    var newCapRows = [];
    var skipped = 0;

    for (var r = 0; r < rowsToImport.length; r++) {
      var item = rowsToImport[r];
      var soInt = parsePositiveIntStrict_(item.soVb);
      var itemLoaiSo = normalizeText_(item.loaiSo);
      var itemNam = parseInt(item.namBanHanh, 10);
      var itemTrichYeu = normalizeText_(item.tenLoaiTrichYeu);
      if (!soInt || !itemLoaiSo || isNaN(itemNam) || itemNam < 2000 || itemNam > 2100 || !itemTrichYeu) {
        skipped++;
        continue;
      }
      var soFmt = formatNumber2_(soInt);
      var keyItem = itemLoaiSo + '|' + itemNam + '|' + soFmt;
      if (dupMap[keyItem]) {
        skipped++;
        continue;
      }
      dupMap[keyItem] = true;

      var docId = 'VB-IMP-' + Utilities.getUuid().slice(0, 8).toUpperCase();
      var capId = '';

      if (syncCapSo && !capDupMap[keyItem]) {
        capId = 'CS-IMP-' + Utilities.getUuid().slice(0, 8).toUpperCase();
        capDupMap[keyItem] = true;
        newCapRows.push([
          capId,
          String(item.loaiSo),
          Number(item.namBanHanh),
          soFmt,
          String(item.kyHieuVb || ''),
          formatSheetInputDate_(item.ngayVb || ''),
          'IMPORT_EXCEL',
          actor.email,
          now,
          'DA_BAN_HANH',
          docId,
          '',
          '',
          formatSheetInputDate_(item.ngayVb || ''),
          '',
          'THU_CONG',
          ''
        ]);
      }

      newVbRows.push([
        docId,
        Number(item.stt || newVbRows.length + 1),
        soFmt,
        String(item.kyHieuVb || ''),
        String(item.ngayVb || ''),
        String(item.tenLoaiTrichYeu || ''),
        String(item.nguoiKy || ''),
        String(item.noiNhan || ''),
        String(item.donViNguoiNhanBanLuu || ''),
        String(item.soLuongBan || ''),
        String(item.ngayChuyen || ''),
        String(item.ghiChu || ''),
        String(item.loaiSo),
        Number(item.namBanHanh),
        String(item.ngayVb || ''),
        'DA_BAN_HANH',
        'IMPORT_EXCEL (' + actor.email + ')',
        now,
        actor.email,
        now,
        capId,
        'Không',
        '',
        '',
        '',
        '',
        ''
      ]);
    }

    ensureExtendedSheets_(ss);
    if (newVbRows.length > 0) {
      vbSheet.getRange(vbSheet.getLastRow() + 1, 1, newVbRows.length, SHEET_HEADERS.VAN_BAN.length).setValues(newVbRows);
    }
    if (newCapRows.length > 0) {
      capSheet.getRange(capSheet.getLastRow() + 1, 1, newCapRows.length, SHEET_HEADERS.CAP_SO.length).setValues(newCapRows);
    }
    ensureKhoSoSynced_(ss);

    appendLogInternal_(
      ss,
      actor,
      'IMPORT_EXCEL',
      'VAN_BAN',
      'BATCH_IMPORT',
      'Nhập ' + newVbRows.length + ' văn bản từ Excel (bỏ qua trùng: ' + skipped + ', đồng bộ CAP_SO: ' + (syncCapSo ? 'Có' : 'Không') + ')',
      null,
      { imported: newVbRows.length, skipped: skipped, syncCapSo: syncCapSo }
    );

    SpreadsheetApp.flush();
    return { ok: true, importedCount: newVbRows.length, skippedCount: skipped };
  } finally {
    lock.releaseLock();
  }
}

function handleUploadDriveFile_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var driveInfo = ensureDriveFolders_();
  var folderKey = data.targetFolderKey || 'PDF_SO_THEO_DOI';
  var targetFolderId = driveInfo.subfolders[folderKey] || driveInfo.rootFolderId;
  var targetFolder = DriveApp.getFolderById(targetFolderId);

  var bytes = Utilities.base64Decode(data.base64Data);
  var blob = Utilities.newBlob(bytes, data.mimeType || 'application/pdf', data.fileName);
  var createdFile = targetFolder.createFile(blob);

  appendLogInternal_(
    ss,
    actor,
    data.logAction || 'LUU_FILE_DRIVE',
    folderKey,
    createdFile.getId(),
    'Lưu file lên Google Drive (' + folderKey + '): ' + data.fileName,
    null,
    { fileId: createdFile.getId(), url: createdFile.getUrl(), fileName: data.fileName }
  );

  return {
    ok: true,
    fileId: createdFile.getId(),
    fileName: createdFile.getName(),
    webViewLink: createdFile.getUrl()
  };
}

function handleListBackups_() {
  var ss = getSpreadsheetOrThrow_();
  var sheet = ss.getSheetByName('SAO_LUU');
  var rows = readSheetObjects_(sheet, SHEET_HEADERS.SAO_LUU);
  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    items.push({
      id: String(rows[i].ID),
      thoiGian: String(rows[i].THOI_GIAN),
      tenFile: String(rows[i].TEN_FILE),
      loaiSaoLuu: String(rows[i].LOAI_SAO_LUU),
      nam: String(rows[i].NAM),
      driveFileId: String(rows[i].DRIVE_FILE_ID),
      driveUrl: String(rows[i].DRIVE_URL),
      nguoiThucHien: String(rows[i].NGUOI_THUC_HIEN),
      ghiChu: String(rows[i].GHI_CHU)
    });
  }
  return { ok: true, backups: items };
}

function handleCreateBackup_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var driveInfo = ensureDriveFolders_();
  var backupFolder = DriveApp.getFolderById(driveInfo.subfolders.SAO_LUU);
  var yearFilter = data && data.year ? String(data.year) : 'TAT_CA';

  var stamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy_MM_dd_HHmm');
  var backupName = 'BACKUP_SO_VAN_BAN_NAM_' + (yearFilter === 'TAT_CA' ? stamp : yearFilter + '_' + stamp);

  var sourceFile = DriveApp.getFileById(ss.getId());
  var copiedFile = sourceFile.makeCopy(backupName, backupFolder);

  // Nếu sao lưu theo năm cụ thể, lọc sheet VAN_BAN và KHO_SO trong bản sao để chỉ giữ năm đó
  if (yearFilter !== 'TAT_CA') {
    var copiedSs = SpreadsheetApp.openById(copiedFile.getId());
    var vbCopy = copiedSs.getSheetByName('VAN_BAN');
    if (vbCopy && vbCopy.getLastRow() > 1) {
      var vbVals = vbCopy.getDataRange().getValues();
      var filteredVb = [vbVals[0]];
      for (var i = 1; i < vbVals.length; i++) {
        if (String(vbVals[i][13]) === yearFilter) {
          filteredVb.push(vbVals[i]);
        }
      }
      vbCopy.clearContents();
      vbCopy.getRange(1, 1, filteredVb.length, filteredVb[0].length).setValues(filteredVb);
    }
    var khoCopy = copiedSs.getSheetByName('KHO_SO');
    if (khoCopy && khoCopy.getLastRow() > 1) {
      var khoVals = khoCopy.getDataRange().getValues();
      var filteredKho = [khoVals[0]];
      for (var k = 1; k < khoVals.length; k++) {
        if (String(khoVals[k][4]) === yearFilter) {
          filteredKho.push(khoVals[k]);
        }
      }
      khoCopy.clearContents();
      khoCopy.getRange(1, 1, filteredKho.length, filteredKho[0].length).setValues(filteredKho);
    }
  }

  var backupId = 'BK-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var now = nowIso_();
  var slSheet = ss.getSheetByName('SAO_LUU');
  slSheet.appendRow([
    backupId,
    now,
    backupName,
    data.type || 'GOOGLE_SHEETS_COPY',
    yearFilter,
    copiedFile.getId(),
    copiedFile.getUrl(),
    actor.email,
    data.ghiChu || 'Sao lưu thủ công từ hệ thống'
  ]);

  appendLogInternal_(
    ss,
    actor,
    'SAO_LUU_DU_LIEU',
    'SAO_LUU',
    backupId,
    'Tạo bản sao lưu Google Sheets: ' + backupName,
    null,
    { driveFileId: copiedFile.getId(), url: copiedFile.getUrl() }
  );

  return {
    ok: true,
    backup: {
      id: backupId,
      thoiGian: now,
      tenFile: backupName,
      loaiSaoLuu: data.type || 'GOOGLE_SHEETS_COPY',
      nam: yearFilter,
      driveFileId: copiedFile.getId(),
      driveUrl: copiedFile.getUrl(),
      nguoiThucHien: actor.email,
      ghiChu: data.ghiChu || ''
    }
  };
}

function handleDiagnose_(data) {
  var props = PropertiesService.getScriptProperties();
  var incomingSsId = data && data.spreadsheetId ? extractGoogleId_(data.spreadsheetId) : '';
  var incomingFolderId = data && data.driveFolderId ? extractGoogleId_(data.driveFolderId) : '';
  var ssId = incomingSsId || extractGoogleId_(props.getProperty('SPREADSHEET_ID')) || '';
  var folderId = incomingFolderId || extractGoogleId_(props.getProperty('DRIVE_FOLDER_ID')) || '';

  if (incomingSsId) props.setProperty('SPREADSHEET_ID', incomingSsId);
  if (incomingFolderId) props.setProperty('DRIVE_FOLDER_ID', incomingFolderId);

  var driveOk = false;
  var driveError = '';
  var rootFolder = null;
  var subfoldersFound = [];
  var missingSubfolders = [];
  if (folderId) {
    try {
      rootFolder = DriveApp.getFolderById(folderId);
      if (rootFolder.isTrashed()) {
        driveError = 'Thư mục Google Drive hiện đang nằm trong Thùng rác.';
        rootFolder = null;
      } else {
        for (var i = 0; i < SUBFOLDER_NAMES.length; i++) {
          var subName = SUBFOLDER_NAMES[i];
          var it = rootFolder.getFoldersByName(subName);
          if (it.hasNext()) {
            subfoldersFound.push(subName);
          } else {
            missingSubfolders.push(subName);
          }
        }
        driveOk = missingSubfolders.length === 0;
        if (!driveOk) {
          driveError = 'Thiếu thư mục con trên Drive: ' + missingSubfolders.join(', ');
        }
      }
    } catch (e) {
      driveError = e && e.message ? e.message : String(e);
    }
  } else {
    driveError = 'Chưa có GOOGLE_DRIVE_FOLDER_ID (cần chạy Khởi tạo Drive & Sheets).';
  }

  var sheetsOk = false;
  var sheetsError = '';
  var ss = null;
  var expectedSheets = Object.keys(SHEET_HEADERS);
  var sheetsFound = [];
  var missingSheets = [];
  var vanBanRows = 0;
  var capSoRows = 0;
  var nguoiDungRows = 0;

  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
      ensureExtendedSheets_(ss);
      for (var s = 0; s < expectedSheets.length; s++) {
        var sheetName = expectedSheets[s];
        var sh = ss.getSheetByName(sheetName);
        if (sh) {
          sheetsFound.push(sheetName);
        } else {
          missingSheets.push(sheetName);
        }
      }
      var vbSheet = ss.getSheetByName('VAN_BAN');
      var capSheet = ss.getSheetByName('CAP_SO');
      var userSheet = ss.getSheetByName('NGUOI_DUNG');
      vanBanRows = vbSheet ? Math.max(0, vbSheet.getLastRow() - 1) : 0;
      capSoRows = capSheet ? Math.max(0, capSheet.getLastRow() - 1) : 0;
      nguoiDungRows = userSheet ? Math.max(0, userSheet.getLastRow() - 1) : 0;
      sheetsOk = missingSheets.length === 0;
      if (!sheetsOk) {
        sheetsError = 'Thiếu sheet trong file CSDL: ' + missingSheets.join(', ');
      }
    } catch (e) {
      sheetsError = e && e.message ? e.message : String(e);
    }
  } else {
    sheetsError = 'Chưa có GOOGLE_SPREADSHEET_ID (cần chạy Khởi tạo Drive & Sheets).';
  }

  var lockServiceOk = false;
  var numberingOk = false;
  var numberingError = '';
  var sampleNextNumber = '';
  var lock = LockService.getScriptLock();
  try {
    if (lock.tryLock(3000)) {
      lockServiceOk = true;
      lock.releaseLock();
    } else {
      numberingError = 'Không thể lấy khóa LockService trong 3 giây.';
    }
  } catch (e) {
    numberingError = e && e.message ? e.message : String(e);
  }

  if (lockServiceOk && ss && sheetsOk) {
    try {
      var cfg = getConfigMap_(ss);
      var currentYear = new Date().getFullYear();
      var nextInfo = computeNextNumber_(ss, 'VB_NHA_TRUONG', currentYear, cfg.QUY_TAC_DANH_SO || 'SMALLEST_UNUSED');
      sampleNextNumber = nextInfo.formatted + ' (Sổ nhà trường ' + currentYear + ')';
      numberingOk = true;
    } catch (e) {
      numberingError = e && e.message ? e.message : String(e);
    }
  } else if (lockServiceOk && !sheetsOk) {
    numberingError = 'LockService sẵn sàng nhưng chưa có đủ cấu trúc Google Sheets để đọc CAP_SO.';
  }

  return {
    ok: true,
    appsScriptVersion: '2.2',
    capabilities: {
      incomingModule: true,
      incomingDirect: true,
      incomingAttachFile: true,
      outgoingAttachments: true
    },
    googleSheets: {
      ok: sheetsOk,
      spreadsheetId: ss ? ss.getId() : ssId,
      spreadsheetUrl: ss ? ss.getUrl() : '',
      sheetsFound: sheetsFound,
      missingSheets: missingSheets,
      vanBanRows: vanBanRows,
      capSoRows: capSoRows,
      nguoiDungRows: nguoiDungRows,
      error: sheetsError
    },
    googleDrive: {
      ok: driveOk,
      driveFolderId: rootFolder ? rootFolder.getId() : folderId,
      driveFolderUrl: rootFolder ? rootFolder.getUrl() : '',
      subfoldersFound: subfoldersFound,
      missingSubfolders: missingSubfolders,
      error: driveError
    },
    numbering: {
      ok: numberingOk,
      lockServiceOk: lockServiceOk,
      sampleNextNumber: sampleNextNumber,
      error: numberingError
    }
  };
}

// =========================================================================
// MODULE KHO SỐ ĐỘC LẬP, GIỮ SỐ, BỔ SUNG SỐ, GIẢI PHÓNG & HỦY/XÓA VĂN BẢN
// =========================================================================

function ensureKhoSoSheetOnly_(ss) {
  var sheet = ss.getSheetByName('KHO_SO');
  if (!sheet) {
    sheet = ss.insertSheet('KHO_SO');
    var headers = SHEET_HEADERS.KHO_SO;
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e2e8f0');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function parseKhoSoHistory_(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    var parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function mapKhoSoRow_(r) {
  return {
    idSo: String(r.ID_SO || ''),
    loaiSo: String(r.LOAI_SO || ''),
    soThuTu: Number(r.SO_THU_TU || 0),
    soVb: formatNumber2_(r.SO_VB || r.SO_THU_TU || ''),
    nam: Number(r.NAM || 0),
    ngayGiuSo: formatSheetInputDate_(r.NGAY_GIU_SO),
    ngayBanHanh: formatSheetDateOnly_(r.NGAY_BAN_HANH),
    idVanBan: String(r.ID_VAN_BAN || ''),
    trangThai: String(r.TRANG_THAI || 'CON_TRONG'),
    nguoiGiuSo: String(r.NGUOI_GIU_SO || ''),
    nguoiSuDung: String(r.NGUOI_SU_DUNG || ''),
    thoiGianTao: String(r.THOI_GIAN_TAO || ''),
    thoiGianCap: String(r.THOI_GIAN_CAP || ''),
    lyDo: String(r.LY_DO || ''),
    ghiChu: String(r.GHI_CHU || ''),
    kyHieuVb: String(r.KY_HIEU_VB || ''),
    lichSuThaoTac: parseKhoSoHistory_(r.LICH_SU_THAO_TAC),
    _rowIndex: r._rowIndex
  };
}

function upsertKhoSoRow_(ss, item) {
  var khoSheet = ensureKhoSoSheetOnly_(ss);
  var rows = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO);
  var existingRow = null;
  for (var i = 0; i < rows.length; i++) {
    if (
      String(rows[i].ID_SO) === String(item.idSo) ||
      (String(rows[i].LOAI_SO) === String(item.loaiSo) &&
        Number(rows[i].NAM) === Number(item.nam) &&
        Number(rows[i].SO_THU_TU) === Number(item.soThuTu))
    ) {
      existingRow = rows[i];
      break;
    }
  }

  if (existingRow) {
    var prevHistory = parseKhoSoHistory_(existingRow.LICH_SU_THAO_TAC);
    if (item.historyEntry) prevHistory.push(item.historyEntry);
    var values = [[
      item.idSo || existingRow.ID_SO,
      item.loaiSo,
      Number(item.soThuTu),
      formatNumber2_(item.soThuTu),
      Number(item.nam),
      item.ngayGiuSo || '',
      item.ngayBanHanh || '',
      item.idVanBan || '',
      item.trangThai,
      item.nguoiGiuSo || '',
      item.nguoiSuDung || '',
      existingRow.THOI_GIAN_TAO || item.thoiGianTao || nowIso_(),
      item.thoiGianCap || '',
      item.lyDo || '',
      item.ghiChu || '',
      item.kyHieuVb || '',
      JSON.stringify(prevHistory)
    ]];
    khoSheet.getRange(existingRow._rowIndex, 1, 1, SHEET_HEADERS.KHO_SO.length).setValues(values);
  } else {
    var hist = item.historyEntry ? [item.historyEntry] : [];
    khoSheet.appendRow([
      item.idSo,
      item.loaiSo,
      Number(item.soThuTu),
      formatNumber2_(item.soThuTu),
      Number(item.nam),
      item.ngayGiuSo || '',
      item.ngayBanHanh || '',
      item.idVanBan || '',
      item.trangThai,
      item.nguoiGiuSo || '',
      item.nguoiSuDung || '',
      item.thoiGianTao || nowIso_(),
      item.thoiGianCap || '',
      item.lyDo || '',
      item.ghiChu || '',
      item.kyHieuVb || '',
      JSON.stringify(hist)
    ]);
  }
}

function syncKhoSoStatusByScope_(ss, loaiSo, nam, soThuTu, preferredIdSo, updates) {
  var khoSheet = ensureKhoSoSheetOnly_(ss);
  var rows = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO);
  var target = null;
  for (var i = 0; i < rows.length; i++) {
    if (preferredIdSo && String(rows[i].ID_SO) === String(preferredIdSo)) {
      target = rows[i];
      break;
    }
    if (
      String(rows[i].LOAI_SO) === String(loaiSo) &&
      Number(rows[i].NAM) === Number(nam) &&
      Number(rows[i].SO_THU_TU) === Number(soThuTu)
    ) {
      target = rows[i];
      break;
    }
  }
  if (!target) return;

  var hist = parseKhoSoHistory_(target.LICH_SU_THAO_TAC);
  if (updates.historyEntry) hist.push(updates.historyEntry);

  if (updates.ngayBanHanh !== undefined) khoSheet.getRange(target._rowIndex, 7).setValue(updates.ngayBanHanh);
  if (updates.idVanBan !== undefined) khoSheet.getRange(target._rowIndex, 8).setValue(updates.idVanBan);
  if (updates.trangThai !== undefined) khoSheet.getRange(target._rowIndex, 9).setValue(updates.trangThai);
  if (updates.nguoiSuDung !== undefined) khoSheet.getRange(target._rowIndex, 11).setValue(updates.nguoiSuDung);
  if (updates.thoiGianCap !== undefined) khoSheet.getRange(target._rowIndex, 13).setValue(updates.thoiGianCap);
  if (updates.lyDo !== undefined) khoSheet.getRange(target._rowIndex, 14).setValue(updates.lyDo);
  if (updates.kyHieuVb !== undefined) khoSheet.getRange(target._rowIndex, 16).setValue(updates.kyHieuVb);
  khoSheet.getRange(target._rowIndex, 17).setValue(JSON.stringify(hist));
}

function ensureKhoSoSynced_(ss) {
  var khoSheet = ensureKhoSoSheetOnly_(ss);
  var khoRows = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO);
  var existingKeys = {};
  for (var i = 0; i < khoRows.length; i++) {
    var k = String(khoRows[i].LOAI_SO) + '|' + Number(khoRows[i].NAM) + '|' + Number(khoRows[i].SO_THU_TU);
    existingKeys[k] = true;
  }

  var vbRows = readSheetObjects_(ss.getSheetByName('VAN_BAN'), SHEET_HEADERS.VAN_BAN);
  var capRows = readSheetObjects_(ss.getSheetByName('CAP_SO'), CAP_SO_FIELDS);

  var rowsToAdd = [];
  var now = nowIso_();

  for (var v = 0; v < vbRows.length; v++) {
    var vb = vbRows[v];
    var numVb = parseInt(String(vb.SO_VB).replace(/\D/g, ''), 10);
    var yrVb = Number(vb.NAM_BAN_HANH);
    var bookVb = String(vb.LOAI_SO);
    if (!numVb || !yrVb || !bookVb) continue;
    var keyVb = bookVb + '|' + yrVb + '|' + numVb;
    if (existingKeys[keyVb]) continue;
    existingKeys[keyVb] = true;

    var stVb = String(vb.TRANG_THAI) === 'DA_HUY' ? 'DA_HUY' : 'DA_SU_DUNG';
    rowsToAdd.push([
      String(vb.ID_CAP_SO || ('KS-' + yrVb + '-' + bookVb + '-' + formatNumber2_(numVb))),
      bookVb,
      numVb,
      formatNumber2_(numVb),
      yrVb,
      formatSheetInputDate_(vb.NGAY_DU_KIEN || vb.NGAY_VB),
      formatSheetDateOnly_(vb.NGAY_VB),
      String(vb.ID),
      stVb,
      String(vb.NGUOI_TAO || ''),
      String(vb.NGUOI_TAO || ''),
      String(vb.NGAY_TAO || now),
      String(vb.NGAY_TAO || now),
      '',
      String(vb.GHI_CHU || ''),
      String(vb.KY_HIEU_VB || ''),
      JSON.stringify([{
        thoiGian: now,
        nguoiThucHien: 'SYSTEM_MIGRATION',
        email: 'system@local',
        hanhDong: 'DONG_BO_TU_VAN_BAN',
        trangThaiTruoc: 'CON_TRONG',
        trangThaiSau: stVb,
        ghiChu: 'Đồng bộ từ bảng VAN_BAN (' + String(vb.ID) + ')'
      }])
    ]);
  }

  for (var c = 0; c < capRows.length; c++) {
    var cr = capRows[c];
    var numC = parseInt(String(cr.soVb).replace(/\D/g, ''), 10);
    var yrC = Number(cr.namBanHanh);
    var bookC = String(cr.loaiSo);
    if (!numC || !yrC || !bookC) continue;
    var keyC = bookC + '|' + yrC + '|' + numC;
    if (existingKeys[keyC]) continue;
    existingKeys[keyC] = true;

    var stC = 'DA_GIU';
    if (cr.trangThai === 'DA_BAN_HANH') stC = 'DA_SU_DUNG';
    else if (cr.trangThai === 'DA_HUY') stC = 'DA_HUY';
    else if (cr.trangThai === 'DA_GIAI_PHONG') stC = 'DA_GIAI_PHONG';

    rowsToAdd.push([
      String(cr.idCapSo),
      bookC,
      numC,
      formatNumber2_(numC),
      yrC,
      formatSheetInputDate_(cr.ngayDuKien),
      '',
      String(cr.idVanBan || ''),
      stC,
      String(cr.nguoiCap || cr.emailNguoiCap || ''),
      '',
      String(cr.thoiDiemCap || now),
      '',
      String(cr.lyDoHuy || ''),
      '',
      String(cr.kyHieuVb || ''),
      JSON.stringify([{
        thoiGian: now,
        nguoiThucHien: 'SYSTEM_MIGRATION',
        email: 'system@local',
        hanhDong: 'DONG_BO_TU_CAP_SO',
        trangThaiTruoc: 'CON_TRONG',
        trangThaiSau: stC,
        ghiChu: 'Đồng bộ từ bảng CAP_SO (' + String(cr.idCapSo) + ')'
      }])
    ]);
  }

  if (rowsToAdd.length > 0) {
    khoSheet.getRange(khoSheet.getLastRow() + 1, 1, rowsToAdd.length, SHEET_HEADERS.KHO_SO.length).setValues(rowsToAdd);
  }
}

function getKhoSoEffectiveIso_(rec) {
  if (rec.trangThai === 'DA_SU_DUNG') {
    return formatSheetInputDate_(rec.ngayBanHanh) || formatSheetInputDate_(rec.ngayGiuSo);
  }
  if (rec.trangThai === 'DA_GIU') {
    return formatSheetInputDate_(rec.ngayGiuSo) || formatSheetInputDate_(rec.ngayBanHanh);
  }
  return formatSheetInputDate_(rec.ngayBanHanh) || formatSheetInputDate_(rec.ngayGiuSo);
}

function calculateReserveProposalGs_(ss, loaiSo, ngayGiuSo, soLuong, startNumber) {
  ensureKhoSoSynced_(ss);
  var khoSheet = ss.getSheetByName('KHO_SO');
  var allKho = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO).map(mapKhoSoRow_);

  var ngayGiuIso = formatSheetInputDate_(ngayGiuSo);
  var ngayGiuVn = formatSheetDateOnly_(ngayGiuIso);
  var count = parseInt(soLuong, 10) || 0;

  if (!loaiSo) {
    return { valid: false, loaiSo: loaiSo, nam: 0, ngayGiuSo: ngayGiuIso, ngayGiuSoVn: ngayGiuVn, soLuong: count, proposedNumbers: [], conflicts: [], warningMessage: 'Vui lòng chọn loại sổ văn bản.' };
  }
  if (!ngayGiuIso) {
    return { valid: false, loaiSo: loaiSo, nam: 0, ngayGiuSo: '', ngayGiuSoVn: '', soLuong: count, proposedNumbers: [], conflicts: [], warningMessage: 'Vui lòng chọn ngày cần giữ số hợp lệ.' };
  }
  if (count < 1 || count > 100) {
    return { valid: false, loaiSo: loaiSo, nam: Number(ngayGiuIso.slice(0, 4)), ngayGiuSo: ngayGiuIso, ngayGiuSoVn: ngayGiuVn, soLuong: count, proposedNumbers: [], conflicts: [], warningMessage: 'Số lượng số cần giữ phải từ 1 đến 100.' };
  }

  var nam = Number(ngayGiuIso.slice(0, 4));
  var scopedActive = [];
  var byNumber = {};
  var maxOnOrBefore = 0;
  var maxMissingDate = 0;

  for (var i = 0; i < allKho.length; i++) {
    var rec = allKho[i];
    if (String(rec.loaiSo) !== String(loaiSo) || Number(rec.nam) !== nam) continue;
    if (rec.trangThai !== 'DA_GIU' && rec.trangThai !== 'DA_SU_DUNG' && rec.trangThai !== 'DA_HUY') continue;
    scopedActive.push(rec);
    byNumber[rec.soThuTu] = rec;
    var recIso = getKhoSoEffectiveIso_(rec);
    if (!recIso) {
      if (rec.soThuTu > maxMissingDate) maxMissingDate = rec.soThuTu;
    } else if (recIso <= ngayGiuIso) {
      if (rec.soThuTu > maxOnOrBefore) maxOnOrBefore = rec.soThuTu;
    }
  }

  var autoStart = Math.max(maxOnOrBefore, maxMissingDate) + 1;
  var startNum = (startNumber && Number(startNumber) > 0) ? parseInt(startNumber, 10) : autoStart;

  var proposed = [];
  for (var p = 0; p < count; p++) {
    var num = startNum + p;
    proposed.push({ soThuTu: num, soVb: formatNumber2_(num) });
  }

  var conflicts = [];
  var laterConflictDateVn = '';

  for (var c = 0; c < proposed.length; c++) {
    var cand = proposed[c];
    var existing = byNumber[cand.soThuTu];
    if (existing) {
      var exIso = getKhoSoEffectiveIso_(existing);
      var exVn = formatSheetDateOnly_(exIso) || existing.ngayBanHanh || formatSheetDateOnly_(existing.ngayGiuSo);
      var isLater = !!(exIso && exIso > ngayGiuIso);
      if (isLater && !laterConflictDateVn) laterConflictDateVn = exVn;
      conflicts.push({
        soThuTu: cand.soThuTu,
        soVb: cand.soVb,
        trangThai: existing.trangThai,
        ngayLienQuan: exVn,
        lyDo: isLater
          ? ('Số ' + cand.soVb + ' đã được ' + (existing.trangThai === 'DA_GIU' ? 'giữ' : existing.trangThai === 'DA_HUY' ? 'hủy' : 'cấp') + ' cho văn bản ngày ' + exVn + '.')
          : ('Số ' + cand.soVb + ' đã tồn tại ở trạng thái ' + existing.trangThai + ' (' + (exVn || 'không rõ ngày') + ').')
      });
    }
  }

  if (conflicts.length === 0) {
    var laterRecords = [];
    for (var l = 0; l < scopedActive.length; l++) {
      var lr = scopedActive[l];
      var lIso = getKhoSoEffectiveIso_(lr);
      if (lIso && lIso > ngayGiuIso && lr.soThuTu > 0) {
        laterRecords.push({ rec: lr, iso: lIso, num: lr.soThuTu });
      }
    }
    laterRecords.sort(function(a, b) { return a.num - b.num; });
    if (laterRecords.length > 0) {
      var earliestLater = laterRecords[0];
      var laterVn = formatSheetDateOnly_(earliestLater.iso);
      for (var cp = 0; cp < proposed.length; cp++) {
        if (proposed[cp].soThuTu >= earliestLater.num) {
          if (!laterConflictDateVn) laterConflictDateVn = laterVn;
          conflicts.push({
            soThuTu: proposed[cp].soThuTu,
            soVb: proposed[cp].soVb,
            trangThai: earliestLater.rec.trangThai,
            ngayLienQuan: laterVn,
            lyDo: 'Số dự kiến ' + proposed[cp].soVb + ' lớn hơn hoặc bằng số ' + formatNumber2_(earliestLater.num) + ' đã cấp cho ngày sau (' + laterVn + ').'
          });
        }
      }
    }
  }

  if (conflicts.length > 0) {
    var warnMsg = laterConflictDateVn
      ? 'CẢNH BÁO: Các số dự kiến giữ đã được cấp cho văn bản ngày ' + laterConflictDateVn + '. Không được sử dụng lại hoặc thay đổi số đã cấp. Vui lòng chọn ngày khác hoặc phương án số khác.'
      : 'CẢNH BÁO: Số dự kiến giữ bị trùng với số đã cấp hoặc đang giữ trong sổ. Không được sử dụng lại hoặc thay đổi số đã cấp.';
    return {
      valid: false,
      loaiSo: loaiSo,
      nam: nam,
      ngayGiuSo: ngayGiuIso,
      ngayGiuSoVn: ngayGiuVn,
      soLuong: count,
      proposedNumbers: proposed,
      conflicts: conflicts,
      warningMessage: warnMsg
    };
  }

  return {
    valid: true,
    loaiSo: loaiSo,
    nam: nam,
    ngayGiuSo: ngayGiuIso,
    ngayGiuSoVn: ngayGiuVn,
    soLuong: count,
    proposedNumbers: proposed,
    conflicts: [],
    warningMessage: ''
  };
}

function handlePreviewReserveNumbers_(data) {
  var ss = getSpreadsheetOrThrow_();
  var loaiSo = normalizeText_(data.loaiSo);
  if (loaiSo) {
    var bookCheck = validateActiveBookCode_(ss, loaiSo);
    if (!bookCheck.ok) return bookCheck;
  }
  var preview = calculateReserveProposalGs_(
    ss,
    loaiSo,
    normalizeText_(data.ngayGiuSo),
    data.soLuong,
    data.startNumber
  );
  return { ok: true, preview: preview };
}

function handleReserveNumbers_(data, actor) {
  var loaiSo = normalizeText_(data.loaiSo);
  var ngayGiuSo = normalizeText_(data.ngayGiuSo);
  var soLuong = parseInt(data.soLuong, 10) || 0;
  var lyDo = normalizeText_(data.lyDo || data.ghiChu);
  var kyHieuVb = normalizeText_(data.kyHieuVb);
  var clientRequestId = normalizeText_(data.clientRequestId);

  if (!loaiSo) return { ok: false, error: 'Vui lòng chọn loại sổ văn bản.' };
  if (!ngayGiuSo) return { ok: false, error: 'Vui lòng chọn ngày cần giữ số.' };
  if (soLuong < 1 || soLuong > 100) return { ok: false, error: 'Số lượng số cần giữ phải từ 1 đến 100.' };
  if (!lyDo) return { ok: false, error: 'Vui lòng nhập ghi chú hoặc lý do giữ số.' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { ok: false, error: 'Không thể lấy khóa giao dịch đồng thời (LockService timeout). Vui lòng thử lại.' };
  }

  try {
    var cached = getIdempotencyCached_('reserveNumbers', clientRequestId);
    if (cached) return cached;

    var ss = getSpreadsheetOrThrow_();
    var bookCheck = validateActiveBookCode_(ss, loaiSo);
    if (!bookCheck.ok) return bookCheck;

    SpreadsheetApp.flush();
    var preview = calculateReserveProposalGs_(ss, loaiSo, ngayGiuSo, soLuong, data.startNumber);
    if (!preview.valid) {
      return { ok: false, error: preview.warningMessage, preview: preview };
    }

    var now = nowIso_();
    var capSheet = ss.getSheetByName('CAP_SO');
    var createdItems = [];
    var actorLabel = (actor.name || actor.email) + ' (' + actor.email + ')';

    for (var i = 0; i < preview.proposedNumbers.length; i++) {
      var item = preview.proposedNumbers[i];
      var idSo = 'KS-' + preview.nam + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
      var histEntry = {
        thoiGian: now,
        nguoiThucHien: actor.name || actor.email,
        email: actor.email,
        hanhDong: 'GIU_SO',
        trangThaiTruoc: 'CON_TRONG',
        trangThaiSau: 'DA_GIU',
        ghiChu: 'Giữ số ' + item.soVb + ' cho ngày ' + preview.ngayGiuSoVn + ' · Lý do: ' + lyDo
      };

      upsertKhoSoRow_(ss, {
        idSo: idSo,
        loaiSo: loaiSo,
        soThuTu: item.soThuTu,
        soVb: item.soVb,
        nam: preview.nam,
        ngayGiuSo: preview.ngayGiuSo,
        ngayBanHanh: '',
        idVanBan: '',
        trangThai: 'DA_GIU',
        nguoiGiuSo: actorLabel,
        nguoiSuDung: '',
        thoiGianTao: now,
        thoiGianCap: '',
        lyDo: lyDo,
        ghiChu: lyDo,
        kyHieuVb: kyHieuVb,
        historyEntry: histEntry
      });

      capSheet.appendRow([
        idSo,
        loaiSo,
        preview.nam,
        item.soVb,
        kyHieuVb,
        preview.ngayGiuSo,
        actor.name || actor.email,
        actor.email,
        now,
        'DANG_GIU',
        '',
        '',
        '',
        getVnTodayParts_().iso,
        '',
        'THU_CONG',
        ''
      ]);

      createdItems.push({
        idSo: idSo,
        loaiSo: loaiSo,
        soThuTu: item.soThuTu,
        soVb: item.soVb,
        nam: preview.nam,
        ngayGiuSo: preview.ngayGiuSo,
        ngayBanHanh: '',
        idVanBan: '',
        trangThai: 'DA_GIU',
        nguoiGiuSo: actorLabel,
        nguoiSuDung: '',
        thoiGianTao: now,
        thoiGianCap: '',
        lyDo: lyDo,
        ghiChu: lyDo,
        kyHieuVb: kyHieuVb,
        lichSuThaoTac: [histEntry]
      });
    }

    appendLogInternal_(
      ss,
      actor,
      'GIU_SO',
      'KHO_SO',
      createdItems.map(function(x) { return x.soVb; }).join(', '),
      'Giữ ' + createdItems.length + ' số (' + createdItems.map(function(x) { return x.soVb; }).join(', ') + ') cho ngày ' + preview.ngayGiuSoVn + ' · Lý do: ' + lyDo,
      null,
      createdItems
    );

    SpreadsheetApp.flush();
    var reserveResp = { ok: true, items: createdItems, preview: preview };
    setIdempotencyCached_('reserveNumbers', clientRequestId, reserveResp);
    return reserveResp;
  } finally {
    lock.releaseLock();
  }
}

function handleListKhoSo_(data) {
  var ss = getSpreadsheetOrThrow_();
  ensureKhoSoSynced_(ss);
  var khoSheet = ss.getSheetByName('KHO_SO');
  var rows = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO).map(mapKhoSoRow_);

  var filterYear = data && data.nam ? Number(data.nam) : null;
  var filterLoaiSo = data && data.loaiSo ? String(data.loaiSo) : null;
  var filterStatus = data && data.trangThai ? String(data.trangThai) : null;
  var filterNgay = data && data.ngayGiuSo ? formatSheetInputDate_(data.ngayGiuSo) : null;
  var filterThang = data && data.thang ? Number(data.thang) : null;

  var result = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (filterYear && Number(r.nam) !== filterYear) continue;
    if (filterLoaiSo && String(r.loaiSo) !== filterLoaiSo) continue;
    if (filterStatus && String(r.trangThai) !== filterStatus) continue;
    if (filterNgay && formatSheetInputDate_(r.ngayGiuSo) !== filterNgay) continue;
    if (filterThang) {
      var m = parseMonthFromDateStr_(r.ngayGiuSo || r.ngayBanHanh);
      if (m !== filterThang) continue;
    }
    result.push(r);
  }

  result.sort(function(a, b) {
    if (a.nam !== b.nam) return b.nam - a.nam;
    if (a.loaiSo !== b.loaiSo) return String(a.loaiSo).localeCompare(String(b.loaiSo));
    return a.soThuTu - b.soThuTu;
  });

  return { ok: true, items: result };
}

function handleSupplementDocument_(data, actor) {
  var idSo = normalizeText_(data.idSo);
  var ngayBanHanh = normalizeText_(data.ngayBanHanh);
  var tenLoaiTrichYeu = normalizeText_(data.tenLoaiTrichYeu);
  var clientRequestId = normalizeText_(data.clientRequestId || data.id);

  if (!idSo) return { ok: false, error: 'Vui lòng chọn một số đã giữ để bổ sung văn bản.' };
  if (!ngayBanHanh) return { ok: false, error: 'Vui lòng chọn ngày ban hành thực tế của văn bản.' };
  if (!tenLoaiTrichYeu) return { ok: false, error: 'Tên loại và trích yếu nội dung văn bản là bắt buộc.' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { ok: false, error: 'Không thể lấy khóa giao dịch đồng thời (LockService timeout). Vui lòng thử lại.' };
  }

  try {
    var cached = getIdempotencyCached_('supplementDocument', clientRequestId);
    if (cached) return cached;

    var ss = getSpreadsheetOrThrow_();
    SpreadsheetApp.flush();
    ensureKhoSoSynced_(ss);

    var khoSheet = ss.getSheetByName('KHO_SO');
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var capSheet = ss.getSheetByName('CAP_SO');
    var allKho = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO).map(mapKhoSoRow_);
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);

    var docId = normalizeText_(data.id) || ('VB-BS-' + Utilities.getUuid().slice(0, 8).toUpperCase());
    for (var vd = 0; vd < vbRows.length; vd++) {
      if (String(vbRows[vd].ID) === docId) {
        return { ok: true, document: mapVanBanRow_(vbRows[vd]), deduplicated: true };
      }
    }

    var target = null;
    for (var i = 0; i < allKho.length; i++) {
      if (allKho[i].idSo === idSo) {
        target = allKho[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy số trong kho số (KHO_SO).' };
    if (target.trangThai === 'DA_SU_DUNG') return { ok: false, error: 'Số ' + target.soVb + ' đã được sử dụng cho văn bản khác.' };
    if (target.trangThai === 'DA_HUY') return { ok: false, error: 'Số ' + target.soVb + ' đã bị hủy, tuyệt đối không được cấp lại.' };
    if (target.trangThai === 'DA_GIAI_PHONG') return { ok: false, error: 'Số ' + target.soVb + ' đã được giải phóng.' };
    if (target.trangThai !== 'DA_GIU' || target.idVanBan) {
      return { ok: false, error: 'Số ' + target.soVb + ' không ở trạng thái ĐÃ GIỮ hợp lệ.' };
    }

    var issueIso = formatSheetInputDate_(ngayBanHanh);
    var heldIso = formatSheetInputDate_(target.ngayGiuSo);
    if (!issueIso) return { ok: false, error: 'Ngày ban hành không hợp lệ.' };
    if (heldIso && issueIso !== heldIso) {
      return {
        ok: false,
        error: 'Số ' + target.soVb + ' được giữ cho ngày ' + formatSheetDateOnly_(heldIso) + ', không khớp ngày ban hành (' + formatSheetDateOnly_(issueIso) + ').'
      };
    }

    // Kiểm tra trùng trong VAN_BAN (kể cả bản ghi đã hủy) và kiểm tra ngược ngày
    for (var j = 0; j < vbRows.length; j++) {
      var existing = vbRows[j];
      if (
        String(existing.LOAI_SO) === String(target.loaiSo) &&
        Number(existing.NAM_BAN_HANH) === Number(target.nam) &&
        formatNumber2_(existing.SO_VB) === target.soVb
      ) {
        return { ok: false, error: 'Phát hiện trùng số ' + target.soVb + ' trong sổ ' + target.loaiSo + ' năm ' + target.nam + '.' };
      }
    }

    for (var k = 0; k < allKho.length; k++) {
      var other = allKho[k];
      if (other.idSo === target.idSo) continue;
      if (String(other.loaiSo) !== String(target.loaiSo) || Number(other.nam) !== Number(target.nam)) continue;
      if (other.trangThai !== 'DA_GIU' && other.trangThai !== 'DA_SU_DUNG' && other.trangThai !== 'DA_HUY') continue;
      if (other.soThuTu === target.soThuTu) {
        return { ok: false, error: 'Phát hiện trùng số ' + target.soVb + ' trong kho số (' + other.trangThai + ').' };
      }
      var otherIso = getKhoSoEffectiveIso_(other);
      if (otherIso && other.soThuTu < target.soThuTu && otherIso > issueIso) {
        return {
          ok: false,
          error: 'CẢNH BÁO: Không thể bổ sung số ' + target.soVb + ' cho ngày ' + formatSheetDateOnly_(issueIso) + ' vì số nhỏ hơn (' + other.soVb + ') đã cấp cho ngày sau (' + formatSheetDateOnly_(otherIso) + ').'
        };
      }
    }

    ensureExtendedSheets_(ss);
    var now = nowIso_();
    var kyHieuFinal = normalizeText_(data.kyHieuVb) || target.kyHieuVb || '';
    var ngayVbFormatted = formatSheetDateOnly_(issueIso);
    var ngayChuyenFormatted = formatSheetDateOnly_(data.ngayChuyen);
    var attMeta = serializeOutgoingAttachments_(data.attachments, actor.email, now);

    var nextStt = 1;
    for (var s = 0; s < vbRows.length; s++) {
      if (String(vbRows[s].LOAI_SO) === String(target.loaiSo) && Number(vbRows[s].NAM_BAN_HANH) === Number(target.nam)) {
        nextStt++;
      }
    }

    vbSheet.appendRow([
      docId,
      nextStt,
      target.soVb,
      kyHieuFinal,
      ngayVbFormatted,
      tenLoaiTrichYeu,
      normalizeText_(data.nguoiKy),
      normalizeText_(data.noiNhan),
      normalizeText_(data.donViNguoiNhanBanLuu),
      normalizeText_(data.soLuongBan),
      ngayChuyenFormatted,
      normalizeText_(data.ghiChu),
      target.loaiSo,
      target.nam,
      issueIso,
      'DA_BAN_HANH',
      actor.email,
      now,
      actor.email,
      now,
      target.idSo,
      attMeta.hasAttachment,
      attMeta.fileIds,
      attMeta.fileNames,
      attMeta.urls,
      attMeta.uploadTime,
      attMeta.uploadedBy
    ]);

    var histEntry = {
      thoiGian: now,
      nguoiThucHien: actor.name || actor.email,
      email: actor.email,
      hanhDong: 'BO_SUNG_SO',
      trangThaiTruoc: 'DA_GIU',
      trangThaiSau: 'DA_SU_DUNG',
      ghiChu: 'Bổ sung văn bản ' + docId + ' ngày ' + ngayVbFormatted + ': ' + tenLoaiTrichYeu
    };
    var actorLabel = (actor.name || actor.email) + ' (' + actor.email + ')';

    syncKhoSoStatusByScope_(ss, target.loaiSo, target.nam, target.soThuTu, target.idSo, {
      trangThai: 'DA_SU_DUNG',
      ngayBanHanh: ngayVbFormatted,
      idVanBan: docId,
      nguoiSuDung: actorLabel,
      thoiGianCap: now,
      kyHieuVb: kyHieuFinal,
      historyEntry: histEntry
    });

    // Đồng bộ CAP_SO
    var capRows = readSheetObjects_(capSheet, CAP_SO_FIELDS);
    for (var c = 0; c < capRows.length; c++) {
      if (
        String(capRows[c].idCapSo) === target.idSo ||
        (String(capRows[c].loaiSo) === target.loaiSo && Number(capRows[c].namBanHanh) === target.nam && formatNumber2_(capRows[c].soVb) === target.soVb)
      ) {
        capSheet.getRange(capRows[c]._rowIndex, 5).setValue(kyHieuFinal);
        capSheet.getRange(capRows[c]._rowIndex, 10).setValue('DA_BAN_HANH');
        capSheet.getRange(capRows[c]._rowIndex, 11).setValue(docId);
        break;
      }
    }

    var savedObj = {
      id: docId,
      stt: nextStt,
      soVb: target.soVb,
      kyHieuVb: kyHieuFinal,
      ngayVb: ngayVbFormatted,
      tenLoaiTrichYeu: tenLoaiTrichYeu,
      nguoiKy: normalizeText_(data.nguoiKy),
      noiNhan: normalizeText_(data.noiNhan),
      donViNguoiNhanBanLuu: normalizeText_(data.donViNguoiNhanBanLuu),
      soLuongBan: normalizeText_(data.soLuongBan),
      ngayChuyen: ngayChuyenFormatted,
      ghiChu: normalizeText_(data.ghiChu),
      loaiSo: target.loaiSo,
      namBanHanh: target.nam,
      ngayDuKien: issueIso,
      trangThai: 'DA_BAN_HANH',
      nguoiTao: actor.email,
      ngayTao: now,
      nguoiCapNhat: actor.email,
      ngayCapNhat: now,
      idCapSo: target.idSo,
      hasAttachment: attMeta.hasAttachment,
      attachmentFileIds: attMeta.fileIds,
      attachmentFileNames: attMeta.fileNames,
      attachmentUrls: attMeta.urls,
      attachmentUploadTime: attMeta.uploadTime,
      attachmentUploadedBy: attMeta.uploadedBy,
      attachments: attMeta.attachments
    };

    appendLogInternal_(
      ss,
      actor,
      'BO_SUNG_SO',
      'VAN_BAN',
      docId,
      'Bổ sung văn bản vào số đã giữ ' + target.soVb + kyHieuFinal + ' ngày ' + ngayVbFormatted + ': ' + tenLoaiTrichYeu,
      target,
      savedObj
    );

    SpreadsheetApp.flush();
    var suppResp = { ok: true, document: savedObj };
    setIdempotencyCached_('supplementDocument', clientRequestId, suppResp);
    return suppResp;
  } finally {
    lock.releaseLock();
  }
}

function handleReleaseNumber_(data, actor) {
  var idSo = normalizeText_(data.idSo);
  var lyDo = normalizeText_(data.lyDo);
  if (!idSo) return { ok: false, error: 'Thiếu ID số cần giải phóng.' };
  if (!lyDo) return { ok: false, error: 'Quản trị viên phải nhập lý do khi giải phóng số.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureKhoSoSynced_(ss);
    var khoSheet = ss.getSheetByName('KHO_SO');
    var capSheet = ss.getSheetByName('CAP_SO');
    var allKho = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO).map(mapKhoSoRow_);

    var target = null;
    for (var i = 0; i < allKho.length; i++) {
      if (allKho[i].idSo === idSo) {
        target = allKho[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy số trong kho số.' };
    if (target.trangThai === 'DA_SU_DUNG' || target.idVanBan) {
      return { ok: false, error: 'Số đã sử dụng cho văn bản, tuyệt đối không được giải phóng.' };
    }
    if (target.trangThai === 'DA_HUY') {
      return { ok: false, error: 'Số đã hủy không thể giải phóng hoặc cấp lại.' };
    }
    if (target.trangThai !== 'DA_GIU') {
      return { ok: false, error: 'Chỉ được giải phóng số đang ở trạng thái ĐÃ GIỮ.' };
    }

    var now = nowIso_();
    syncKhoSoStatusByScope_(ss, target.loaiSo, target.nam, target.soThuTu, target.idSo, {
      trangThai: 'DA_GIAI_PHONG',
      lyDo: lyDo,
      historyEntry: {
        thoiGian: now,
        nguoiThucHien: actor.name || actor.email,
        email: actor.email,
        hanhDong: 'GIAI_PHONG_SO',
        trangThaiTruoc: 'DA_GIU',
        trangThaiSau: 'DA_GIAI_PHONG',
        ghiChu: lyDo
      }
    });

    var capRows = readSheetObjects_(capSheet, CAP_SO_FIELDS);
    for (var c = 0; c < capRows.length; c++) {
      if (
        String(capRows[c].idCapSo) === target.idSo ||
        (String(capRows[c].loaiSo) === target.loaiSo && Number(capRows[c].namBanHanh) === target.nam && formatNumber2_(capRows[c].soVb) === target.soVb)
      ) {
        capSheet.getRange(capRows[c]._rowIndex, 10).setValue('DA_GIAI_PHONG');
        capSheet.getRange(capRows[c]._rowIndex, 12).setValue(lyDo);
        capSheet.getRange(capRows[c]._rowIndex, 13).setValue(now);
        break;
      }
    }

    appendLogInternal_(
      ss,
      actor,
      'GIAI_PHONG_SO',
      'KHO_SO',
      target.idSo,
      'Giải phóng số ' + target.soVb + ' (' + target.loaiSo + '/' + target.nam + '): ' + lyDo,
      target,
      { idSo: target.idSo, trangThai: 'DA_GIAI_PHONG', lyDo: lyDo }
    );

    SpreadsheetApp.flush();
    return { ok: true, idSo: target.idSo };
  } finally {
    lock.releaseLock();
  }
}

function handleCancelKhoSoNumber_(data, actor) {
  var idSo = normalizeText_(data.idSo);
  var lyDo = normalizeText_(data.lyDo);
  if (!idSo) return { ok: false, error: 'Thiếu ID số.' };
  if (!lyDo) return { ok: false, error: 'Phải nhập lý do hủy số.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureKhoSoSynced_(ss);
    var khoSheet = ss.getSheetByName('KHO_SO');
    var capSheet = ss.getSheetByName('CAP_SO');
    var allKho = readSheetObjects_(khoSheet, SHEET_HEADERS.KHO_SO).map(mapKhoSoRow_);

    var target = null;
    for (var i = 0; i < allKho.length; i++) {
      if (allKho[i].idSo === idSo) {
        target = allKho[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy bản ghi số: ' + idSo };
    if (target.trangThai === 'DA_HUY') return { ok: false, error: 'Số này đã bị hủy trước đó.' };
    if (target.trangThai === 'DA_SU_DUNG' || target.idVanBan) {
      return { ok: false, error: 'Số đã gắn với văn bản, hãy dùng chức năng Hủy văn bản.' };
    }

    var now = nowIso_();
    syncKhoSoStatusByScope_(ss, target.loaiSo, target.nam, target.soThuTu, target.idSo, {
      trangThai: 'DA_HUY',
      lyDo: lyDo,
      historyEntry: {
        thoiGian: now,
        nguoiThucHien: actor.name || actor.email,
        email: actor.email,
        hanhDong: 'HUY_SO',
        trangThaiTruoc: target.trangThai,
        trangThaiSau: 'DA_HUY',
        ghiChu: lyDo
      }
    });

    var capRows = readSheetObjects_(capSheet, CAP_SO_FIELDS);
    for (var c = 0; c < capRows.length; c++) {
      if (
        String(capRows[c].idCapSo) === target.idSo ||
        (String(capRows[c].loaiSo) === target.loaiSo && Number(capRows[c].namBanHanh) === target.nam && formatNumber2_(capRows[c].soVb) === target.soVb)
      ) {
        capSheet.getRange(capRows[c]._rowIndex, 10).setValue('DA_HUY');
        capSheet.getRange(capRows[c]._rowIndex, 12).setValue(lyDo);
        capSheet.getRange(capRows[c]._rowIndex, 13).setValue(now);
        break;
      }
    }

    appendLogInternal_(
      ss,
      actor,
      'HUY_SO',
      'KHO_SO',
      target.idSo,
      'Hủy số ' + target.soVb + ' (' + target.loaiSo + '/' + target.nam + '): ' + lyDo,
      target,
      { idSo: target.idSo, trangThai: 'DA_HUY', lyDo: lyDo }
    );

    SpreadsheetApp.flush();
    return { ok: true, idSo: target.idSo };
  } finally {
    lock.releaseLock();
  }
}

function handleCancelDocument_(data, actor) {
  var docId = normalizeText_(data.id);
  var lyDo = normalizeText_(data.lyDoHuy);
  if (!docId) return { ok: false, error: 'Thiếu ID văn bản.' };
  if (!lyDo) return { ok: false, error: 'Phải nhập lý do khi hủy văn bản.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureKhoSoSynced_(ss);
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var capSheet = ss.getSheetByName('CAP_SO');
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);

    var target = null;
    for (var i = 0; i < vbRows.length; i++) {
      if (String(vbRows[i].ID) === docId) {
        target = vbRows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy văn bản.' };
    if (String(target.TRANG_THAI) === 'DA_HUY') return { ok: false, error: 'Văn bản này đã bị hủy trước đó.' };

    var beforeObj = mapVanBanRow_(target);
    var now = nowIso_();
    var updatedNote = (beforeObj.ghiChu ? beforeObj.ghiChu + ' | ' : '') + 'ĐÃ HỦY: ' + lyDo;
    vbSheet.getRange(target._rowIndex, 12).setValue(updatedNote);
    vbSheet.getRange(target._rowIndex, 16).setValue('DA_HUY');
    vbSheet.getRange(target._rowIndex, 19, 1, 2).setValues([[actor.email, now]]);

    var numInt = parseInt(String(beforeObj.soVb).replace(/\D/g, ''), 10);
    syncKhoSoStatusByScope_(ss, beforeObj.loaiSo, beforeObj.namBanHanh, numInt, beforeObj.idCapSo, {
      trangThai: 'DA_HUY',
      lyDo: 'Hủy văn bản: ' + lyDo,
      historyEntry: {
        thoiGian: now,
        nguoiThucHien: actor.name || actor.email,
        email: actor.email,
        hanhDong: 'HUY_VAN_BAN',
        trangThaiTruoc: 'DA_SU_DUNG',
        trangThaiSau: 'DA_HUY',
        ghiChu: 'Hủy văn bản ' + docId + ' (' + lyDo + ') - Số được bảo lưu không cấp lại'
      }
    });

    var capRows = readSheetObjects_(capSheet, CAP_SO_FIELDS);
    for (var c = 0; c < capRows.length; c++) {
      if (
        String(capRows[c].idVanBan) === docId ||
        (beforeObj.idCapSo && String(capRows[c].idCapSo) === beforeObj.idCapSo) ||
        (String(capRows[c].loaiSo) === beforeObj.loaiSo && Number(capRows[c].namBanHanh) === beforeObj.namBanHanh && formatNumber2_(capRows[c].soVb) === beforeObj.soVb)
      ) {
        capSheet.getRange(capRows[c]._rowIndex, 10).setValue('DA_HUY');
        capSheet.getRange(capRows[c]._rowIndex, 12).setValue('Hủy văn bản: ' + lyDo);
        capSheet.getRange(capRows[c]._rowIndex, 13).setValue(now);
        break;
      }
    }

    appendLogInternal_(
      ss,
      actor,
      'HUY_VAN_BAN',
      'VAN_BAN',
      docId,
      'Hủy văn bản số ' + beforeObj.soVb + beforeObj.kyHieuVb + ' (số được bảo lưu trạng thái DA_HUY): ' + lyDo,
      beforeObj,
      { id: docId, trangThai: 'DA_HUY', lyDoHuy: lyDo }
    );

    SpreadsheetApp.flush();
    return { ok: true, id: docId, soVb: beforeObj.soVb };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteDocument_(data, actor) {
  var docId = normalizeText_(data.id);
  var lyDo = normalizeText_(data.lyDoXoa);
  if (!docId) return { ok: false, error: 'Thiếu ID văn bản cần xóa.' };
  if (!lyDo) return { ok: false, error: 'Phải nhập lý do khi xóa văn bản.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureKhoSoSynced_(ss);
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var capSheet = ss.getSheetByName('CAP_SO');
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);

    var target = null;
    for (var i = 0; i < vbRows.length; i++) {
      if (String(vbRows[i].ID) === docId) {
        target = vbRows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy văn bản cần xóa.' };

    var beforeObj = mapVanBanRow_(target);
    var now = nowIso_();
    var numInt = parseInt(String(beforeObj.soVb).replace(/\D/g, ''), 10);

    // Bảo lưu bản ghi số trong KHO_SO với trạng thái DA_HUY (tuyệt đối không xóa khỏi kho số và không cấp lại)
    syncKhoSoStatusByScope_(ss, beforeObj.loaiSo, beforeObj.namBanHanh, numInt, beforeObj.idCapSo, {
      trangThai: 'DA_HUY',
      lyDo: 'Xóa văn bản (' + lyDo + ')',
      historyEntry: {
        thoiGian: now,
        nguoiThucHien: actor.name || actor.email,
        email: actor.email,
        hanhDong: 'XOA_VAN_BAN_BAO_LUU_SO',
        trangThaiTruoc: 'DA_SU_DUNG',
        trangThaiSau: 'DA_HUY',
        ghiChu: 'Đã xóa bản ghi văn bản ' + docId + ' (' + lyDo + '). Số ' + beforeObj.soVb + ' được bảo lưu không cấp lại.'
      }
    });

    var capRows = readSheetObjects_(capSheet, CAP_SO_FIELDS);
    for (var c = 0; c < capRows.length; c++) {
      if (
        String(capRows[c].idVanBan) === docId ||
        (beforeObj.idCapSo && String(capRows[c].idCapSo) === beforeObj.idCapSo) ||
        (String(capRows[c].loaiSo) === beforeObj.loaiSo && Number(capRows[c].namBanHanh) === beforeObj.namBanHanh && formatNumber2_(capRows[c].soVb) === beforeObj.soVb)
      ) {
        capSheet.getRange(capRows[c]._rowIndex, 10).setValue('DA_HUY');
        capSheet.getRange(capRows[c]._rowIndex, 12).setValue('Xóa văn bản: ' + lyDo);
        capSheet.getRange(capRows[c]._rowIndex, 13).setValue(now);
        break;
      }
    }

    vbSheet.deleteRow(target._rowIndex);

    appendLogInternal_(
      ss,
      actor,
      'XOA_VAN_BAN',
      'VAN_BAN',
      docId,
      'Xóa văn bản số ' + beforeObj.soVb + beforeObj.kyHieuVb + ' (bảo lưu số trong KHO_SO ở trạng thái DA_HUY): ' + lyDo,
      beforeObj,
      { deletedDocId: docId, preservedSoVb: beforeObj.soVb, trangThaiSo: 'DA_HUY' }
    );

    SpreadsheetApp.flush();
    return { ok: true, deletedId: docId, preservedSoVb: beforeObj.soVb };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Trigger tự động sao lưu hằng ngày / hằng tuần.
 * Cài đặt trong Apps Script: Triggers -> Add Trigger -> autoBackupTrigger -> Time-driven.
 */
function autoBackupTrigger() {
  handleCreateBackup_(
    { type: 'AUTO_TRIGGER', year: 'TAT_CA', ghiChu: 'Sao lưu tự động định kỳ Apps Script' },
    { email: 'auto-trigger@apps-script', name: 'Tự động định kỳ' }
  );
}

// =========================================================================
// MODULE GIỮ SỐ VĂN BẢN TỰ ĐỘNG THEO LỊCH (NGÀY 15 & NGÀY 28 HẰNG THÁNG)
// =========================================================================

var AUTO_RESERVE_PRESETS = [1, 3, 5, 10, 20];

function getDefaultAutoReserveConfig_() {
  return {
    enabled: false,
    milestones: ['NGAY_15', 'NGAY_28'],
    defaultQuantity: 5,
    customQuantity: null,
    loaiSo: 'VB_NHA_TRUONG',
    nam: getVnTodayParts_().year,
    kyHieuVb: '',
    hourVn: 8,
    updatedAt: '',
    updatedBy: ''
  };
}

function normalizeAutoReserveConfig_(raw) {
  var def = getDefaultAutoReserveConfig_();
  var src = raw || {};
  var milestones = [];
  if (Array.isArray(src.milestones)) {
    for (var i = 0; i < src.milestones.length; i++) {
      if ((src.milestones[i] === 'NGAY_15' || src.milestones[i] === 'NGAY_28') && milestones.indexOf(src.milestones[i]) === -1) {
        milestones.push(src.milestones[i]);
      }
    }
  }
  if (milestones.length === 0) milestones = ['NGAY_15', 'NGAY_28'];

  var defQty = parseInt(src.defaultQuantity, 10);
  if (AUTO_RESERVE_PRESETS.indexOf(defQty) === -1) defQty = 5;

  var customQty = null;
  if (src.customQuantity !== null && src.customQuantity !== undefined && String(src.customQuantity).trim() !== '') {
    var parsedCustom = parseInt(src.customQuantity, 10);
    if (!isNaN(parsedCustom) && parsedCustom >= 1 && parsedCustom <= 100) {
      customQty = parsedCustom;
    }
  }

  var nam = parseInt(src.nam, 10);
  if (isNaN(nam) || nam < 2000 || nam > 2100) nam = def.nam;

  return {
    enabled: !!src.enabled,
    milestones: milestones,
    defaultQuantity: defQty,
    customQuantity: customQty,
    loaiSo: normalizeText_(src.loaiSo) || 'VB_NHA_TRUONG',
    nam: nam,
    kyHieuVb: normalizeText_(src.kyHieuVb),
    hourVn: 8,
    updatedAt: String(src.updatedAt || ''),
    updatedBy: String(src.updatedBy || '')
  };
}

function readAutoReserveConfig_(ss) {
  var cfgSheet = ss.getSheetByName('CAU_HINH');
  if (!cfgSheet) return getDefaultAutoReserveConfig_();
  var rows = readSheetObjects_(cfgSheet, ['key', 'value', 'updatedAt', 'updatedBy']);
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].key === 'AUTO_RESERVE_CONFIG') {
      try {
        var parsed = JSON.parse(String(rows[i].value || '{}'));
        parsed.updatedAt = String(rows[i].updatedAt || '');
        parsed.updatedBy = String(rows[i].updatedBy || '');
        return normalizeAutoReserveConfig_(parsed);
      } catch (e) {
        return getDefaultAutoReserveConfig_();
      }
    }
  }
  return getDefaultAutoReserveConfig_();
}

function handleGetAutoReserveConfig_() {
  var ss = getSpreadsheetOrThrow_();
  return { ok: true, config: readAutoReserveConfig_(ss) };
}

function handleSaveAutoReserveConfig_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var normalized = normalizeAutoReserveConfig_(data);
  var bookCheck = validateActiveBookCode_(ss, normalized.loaiSo);
  if (!bookCheck.ok) return bookCheck;

  if (data.customQuantity !== null && data.customQuantity !== undefined && String(data.customQuantity).trim() !== '') {
    var rawCustom = parseInt(data.customQuantity, 10);
    if (isNaN(rawCustom) || rawCustom < 1 || rawCustom > 100) {
      return { ok: false, error: 'Số lượng giữ tùy chọn phải là số nguyên từ 1 đến 100.' };
    }
  }

  var before = readAutoReserveConfig_(ss);
  var payloadToSave = {
    enabled: normalized.enabled,
    milestones: normalized.milestones,
    defaultQuantity: normalized.defaultQuantity,
    customQuantity: normalized.customQuantity,
    loaiSo: normalized.loaiSo,
    nam: normalized.nam,
    kyHieuVb: normalized.kyHieuVb,
    hourVn: 8
  };

  saveConfigMap_(ss, { AUTO_RESERVE_CONFIG: JSON.stringify(payloadToSave) }, actor.email);
  appendLogInternal_(
    ss,
    actor,
    'CAU_HINH_GIU_SO_TU_DONG',
    'CAU_HINH',
    'AUTO_RESERVE_CONFIG',
    'Cập nhật cấu hình giữ số tự động (' + (normalized.enabled ? 'BẬT' : 'TẮT') + ', sổ ' + normalized.loaiSo + ', năm ' + normalized.nam + ')',
    before,
    payloadToSave
  );
  SpreadsheetApp.flush();
  return { ok: true, config: readAutoReserveConfig_(ss) };
}

function appendAutoReserveHistoryRow_(ss, entry) {
  var lsSheet = ss.getSheetByName('LICH_SU_GIU_SO');
  if (!lsSheet) {
    ensureExtendedSheets_(ss);
    lsSheet = ss.getSheetByName('LICH_SU_GIU_SO');
  }
  lsSheet.appendRow([
    entry.idLich,
    entry.loaiSo,
    entry.nam,
    entry.mocGiu,
    entry.ngayGiu,
    entry.ngayDuKien,
    entry.soLuong,
    entry.danhSachSo,
    entry.phuongThuc,
    entry.thoiGianThucHien,
    entry.trangThai,
    entry.nguyenNhanLoi || ''
  ]);
}

function mapAutoReserveHistoryRow_(r) {
  return {
    idLich: String(r.ID_LICH || ''),
    loaiSo: String(r.LOAI_SO || ''),
    nam: Number(r.NAM || 0),
    mocGiu: String(r.MOC_GIU || ''),
    ngayGiu: formatSheetInputDate_(r.NGAY_GIU) || String(r.NGAY_GIU || ''),
    ngayDuKien: formatSheetInputDate_(r.NGAY_DU_KIEN) || String(r.NGAY_DU_KIEN || ''),
    soLuong: Number(r.SO_LUONG || 0),
    danhSachSo: String(r.DANH_SACH_SO || ''),
    phuongThuc: String(r.PHUONG_THUC || ''),
    thoiGianThucHien: String(r.THOI_GIAN_THUC_HIEN || ''),
    trangThai: String(r.TRANG_THAI || ''),
    nguyenNhanLoi: String(r.NGUYEN_NHAN_LOI || '')
  };
}

function handleListAutoReserveHistory_(data) {
  var ss = getSpreadsheetOrThrow_();
  var lsSheet = ss.getSheetByName('LICH_SU_GIU_SO');
  var rows = readSheetObjects_(lsSheet, SHEET_HEADERS.LICH_SU_GIU_SO);
  var filterYear = data && data.nam ? Number(data.nam) : null;
  var filterLoaiSo = data && data.loaiSo ? String(data.loaiSo) : null;
  var filterMoc = data && data.mocGiu ? String(data.mocGiu) : null;
  var filterMethod = data && data.phuongThuc ? String(data.phuongThuc) : null;
  var result = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var m = mapAutoReserveHistoryRow_(rows[i]);
    if (filterYear && Number(m.nam) !== filterYear) continue;
    if (filterLoaiSo && m.loaiSo !== filterLoaiSo) continue;
    if (filterMoc && m.mocGiu !== filterMoc) continue;
    if (filterMethod && m.phuongThuc !== filterMethod) continue;
    result.push(m);
  }
  return { ok: true, items: result };
}

/**
 * Thực thi giữ số nguyên tử (All-or-Nothing) cho cả Tự động theo lịch và Thủ công ("GIỮ SỐ NGAY").
 * - Kiểm tra LockService.
 * - Nếu TU_DONG: kiểm tra LICH_SU_GIU_SO theo (loaiSo, namBanHanh, thang của ngayGiu, mocGiu) để chống trùng tuyệt đối.
 * - Quét VAN_BAN, CAP_SO, KHO_SO để không trùng số đã cấp, đang giữ hoặc đã hủy và không sai thứ tự ngày.
 * - Gắn năm văn bản theo năm của NGAY_DU_KIEN (an toàn chuyển năm 31/12 -> 01/01).
 */
function executeScheduledOrManualReserve_(params, actor) {
  var loaiSo = normalizeText_(params.loaiSo);
  var ngayGiuIso = formatSheetInputDate_(params.ngayGiu);
  var ngayDuKienIso = formatSheetInputDate_(params.ngayDuKien);
  var mocGiu = normalizeText_(params.mocGiu); // 'NGAY_15' | 'NGAY_28' | 'THU_CONG'
  var phuongThuc = params.phuongThuc === 'TU_DONG' ? 'TU_DONG' : 'THU_CONG';
  var soLuong = parseInt(params.soLuong, 10) || 0;
  var kyHieuVb = normalizeText_(params.kyHieuVb);
  var lyDo = normalizeText_(params.lyDo);

  if (!loaiSo) return { ok: false, error: 'Chưa chọn loại sổ.' };
  if (!ngayGiuIso || !ngayDuKienIso) return { ok: false, error: 'Ngày giữ số hoặc ngày dự kiến ban hành không hợp lệ.' };
  if (soLuong < 1 || soLuong > 100) return { ok: false, error: 'Số lượng giữ phải từ 1 đến 100.' };

  var namBanHanh = parseInt(ngayDuKienIso.slice(0, 4), 10);
  if (isNaN(namBanHanh) || namBanHanh < 2000 || namBanHanh > 2100) {
    return { ok: false, error: 'Năm của ngày dự kiến ban hành không hợp lệ (2000-2100).' };
  }
  var holdMonthKey = ngayGiuIso.slice(0, 7); // YYYY-MM

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return { ok: false, error: 'Không thể lấy khóa LockService khi giữ số. Vui lòng thử lại.' };
  }

  try {
    var ss = getSpreadsheetOrThrow_();
    SpreadsheetApp.flush();
    ensureKhoSoSynced_(ss);

    var now = nowIso_();
    var idLich = 'LICH-' + namBanHanh + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();

    var bookCheck = validateActiveBookCode_(ss, loaiSo);
    if (!bookCheck.ok) {
      appendAutoReserveHistoryRow_(ss, {
        idLich: idLich,
        loaiSo: loaiSo,
        nam: namBanHanh,
        mocGiu: mocGiu || (phuongThuc === 'TU_DONG' ? 'NGAY_15' : 'THU_CONG'),
        ngayGiu: ngayGiuIso,
        ngayDuKien: ngayDuKienIso,
        soLuong: soLuong,
        danhSachSo: '',
        phuongThuc: phuongThuc,
        thoiGianThucHien: now,
        trangThai: 'LOI',
        nguyenNhanLoi: bookCheck.error
      });
      SpreadsheetApp.flush();
      return { ok: false, error: bookCheck.error, idLich: idLich };
    }

    // 1. Kiểm tra Idempotent cho chạy tự động theo (LOAI_SO, NAM, THANG của NGAY_GIU, MOC_GIU)
    if (phuongThuc === 'TU_DONG' && (mocGiu === 'NGAY_15' || mocGiu === 'NGAY_28')) {
      var lsRows = readSheetObjects_(ss.getSheetByName('LICH_SU_GIU_SO'), SHEET_HEADERS.LICH_SU_GIU_SO);
      for (var l = 0; l < lsRows.length; l++) {
        var lr = mapAutoReserveHistoryRow_(lsRows[l]);
        if (
          lr.loaiSo === loaiSo &&
          Number(lr.nam) === namBanHanh &&
          lr.mocGiu === mocGiu &&
          lr.ngayGiu.slice(0, 7) === holdMonthKey &&
          lr.trangThai === 'THANH_CONG'
        ) {
          return {
            ok: true,
            alreadyExecuted: true,
            skipped: true,
            message: 'Mốc ' + mocGiu + ' tháng ' + holdMonthKey + ' (' + loaiSo + ' năm ' + namBanHanh + ') đã giữ thành công trước đó (' + lr.danhSachSo + '). Bỏ qua để tránh cấp trùng.',
            existingHistory: lr
          };
        }
      }
    }

    // 2. Quét toàn bộ VAN_BAN, CAP_SO, KHO_SO của (loaiSo, namBanHanh) để tìm dãy số liên tiếp an toàn
    var vbRows = readSheetObjects_(ss.getSheetByName('VAN_BAN'), SHEET_HEADERS.VAN_BAN);
    var capRows = readSheetObjects_(ss.getSheetByName('CAP_SO'), CAP_SO_FIELDS);
    var khoRows = readSheetObjects_(ss.getSheetByName('KHO_SO'), SHEET_HEADERS.KHO_SO).map(mapKhoSoRow_);

    var usedSet = {};
    var maxOnOrBefore = 0;
    var maxMissingDate = 0;
    var laterAllocated = []; // { num, iso, status }

    function registerOccupied_(numInt, effIso, statusLabel) {
      if (!numInt || numInt < 1) return;
      usedSet[numInt] = statusLabel;
      if (!effIso) {
        if (numInt > maxMissingDate) maxMissingDate = numInt;
      } else if (effIso <= ngayDuKienIso) {
        if (numInt > maxOnOrBefore) maxOnOrBefore = numInt;
      } else {
        laterAllocated.push({ num: numInt, iso: effIso, status: statusLabel });
      }
    }

    for (var v = 0; v < vbRows.length; v++) {
      var vr = vbRows[v];
      if (String(vr.LOAI_SO) !== loaiSo || Number(vr.NAM_BAN_HANH) !== namBanHanh) continue;
      var vNum = parsePositiveIntStrict_(vr.SO_VB);
      if (!vNum) continue;
      var vIso = formatSheetInputDate_(vr.NGAY_VB) || formatSheetInputDate_(vr.NGAY_DU_KIEN);
      registerOccupied_(vNum, vIso, String(vr.TRANG_THAI || 'DA_BAN_HANH'));
    }

    for (var c = 0; c < capRows.length; c++) {
      var cr = capRows[c];
      if (String(cr.loaiSo) !== loaiSo || Number(cr.namBanHanh) !== namBanHanh) continue;
      if (String(cr.trangThai) === 'DA_GIAI_PHONG') continue;
      var cNum = parsePositiveIntStrict_(cr.soVb);
      if (!cNum) continue;
      var cIso = formatSheetInputDate_(cr.ngayDuKien) || formatSheetInputDate_(cr.ngayGiuSo);
      registerOccupied_(cNum, cIso, String(cr.trangThai || 'DANG_GIU'));
    }

    for (var k = 0; k < khoRows.length; k++) {
      var kr = khoRows[k];
      if (String(kr.loaiSo) !== loaiSo || Number(kr.nam) !== namBanHanh) continue;
      if (kr.trangThai !== 'DA_GIU' && kr.trangThai !== 'DA_SU_DUNG' && kr.trangThai !== 'DA_HUY') continue;
      var kIso = getKhoSoEffectiveIso_(kr);
      registerOccupied_(kr.soThuTu, kIso, kr.trangThai);
    }

    var startNum = Math.max(maxOnOrBefore, maxMissingDate) + 1;
    var proposed = [];
    for (var p = 0; p < soLuong; p++) {
      var cand = startNum + p;
      proposed.push({ soThuTu: cand, soVb: formatNumber2_(cand) });
    }

    // Kiểm tra xung đột tuyệt đối (All-or-Nothing)
    var conflictError = '';
    for (var idx = 0; idx < proposed.length; idx++) {
      var item = proposed[idx];
      if (usedSet[item.soThuTu]) {
        conflictError = 'Xung đột kho số: số ' + item.soVb + ' đã tồn tại ở trạng thái ' + usedSet[item.soThuTu] + ' trong năm ' + namBanHanh + '.';
        break;
      }
    }

    if (!conflictError && laterAllocated.length > 0) {
      laterAllocated.sort(function(a, b) { return a.num - b.num; });
      var earliestLater = laterAllocated[0];
      for (var lc = 0; lc < proposed.length; lc++) {
        if (proposed[lc].soThuTu >= earliestLater.num) {
          conflictError = 'Xung đột thứ tự ngày: số dự kiến ' + proposed[lc].soVb + ' cho ngày ' + formatSheetDateOnly_(ngayDuKienIso) +
            ' lớn hơn hoặc bằng số ' + formatNumber2_(earliestLater.num) + ' đã cấp/giữ cho ngày sau (' + formatSheetDateOnly_(earliestLater.iso) + ').';
          break;
        }
      }
    }

    if (conflictError) {
      appendAutoReserveHistoryRow_(ss, {
        idLich: idLich,
        loaiSo: loaiSo,
        nam: namBanHanh,
        mocGiu: mocGiu || (phuongThuc === 'TU_DONG' ? 'NGAY_15' : 'THU_CONG'),
        ngayGiu: ngayGiuIso,
        ngayDuKien: ngayDuKienIso,
        soLuong: soLuong,
        danhSachSo: '',
        phuongThuc: phuongThuc,
        thoiGianThucHien: now,
        trangThai: 'LOI',
        nguyenNhanLoi: conflictError
      });
      appendLogInternal_(ss, actor, phuongThuc === 'TU_DONG' ? 'GIU_SO_TU_DONG_LOI' : 'GIU_SO_THU_CONG_LOI', 'LICH_SU_GIU_SO', idLich, conflictError, null, params);
      SpreadsheetApp.flush();
      return { ok: false, error: conflictError, idLich: idLich };
    }

    // 3. Ghi toàn bộ các số đã giữ vào CAP_SO (17 cột), KHO_SO, LICH_SU_GIU_SO và NHAT_KY
    var capSheet = ss.getSheetByName('CAP_SO');
    var capRowsToAppend = [];
    var createdRecords = [];
    var defaultSym = kyHieuVb || String(bookCheck.book.KY_HIEU_MAC_DINH || '');
    var actorLabel = (actor.name || actor.email) + ' (' + actor.email + ')';
    var lyDoText = lyDo || (phuongThuc === 'TU_DONG'
      ? ('Giữ số tự động theo lịch (' + (mocGiu === 'NGAY_15' ? 'Sau ngày 15' : 'Sau ngày 28') + ') ngày giữ ' + formatSheetDateOnly_(ngayGiuIso))
      : ('Giữ số thủ công cho ngày dự kiến ' + formatSheetDateOnly_(ngayDuKienIso)));
    var mocForCapSo = (mocGiu === 'NGAY_15' || mocGiu === 'NGAY_28') ? mocGiu : '';

    for (var i = 0; i < proposed.length; i++) {
      var prop = proposed[i];
      var idCapSo = 'CS-' + namBanHanh + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
      capRowsToAppend.push([
        idCapSo,
        loaiSo,
        namBanHanh,
        prop.soVb,
        defaultSym,
        ngayDuKienIso,
        actor.name || actor.email,
        actor.email,
        now,
        'DANG_GIU',
        '',
        '',
        '',
        ngayGiuIso,
        mocForCapSo,
        phuongThuc,
        idLich
      ]);

      upsertKhoSoRow_(ss, {
        idSo: idCapSo,
        loaiSo: loaiSo,
        soThuTu: prop.soThuTu,
        soVb: prop.soVb,
        nam: namBanHanh,
        ngayGiuSo: ngayDuKienIso,
        ngayBanHanh: '',
        idVanBan: '',
        trangThai: 'DA_GIU',
        nguoiGiuSo: actorLabel,
        nguoiSuDung: '',
        thoiGianTao: now,
        thoiGianCap: '',
        lyDo: lyDoText,
        ghiChu: 'Ngày giữ: ' + formatSheetDateOnly_(ngayGiuIso) + ' | Dự kiến: ' + formatSheetDateOnly_(ngayDuKienIso) + ' | ' + phuongThuc,
        kyHieuVb: defaultSym,
        historyEntry: {
          thoiGian: now,
          nguoiThucHien: actor.name || actor.email,
          email: actor.email,
          hanhDong: phuongThuc === 'TU_DONG' ? 'GIU_SO_TU_DONG' : 'GIU_SO_THU_CONG',
          trangThaiTruoc: 'CON_TRONG',
          trangThaiSau: 'DA_GIU',
          ghiChu: lyDoText
        }
      });

      createdRecords.push({
        idCapSo: idCapSo,
        loaiSo: loaiSo,
        namBanHanh: namBanHanh,
        soVb: prop.soVb,
        kyHieuVb: defaultSym,
        ngayDuKien: ngayDuKienIso,
        nguoiCap: actor.name || actor.email,
        emailNguoiCap: actor.email,
        thoiDiemCap: now,
        trangThai: 'DANG_GIU',
        idVanBan: '',
        lyDoHuy: '',
        thoiDiemHuy: '',
        ngayGiuSo: ngayGiuIso,
        mocGiuSo: mocForCapSo,
        phuongThuc: phuongThuc,
        idLich: idLich
      });
    }

    if (capRowsToAppend.length > 0) {
      capSheet.getRange(capSheet.getLastRow() + 1, 1, capRowsToAppend.length, SHEET_HEADERS.CAP_SO.length).setValues(capRowsToAppend);
    }

    var danhSachSo = proposed.map(function(x) { return x.soVb; }).join(', ');
    var historyEntry = {
      idLich: idLich,
      loaiSo: loaiSo,
      nam: namBanHanh,
      mocGiu: mocGiu || (phuongThuc === 'TU_DONG' ? 'NGAY_15' : 'THU_CONG'),
      ngayGiu: ngayGiuIso,
      ngayDuKien: ngayDuKienIso,
      soLuong: soLuong,
      danhSachSo: danhSachSo,
      phuongThuc: phuongThuc,
      thoiGianThucHien: now,
      trangThai: 'THANH_CONG',
      nguyenNhanLoi: ''
    };
    appendAutoReserveHistoryRow_(ss, historyEntry);

    appendLogInternal_(
      ss,
      actor,
      phuongThuc === 'TU_DONG' ? 'GIU_SO_TU_DONG' : 'GIU_SO_THU_CONG',
      'CAP_SO',
      idLich,
      (phuongThuc === 'TU_DONG' ? 'Giữ số tự động ' : 'Giữ số thủ công ') + soLuong + ' số (' + danhSachSo + ') sổ ' + loaiSo + ' năm ' + namBanHanh + ' (dự kiến ' + formatSheetDateOnly_(ngayDuKienIso) + ')',
      null,
      historyEntry
    );

    SpreadsheetApp.flush();
    return {
      ok: true,
      idLich: idLich,
      items: createdRecords,
      history: historyEntry,
      danhSachSo: danhSachSo
    };
  } finally {
    lock.releaseLock();
  }
}

function handleManualHoldBatch_(data, actor) {
  var loaiSo = normalizeText_(data.loaiSo);
  var ngayDuKien = formatSheetInputDate_(data.ngayDuKien);
  var ngayGiu = formatSheetInputDate_(data.ngayGiuSo) || getVnTodayParts_().iso;
  var soLuong = parseInt(data.soLuong, 10) || 5;
  return executeScheduledOrManualReserve_(
    {
      loaiSo: loaiSo,
      ngayGiu: ngayGiu,
      ngayDuKien: ngayDuKien,
      mocGiu: 'THU_CONG',
      phuongThuc: 'THU_CONG',
      soLuong: soLuong,
      kyHieuVb: normalizeText_(data.kyHieuVb),
      lyDo: normalizeText_(data.lyDo)
    },
    actor
  );
}

function handleRunAutoReserveNow_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var cfg = readAutoReserveConfig_(ss);
  var today = getVnTodayParts_();

  var loaiSo = normalizeText_(data && data.loaiSo) || cfg.loaiSo;
  var year = (data && data.nam) ? parseInt(data.nam, 10) : (cfg.nam || today.year);
  var month = (data && data.thang) ? parseInt(data.thang, 10) : today.month;
  var milestone = normalizeText_(data && data.mocGiu);
  var qty = (data && data.soLuong)
    ? parseInt(data.soLuong, 10)
    : ((cfg.customQuantity && Number(cfg.customQuantity) > 0) ? Number(cfg.customQuantity) : Number(cfg.defaultQuantity || 5));

  var milestonesToRun = [];
  if (milestone === 'NGAY_15' || milestone === 'NGAY_28') {
    milestonesToRun = [milestone];
  } else {
    milestonesToRun = cfg.milestones.slice();
  }

  var results = [];
  for (var i = 0; i < milestonesToRun.length; i++) {
    var ms = milestonesToRun[i];
    var dates = computeMilestoneDates_(year, month, ms);
    var res = executeScheduledOrManualReserve_(
      {
        loaiSo: loaiSo,
        ngayGiu: dates.ngayGiu,
        ngayDuKien: dates.ngayDuKien,
        mocGiu: ms,
        phuongThuc: 'TU_DONG',
        soLuong: qty,
        kyHieuVb: cfg.kyHieuVb,
        lyDo: 'Chạy thử / thực thi lịch giữ số tự động (' + ms + ')'
      },
      actor || { email: 'admin@local', name: 'Quản trị viên hệ thống' }
    );
    results.push({ milestone: ms, ngayGiu: dates.ngayGiu, ngayDuKien: dates.ngayDuKien, result: res });
  }

  var firstErr = null;
  for (var j = 0; j < results.length; j++) {
    if (!results[j].result.ok) {
      firstErr = results[j].result.error;
      break;
    }
  }

  return {
    ok: !firstErr,
    error: firstErr || undefined,
    runs: results
  };
}

/**
 * Trigger chạy tự động hằng ngày lúc 08:00 theo múi giờ Asia/Ho_Chi_Minh.
 * Cài đặt: Triggers -> Add Trigger -> autoReserveMonthlyTrigger -> Time-driven -> Day timer -> 8am to 9am.
 */
function autoReserveMonthlyTrigger(overrideNow) {
  var ss = getSpreadsheetOrThrow_();
  var cfg = readAutoReserveConfig_(ss);
  var today = getVnTodayParts_(overrideNow);

  if (!cfg.enabled) {
    return { ok: true, skipped: true, reason: 'Chức năng giữ số tự động đang tắt.' };
  }
  if (cfg.nam && Number(cfg.nam) !== today.year) {
    return {
      ok: true,
      skipped: true,
      reason: 'Năm áp dụng trong cấu hình (' + cfg.nam + ') khác năm hiện tại (' + today.year + ').'
    };
  }

  var qty = (cfg.customQuantity && Number(cfg.customQuantity) > 0)
    ? Number(cfg.customQuantity)
    : Number(cfg.defaultQuantity || 5);
  var actor = { email: 'auto-reserve-trigger@apps-script', name: 'Hệ thống tự động (08:00 VN)' };
  var runs = [];

  if (cfg.milestones.indexOf('NGAY_15') !== -1 && today.day >= 15) {
    var d15 = computeMilestoneDates_(today.year, today.month, 'NGAY_15');
    runs.push({
      milestone: 'NGAY_15',
      result: executeScheduledOrManualReserve_(
        {
          loaiSo: cfg.loaiSo,
          ngayGiu: d15.ngayGiu,
          ngayDuKien: d15.ngayDuKien,
          mocGiu: 'NGAY_15',
          phuongThuc: 'TU_DONG',
          soLuong: qty,
          kyHieuVb: cfg.kyHieuVb
        },
        actor
      )
    });
  }

  if (cfg.milestones.indexOf('NGAY_28') !== -1 && today.day >= 28) {
    var d28 = computeMilestoneDates_(today.year, today.month, 'NGAY_28');
    runs.push({
      milestone: 'NGAY_28',
      result: executeScheduledOrManualReserve_(
        {
          loaiSo: cfg.loaiSo,
          ngayGiu: d28.ngayGiu,
          ngayDuKien: d28.ngayDuKien,
          mocGiu: 'NGAY_28',
          phuongThuc: 'TU_DONG',
          soLuong: qty,
          kyHieuVb: cfg.kyHieuVb
        },
        actor
      )
    });
  }

  return {
    ok: true,
    todayVn: today,
    runs: runs
  };
}

function handleSetupAutoReserveTrigger_(data, actor) {
  try {
    var triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'autoReserveMonthlyTrigger') {
        ScriptApp.deleteTrigger(triggers[i]);
      }
    }
    var builder = ScriptApp.newTrigger('autoReserveMonthlyTrigger')
      .timeBased()
      .everyDays(1)
      .atHour(8);
    if (typeof builder.inTimezone === 'function') {
      builder = builder.inTimezone('Asia/Ho_Chi_Minh');
    }
    var created = builder.create();
    var ss = getSpreadsheetOrThrow_();
    appendLogInternal_(
      ss,
      actor,
      'CAI_DAT_TRIGGER_GIU_SO',
      'HE_THONG',
      created.getUniqueId(),
      'Đã cài đặt Trigger giữ số tự động lúc 08:00 hằng ngày (Asia/Ho_Chi_Minh).',
      null,
      { triggerId: created.getUniqueId(), hour: 8, timezone: 'Asia/Ho_Chi_Minh' }
    );
    return {
      ok: true,
      triggerId: created.getUniqueId(),
      message: 'Đã cài đặt tự động Time-driven Trigger lúc 08:00 (Asia/Ho_Chi_Minh) trên Google Apps Script.'
    };
  } catch (e) {
    return {
      ok: false,
      manualRequired: true,
      error: e && e.message ? e.message : String(e),
      instructions: 'Vào script.google.com -> Triggers -> Add Trigger -> Hàm: autoReserveMonthlyTrigger -> Nguồn: Time-driven -> Day timer -> 8am to 9am (múi giờ GMT+07:00 Asia/Ho_Chi_Minh).'
    };
  }
}

function handleListMatchingHeldNumbers_(data) {
  var ss = getSpreadsheetOrThrow_();
  var loaiSo = normalizeText_(data && data.loaiSo);
  var ngayDuKienIso = formatSheetInputDate_(data && data.ngayDuKien);
  var namBanHanh = ngayDuKienIso ? parseInt(ngayDuKienIso.slice(0, 4), 10) : (data && data.namBanHanh ? Number(data.namBanHanh) : getVnTodayParts_().year);

  var capRows = readSheetObjects_(ss.getSheetByName('CAP_SO'), CAP_SO_FIELDS);
  var exactMatches = [];
  var otherDateHeld = [];

  for (var i = 0; i < capRows.length; i++) {
    var m = mapCapSoRow_(capRows[i]);
    if (m.trangThai !== 'DANG_GIU') continue;
    if (loaiSo && m.loaiSo !== loaiSo) continue;
    if (ngayDuKienIso && m.ngayDuKien === ngayDuKienIso && Number(m.namBanHanh) === namBanHanh) {
      exactMatches.push(m);
    } else {
      otherDateHeld.push(m);
    }
  }

  exactMatches.sort(function(a, b) {
    return (parseInt(a.soVb, 10) || 0) - (parseInt(b.soVb, 10) || 0);
  });
  otherDateHeld.sort(function(a, b) {
    if (a.ngayDuKien !== b.ngayDuKien) return String(a.ngayDuKien).localeCompare(String(b.ngayDuKien));
    return (parseInt(a.soVb, 10) || 0) - (parseInt(b.soVb, 10) || 0);
  });

  return {
    ok: true,
    loaiSo: loaiSo,
    ngayDuKien: ngayDuKienIso,
    namBanHanh: namBanHanh,
    exactMatches: exactMatches,
    otherDateHeld: otherDateHeld
  };
}

// =========================================================================
// PHÂN HỆ QUẢN LÝ CÔNG VĂN ĐẾN – AI PHÂN TÍCH VÀ NHẮC HẠN BÁO CÁO
// =========================================================================

function slugifyAscii_(input) {
  var s = String(input || '').trim();
  if (!s) return 'tai-lieu';
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd');
  s = s.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return s || 'tai-lieu';
}

function deriveSchoolYearFromDate_(isoOrVn) {
  var iso = formatSheetInputDate_(isoOrVn);
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    var p = getVnTodayParts_();
    return p.month >= 8 ? (p.year + '-' + (p.year + 1)) : ((p.year - 1) + '-' + p.year);
  }
  var y = parseInt(iso.slice(0, 4), 10);
  var m = parseInt(iso.slice(5, 7), 10);
  return m >= 8 ? (y + '-' + (y + 1)) : ((y - 1) + '-' + y);
}

function ensureIncomingDriveFolder_(schoolYear, dateIsoOrVn, leafFolderName) {
  var rootInfo = ensureDriveFolders_();
  var rootFolder = rootInfo.rootFolder;
  var iso = formatSheetInputDate_(dateIsoOrVn) || getVnTodayParts_().iso;
  var yearPart = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(0, 4) : String(getVnTodayParts_().year);
  var monthPart = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(5, 7) : formatNumber2_(getVnTodayParts_().month);
  var namHoc = normalizeText_(schoolYear) || deriveSchoolYearFromDate_(iso);

  var qlvbFolder = getOrCreateFolder_(rootFolder, 'QUẢN LÝ VĂN BẢN');
  var cvdFolder = getOrCreateFolder_(qlvbFolder, 'CÔNG VĂN ĐẾN');
  var yearSchoolFolder = getOrCreateFolder_(cvdFolder, 'NĂM HỌC ' + namHoc);
  var calYearFolder = getOrCreateFolder_(yearSchoolFolder, yearPart);
  var monthFolder = getOrCreateFolder_(calYearFolder, 'THÁNG ' + monthPart);
  var leafName = leafFolderName === 'BAO_CAO' ? 'Báo cáo và tài liệu liên quan' : 'File công văn gốc';
  var targetFolder = getOrCreateFolder_(monthFolder, leafName);

  return {
    targetFolder: targetFolder,
    targetFolderId: targetFolder.getId(),
    targetFolderUrl: targetFolder.getUrl(),
    pathLabel: 'QUẢN LÝ VĂN BẢN / CÔNG VĂN ĐẾN / NĂM HỌC ' + namHoc + ' / ' + yearPart + ' / THÁNG ' + monthPart + ' / ' + leafName
  };
}

function saveUniqueFileToDriveFolder_(folder, desiredFileName, mimeType, base64Data) {
  var bytes = Utilities.base64Decode(base64Data);
  var extMatch = String(desiredFileName || '').match(/(\.[a-zA-Z0-9]{1,8})$/);
  var ext = extMatch ? extMatch[1] : '';
  var base = ext ? desiredFileName.slice(0, desiredFileName.length - ext.length) : desiredFileName;
  var finalName = desiredFileName;
  var counter = 2;
  while (folder.getFilesByName(finalName).hasNext() && counter < 100) {
    finalName = base + '_v' + counter + ext;
    counter++;
  }
  var blob = Utilities.newBlob(bytes, mimeType || 'application/octet-stream', finalName);
  var created = folder.createFile(blob);
  return {
    fileName: finalName,
    driveFileId: created.getId(),
    urlDrive: created.getUrl()
  };
}

function safeJsonParse_(str, fallbackVal) {
  if (!str) return fallbackVal;
  try {
    return JSON.parse(String(str));
  } catch (e) {
    return fallbackVal;
  }
}

function mapIncomingDocRow_(r) {
  var driveId = String(r.DRIVE_FILE_ID || '');
  var fileUrl = String(r.URL_FILE_GOC || '');
  var methodRaw = String(r.PHUONG_THUC_NHAP || '').trim();
  var method = (methodRaw === 'NHAP_TRUC_TIEP' || methodRaw === 'TAI_FILE_AI')
    ? methodRaw
    : ((driveId || fileUrl) ? 'TAI_FILE_AI' : 'NHAP_TRUC_TIEP');
  return {
    maHoSo: String(r.MA_HO_SO || ''),
    stt: Number(r.STT || 0),
    soCv: String(r.SO_CV || ''),
    kyHieuCv: String(r.KY_HIEU_CV || ''),
    ngayBanHanh: formatSheetDateOnly_(r.NGAY_BAN_HANH),
    coQuanBanHanh: String(r.CO_QUAN_BAN_HANH || ''),
    noiDung: String(r.NOI_DUNG || ''),
    ngayNhan: formatSheetDateOnly_(r.NGAY_NHAN),
    nguoiNhan: String(r.NGUOI_NHAN || ''),
    nguoiTrienKhai: String(r.NGUOI_TRIEN_KHAI || ''),
    ghiChu: String(r.GHI_CHU || ''),
    trangThai: String(r.TRANG_THAI || 'CHO_XAC_NHAN'),
    driveFileId: driveId,
    urlFileGoc: fileUrl,
    tenFileGoc: String(r.TEN_FILE_GOC || ''),
    phuongThucNhap: method,
    namHoc: String(r.NAM_HOC || ''),
    nguoiTaiLen: String(r.NGUOI_TAI_LEN || ''),
    thoiGianTao: String(r.THOI_GIAN_TAO || ''),
    thoiGianCapNhat: String(r.THOI_GIAN_CAP_NHAT || '')
  };
}

function mapAnalysisRow_(r) {
  return {
    maPhanTich: String(r.MA_PHAN_TICH || ''),
    maHoSo: String(r.MA_HO_SO || ''),
    noiDungTrichXuat: safeJsonParse_(r.NOI_DUNG_TRICH_XUAT_JSON, null),
    doiTuongThucHien: String(r.DOI_TUONG_THUC_HIEN || ''),
    nhiemVuJson: safeJsonParse_(r.NHIEM_VU_JSON, []),
    yeuCauBaoCaoJson: safeJsonParse_(r.YEU_CAU_BAO_CAO_JSON, null),
    coYeuCauBaoCao: String(r.CO_YEU_CAU_BAO_CAO || '').toUpperCase() === 'TRUE' || r.CO_YEU_CAU_BAO_CAO === true,
    thoiHanThucHien: formatSheetDateOnly_(r.THOI_HAN_THUC_HIEN),
    hanBaoCao: formatSheetDateOnly_(r.HAN_BAO_CAO),
    coQuanNhanBaoCao: String(r.CO_QUAN_NHAN_BAO_CAO || ''),
    hinhThucGui: String(r.HINH_THUC_GUI || ''),
    hoSoKemTheo: String(r.HO_SO_KEM_THEO || ''),
    mucDoKhan: String(r.MUC_DO_KHAN || 'BINH_THUONG'),
    doanTrichNguon: String(r.DOAN_TRICH_NGUON || ''),
    mucDoTinCay: String(r.MUC_DO_TIN_CAY || 'TRUNG_BINH'),
    canKiemTra: String(r.CAN_KIEM_TRA || '').toUpperCase() === 'TRUE' || r.CAN_KIEM_TRA === true,
    trangThaiXacNhan: String(r.TRANG_THAI_XAC_NHAN || 'CHO_XAC_NHAN'),
    nguoiXacNhan: String(r.NGUOI_XAC_NHAN || ''),
    thoiGianXacNhan: String(r.THOI_GIAN_XAC_NHAN || '')
  };
}

function mapIncomingTaskRow_(r) {
  return {
    maNhiemVu: String(r.MA_NHIEM_VU || ''),
    maHoSo: String(r.MA_HO_SO || ''),
    tenCongVan: String(r.TEN_CONG_VAN || ''),
    tenNhiemVu: String(r.TEN_NHIEM_VU || ''),
    noiDungYeuCau: String(r.NOI_DUNG_YEU_CAU || ''),
    doiTuongThucHien: String(r.DOI_TUONG_THUC_HIEN || ''),
    nguoiPhuTrach: String(r.NGUOI_PHU_TRACH || ''),
    boPhanPhoiHop: String(r.BO_PHAN_PHOI_HOP || ''),
    capNhanBaoCao: String(r.CAP_NHAN_BAO_CAO || ''),
    ngayGiao: formatSheetDateOnly_(r.NGAY_GIAO),
    hanHoanThanh: formatSheetDateOnly_(r.HAN_HOAN_THANH),
    hanBaoCao: formatSheetDateOnly_(r.HAN_BAO_CAO),
    coYeuCauBaoCao: String(r.CO_YEU_CAU_BAO_CAO || '').toUpperCase() === 'TRUE' || r.CO_YEU_CAU_BAO_CAO === true,
    trangThai: String(r.TRANG_THAI || 'Chưa thực hiện'),
    fileBaoCao: safeJsonParse_(r.FILE_BAO_CAO_JSON, []),
    nguonTrichDan: String(r.NGUON_TRICH_DAN || ''),
    ghiChu: String(r.GHI_CHU || ''),
    thoiGianCapNhat: String(r.THOI_GIAN_CAP_NHAT || '')
  };
}

function mapArchiveFileRow_(r) {
  return {
    maFile: String(r.MA_FILE || ''),
    maHoSo: String(r.MA_HO_SO || ''),
    maNhiemVu: String(r.MA_NHIEM_VU || ''),
    tenFile: String(r.TEN_FILE || ''),
    loaiFile: String(r.LOAI_FILE || 'CONG_VAN_GOC'),
    driveFileId: String(r.DRIVE_FILE_ID || ''),
    urlDrive: String(r.URL_DRIVE || ''),
    ngayTaiLen: String(r.NGAY_TAI_LEN || ''),
    nguoiTaiLen: String(r.NGUOI_TAI_LEN || ''),
    moTa: String(r.MO_TA || ''),
    thuMucDrive: String(r.THU_MUC_DRIVE || '')
  };
}

function mapReminderRow_(r) {
  return {
    maNhacHan: String(r.MA_NHAC_HAN || ''),
    maNhiemVu: String(r.MA_NHIEM_VU || ''),
    maHoSo: String(r.MA_HO_SO || ''),
    hanBaoCao: formatSheetDateOnly_(r.HAN_BAO_CAO),
    mocNhac: String(r.MOC_NHAC || ''),
    thoiGianNhac: String(r.THOI_GIAN_NHAC || ''),
    trangThaiNhac: String(r.TRANG_THAI_NHAC || ''),
    lichSuGuiNhac: String(r.LICH_SU_GUI_NHAC || ''),
    capNhatLuc: String(r.CAP_NHAT_LUC || '')
  };
}

function getDefaultIncomingConfig_() {
  var p = getVnTodayParts_();
  var defSchoolYear = p.month >= 8 ? (p.year + '-' + (p.year + 1)) : ((p.year - 1) + '-' + p.year);
  return {
    reminderDays: [7, 3, 1],
    defaultSchoolYear: defSchoolYear,
    autoAiAnalyzeOnUpload: true,
    defaultReceiver: 'Văn thư Trường TH&THCS Ba Vì',
    updatedAt: '',
    updatedBy: ''
  };
}

function readIncomingConfig_(ss) {
  var def = getDefaultIncomingConfig_();
  var cfgSheet = ss.getSheetByName('CAU_HINH');
  if (!cfgSheet) return def;
  var rows = readSheetObjects_(cfgSheet, ['key', 'value', 'updatedAt', 'updatedBy']);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].key || '') === 'INCOMING_CONFIG') {
      var parsed = safeJsonParse_(rows[i].value, null);
      if (parsed && typeof parsed === 'object') {
        var days = Array.isArray(parsed.reminderDays)
          ? parsed.reminderDays.map(function(n) { return parseInt(n, 10); }).filter(function(n) { return !isNaN(n) && n >= 0 && n <= 90; })
          : def.reminderDays;
        return {
          reminderDays: days.length > 0 ? days : def.reminderDays,
          defaultSchoolYear: normalizeText_(parsed.defaultSchoolYear) || def.defaultSchoolYear,
          autoAiAnalyzeOnUpload: parsed.autoAiAnalyzeOnUpload !== false,
          defaultReceiver: normalizeText_(parsed.defaultReceiver) || def.defaultReceiver,
          updatedAt: String(rows[i].updatedAt || ''),
          updatedBy: String(rows[i].updatedBy || '')
        };
      }
    }
  }
  return def;
}

function handleGetIncomingConfig_() {
  var ss = getSpreadsheetOrThrow_();
  return { ok: true, config: readIncomingConfig_(ss) };
}

function handleSaveIncomingConfig_(data, actor) {
  var ss = getSpreadsheetOrThrow_();
  var cur = readIncomingConfig_(ss);
  var rawDays = Array.isArray(data && data.reminderDays) ? data.reminderDays : cur.reminderDays;
  var days = rawDays.map(function(n) { return parseInt(n, 10); }).filter(function(n) { return !isNaN(n) && n >= 0 && n <= 90; });
  days.sort(function(a, b) { return b - a; });
  var nextCfg = {
    reminderDays: days.length > 0 ? days : [7, 3, 1],
    defaultSchoolYear: normalizeText_(data && data.defaultSchoolYear) || cur.defaultSchoolYear,
    autoAiAnalyzeOnUpload: data && data.autoAiAnalyzeOnUpload !== undefined ? Boolean(data.autoAiAnalyzeOnUpload) : cur.autoAiAnalyzeOnUpload,
    defaultReceiver: normalizeText_(data && data.defaultReceiver) || cur.defaultReceiver
  };
  var now = nowIso_();
  saveConfigMap_(ss, { INCOMING_CONFIG: JSON.stringify(nextCfg) }, actor && actor.email ? actor.email : 'admin');
  appendLogInternal_(ss, actor, 'CAP_NHAT_CAU_HINH_CVD', 'CAU_HINH', 'INCOMING_CONFIG', 'Cập nhật cấu hình phân hệ công văn đến', cur, nextCfg);
  nextCfg.updatedAt = now;
  nextCfg.updatedBy = actor && actor.email ? actor.email : 'admin';
  return { ok: true, config: nextCfg };
}

function upsertAnalysisRecord_(ss, maHoSo, aiAnalysis, status, actorEmail) {
  var sh = ss.getSheetByName('PHAN_TICH_CONG_VAN');
  var rows = readSheetObjects_(sh, SHEET_HEADERS.PHAN_TICH_CONG_VAN);
  var now = nowIso_();
  var doiTuongList = [];
  if (aiAnalysis && Array.isArray(aiAnalysis.doiTuongThucHien)) {
    for (var i = 0; i < aiAnalysis.doiTuongThucHien.length; i++) {
      var dt = aiAnalysis.doiTuongThucHien[i];
      doiTuongList.push(typeof dt === 'string' ? dt : String(dt.tenDoiTuong || ''));
    }
  }
  var quotesText = '';
  if (aiAnalysis && Array.isArray(aiAnalysis.doanTrichCanCu)) {
    quotesText = aiAnalysis.doanTrichCanCu.map(function(q) {
      return '[' + (q.truongThongTin || '') + '] ' + (q.doanVanBanGoc || '');
    }).join(' | ');
  }
  var baoCao = (aiAnalysis && aiAnalysis.baoCaoPhaiNop) ? aiAnalysis.baoCaoPhaiNop : {};
  var tasksArr = (aiAnalysis && Array.isArray(aiAnalysis.nhiemVuTruong)) ? aiAnalysis.nhiemVuTruong : [];
  var firstDue = tasksArr.length > 0 ? String(tasksArr[0].thoiHanThucHien || '') : '';
  var hanBc = String(baoCao.hanCuoi || (tasksArr.length > 0 ? (tasksArr[0].hanCuoiBaoCao || '') : '') || '');
  var coBc = Boolean((aiAnalysis && aiAnalysis.coYeuCauBaoCao) || baoCao.coYeuCau);

  var existingIdx = -1;
  var maPt = '';
  for (var j = 0; j < rows.length; j++) {
    if (String(rows[j].MA_HO_SO) === maHoSo) {
      existingIdx = rows[j]._rowIndex;
      maPt = String(rows[j].MA_PHAN_TICH || '');
      break;
    }
  }
  if (!maPt) maPt = 'PT-' + Utilities.getUuid().slice(0, 8).toUpperCase();

  var rowVals = [
    maPt,
    maHoSo,
    JSON.stringify(aiAnalysis || {}),
    doiTuongList.filter(Boolean).join('; '),
    JSON.stringify(tasksArr),
    JSON.stringify(baoCao),
    coBc ? 'TRUE' : 'FALSE',
    firstDue,
    hanBc,
    String(baoCao.capNhanBaoCao || ''),
    String(baoCao.hinhThucGui || ''),
    String(baoCao.hoSoKemTheo || ''),
    String((aiAnalysis && aiAnalysis.mucDoKhan) || 'BINH_THUONG'),
    quotesText,
    String((aiAnalysis && aiAnalysis.mucDoTinCay) || 'TRUNG_BINH'),
    (aiAnalysis && aiAnalysis.canKiemTra) ? 'TRUE' : 'FALSE',
    status || 'CHO_XAC_NHAN',
    status === 'DA_XAC_NHAN' ? (actorEmail || '') : '',
    status === 'DA_XAC_NHAN' ? now : ''
  ];

  if (existingIdx > 0) {
    sh.getRange(existingIdx, 1, 1, rowVals.length).setValues([rowVals]);
  } else {
    sh.appendRow(rowVals);
  }
  return maPt;
}

function handleUploadIncomingDocument_(data, actor) {
  if (!data || !data.base64 || !data.fileName) {
    return { ok: false, error: 'Thiếu dữ liệu file tải lên.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var today = getVnTodayParts_();
    var now = nowIso_();
    var ai = data.aiAnalysis || null;

    var ngayNhanStr = normalizeText_(data.ngayNhan) || (ai && normalizeText_(ai.ngayNhan)) || today.vn;
    var ngayNhanIso = formatSheetInputDate_(ngayNhanStr) || today.iso;
    var schoolYear = normalizeText_(data.schoolYear) || deriveSchoolYearFromDate_(ngayNhanIso);

    var soCvRaw = (ai && normalizeText_(ai.soCv) && ai.soCv !== 'Chưa xác định trong công văn') ? normalizeText_(ai.soCv) : '';
    var kyHieuRaw = (ai && normalizeText_(ai.kyHieuCv)) ? normalizeText_(ai.kyHieuCv) : '';
    var trichYeuRaw = (ai && normalizeText_(ai.trichYeu)) ? normalizeText_(ai.trichYeu) : String(data.fileName).replace(/\.[^.]+$/, '');

    var origName = String(data.fileName);
    var extMatch = origName.match(/(\.[a-zA-Z0-9]{1,8})$/);
    var ext = extMatch ? extMatch[1].toLowerCase() : '';
    var dateForName = formatSheetInputDate_(ai && ai.ngayBanHanh) || ngayNhanIso;
    var codeSlug = slugifyAscii_((soCvRaw || '') + (kyHieuRaw ? ('-' + kyHieuRaw) : '')).slice(0, 32);
    var titleSlug = slugifyAscii_(trichYeuRaw).slice(0, 48);
    var desiredFileName = dateForName + '_' + (codeSlug || 'CV-DEN') + '_' + titleSlug + ext;

    var folderInfo = ensureIncomingDriveFolder_(schoolYear, ngayNhanIso, 'CONG_VAN_GOC');
    var uploaded = saveUniqueFileToDriveFolder_(folderInfo.targetFolder, desiredFileName, data.mimeType, data.base64);

    var maHoSo = 'CVD-' + today.year + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    var docRow = [
      maHoSo,
      0, // STT cấp khi XÁC NHẬN VÀ GHI SỔ
      soCvRaw,
      kyHieuRaw,
      formatSheetDateOnly_(ai && ai.ngayBanHanh) || '',
      (ai && normalizeText_(ai.coQuanBanHanh) && ai.coQuanBanHanh !== 'Chưa xác định trong công văn') ? normalizeText_(ai.coQuanBanHanh) : '',
      trichYeuRaw,
      formatSheetDateOnly_(ngayNhanIso),
      normalizeText_(data.nguoiNhan) || (ai && normalizeText_(ai.nguoiTiepNhan)) || readIncomingConfig_(ss).defaultReceiver,
      '',
      (ai && normalizeText_(ai.noiDungLuuY)) || '',
      'CHO_XAC_NHAN',
      uploaded.driveFileId,
      uploaded.urlDrive,
      schoolYear,
      actor && actor.email ? actor.email : 'system',
      now,
      now,
      uploaded.fileName,
      'TAI_FILE_AI'
    ];
    ss.getSheetByName('CONG_VAN_DEN').appendRow(docRow);

    var maFile = 'FL-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    ss.getSheetByName('FILE_LUU_TRU').appendRow([
      maFile,
      maHoSo,
      '',
      uploaded.fileName,
      'CONG_VAN_GOC',
      uploaded.driveFileId,
      uploaded.urlDrive,
      now,
      actor && actor.email ? actor.email : 'system',
      'File công văn đến gốc (' + origName + ')',
      folderInfo.pathLabel
    ]);

    if (ai) {
      upsertAnalysisRecord_(ss, maHoSo, ai, 'CHO_XAC_NHAN', actor && actor.email ? actor.email : '');
    }

    appendLogInternal_(
      ss,
      actor,
      'TAI_CONG_VAN_DEN',
      'CONG_VAN_DEN',
      maHoSo,
      'Tải công văn đến "' + uploaded.fileName + '" lên Google Drive (trạng thái CHỜ XÁC NHẬN)',
      null,
      { maHoSo: maHoSo, driveFileId: uploaded.driveFileId, namHoc: schoolYear }
    );
    SpreadsheetApp.flush();

    return {
      ok: true,
      doc: {
        maHoSo: maHoSo,
        stt: 0,
        soCv: docRow[2],
        kyHieuCv: docRow[3],
        ngayBanHanh: docRow[4],
        coQuanBanHanh: docRow[5],
        noiDung: docRow[6],
        ngayNhan: docRow[7],
        nguoiNhan: docRow[8],
        nguoiTrienKhai: docRow[9],
        ghiChu: docRow[10],
        trangThai: 'CHO_XAC_NHAN',
        driveFileId: uploaded.driveFileId,
        urlFileGoc: uploaded.urlDrive,
        tenFileGoc: uploaded.fileName,
        phuongThucNhap: 'TAI_FILE_AI',
        namHoc: schoolYear,
        nguoiTaiLen: docRow[15],
        thoiGianTao: now,
        thoiGianCapNhat: now
      },
      fileRecord: {
        maFile: maFile,
        maHoSo: maHoSo,
        maNhiemVu: '',
        tenFile: uploaded.fileName,
        loaiFile: 'CONG_VAN_GOC',
        driveFileId: uploaded.driveFileId,
        urlDrive: uploaded.urlDrive,
        ngayTaiLen: now,
        nguoiTaiLen: docRow[15],
        moTa: 'File công văn đến gốc',
        thuMucDrive: folderInfo.pathLabel
      },
      driveFolderUrl: folderInfo.targetFolderUrl
    };
  } finally {
    lock.releaseLock();
  }
}

function handleSaveIncomingAnalysis_(data, actor) {
  var maHoSo = normalizeText_(data && data.maHoSo);
  if (!maHoSo || !data.aiAnalysis) return { ok: false, error: 'Thiếu mã hồ sơ hoặc dữ liệu phân tích.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var maPt = upsertAnalysisRecord_(ss, maHoSo, data.aiAnalysis, 'CHO_XAC_NHAN', actor && actor.email ? actor.email : '');
    SpreadsheetApp.flush();
    return { ok: true, maPhanTich: maPt };
  } finally {
    lock.releaseLock();
  }
}

function createRemindersForTask_(ss, taskId, maHoSo, hanBaoCao, reminderDays, now) {
  var deadlineStr = formatSheetDateOnly_(hanBaoCao);
  if (!deadlineStr) return;
  var nhacSheet = ss.getSheetByName('NHAC_HAN');
  var existing = readSheetObjects_(nhacSheet, SHEET_HEADERS.NHAC_HAN);
  for (var e = existing.length - 1; e >= 0; e--) {
    if (String(existing[e].MA_NHIEM_VU) === taskId) {
      nhacSheet.deleteRow(existing[e]._rowIndex);
    }
  }
  var days = Array.isArray(reminderDays) && reminderDays.length > 0 ? reminderDays : [7, 3, 1];
  var rowsToAdd = [];
  for (var i = 0; i < days.length; i++) {
    var d = parseInt(days[i], 10);
    if (isNaN(d)) continue;
    rowsToAdd.push([
      'NH-' + Utilities.getUuid().slice(0, 8).toUpperCase(),
      taskId,
      maHoSo,
      deadlineStr,
      d === 0 ? 'HOM_NAY' : ('TRUOC_' + d + '_NGAY'),
      '',
      'CHO_NHAC',
      'Khởi tạo lịch nhắc tự động trước ' + d + ' ngày',
      now
    ]);
  }
  rowsToAdd.push([
    'NH-' + Utilities.getUuid().slice(0, 8).toUpperCase(),
    taskId,
    maHoSo,
    deadlineStr,
    'HOM_NAY',
    '',
    'CHO_NHAC',
    'Khởi tạo lịch nhắc đúng ngày đến hạn',
    now
  ]);
  if (rowsToAdd.length > 0) {
    nhacSheet.getRange(nhacSheet.getLastRow() + 1, 1, rowsToAdd.length, SHEET_HEADERS.NHAC_HAN.length).setValues(rowsToAdd);
  }
}

function findDuplicateIncomingDoc_(cvdRows, excludeMaHoSo, soCv, kyHieuCv, ngayBanHanh, coQuanBanHanh) {
  var normSo = (normalizeText_(soCv) + ' ' + normalizeText_(kyHieuCv)).toLowerCase().trim();
  if (!normalizeText_(soCv)) return null;
  var normAgency = normalizeText_(coQuanBanHanh).toLowerCase().trim();
  var normDate = formatSheetDateOnly_(ngayBanHanh);

  for (var d = 0; d < cvdRows.length; d++) {
    var row = cvdRows[d];
    if (excludeMaHoSo && String(row.MA_HO_SO) === excludeMaHoSo) continue;
    if (String(row.TRANG_THAI) !== 'DA_GHI_SO') continue;
    var rowSo = (String(row.SO_CV || '') + ' ' + String(row.KY_HIEU_CV || '')).toLowerCase().trim();
    var rowOnlySo = String(row.SO_CV || '').toLowerCase().trim();
    var sameNumber = (rowSo === normSo) || (!normalizeText_(kyHieuCv) && rowOnlySo === normalizeText_(soCv).toLowerCase());
    if (!sameNumber) continue;

    var rowAgency = String(row.CO_QUAN_BAN_HANH || '').toLowerCase().trim();
    var rowDate = formatSheetDateOnly_(row.NGAY_BAN_HANH);
    var agencyMatch = !normAgency || !rowAgency || rowAgency === normAgency;
    var dateMatch = !normDate || !rowDate || rowDate === normDate;
    if (agencyMatch && dateMatch) {
      return mapIncomingDocRow_(row);
    }
  }
  return null;
}

function appendIncomingTasksInternal_(ss, maHoSo, soCv, noiDung, coQuanBanHanh, ngayNhan, nguoiTrienKhai, inputTasks, now) {
  var nvSheet = ss.getSheetByName('NHIEM_VU_BAO_CAO');
  var createdTasks = [];
  var incomingCfg = readIncomingConfig_(ss);
  if (!Array.isArray(inputTasks) || inputTasks.length === 0) return createdTasks;

  for (var t = 0; t < inputTasks.length; t++) {
    var tk = inputTasks[t];
    var tenNv = normalizeText_(tk.tenNhiemVu);
    if (!tenNv) continue;
    var maNv = 'NV-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    var coBc = Boolean(tk.coYeuCauBaoCao);
    var hanHoanThanh = formatSheetDateOnly_(tk.hanHoanThanh);
    var hanBaoCao = coBc ? formatSheetDateOnly_(tk.hanBaoCao) : '';
    var rowNv = [
      maNv,
      maHoSo,
      (soCv ? ('Số ' + soCv + ': ') : '') + noiDung.slice(0, 120),
      tenNv,
      normalizeText_(tk.noiDungYeuCau),
      normalizeText_(tk.doiTuongThucHien) || nguoiTrienKhai,
      normalizeText_(tk.nguoiPhuTrach) || nguoiTrienKhai,
      normalizeText_(tk.boPhanPhoiHop),
      coBc ? normalizeText_(tk.capNhanBaoCao || coQuanBanHanh) : '',
      ngayNhan,
      hanHoanThanh,
      hanBaoCao,
      coBc ? 'TRUE' : 'FALSE',
      normalizeText_(tk.trangThai) || 'Chưa thực hiện',
      '[]',
      normalizeText_(tk.nguonTrichDan),
      normalizeText_(tk.ghiChu) || (coBc ? '' : 'Không có yêu cầu báo cáo trong văn bản'),
      now
    ];
    nvSheet.appendRow(rowNv);
    if (coBc && hanBaoCao) {
      createRemindersForTask_(ss, maNv, maHoSo, hanBaoCao, incomingCfg.reminderDays, now);
    } else if (hanHoanThanh) {
      createRemindersForTask_(ss, maNv, maHoSo, hanHoanThanh, incomingCfg.reminderDays, now);
    }
    createdTasks.push(mapIncomingTaskRow_({
      MA_NHIEM_VU: maNv,
      MA_HO_SO: maHoSo,
      TEN_CONG_VAN: rowNv[2],
      TEN_NHIEM_VU: tenNv,
      NOI_DUNG_YEU_CAU: rowNv[4],
      DOI_TUONG_THUC_HIEN: rowNv[5],
      NGUOI_PHU_TRACH: rowNv[6],
      BO_PHAN_PHOI_HOP: rowNv[7],
      CAP_NHAN_BAO_CAO: rowNv[8],
      NGAY_GIAO: ngayNhan,
      HAN_HOAN_THANH: hanHoanThanh,
      HAN_BAO_CAO: hanBaoCao,
      CO_YEU_CAU_BAO_CAO: coBc,
      TRANG_THAI: rowNv[13],
      FILE_BAO_CAO_JSON: '[]',
      NGUON_TRICH_DAN: rowNv[15],
      GHI_CHU: rowNv[16],
      THOI_GIAN_CAP_NHAT: now
    }));
  }
  return createdTasks;
}

function handleConfirmIncomingDocument_(data, actor) {
  var maHoSo = normalizeText_(data && data.maHoSo);
  if (!maHoSo) return { ok: false, error: 'Thiếu mã hồ sơ công văn đến.' };

  var reqKey = normalizeText_(data && data.clientRequestId);
  if (reqKey) {
    var cache = CacheService.getScriptCache();
    var cached = cache.get('CONFIRM_CVD_' + reqKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheetOrThrow_();
    SpreadsheetApp.flush();
    var cvdSheet = ss.getSheetByName('CONG_VAN_DEN');
    var cvdRows = readSheetObjects_(cvdSheet, SHEET_HEADERS.CONG_VAN_DEN);

    var target = null;
    for (var i = 0; i < cvdRows.length; i++) {
      if (String(cvdRows[i].MA_HO_SO) === maHoSo) {
        target = cvdRows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy hồ sơ công văn đến: ' + maHoSo };
    if (String(target.TRANG_THAI) === 'DA_HUY') {
      return { ok: false, error: 'Hồ sơ công văn đến đã bị hủy.' };
    }

    var soCv = normalizeText_(data.soCv);
    var kyHieuCv = normalizeText_(data.kyHieuCv);
    var ngayBanHanh = formatSheetDateOnly_(data.ngayBanHanh);
    var coQuanBanHanh = normalizeText_(data.coQuanBanHanh);
    var noiDung = normalizeText_(data.noiDung);
    var ngayNhan = formatSheetDateOnly_(data.ngayNhan) || getVnTodayParts_().vn;
    var nguoiNhan = normalizeText_(data.nguoiNhan);
    var nguoiTrienKhai = normalizeText_(data.nguoiTrienKhai);
    var ghiChu = normalizeText_(data.ghiChu);
    var namHoc = normalizeText_(data.namHoc) || String(target.NAM_HOC || '') || deriveSchoolYearFromDate_(ngayNhan);

    if (!noiDung) return { ok: false, error: 'Nội dung công văn không được để trống.' };

    if (!data.allowDuplicateOverride) {
      var dup = findDuplicateIncomingDoc_(cvdRows, maHoSo, soCv, kyHieuCv, ngayBanHanh, coQuanBanHanh);
      if (dup) {
        return {
          ok: false,
          duplicateWarning: true,
          duplicateDoc: dup,
          error: 'Phát hiện công văn có khả năng trùng số "' + (soCv + (kyHieuCv ? (' ' + kyHieuCv) : '')) + '" từ cơ quan "' + (dup.coQuanBanHanh || coQuanBanHanh) + '" (STT ' + dup.stt + '). Vui lòng kiểm tra trước khi xác nhận.'
        };
      }
    }

    var nextStt = Number(target.STT || 0);
    if (String(target.TRANG_THAI) !== 'DA_GHI_SO' || nextStt <= 0) {
      var maxStt = 0;
      for (var s = 0; s < cvdRows.length; s++) {
        if (normalizeText_(cvdRows[s].NAM_HOC) === namHoc) {
          var sttVal = Number(cvdRows[s].STT || 0);
          if (sttVal > maxStt) maxStt = sttVal;
        }
      }
      nextStt = maxStt + 1;
    }

    var now = nowIso_();
    var tenFileGoc = String(target.TEN_FILE_GOC || '');
    var phuongThucNhap = String(target.PHUONG_THUC_NHAP || ((target.DRIVE_FILE_ID || target.URL_FILE_GOC) ? 'TAI_FILE_AI' : 'NHAP_TRUC_TIEP'));
    var updatedRow = [
      maHoSo,
      nextStt,
      soCv,
      kyHieuCv,
      ngayBanHanh,
      coQuanBanHanh,
      noiDung,
      ngayNhan,
      nguoiNhan,
      nguoiTrienKhai,
      ghiChu,
      'DA_GHI_SO',
      String(target.DRIVE_FILE_ID || ''),
      String(target.URL_FILE_GOC || ''),
      namHoc,
      String(target.NGUOI_TAI_LEN || ''),
      String(target.THOI_GIAN_TAO || now),
      now,
      tenFileGoc,
      phuongThucNhap
    ];
    cvdSheet.getRange(target._rowIndex, 1, 1, updatedRow.length).setValues([updatedRow]);

    if (data.aiAnalysis) {
      upsertAnalysisRecord_(ss, maHoSo, data.aiAnalysis, 'DA_XAC_NHAN', actor && actor.email ? actor.email : '');
    }

    var nvSheet = ss.getSheetByName('NHIEM_VU_BAO_CAO');
    var existingTasks = readSheetObjects_(nvSheet, SHEET_HEADERS.NHIEM_VU_BAO_CAO);
    var alreadyHasTasks = false;
    for (var et = 0; et < existingTasks.length; et++) {
      if (String(existingTasks[et].MA_HO_SO) === maHoSo) {
        alreadyHasTasks = true;
        break;
      }
    }

    var createdTasks = [];
    if (!alreadyHasTasks) {
      createdTasks = appendIncomingTasksInternal_(
        ss, maHoSo, soCv, noiDung, coQuanBanHanh, ngayNhan, nguoiTrienKhai, data.tasks, now
      );
    }

    appendLogInternal_(
      ss,
      actor,
      'XAC_NHAN_GHI_SO_CVD',
      'CONG_VAN_DEN',
      maHoSo,
      'Xác nhận ghi sổ công văn đến STT ' + nextStt + ' (Số ' + soCv + ', năm học ' + namHoc + '), tạo ' + createdTasks.length + ' nhiệm vụ',
      null,
      { maHoSo: maHoSo, stt: nextStt, taskCount: createdTasks.length }
    );
    SpreadsheetApp.flush();

    var finalResult = {
      ok: true,
      doc: mapIncomingDocRow_({
        MA_HO_SO: maHoSo,
        STT: nextStt,
        SO_CV: soCv,
        KY_HIEU_CV: kyHieuCv,
        NGAY_BAN_HANH: ngayBanHanh,
        CO_QUAN_BAN_HANH: coQuanBanHanh,
        NOI_DUNG: noiDung,
        NGAY_NHAN: ngayNhan,
        NGUOI_NHAN: nguoiNhan,
        NGUOI_TRIEN_KHAI: nguoiTrienKhai,
        GHI_CHU: ghiChu,
        TRANG_THAI: 'DA_GHI_SO',
        DRIVE_FILE_ID: String(target.DRIVE_FILE_ID || ''),
        URL_FILE_GOC: String(target.URL_FILE_GOC || ''),
        TEN_FILE_GOC: tenFileGoc,
        PHUONG_THUC_NHAP: phuongThucNhap,
        NAM_HOC: namHoc,
        NGUOI_TAI_LEN: String(target.NGUOI_TAI_LEN || ''),
        THOI_GIAN_TAO: String(target.THOI_GIAN_TAO || now),
        THOI_GIAN_CAP_NHAT: now
      }),
      tasks: createdTasks
    };
    if (reqKey) {
      CacheService.getScriptCache().put('CONFIRM_CVD_' + reqKey, JSON.stringify(finalResult), 300);
    }
    return finalResult;
  } finally {
    lock.releaseLock();
  }
}

function handleCreateIncomingDocumentDirect_(data, actor) {
  var reqKey = normalizeText_(data && data.clientRequestId);
  if (reqKey) {
    var cache = CacheService.getScriptCache();
    var cached = cache.get('DIRECT_CVD_' + reqKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  var soCv = normalizeText_(data && (data.soCv !== undefined && data.soCv !== null ? data.soCv : data.soCongVan));
  var kyHieuCv = normalizeText_(data && (data.kyHieuCv !== undefined && data.kyHieuCv !== null ? data.kyHieuCv : data.kyHieuCongVan));
  var ngayBanHanh = formatSheetDateOnly_(data && data.ngayBanHanh);
  var coQuanBanHanh = normalizeText_(data && data.coQuanBanHanh);
  var noiDung = normalizeText_(data && (data.noiDung !== undefined && data.noiDung !== null ? data.noiDung : data.noiDungCongVan));
  var ngayNhan = formatSheetDateOnly_(data && data.ngayNhan) || getVnTodayParts_().vn;
  var nguoiNhan = normalizeText_(data && data.nguoiNhan);
  var nguoiTrienKhai = normalizeText_(data && data.nguoiTrienKhai);
  var ghiChu = normalizeText_(data && data.ghiChu);
  var namHoc = normalizeText_(data && data.namHoc) || deriveSchoolYearFromDate_(formatSheetInputDate_(ngayNhan) || getVnTodayParts_().iso);

  if (!coQuanBanHanh) return { ok: false, error: 'Vui lòng nhập Cơ quan ban hành công văn.' };
  if (!noiDung) return { ok: false, error: 'Nội dung công văn không được để trống.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureExtendedSheets_(ss);
    SpreadsheetApp.flush();
    var cvdSheet = ss.getSheetByName('CONG_VAN_DEN');
    if (!cvdSheet) {
      return { ok: false, error: 'Không tìm thấy hoặc không thể khởi tạo sheet CONG_VAN_DEN.' };
    }
    var cvdRows = readSheetObjects_(cvdSheet, SHEET_HEADERS.CONG_VAN_DEN);

    if (!data.allowDuplicateOverride) {
      var dup = findDuplicateIncomingDoc_(cvdRows, '', soCv, kyHieuCv, ngayBanHanh, coQuanBanHanh);
      if (dup) {
        return {
          ok: false,
          duplicateWarning: true,
          duplicateDoc: dup,
          error: 'Phát hiện công văn có khả năng trùng số "' + (soCv + (kyHieuCv ? (' ' + kyHieuCv) : '')) + '" ngày "' + (ngayBanHanh || dup.ngayBanHanh || '—') + '" từ "' + (dup.coQuanBanHanh || coQuanBanHanh) + '" (STT ' + dup.stt + ').'
        };
      }
    }

    var existingIds = {};
    var maxStt = 0;
    for (var s = 0; s < cvdRows.length; s++) {
      existingIds[String(cvdRows[s].MA_HO_SO || '')] = true;
      if (normalizeText_(cvdRows[s].NAM_HOC) === namHoc) {
        var sttVal = Number(cvdRows[s].STT || 0);
        if (sttVal > maxStt) maxStt = sttVal;
      }
    }
    var nextStt = maxStt + 1;
    var today = getVnTodayParts_();
    var now = nowIso_();
    var maHoSo = 'CVD-' + today.year + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    while (existingIds[maHoSo]) {
      maHoSo = 'CVD-' + today.year + '-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    }
    var nguoiNhap = (actor && (actor.email || actor.name)) ? String(actor.email || actor.name) : 'system';

    var rowVals = [
      String(maHoSo),
      Number(nextStt),
      String(soCv),
      String(kyHieuCv),
      String(ngayBanHanh),
      String(coQuanBanHanh),
      String(noiDung),
      String(ngayNhan),
      String(nguoiNhan),
      String(nguoiTrienKhai),
      String(ghiChu),
      'DA_GHI_SO',
      '', // DRIVE_FILE_ID (được phép để trống khi nhập trực tiếp)
      '', // URL_FILE_GOC
      String(namHoc),
      String(nguoiNhap),
      String(now),
      String(now),
      '', // TEN_FILE_GOC
      'NHAP_TRUC_TIEP'
    ];
    cvdSheet.appendRow(rowVals);
    SpreadsheetApp.flush();

    var writtenLastRow = cvdSheet.getLastRow();
    if (writtenLastRow < 2) {
      return { ok: false, error: 'Không xác nhận được dòng dữ liệu vừa ghi vào sheet CONG_VAN_DEN.' };
    }
    var verifyPair = cvdSheet.getRange(writtenLastRow, 1, 1, 2).getValues()[0];
    if (String(verifyPair[0] || '') !== maHoSo || Number(verifyPair[1] || 0) !== nextStt) {
      var verifyRows = readSheetObjects_(cvdSheet, SHEET_HEADERS.CONG_VAN_DEN);
      var foundWritten = false;
      for (var vr = verifyRows.length - 1; vr >= 0; vr--) {
        if (String(verifyRows[vr].MA_HO_SO) === maHoSo && Number(verifyRows[vr].STT || 0) === nextStt) {
          foundWritten = true;
          break;
        }
      }
      if (!foundWritten) {
        return { ok: false, error: 'Ghi dữ liệu vào sheet CONG_VAN_DEN không được xác nhận. Vui lòng thử lại.' };
      }
    }

    var createdTasks = appendIncomingTasksInternal_(
      ss, maHoSo, soCv, noiDung, coQuanBanHanh, ngayNhan, nguoiTrienKhai, data.tasks, now
    );

    appendLogInternal_(
      ss,
      actor,
      'NHAP_TRUC_TIEP_CVD',
      'CONG_VAN_DEN',
      maHoSo,
      'Nhập trực tiếp & ghi sổ công văn đến STT ' + nextStt + ' (Số ' + (soCv || 'Không số') + ', năm học ' + namHoc + '), tạo ' + createdTasks.length + ' nhiệm vụ',
      null,
      { maHoSo: maHoSo, stt: nextStt, phuongThucNhap: 'NHAP_TRUC_TIEP', taskCount: createdTasks.length }
    );
    SpreadsheetApp.flush();

    var finalResult = {
      ok: true,
      doc: mapIncomingDocRow_({
        MA_HO_SO: maHoSo,
        STT: nextStt,
        SO_CV: soCv,
        KY_HIEU_CV: kyHieuCv,
        NGAY_BAN_HANH: ngayBanHanh,
        CO_QUAN_BAN_HANH: coQuanBanHanh,
        NOI_DUNG: noiDung,
        NGAY_NHAN: ngayNhan,
        NGUOI_NHAN: nguoiNhan,
        NGUOI_TRIEN_KHAI: nguoiTrienKhai,
        GHI_CHU: ghiChu,
        TRANG_THAI: 'DA_GHI_SO',
        DRIVE_FILE_ID: '',
        URL_FILE_GOC: '',
        TEN_FILE_GOC: '',
        PHUONG_THUC_NHAP: 'NHAP_TRUC_TIEP',
        NAM_HOC: namHoc,
        NGUOI_TAI_LEN: nguoiNhap,
        THOI_GIAN_TAO: now,
        THOI_GIAN_CAP_NHAT: now
      }),
      tasks: createdTasks
    };
    if (reqKey) {
      CacheService.getScriptCache().put('DIRECT_CVD_' + reqKey, JSON.stringify(finalResult), 300);
    }
    return finalResult;
  } finally {
    lock.releaseLock();
  }
}

function handleAttachIncomingDocumentFile_(data, actor) {
  var maHoSo = normalizeText_(data && data.maHoSo);
  if (!maHoSo || !data || !data.base64 || !data.fileName) {
    return { ok: false, error: 'Thiếu mã hồ sơ hoặc dữ liệu tệp đính kèm bổ sung.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureExtendedSheets_(ss);
    var cvdSheet = ss.getSheetByName('CONG_VAN_DEN');
    var cvdRows = readSheetObjects_(cvdSheet, SHEET_HEADERS.CONG_VAN_DEN);
    var target = null;
    for (var i = 0; i < cvdRows.length; i++) {
      if (String(cvdRows[i].MA_HO_SO) === maHoSo) {
        target = cvdRows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy hồ sơ công văn đến: ' + maHoSo };
    if (String(target.TRANG_THAI) === 'DA_HUY') {
      return { ok: false, error: 'Không thể bổ sung tệp cho hồ sơ đã hủy.' };
    }

    var loaiFile = normalizeText_(data.loaiFile) || 'CONG_VAN_GOC';
    if (loaiFile !== 'CONG_VAN_GOC' && loaiFile !== 'BAO_CAO' && loaiFile !== 'PHU_LUC') {
      loaiFile = 'CONG_VAN_GOC';
    }
    var today = getVnTodayParts_();
    var now = nowIso_();
    var ngayNhanIso = formatSheetInputDate_(target.NGAY_NHAN) || today.iso;
    var schoolYear = String(target.NAM_HOC || '') || deriveSchoolYearFromDate_(ngayNhanIso);
    var origName = String(data.fileName);
    var extMatch = origName.match(/(\.[a-zA-Z0-9]{1,8})$/);
    var ext = extMatch ? extMatch[1].toLowerCase() : '';
    var codeSlug = slugifyAscii_((target.SO_CV || maHoSo) + (target.KY_HIEU_CV ? ('-' + target.KY_HIEU_CV) : '')).slice(0, 32);
    var titleSlug = slugifyAscii_(origName.replace(/\.[^.]+$/, '')).slice(0, 48);
    var desiredFileName = ngayNhanIso + '_' + (codeSlug || 'CV-DEN') + '_' + titleSlug + ext;

    var folderKind = loaiFile === 'CONG_VAN_GOC' ? 'CONG_VAN_GOC' : 'BAO_CAO';
    var folderInfo = ensureIncomingDriveFolder_(schoolYear, ngayNhanIso, folderKind);
    var uploaded = saveUniqueFileToDriveFolder_(folderInfo.targetFolder, desiredFileName, data.mimeType, data.base64);

    var maFile = 'FL-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    var uploader = actor && actor.email ? actor.email : 'system';
    var moTa = normalizeText_(data.moTa) || ('Bổ sung tệp đính kèm cho hồ sơ ' + maHoSo + ' (' + origName + ')');

    ss.getSheetByName('FILE_LUU_TRU').appendRow([
      maFile,
      maHoSo,
      '',
      uploaded.fileName,
      loaiFile,
      uploaded.driveFileId,
      uploaded.urlDrive,
      now,
      uploader,
      moTa,
      folderInfo.pathLabel
    ]);

    var nextDriveId = String(target.DRIVE_FILE_ID || '');
    var nextUrlGoc = String(target.URL_FILE_GOC || '');
    var nextTenFile = String(target.TEN_FILE_GOC || '');
    var setAsPrimary = loaiFile === 'CONG_VAN_GOC' && (!nextDriveId || data.replacePrimary === true);
    if (setAsPrimary) {
      nextDriveId = uploaded.driveFileId;
      nextUrlGoc = uploaded.urlDrive;
      nextTenFile = uploaded.fileName;
      cvdSheet.getRange(target._rowIndex, 13).setValue(nextDriveId);
      cvdSheet.getRange(target._rowIndex, 14).setValue(nextUrlGoc);
      cvdSheet.getRange(target._rowIndex, 18).setValue(now);
      cvdSheet.getRange(target._rowIndex, 19).setValue(nextTenFile);
    }

    appendLogInternal_(
      ss,
      actor,
      'BO_SUNG_FILE_CVD',
      'CONG_VAN_DEN',
      maHoSo,
      'Bổ sung tệp "' + uploaded.fileName + '" (' + loaiFile + ') vào hồ sơ ' + maHoSo,
      null,
      { maHoSo: maHoSo, maFile: maFile, driveFileId: uploaded.driveFileId }
    );
    SpreadsheetApp.flush();

    var mappedDoc = mapIncomingDocRow_(target);
    mappedDoc.driveFileId = nextDriveId;
    mappedDoc.urlFileGoc = nextUrlGoc;
    mappedDoc.tenFileGoc = nextTenFile;
    mappedDoc.thoiGianCapNhat = setAsPrimary ? now : mappedDoc.thoiGianCapNhat;

    return {
      ok: true,
      doc: mappedDoc,
      fileRecord: {
        maFile: maFile,
        maHoSo: maHoSo,
        maNhiemVu: '',
        tenFile: uploaded.fileName,
        loaiFile: loaiFile,
        driveFileId: uploaded.driveFileId,
        urlDrive: uploaded.urlDrive,
        ngayTaiLen: now,
        nguoiTaiLen: uploader,
        moTa: moTa,
        thuMucDrive: folderInfo.pathLabel
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function handleListIncomingDocuments_(data) {
  var ss = getSpreadsheetOrThrow_();
  var cvdRows = readSheetObjects_(ss.getSheetByName('CONG_VAN_DEN'), SHEET_HEADERS.CONG_VAN_DEN);
  var ptRows = readSheetObjects_(ss.getSheetByName('PHAN_TICH_CONG_VAN'), SHEET_HEADERS.PHAN_TICH_CONG_VAN);
  var ptMap = {};
  for (var p = 0; p < ptRows.length; p++) {
    ptMap[String(ptRows[p].MA_HO_SO)] = mapAnalysisRow_(ptRows[p]);
  }

  var filterNamHoc = data && data.namHoc ? normalizeText_(data.namHoc) : '';
  var filterStatus = data && data.trangThai ? normalizeText_(data.trangThai) : '';
  var filterAgency = data && data.coQuanBanHanh ? normalizeText_(data.coQuanBanHanh).toLowerCase() : '';
  var filterMonth = data && data.thangNhan ? parseInt(data.thangNhan, 10) : 0;

  var items = [];
  for (var i = 0; i < cvdRows.length; i++) {
    var mapped = mapIncomingDocRow_(cvdRows[i]);
    if (filterNamHoc && mapped.namHoc !== filterNamHoc) continue;
    if (filterStatus && mapped.trangThai !== filterStatus) continue;
    if (filterAgency && mapped.coQuanBanHanh.toLowerCase().indexOf(filterAgency) === -1) continue;
    if (filterMonth > 0) {
      var mMatch = mapped.ngayNhan.match(/^\d{2}\/(\d{2})\/\d{4}$/);
      var mNum = mMatch ? parseInt(mMatch[1], 10) : 0;
      if (mNum !== filterMonth) continue;
    }
    mapped.analysis = ptMap[mapped.maHoSo] || null;
    items.push(mapped);
  }
  items.sort(function(a, b) {
    if (a.trangThai === 'CHO_XAC_NHAN' && b.trangThai !== 'CHO_XAC_NHAN') return -1;
    if (b.trangThai === 'CHO_XAC_NHAN' && a.trangThai !== 'CHO_XAC_NHAN') return 1;
    return (a.stt || 999999) - (b.stt || 999999);
  });
  return { ok: true, items: items };
}

function handleGetIncomingDocumentDetail_(data) {
  var maHoSo = normalizeText_(data && data.maHoSo);
  if (!maHoSo) return { ok: false, error: 'Thiếu mã hồ sơ.' };
  var ss = getSpreadsheetOrThrow_();
  var cvdRows = readSheetObjects_(ss.getSheetByName('CONG_VAN_DEN'), SHEET_HEADERS.CONG_VAN_DEN);
  var doc = null;
  for (var i = 0; i < cvdRows.length; i++) {
    if (String(cvdRows[i].MA_HO_SO) === maHoSo) {
      doc = mapIncomingDocRow_(cvdRows[i]);
      break;
    }
  }
  if (!doc) return { ok: false, error: 'Không tìm thấy công văn đến.' };

  var ptRows = readSheetObjects_(ss.getSheetByName('PHAN_TICH_CONG_VAN'), SHEET_HEADERS.PHAN_TICH_CONG_VAN);
  var analysis = null;
  for (var p = 0; p < ptRows.length; p++) {
    if (String(ptRows[p].MA_HO_SO) === maHoSo) {
      analysis = mapAnalysisRow_(ptRows[p]);
      break;
    }
  }

  var nvRows = readSheetObjects_(ss.getSheetByName('NHIEM_VU_BAO_CAO'), SHEET_HEADERS.NHIEM_VU_BAO_CAO);
  var tasks = [];
  for (var t = 0; t < nvRows.length; t++) {
    if (String(nvRows[t].MA_HO_SO) === maHoSo) tasks.push(mapIncomingTaskRow_(nvRows[t]));
  }

  var flRows = readSheetObjects_(ss.getSheetByName('FILE_LUU_TRU'), SHEET_HEADERS.FILE_LUU_TRU);
  var files = [];
  for (var f = 0; f < flRows.length; f++) {
    if (String(flRows[f].MA_HO_SO) === maHoSo) files.push(mapArchiveFileRow_(flRows[f]));
  }

  var nhRows = readSheetObjects_(ss.getSheetByName('NHAC_HAN'), SHEET_HEADERS.NHAC_HAN);
  var reminders = [];
  for (var r = 0; r < nhRows.length; r++) {
    if (String(nhRows[r].MA_HO_SO) === maHoSo) reminders.push(mapReminderRow_(nhRows[r]));
  }

  return { ok: true, doc: doc, analysis: analysis, tasks: tasks, files: files, reminders: reminders };
}

function handleUpdateIncomingDocument_(data, actor) {
  var maHoSo = normalizeText_(data && data.maHoSo);
  if (!maHoSo) return { ok: false, error: 'Thiếu mã hồ sơ.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var sh = ss.getSheetByName('CONG_VAN_DEN');
    var rows = readSheetObjects_(sh, SHEET_HEADERS.CONG_VAN_DEN);
    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].MA_HO_SO) === maHoSo) {
        target = rows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy công văn đến.' };

    var now = nowIso_();
    var tenFileGoc = String(target.TEN_FILE_GOC || '');
    var phuongThucNhap = String(target.PHUONG_THUC_NHAP || ((target.DRIVE_FILE_ID || target.URL_FILE_GOC) ? 'TAI_FILE_AI' : 'NHAP_TRUC_TIEP'));
    var incomingSoCv = data.soCv !== undefined ? data.soCv : data.soCongVan;
    var incomingKyHieuCv = data.kyHieuCv !== undefined ? data.kyHieuCv : data.kyHieuCongVan;
    var incomingNoiDung = data.noiDung !== undefined ? data.noiDung : data.noiDungCongVan;
    var updated = [
      maHoSo,
      Number(target.STT || 0),
      incomingSoCv !== undefined ? normalizeText_(incomingSoCv) : String(target.SO_CV || ''),
      incomingKyHieuCv !== undefined ? normalizeText_(incomingKyHieuCv) : String(target.KY_HIEU_CV || ''),
      data.ngayBanHanh !== undefined ? formatSheetDateOnly_(data.ngayBanHanh) : formatSheetDateOnly_(target.NGAY_BAN_HANH),
      data.coQuanBanHanh !== undefined ? normalizeText_(data.coQuanBanHanh) : String(target.CO_QUAN_BAN_HANH || ''),
      incomingNoiDung !== undefined ? normalizeText_(incomingNoiDung) : String(target.NOI_DUNG || ''),
      data.ngayNhan !== undefined ? formatSheetDateOnly_(data.ngayNhan) : formatSheetDateOnly_(target.NGAY_NHAN),
      data.nguoiNhan !== undefined ? normalizeText_(data.nguoiNhan) : String(target.NGUOI_NHAN || ''),
      data.nguoiTrienKhai !== undefined ? normalizeText_(data.nguoiTrienKhai) : String(target.NGUOI_TRIEN_KHAI || ''),
      data.ghiChu !== undefined ? normalizeText_(data.ghiChu) : String(target.GHI_CHU || ''),
      String(target.TRANG_THAI || 'DA_GHI_SO'),
      String(target.DRIVE_FILE_ID || ''),
      String(target.URL_FILE_GOC || ''),
      data.namHoc !== undefined ? normalizeText_(data.namHoc) : String(target.NAM_HOC || ''),
      String(target.NGUOI_TAI_LEN || ''),
      String(target.THOI_GIAN_TAO || ''),
      now,
      tenFileGoc,
      phuongThucNhap
    ];
    sh.getRange(target._rowIndex, 1, 1, updated.length).setValues([updated]);
    appendLogInternal_(ss, actor, 'CAP_NHAT_CONG_VAN_DEN', 'CONG_VAN_DEN', maHoSo, 'Cập nhật thông tin công văn đến ' + maHoSo, mapIncomingDocRow_(target), updated);
    SpreadsheetApp.flush();
    return {
      ok: true,
      doc: mapIncomingDocRow_({
        MA_HO_SO: updated[0], STT: updated[1], SO_CV: updated[2], KY_HIEU_CV: updated[3],
        NGAY_BAN_HANH: updated[4], CO_QUAN_BAN_HANH: updated[5], NOI_DUNG: updated[6],
        NGAY_NHAN: updated[7], NGUOI_NHAN: updated[8], NGUOI_TRIEN_KHAI: updated[9],
        GHI_CHU: updated[10], TRANG_THAI: updated[11], DRIVE_FILE_ID: updated[12],
        URL_FILE_GOC: updated[13], NAM_HOC: updated[14], NGUOI_TAI_LEN: updated[15],
        THOI_GIAN_TAO: updated[16], THOI_GIAN_CAP_NHAT: updated[17],
        TEN_FILE_GOC: updated[18], PHUONG_THUC_NHAP: updated[19]
      })
    };
  } finally {
    lock.releaseLock();
  }
}

function handleCancelIncomingDocument_(data, actor) {
  var maHoSo = normalizeText_(data && data.maHoSo);
  var lyDo = normalizeText_(data && data.lyDo);
  if (!maHoSo) return { ok: false, error: 'Thiếu mã hồ sơ.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var sh = ss.getSheetByName('CONG_VAN_DEN');
    var rows = readSheetObjects_(sh, SHEET_HEADERS.CONG_VAN_DEN);
    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].MA_HO_SO) === maHoSo) {
        target = rows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy công văn đến.' };
    var now = nowIso_();
    sh.getRange(target._rowIndex, 11).setValue((String(target.GHI_CHU || '') ? (String(target.GHI_CHU) + ' | ') : '') + 'Đã hủy: ' + (lyDo || 'Theo yêu cầu'));
    sh.getRange(target._rowIndex, 12).setValue('DA_HUY');
    sh.getRange(target._rowIndex, 18).setValue(now);

    appendLogInternal_(ss, actor, 'HUY_CONG_VAN_DEN', 'CONG_VAN_DEN', maHoSo, 'Hủy hồ sơ công văn đến (giữ nguyên file gốc trên Drive): ' + (lyDo || ''), null, { maHoSo: maHoSo });
    SpreadsheetApp.flush();
    return { ok: true, maHoSo: maHoSo };
  } finally {
    lock.releaseLock();
  }
}

function handleListIncomingTasks_(data) {
  var ss = getSpreadsheetOrThrow_();
  var nvRows = readSheetObjects_(ss.getSheetByName('NHIEM_VU_BAO_CAO'), SHEET_HEADERS.NHIEM_VU_BAO_CAO);
  var cvdRows = readSheetObjects_(ss.getSheetByName('CONG_VAN_DEN'), SHEET_HEADERS.CONG_VAN_DEN);
  var cvdMap = {};
  for (var c = 0; c < cvdRows.length; c++) {
    cvdMap[String(cvdRows[c].MA_HO_SO)] = mapIncomingDocRow_(cvdRows[c]);
  }

  var filterHoSo = data && data.maHoSo ? normalizeText_(data.maHoSo) : '';
  var filterNamHoc = data && data.namHoc ? normalizeText_(data.namHoc) : '';
  var filterTrangThai = data && data.trangThai ? normalizeText_(data.trangThai) : '';

  var items = [];
  for (var i = 0; i < nvRows.length; i++) {
    var mapped = mapIncomingTaskRow_(nvRows[i]);
    var doc = cvdMap[mapped.maHoSo] || null;
    if (doc && doc.trangThai === 'DA_HUY') continue;
    if (filterHoSo && mapped.maHoSo !== filterHoSo) continue;
    if (filterNamHoc && doc && doc.namHoc !== filterNamHoc) continue;
    if (filterTrangThai && mapped.trangThai !== filterTrangThai) continue;
    mapped.soCv = doc ? (doc.soCv + (doc.kyHieuCv ? (' ' + doc.kyHieuCv) : '')) : '';
    mapped.coQuanBanHanh = doc ? doc.coQuanBanHanh : '';
    mapped.urlFileGoc = doc ? doc.urlFileGoc : '';
    mapped.namHoc = doc ? doc.namHoc : '';
    items.push(mapped);
  }
  return { ok: true, items: items };
}

function handleUpdateIncomingTask_(data, actor) {
  var maNhiemVu = normalizeText_(data && data.maNhiemVu);
  if (!maNhiemVu) return { ok: false, error: 'Thiếu mã nhiệm vụ.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var sh = ss.getSheetByName('NHIEM_VU_BAO_CAO');
    var rows = readSheetObjects_(sh, SHEET_HEADERS.NHIEM_VU_BAO_CAO);
    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].MA_NHIEM_VU) === maNhiemVu) {
        target = rows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy nhiệm vụ: ' + maNhiemVu };

    var now = nowIso_();
    var hanHoanThanh = data.hanHoanThanh !== undefined ? formatSheetDateOnly_(data.hanHoanThanh) : formatSheetDateOnly_(target.HAN_HOAN_THANH);
    var hanBaoCao = data.hanBaoCao !== undefined ? formatSheetDateOnly_(data.hanBaoCao) : formatSheetDateOnly_(target.HAN_BAO_CAO);
    var coBc = data.coYeuCauBaoCao !== undefined
      ? Boolean(data.coYeuCauBaoCao)
      : (String(target.CO_YEU_CAU_BAO_CAO || '').toUpperCase() === 'TRUE' || target.CO_YEU_CAU_BAO_CAO === true);
    var nextTrangThai = data.trangThai !== undefined ? normalizeText_(data.trangThai) : String(target.TRANG_THAI || 'Chưa thực hiện');

    var updated = [
      maNhiemVu,
      String(target.MA_HO_SO || ''),
      String(target.TEN_CONG_VAN || ''),
      data.tenNhiemVu !== undefined ? normalizeText_(data.tenNhiemVu) : String(target.TEN_NHIEM_VU || ''),
      data.noiDungYeuCau !== undefined ? normalizeText_(data.noiDungYeuCau) : String(target.NOI_DUNG_YEU_CAU || ''),
      data.doiTuongThucHien !== undefined ? normalizeText_(data.doiTuongThucHien) : String(target.DOI_TUONG_THUC_HIEN || ''),
      data.nguoiPhuTrach !== undefined ? normalizeText_(data.nguoiPhuTrach) : String(target.NGUOI_PHU_TRACH || ''),
      data.boPhanPhoiHop !== undefined ? normalizeText_(data.boPhanPhoiHop) : String(target.BO_PHAN_PHOI_HOP || ''),
      data.capNhanBaoCao !== undefined ? normalizeText_(data.capNhanBaoCao) : String(target.CAP_NHAN_BAO_CAO || ''),
      formatSheetDateOnly_(target.NGAY_GIAO),
      hanHoanThanh,
      hanBaoCao,
      coBc ? 'TRUE' : 'FALSE',
      nextTrangThai,
      String(target.FILE_BAO_CAO_JSON || '[]'),
      String(target.NGUON_TRICH_DAN || ''),
      data.ghiChu !== undefined ? normalizeText_(data.ghiChu) : String(target.GHI_CHU || ''),
      now
    ];
    sh.getRange(target._rowIndex, 1, 1, updated.length).setValues([updated]);

    if (data.hanBaoCao !== undefined || data.hanHoanThanh !== undefined) {
      var cfg = readIncomingConfig_(ss);
      var targetDue = coBc && hanBaoCao ? hanBaoCao : hanHoanThanh;
      if (targetDue) createRemindersForTask_(ss, maNhiemVu, String(target.MA_HO_SO || ''), targetDue, cfg.reminderDays, now);
    }

    appendLogInternal_(ss, actor, 'CAP_NHAT_NHIEM_VU', 'NHIEM_VU_BAO_CAO', maNhiemVu, 'Cập nhật nhiệm vụ ' + maNhiemVu + ' (' + nextTrangThai + ')', mapIncomingTaskRow_(target), updated);
    SpreadsheetApp.flush();

    return {
      ok: true,
      task: mapIncomingTaskRow_({
        MA_NHIEM_VU: updated[0], MA_HO_SO: updated[1], TEN_CONG_VAN: updated[2], TEN_NHIEM_VU: updated[3],
        NOI_DUNG_YEU_CAU: updated[4], DOI_TUONG_THUC_HIEN: updated[5], NGUOI_PHU_TRACH: updated[6],
        BO_PHAN_PHOI_HOP: updated[7], CAP_NHAN_BAO_CAO: updated[8], NGAY_GIAO: updated[9],
        HAN_HOAN_THANH: updated[10], HAN_BAO_CAO: updated[11], CO_YEU_CAU_BAO_CAO: updated[12],
        TRANG_THAI: updated[13], FILE_BAO_CAO_JSON: updated[14], NGUON_TRICH_DAN: updated[15],
        GHI_CHU: updated[16], THOI_GIAN_CAP_NHAT: updated[17]
      })
    };
  } finally {
    lock.releaseLock();
  }
}

function handleUploadTaskReportFile_(data, actor) {
  var maHoSo = normalizeText_(data && data.maHoSo);
  var maNhiemVu = normalizeText_(data && data.maNhiemVu);
  if (!maHoSo || !data.base64 || !data.fileName) {
    return { ok: false, error: 'Thiếu mã hồ sơ hoặc file báo cáo tải lên.' };
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheetOrThrow_();
    var cvdRows = readSheetObjects_(ss.getSheetByName('CONG_VAN_DEN'), SHEET_HEADERS.CONG_VAN_DEN);
    var doc = null;
    for (var i = 0; i < cvdRows.length; i++) {
      if (String(cvdRows[i].MA_HO_SO) === maHoSo) {
        doc = mapIncomingDocRow_(cvdRows[i]);
        break;
      }
    }
    if (!doc) return { ok: false, error: 'Không tìm thấy hồ sơ công văn đến: ' + maHoSo };

    var today = getVnTodayParts_();
    var now = nowIso_();
    var origName = String(data.fileName);
    var extMatch = origName.match(/(\.[a-zA-Z0-9]{1,8})$/);
    var ext = extMatch ? extMatch[1].toLowerCase() : '';
    var baseSlug = slugifyAscii_(origName.replace(/\.[^.]+$/, '')).slice(0, 48);
    var codeSlug = slugifyAscii_(doc.soCv || maHoSo).slice(0, 24);
    var desiredFileName = today.iso + '_BC_' + codeSlug + '_' + baseSlug + ext;

    var folderInfo = ensureIncomingDriveFolder_(doc.namHoc, doc.ngayNhan || today.iso, 'BAO_CAO');
    var uploaded = saveUniqueFileToDriveFolder_(folderInfo.targetFolder, desiredFileName, data.mimeType, data.base64);

    var maFile = 'FL-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    var loaiFile = normalizeText_(data.loaiFile) || 'BAO_CAO';
    var moTa = normalizeText_(data.moTa) || ('File báo cáo / tài liệu liên quan cho ' + maHoSo);
    var uploader = actor && actor.email ? actor.email : 'system';

    ss.getSheetByName('FILE_LUU_TRU').appendRow([
      maFile,
      maHoSo,
      maNhiemVu,
      uploaded.fileName,
      loaiFile,
      uploaded.driveFileId,
      uploaded.urlDrive,
      now,
      uploader,
      moTa,
      folderInfo.pathLabel
    ]);

    var fileMeta = {
      maFile: maFile,
      tenFile: uploaded.fileName,
      driveFileId: uploaded.driveFileId,
      urlDrive: uploaded.urlDrive,
      ngayTaiLen: now,
      nguoiTaiLen: uploader,
      moTa: moTa
    };

    if (maNhiemVu) {
      var nvSheet = ss.getSheetByName('NHIEM_VU_BAO_CAO');
      var nvRows = readSheetObjects_(nvSheet, SHEET_HEADERS.NHIEM_VU_BAO_CAO);
      for (var t = 0; t < nvRows.length; t++) {
        if (String(nvRows[t].MA_NHIEM_VU) === maNhiemVu) {
          var existingFiles = safeJsonParse_(nvRows[t].FILE_BAO_CAO_JSON, []);
          if (!Array.isArray(existingFiles)) existingFiles = [];
          existingFiles.push(fileMeta);
          nvSheet.getRange(nvRows[t]._rowIndex, 15).setValue(JSON.stringify(existingFiles));
          if (data.markSubmitted) {
            nvSheet.getRange(nvRows[t]._rowIndex, 14).setValue('Đã nộp báo cáo');
          }
          nvSheet.getRange(nvRows[t]._rowIndex, 18).setValue(now);
          break;
        }
      }
    }

    appendLogInternal_(
      ss,
      actor,
      'TAI_BAO_CAO_CVD',
      'FILE_LUU_TRU',
      maFile,
      'Tải file báo cáo "' + uploaded.fileName + '" lên Google Drive cho hồ sơ ' + maHoSo,
      null,
      fileMeta
    );
    SpreadsheetApp.flush();

    return {
      ok: true,
      fileRecord: {
        maFile: maFile,
        maHoSo: maHoSo,
        maNhiemVu: maNhiemVu,
        tenFile: uploaded.fileName,
        loaiFile: loaiFile,
        driveFileId: uploaded.driveFileId,
        urlDrive: uploaded.urlDrive,
        ngayTaiLen: now,
        nguoiTaiLen: uploader,
        moTa: moTa,
        thuMucDrive: folderInfo.pathLabel
      },
      driveFolderUrl: folderInfo.targetFolderUrl
    };
  } finally {
    lock.releaseLock();
  }
}

function handleListArchiveFiles_(data) {
  var ss = getSpreadsheetOrThrow_();
  var flRows = readSheetObjects_(ss.getSheetByName('FILE_LUU_TRU'), SHEET_HEADERS.FILE_LUU_TRU);
  var cvdRows = readSheetObjects_(ss.getSheetByName('CONG_VAN_DEN'), SHEET_HEADERS.CONG_VAN_DEN);
  var cvdMap = {};
  for (var c = 0; c < cvdRows.length; c++) {
    cvdMap[String(cvdRows[c].MA_HO_SO)] = mapIncomingDocRow_(cvdRows[c]);
  }

  var filterHoSo = data && data.maHoSo ? normalizeText_(data.maHoSo) : '';
  var filterNamHoc = data && data.namHoc ? normalizeText_(data.namHoc) : '';
  var filterLoai = data && data.loaiFile ? normalizeText_(data.loaiFile) : '';

  var items = [];
  for (var i = flRows.length - 1; i >= 0; i--) {
    var mapped = mapArchiveFileRow_(flRows[i]);
    var doc = cvdMap[mapped.maHoSo] || null;
    if (filterHoSo && mapped.maHoSo !== filterHoSo) continue;
    if (filterNamHoc && doc && doc.namHoc !== filterNamHoc) continue;
    if (filterLoai && mapped.loaiFile !== filterLoai) continue;
    mapped.soCv = doc ? doc.soCv : '';
    mapped.noiDung = doc ? doc.noiDung : '';
    mapped.namHoc = doc ? doc.namHoc : '';
    items.push(mapped);
  }
  return { ok: true, items: items };
}

function handleListReminders_(data) {
  var ss = getSpreadsheetOrThrow_();
  var rows = readSheetObjects_(ss.getSheetByName('NHAC_HAN'), SHEET_HEADERS.NHAC_HAN);
  var filterTask = data && data.maNhiemVu ? normalizeText_(data.maNhiemVu) : '';
  var filterHoSo = data && data.maHoSo ? normalizeText_(data.maHoSo) : '';
  var items = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var m = mapReminderRow_(rows[i]);
    if (filterTask && m.maNhiemVu !== filterTask) continue;
    if (filterHoSo && m.maHoSo !== filterHoSo) continue;
    items.push(m);
  }
  return { ok: true, items: items };
}

function handleRecordReminderSent_(data, actor) {
  var maNhiemVu = normalizeText_(data && data.maNhiemVu);
  var mocNhac = normalizeText_(data && data.mocNhac);
  if (!maNhiemVu) return { ok: false, error: 'Thiếu mã nhiệm vụ.' };
  var ss = getSpreadsheetOrThrow_();
  var sh = ss.getSheetByName('NHAC_HAN');
  var now = nowIso_();
  var maNh = 'NH-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  sh.appendRow([
    maNh,
    maNhiemVu,
    normalizeText_(data.maHoSo),
    formatSheetDateOnly_(data.hanBaoCao),
    mocNhac || 'NHAC_THU_CONG',
    now,
    'DA_NHAC',
    normalizeText_(data.ghiChu) || ('Ghi nhận nhắc việc bởi ' + (actor && actor.email ? actor.email : 'system')),
    now
  ]);
  return { ok: true, maNhacHan: maNh };
}

// =========================================================================
// PHÂN HỆ CÔNG VĂN ĐI - ĐÍNH KÈM FILE TÙY CHỌN & QUẢN LÝ FILE TRÊN DRIVE
// =========================================================================

var OUTGOING_ALLOWED_EXT_REGEX = /\.(pdf|doc|docx|xls|xlsx|jpg|jpeg|png)$/i;

function ensureOutgoingDriveFolder_(dateIsoOrVn) {
  var rootInfo = ensureDriveFolders_();
  var rootFolder = rootInfo.rootFolder;
  var iso = formatSheetInputDate_(dateIsoOrVn) || getVnTodayParts_().iso;
  var yearPart = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(0, 4) : String(getVnTodayParts_().year);
  var monthPart = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(5, 7) : formatNumber2_(getVnTodayParts_().month);

  var qlvbFolder = getOrCreateFolder_(rootFolder, 'QUẢN LÝ VĂN BẢN');
  var cvdFolder = getOrCreateFolder_(qlvbFolder, 'CÔNG VĂN ĐI');
  var yearFolder = getOrCreateFolder_(cvdFolder, 'NĂM ' + yearPart);
  var monthFolder = getOrCreateFolder_(yearFolder, 'THÁNG ' + monthPart);

  return {
    targetFolder: monthFolder,
    targetFolderId: monthFolder.getId(),
    targetFolderUrl: monthFolder.getUrl(),
    pathLabel: 'TRƯỜNG TH&THCS BA VÌ / QUẢN LÝ VĂN BẢN / CÔNG VĂN ĐI / NĂM ' + yearPart + ' / THÁNG ' + monthPart
  };
}

function sanitizeDriveFilePart_(raw, maxLen) {
  var s = String(raw || '').trim();
  s = s.replace(/[\\/:*?"<>|\u0000-\u001F]+/g, '-');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/^-+|-+$/g, '');
  if (maxLen && s.length > maxLen) {
    s = s.slice(0, maxLen).trim();
  }
  return s;
}

function buildOutgoingAttachmentFileName_(soVb, kyHieuVb, ngayVb, tenLoaiTrichYeu, origFileName) {
  var extMatch = String(origFileName || '').trim().match(/(\.[a-zA-Z0-9]{1,8})$/);
  var ext = extMatch ? extMatch[1].toLowerCase() : '.pdf';
  var soPart = sanitizeDriveFilePart_(formatNumber2_(soVb || '00'), 20) || '00';
  var rawKyHieu = String(kyHieuVb || '').trim().replace(/^\/+/, '');
  var kyHieuPart = sanitizeDriveFilePart_(rawKyHieu, 40);
  var ngayVn = formatSheetDateOnly_(ngayVb) || formatSheetDateOnly_(getVnTodayParts_().iso);
  var ngayPart = sanitizeDriveFilePart_(ngayVn.replace(/\//g, '-'), 20);
  var trichYeuPart = sanitizeDriveFilePart_(tenLoaiTrichYeu || 'CongVanDi', 75) || 'CongVanDi';

  var parts = [soPart];
  if (kyHieuPart) parts.push(kyHieuPart);
  if (ngayPart) parts.push(ngayPart);
  parts.push(trichYeuPart);
  return parts.join('_') + ext;
}

function writeOutgoingAttachmentsToRow_(vbSheet, rowIndex, attMeta, actorEmail, nowStr) {
  vbSheet.getRange(rowIndex, 19, 1, 2).setValues([[actorEmail, nowStr]]);
  vbSheet.getRange(rowIndex, 22, 1, 6).setValues([[
    attMeta.hasAttachment,
    attMeta.fileIds,
    attMeta.fileNames,
    attMeta.urls,
    attMeta.uploadTime,
    attMeta.uploadedBy
  ]]);
}

function handleUploadOutgoingAttachmentFile_(data, actor) {
  var origFileName = normalizeText_(data.fileName);
  var base64Data = String(data.base64Data || '').trim();
  var mimeType = normalizeText_(data.mimeType) || 'application/octet-stream';
  if (!origFileName || !base64Data) {
    return { ok: false, error: 'Thiếu tên file hoặc dữ liệu file tải lên.' };
  }
  if (!OUTGOING_ALLOWED_EXT_REGEX.test(origFileName)) {
    return { ok: false, error: 'Định dạng file không được hỗ trợ. Chỉ chấp nhận: PDF, DOC, DOCX, XLS, XLSX, JPG, JPEG, PNG.' };
  }

  var ss = getSpreadsheetOrThrow_();
  var soVb = normalizeText_(data.soVb);
  var kyHieuVb = normalizeText_(data.kyHieuVb);
  var ngayVb = normalizeText_(data.ngayVb);
  var tenLoaiTrichYeu = normalizeText_(data.tenLoaiTrichYeu);

  // Verify context BEFORE uploading to Drive so invalid/cancelled numbers never upload orphaned files
  var idCapSo = normalizeText_(data.idCapSo);
  var idSo = normalizeText_(data.idSo);
  var docId = normalizeText_(data.docId);

  if (docId) {
    var vbRows = readSheetObjects_(ss.getSheetByName('VAN_BAN'), SHEET_HEADERS.VAN_BAN);
    var docTarget = null;
    for (var d = 0; d < vbRows.length; d++) {
      if (String(vbRows[d].ID) === docId) {
        docTarget = mapVanBanRow_(vbRows[d]);
        break;
      }
    }
    if (!docTarget) return { ok: false, error: 'Không tìm thấy văn bản công văn đi cần đính kèm file.' };
    soVb = docTarget.soVb;
    kyHieuVb = kyHieuVb || docTarget.kyHieuVb;
    ngayVb = ngayVb || docTarget.ngayVb;
    tenLoaiTrichYeu = tenLoaiTrichYeu || docTarget.tenLoaiTrichYeu;
  } else if (idSo) {
    var khoRows = readSheetObjects_(ensureKhoSoSheetOnly_(ss), SHEET_HEADERS.KHO_SO).map(mapKhoSoRow_);
    var khoTarget = null;
    for (var k = 0; k < khoRows.length; k++) {
      if (khoRows[k].idSo === idSo) {
        khoTarget = khoRows[k];
        break;
      }
    }
    if (!khoTarget || khoTarget.trangThai !== 'DA_GIU' || khoTarget.idVanBan) {
      return { ok: false, error: 'Số đã giữ không ở trạng thái khả dụng để tải file đính kèm.' };
    }
    soVb = soVb || khoTarget.soVb;
    kyHieuVb = kyHieuVb || khoTarget.kyHieuVb;
  } else if (idCapSo) {
    var capRows = readSheetObjects_(ss.getSheetByName('CAP_SO'), CAP_SO_FIELDS);
    var capTarget = null;
    for (var c = 0; c < capRows.length; c++) {
      if (String(capRows[c].idCapSo) === idCapSo) {
        capTarget = capRows[c];
        break;
      }
    }
    if (!capTarget || capTarget.trangThai !== 'DANG_GIU') {
      return { ok: false, error: 'Số văn bản đã cấp không còn ở trạng thái ĐANG GIỮ.' };
    }
    soVb = soVb || formatNumber2_(capTarget.soVb);
    kyHieuVb = kyHieuVb || String(capTarget.kyHieuVb || '');
  }

  var folderInfo = ensureOutgoingDriveFolder_(ngayVb || getVnTodayParts_().iso);
  var normalizedName = buildOutgoingAttachmentFileName_(soVb, kyHieuVb, ngayVb, tenLoaiTrichYeu, origFileName);
  var uploaded = saveUniqueFileToDriveFolder_(folderInfo.targetFolder, normalizedName, mimeType, base64Data);
  var now = nowIso_();
  var uploader = (actor && (actor.name || actor.email)) ? (actor.email || actor.name) : 'system';

  var attObj = {
    fileId: uploaded.driveFileId,
    fileName: uploaded.fileName,
    url: uploaded.urlDrive,
    uploadedAt: now,
    uploadedBy: uploader,
    mimeType: mimeType
  };

  appendLogInternal_(
    ss,
    actor,
    'TAI_FILE_CV_DI',
    'VAN_BAN_FILE',
    docId || idCapSo || idSo || uploaded.driveFileId,
    'Tải file công văn đi "' + uploaded.fileName + '" lên Google Drive (' + folderInfo.pathLabel + ')',
    null,
    attObj
  );
  SpreadsheetApp.flush();

  return {
    ok: true,
    attachment: attObj,
    folderPath: folderInfo.pathLabel,
    driveFolderUrl: folderInfo.targetFolderUrl
  };
}

function handleAddOutgoingDocumentAttachments_(data, actor) {
  var docId = normalizeText_(data.id);
  var newAttachments = Array.isArray(data.attachments) ? data.attachments : [];
  if (!docId) return { ok: false, error: 'Thiếu ID văn bản.' };
  if (newAttachments.length === 0) return { ok: false, error: 'Không có file nào để bổ sung.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureExtendedSheets_(ss);
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);
    var target = null;
    for (var i = 0; i < vbRows.length; i++) {
      if (String(vbRows[i].ID) === docId) {
        target = vbRows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy văn bản công văn đi.' };

    var beforeObj = mapVanBanRow_(target);
    var now = nowIso_();
    var combined = (beforeObj.attachments || []).slice();
    var existingIdMap = {};
    for (var e = 0; e < combined.length; e++) {
      existingIdMap[combined[e].fileId] = true;
    }
    for (var a = 0; a < newAttachments.length; a++) {
      var item = newAttachments[a];
      if (!item || !item.fileId || existingIdMap[item.fileId]) continue;
      existingIdMap[item.fileId] = true;
      combined.push({
        fileId: normalizeText_(item.fileId),
        fileName: normalizeText_(item.fileName),
        url: normalizeText_(item.url),
        uploadedAt: normalizeText_(item.uploadedAt) || now,
        uploadedBy: normalizeText_(item.uploadedBy) || actor.email
      });
    }

    var attMeta = serializeOutgoingAttachments_(combined, actor.email, now);
    writeOutgoingAttachmentsToRow_(vbSheet, target._rowIndex, attMeta, actor.email, now);

    var updatedDoc = Object.assign({}, beforeObj, {
      nguoiCapNhat: actor.email,
      ngayCapNhat: now,
      hasAttachment: attMeta.hasAttachment,
      attachmentFileIds: attMeta.fileIds,
      attachmentFileNames: attMeta.fileNames,
      attachmentUrls: attMeta.urls,
      attachmentUploadTime: attMeta.uploadTime,
      attachmentUploadedBy: attMeta.uploadedBy,
      attachments: attMeta.attachments
    });

    appendLogInternal_(
      ss,
      actor,
      'BO_SUNG_FILE_CV_DI',
      'VAN_BAN',
      docId,
      'Bổ sung ' + newAttachments.length + ' file đính kèm cho văn bản số ' + beforeObj.soVb + beforeObj.kyHieuVb,
      { attachments: beforeObj.attachments },
      { attachments: attMeta.attachments }
    );
    SpreadsheetApp.flush();

    return { ok: true, document: updatedDoc };
  } finally {
    lock.releaseLock();
  }
}

function handleReplaceOutgoingDocumentAttachment_(data, actor) {
  var docId = normalizeText_(data.id);
  var targetFileId = normalizeText_(data.targetFileId);
  var origFileName = normalizeText_(data.fileName);
  var base64Data = String(data.base64Data || '').trim();
  var mimeType = normalizeText_(data.mimeType) || 'application/octet-stream';

  if (!docId || !targetFileId) return { ok: false, error: 'Thiếu ID văn bản hoặc ID file cần thay thế.' };
  if (!origFileName || !base64Data) return { ok: false, error: 'Thiếu file thay thế.' };
  if (!OUTGOING_ALLOWED_EXT_REGEX.test(origFileName)) {
    return { ok: false, error: 'Định dạng file thay thế không được hỗ trợ.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureExtendedSheets_(ss);
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);
    var target = null;
    for (var i = 0; i < vbRows.length; i++) {
      if (String(vbRows[i].ID) === docId) {
        target = vbRows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy văn bản công văn đi.' };

    var beforeObj = mapVanBanRow_(target);
    var list = (beforeObj.attachments || []).slice();
    var replaceIdx = -1;
    for (var k = 0; k < list.length; k++) {
      if (list[k].fileId === targetFileId) {
        replaceIdx = k;
        break;
      }
    }
    if (replaceIdx === -1) return { ok: false, error: 'Không tìm thấy file cần thay thế trong hồ sơ văn bản.' };

    var oldItem = list[replaceIdx];
    var folderInfo = ensureOutgoingDriveFolder_(beforeObj.ngayVb || getVnTodayParts_().iso);
    var normalizedName = buildOutgoingAttachmentFileName_(
      beforeObj.soVb,
      beforeObj.kyHieuVb,
      beforeObj.ngayVb,
      beforeObj.tenLoaiTrichYeu,
      origFileName
    );
    var uploaded = saveUniqueFileToDriveFolder_(folderInfo.targetFolder, normalizedName, mimeType, base64Data);
    var now = nowIso_();
    var newItem = {
      fileId: uploaded.driveFileId,
      fileName: uploaded.fileName,
      url: uploaded.urlDrive,
      uploadedAt: now,
      uploadedBy: actor.email
    };

    list[replaceIdx] = newItem;
    var attMeta = serializeOutgoingAttachments_(list, actor.email, now);
    writeOutgoingAttachmentsToRow_(vbSheet, target._rowIndex, attMeta, actor.email, now);

    try {
      DriveApp.getFileById(targetFileId).setTrashed(true);
    } catch (trashErr) {}

    var updatedDoc = Object.assign({}, beforeObj, {
      nguoiCapNhat: actor.email,
      ngayCapNhat: now,
      hasAttachment: attMeta.hasAttachment,
      attachmentFileIds: attMeta.fileIds,
      attachmentFileNames: attMeta.fileNames,
      attachmentUrls: attMeta.urls,
      attachmentUploadTime: attMeta.uploadTime,
      attachmentUploadedBy: attMeta.uploadedBy,
      attachments: attMeta.attachments
    });

    appendLogInternal_(
      ss,
      actor,
      'THAY_THE_FILE_CV_DI',
      'VAN_BAN',
      docId,
      'Thay thế file đính kèm "' + oldItem.fileName + '" thành "' + newItem.fileName + '" cho văn bản số ' + beforeObj.soVb,
      oldItem,
      newItem
    );
    SpreadsheetApp.flush();

    return { ok: true, document: updatedDoc };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteOutgoingDocumentAttachment_(data, actor) {
  var docId = normalizeText_(data.id);
  var targetFileId = normalizeText_(data.targetFileId);
  var lyDo = normalizeText_(data.lyDo);
  if (!docId || !targetFileId) return { ok: false, error: 'Thiếu ID văn bản hoặc ID file cần xóa.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = getSpreadsheetOrThrow_();
    ensureExtendedSheets_(ss);
    var vbSheet = ss.getSheetByName('VAN_BAN');
    var vbRows = readSheetObjects_(vbSheet, SHEET_HEADERS.VAN_BAN);
    var target = null;
    for (var i = 0; i < vbRows.length; i++) {
      if (String(vbRows[i].ID) === docId) {
        target = vbRows[i];
        break;
      }
    }
    if (!target) return { ok: false, error: 'Không tìm thấy văn bản công văn đi.' };

    var beforeObj = mapVanBanRow_(target);
    var list = (beforeObj.attachments || []).slice();
    var removedItem = null;
    var nextList = [];
    for (var k = 0; k < list.length; k++) {
      if (list[k].fileId === targetFileId) {
        removedItem = list[k];
      } else {
        nextList.push(list[k]);
      }
    }
    if (!removedItem) return { ok: false, error: 'Không tìm thấy file đính kèm cần xóa trong văn bản này.' };

    var now = nowIso_();
    var attMeta = serializeOutgoingAttachments_(nextList, actor.email, now);
    writeOutgoingAttachmentsToRow_(vbSheet, target._rowIndex, attMeta, actor.email, now);

    try {
      DriveApp.getFileById(targetFileId).setTrashed(true);
    } catch (trashErr) {}

    var updatedDoc = Object.assign({}, beforeObj, {
      nguoiCapNhat: actor.email,
      ngayCapNhat: now,
      hasAttachment: attMeta.hasAttachment,
      attachmentFileIds: attMeta.fileIds,
      attachmentFileNames: attMeta.fileNames,
      attachmentUrls: attMeta.urls,
      attachmentUploadTime: attMeta.uploadTime,
      attachmentUploadedBy: attMeta.uploadedBy,
      attachments: attMeta.attachments
    });

    appendLogInternal_(
      ss,
      actor,
      'XOA_FILE_CV_DI',
      'VAN_BAN',
      docId,
      'Xóa file đính kèm "' + removedItem.fileName + '" khỏi văn bản số ' + beforeObj.soVb + (lyDo ? ' (' + lyDo + ')' : ''),
      removedItem,
      { remainingCount: nextList.length }
    );
    SpreadsheetApp.flush();

    return { ok: true, document: updatedDoc };
  } finally {
    lock.releaseLock();
  }
}

function handleGetOutgoingAttachmentContent_(data) {
  var docId = normalizeText_(data.id);
  var fileId = normalizeText_(data.fileId);
  if (!docId || !fileId) return { ok: false, error: 'Thiếu ID văn bản hoặc ID file.' };

  var ss = getSpreadsheetOrThrow_();
  var vbRows = readSheetObjects_(ss.getSheetByName('VAN_BAN'), SHEET_HEADERS.VAN_BAN);
  var doc = null;
  for (var i = 0; i < vbRows.length; i++) {
    if (String(vbRows[i].ID) === docId) {
      doc = mapVanBanRow_(vbRows[i]);
      break;
    }
  }
  if (!doc) return { ok: false, error: 'Không tìm thấy văn bản.' };

  var attached = null;
  var list = doc.attachments || [];
  for (var k = 0; k < list.length; k++) {
    if (list[k].fileId === fileId) {
      attached = list[k];
      break;
    }
  }
  if (!attached) {
    return { ok: false, error: 'File không thuộc hồ sơ văn bản được yêu cầu.' };
  }

  var driveFile = DriveApp.getFileById(fileId);
  if (driveFile.isTrashed()) {
    return { ok: false, error: 'File trên Google Drive đã bị xóa hoặc nằm trong thùng rác.' };
  }
  var size = driveFile.getSize();
  if (size > 20 * 1024 * 1024) {
    return { ok: false, error: 'Dung lượng file quá lớn để xem/tải trực tiếp qua proxy (>20MB). Vui lòng mở trực tiếp trên Google Drive.' };
  }
  var blob = driveFile.getBlob();
  return {
    ok: true,
    fileName: attached.fileName || driveFile.getName(),
    mimeType: blob.getContentType() || 'application/octet-stream',
    base64Data: Utilities.base64Encode(blob.getBytes()),
    size: size
  };
}


