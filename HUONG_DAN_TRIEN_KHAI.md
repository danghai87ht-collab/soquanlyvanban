# HƯỚNG DẪN CẤU HÌNH, TRIỂN KHAI & KIỂM THỬ
## SỔ THEO DÕI BAN HÀNH VĂN BẢN — TRƯỜNG TH&THCS BA VÌ

---

## 1. Cấu trúc mã nguồn chính

| Thành phần | Đường dẫn | Vai trò |
|---|---|---|
| Frontend React + TypeScript | `src/App.tsx`, `src/components/*` | Giao diện 10 phân hệ hành chính, responsive, in sổ A4 ngang |
| Xác thực Firebase (Client) | `src/lib/firebase.ts` | Đăng nhập Google (`signInWithPopup` + fallback `signInWithRedirect`), cung cấp ID token |
| Backend Node.js (Express + Vite) | `server.ts`, `server/createApiApp.ts` | API gateway toàn bộ nghiệp vụ, xác thực, kiểm tra quyền |
| Vercel Serverless API | `api/index.ts`, `vercel.json` | Chạy `/api/*` trên Vercel Serverless Functions và cấu hình COOP/Rewrites |
| Module xác thực Backend | `server/auth.ts` | Xác minh Firebase ID Token (`verifyIdToken`) & RBAC từ `NGUOI_DUNG` |
| Module kết nối Apps Script | `server/appsScriptClient.ts` | Gọi Web App Apps Script với `APPS_SCRIPT_SECRET`, chống SSRF & chống gửi lặp |
| Module xuất PDF A4 ngang | `server/pdfGenerator.ts` | Tạo PDF Unicode (`Noto Serif`) lặp tiêu đề bảng 11 cột, đánh số trang |
| Module nhập/xuất Excel | `server/excelService.ts` | Đọc file Excel cũ (bỏ qua dòng trống), xuất file `.xlsx` theo mẫu chuẩn |
| Google Apps Script | `apps-script/Code.gs` | Tạo cây thư mục Drive, CSDL Google Sheets 8 sheet (bao gồm `KHO_SO`), `LockService` cấp số & giữ số chống trùng, sao lưu |

---

## 1C. Nâng cấp Kho số độc lập (`KHO_SO`), Giữ số & Bổ sung số văn bản

Khi cập nhật phiên bản có chức năng **Giữ số văn bản** và **Bổ sung số văn bản**:
1. File CSDL Google Sheets có thêm sheet thứ 8 tên **`KHO_SO`** với ràng buộc duy nhất `(NAM, SO_THU_TU, LOAI_SO)` và 17 cột (`ID_SO`, `LOAI_SO`, `SO_THU_TU`, `SO_VB`, `NAM`, `NGAY_GIU_SO`, `NGAY_BAN_HANH`, `ID_VAN_BAN`, `TRANG_THAI`, `NGUOI_GIU_SO`, `NGUOI_SU_DUNG`, `THOI_GIAN_TAO`, `THOI_GIAN_CAP`, `LY_DO`, `GHI_CHU`, `KY_HIEU_VB`, `LICH_SU_THAO_TAC`).
2. Hệ thống **tự động đồng bộ không phá hủy** dữ liệu cũ từ `VAN_BAN` và `CAP_SO` sang `KHO_SO` ngay khi chạy, giữ nguyên toàn bộ số văn bản và văn bản hiện có.
3. **Bắt buộc cập nhật Google Apps Script** nếu bạn đã triển khai bản cũ trước đó:
   - Mở dự án Apps Script → dán toàn bộ nội dung mới từ `apps-script/Code.gs` → Lưu.
   - Nhấn **Deploy → Manage deployments → biểu tượng Chỉnh sửa (Edit) → Version: New version → Deploy** (hoặc **New deployment** và cập nhật `APPS_SCRIPT_URL` mới nếu thay URL).

---

## 1B. Hướng dẫn đưa lên GitHub & xuất bản trên Vercel (không bị lỗi đăng nhập Google)

Khi xuất bản từ GitHub lên Vercel, lỗi đăng nhập Google thường xảy ra do 3 nguyên nhân: **(1) tên miền `.vercel.app` chưa nằm trong Authorized domains của Firebase**, **(2) thiếu Serverless API `/api/*`**, hoặc **(3) thiếu biến môi trường trên Vercel**. Mã nguồn đã tích hợp sẵn `api/index.ts` và `vercel.json`; bạn chỉ cần làm đúng các bước sau:

### Bước 1: Đưa đầy đủ mã nguồn lên GitHub
Đảm bảo các file sau **có mặt** trên repository GitHub (không thêm vào `.gitignore`):
- `api/index.ts`
- `vercel.json`
- `firebase-applet-config.json`
- `server/` và `apps-script/Code.gs`

*(File `.env` và `node_modules/` vẫn giữ trong `.gitignore`, tuyệt đối không đẩy secret lên GitHub.)*

### Bước 2: Khai báo biến môi trường trên Vercel
Trong Vercel Dashboard → **Project → Settings → Environment Variables**, thêm các biến sau (cho **Production** và **Preview**):
- `APPS_SCRIPT_URL`: URL Web App Apps Script (`/exec`)
- `APPS_SCRIPT_SECRET`: Chuỗi bí mật khớp với Script Properties trong Apps Script
- `BOOTSTRAP_ADMIN_EMAIL`: Email quản trị viên đầu tiên (ví dụ `danghai87ht@gmail.com`)
- `GOOGLE_SPREADSHEET_ID` *(tùy chọn)*
- `GOOGLE_DRIVE_FOLDER_ID` *(tùy chọn)*

### Bước 3: Thêm tên miền Vercel vào Firebase Authorized Domains (Bắt buộc)
1. Deploy dự án lên Vercel để nhận tên miền chính thức (ví dụ `so-van-ban-ba-vi.vercel.app`, hoặc tên miền riêng của trường nếu có).
2. Mở **Firebase Console** (`https://console.firebase.google.com`) → chọn project **`gen-lang-client-0855949093`** (hoặc project Firebase riêng của bạn nếu bạn cấu hình qua `VITE_FIREBASE_*`).
3. Vào **Authentication → Settings → Authorized domains** → nhấn **Add domain**.
4. Thêm tên miền Vercel của bạn (ví dụ `so-van-ban-ba-vi.vercel.app`) và tên miền riêng (nếu dùng).
   - *Lưu ý*: Khi mở ứng dụng bằng URL chưa cấp phép, màn hình đăng nhập sẽ tự hiển thị đúng tên miền cần thêm kèm nút **Sao chép** để bạn dán nhanh vào Firebase Console.
5. Kiểm tra **Authentication → Sign-in method** đảm bảo **Google** đang ở trạng thái **Enabled**.

*(Ghi chú: Nếu dùng Vercel Preview URL ngẫu nhiên `...-git-....vercel.app`, mỗi URL preview có hostname khác nhau — nên đăng nhập trên Production domain cố định hoặc thêm domain preview cụ thể vào Authorized domains.)*

---

## 2. Biến môi trường cần cấu hình trên Server (AI Studio Secrets / `.env`)

**Tuyệt đối không đặt các biến bí mật với tiền tố `VITE_` hoặc đưa xuống trình duyệt.**

| Biến môi trường | Bắt buộc | Mô tả |
|---|---|---|
| `APPS_SCRIPT_URL` | Có | URL Web App sau khi triển khai `apps-script/Code.gs` (`https://script.google.com/macros/s/.../exec`) |
| `APPS_SCRIPT_SECRET` | Có | Chuỗi bí mật khớp với `APPS_SCRIPT_SECRET` trong Script Properties của Apps Script |
| `BOOTSTRAP_ADMIN_EMAIL` | Khuyến nghị | Email Google quản trị viên đầu tiên (mặc định `danghai87ht@gmail.com`) |
| `GOOGLE_SPREADSHEET_ID` | Tùy chọn | ID file `CSDL_SO_THEO_DOI_CONG_VAN_BA_VI` (tự động tạo nếu để trống) |
| `GOOGLE_DRIVE_FOLDER_ID` | Tùy chọn | ID thư mục `SO THEO DOI CONG VAN - TH&THCS BA VI` (tự động tạo nếu để trống) |

---

## 3. Hướng dẫn triển khai Google Apps Script (`apps-script/Code.gs`)

1. Truy cập **https://script.google.com** bằng tài khoản Google quản trị của nhà trường → Nhấn **Dự án mới**.
2. Mở file `apps-script/Code.gs` trong dự án này (hoặc nhấn **Sao chép mã Code.gs** ngay trong mục **Cài đặt** của ứng dụng web) → Dán toàn bộ vào trình soạn thảo `Code.gs` và nhấn Lưu.
3. Vào **Project Settings (biểu tượng bánh răng)** → **Script Properties (Thuộc tính tập lệnh)** → **Add script property**:
   - Property: `APPS_SCRIPT_SECRET`
   - Value: Chuỗi bí mật mạnh (ví dụ 32 ký tự ngẫu nhiên).
4. Nhấn **Deploy (Triển khai)** → **New deployment (Tùy chọn triển khai mới)** → Chọn loại **Web app (Ứng dụng web)**:
   - Description: `API So theo doi van ban TH&THCS Ba Vi`
   - Execute as: **Me (Tôi)**
   - Who has access: **Anyone (Bất kỳ ai)** *(bảo vệ bằng `APPS_SCRIPT_SECRET` và chỉ backend Node.js được phép gọi)*.
5. Nhấn **Deploy**, cấp quyền truy cập Google Drive và Google Sheets cho tài khoản của bạn.
6. Sao chép **Web app URL** (`/exec`) → Cấu hình `APPS_SCRIPT_URL` và `APPS_SCRIPT_SECRET` trong AI Studio Secrets (hoặc nhập trực tiếp ở trang **Cài đặt** khi đăng nhập bằng email Admin).
7. Nhấn **Khởi tạo Drive & Sheets** trong trang **Cài đặt** để tự động tạo:
   - Thư mục gốc: `SO THEO DOI CONG VAN - TH&THCS BA VI`
   - 5 thư mục con: `DATABASE`, `PDF_SO_THEO_DOI`, `EXCEL_XUAT_DU_LIEU`, `SAO_LUU`, `FILE_DINH_KEM`
   - 01 file Google Sheets duy nhất trong `DATABASE`: `CSDL_SO_THEO_DOI_CONG_VAN_BA_VI` với đủ 8 sheet (`VAN_BAN`, `CAP_SO`, `KHO_SO`, `DANH_MUC`, `NGUOI_DUNG`, `NHAT_KY`, `CAU_HINH`, `SAO_LUU`).

---

## 4. Hướng dẫn kích hoạt sao lưu tự động định kỳ

1. Trong dự án Google Apps Script, chọn mục **Triggers (Trình kích hoạt)** ở thanh bên trái.
2. Nhấn **+ Add Trigger**.
3. Chọn hàm: `autoBackupTrigger`.
4. Chọn nguồn sự kiện: `Time-driven` → Chọn **Day timer** (hằng ngày) hoặc **Week timer** (hằng tuần).

---

## 5. Quyền cần cấp và kiểm tra trước khi vận hành

1. **Firebase Authentication**:
   - Đã bật **Google** trong *Authentication → Sign-in method*.
   - Đã thêm tên miền triển khai (Cloud Run / AI Studio preview URL / Vercel) vào *Authorized domains*.
2. **Google Apps Script (`apps-script/Code.gs`)**:
   - Khi nhấn **Deploy → Web app**, cấp đủ 2 quyền cho tài khoản Google quản trị:
     - **Google Sheets** (`SpreadsheetApp`): đọc/ghi toàn bộ 8 sheet trong `CSDL_SO_THEO_DOI_CONG_VAN_BA_VI`.
     - **Google Drive** (`DriveApp`): tạo/đọc thư mục `SO THEO DOI CONG VAN - TH&THCS BA VI`, xuất PDF/Backup.
   - Thiết lập **Execute as: Me (Tôi)** và **Who has access: Anyone (Bất kỳ ai)** để backend Node.js gọi được qua HTTPS với `APPS_SCRIPT_SECRET`.
3. **Trang CÀI ĐẶT HỆ THỐNG (chỉ ADMIN)**:
   - Sau khi lưu `APPS_SCRIPT_URL` và `APPS_SCRIPT_SECRET`, nhấn **KIỂM TRA KẾT NỐI** để backend thực hiện kiểm tra thật Firebase, Apps Script, Google Sheets, Google Drive, `LockService` cấp số và module PDF.

---

## 6. Bảng kiểm thử xác minh hệ thống

| STT | Chức năng | Dữ liệu / Kịch bản kiểm thử | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|---|
| 1 | API chưa đăng nhập | `GET /api/documents`, `POST /api/numbering/issue`, `POST /api/system/diagnose` không có token | Trả về `401 Unauthorized` | Trả về HTTP 401 với thông báo thiếu Bearer ID token | **PASS** |
| 2 | Chống SSRF cấu hình URL | Nhập `http://...` hoặc `https://127.0.0.1/...` vào `APPS_SCRIPT_URL` | Từ chối URL không hợp lệ | `validateAppsScriptUrl` trả `valid: false`, chỉ cho phép `https://script.google.com/.../exec` | **PASS** |
| 3 | Xuất PDF A4 ngang & Ngày/tháng VB | Tạo PDF mẫu với dữ liệu ISO/Date/VN date | Chỉ hiển thị `DD/MM/YYYY` (không kèm giờ), sinh PDF Unicode chuẩn | Sinh file PDF hợp lệ, `Ngày/ tháng VB`, `Ngày chuyển`, `Ngày in` chỉ hiển thị ngày/tháng/năm | **PASS** |
| 4 | Nhập Excel cũ & lọc dòng trống | File Excel có 3 dòng dữ liệu + 1.000 dòng trống | Bỏ qua 1.000 dòng trống, tách Hợp lệ / Trùng / Lỗi | `total: 3, valid: 1, dup: 1, err: 1` | **PASS** |
| 5 | Xuất file Excel mẫu sổ | Xuất dữ liệu mẫu `TRƯỜNG TH&THCS BA VÌ` | Sinh buffer `.xlsx` chuẩn 11 cột | Sinh file `.xlsx` hợp lệ | **PASS** |
| 6 | Thống nhất tên đơn vị | Quét toàn bộ mã nguồn tìm tên cũ | 0 lần xuất hiện tên cũ | Kết quả quét sạch tên cũ | **PASS** |
| 7 | Biên dịch TypeScript & ESLint | Chạy `tsc --noEmit`, `vite build`, `npm run lint` | Không lỗi kiểu dữ liệu hay cú pháp | Tất cả kiểm tra đều đạt | **PASS** |
| 8–22 | Kiểm thử tương tác E2E trên Google Sheets thật | Yêu cầu cấu hình `APPS_SCRIPT_URL` & `APPS_SCRIPT_SECRET` thực tế | Nút **KIỂM TRA KẾT NỐI** xác nhận thành công toàn bộ 6 thành phần | Chờ cấu hình URL/Secret thực tế (không báo kết nối ảo khi chưa kiểm tra) | **CHỜ CẤU HÌNH THẬT** |

