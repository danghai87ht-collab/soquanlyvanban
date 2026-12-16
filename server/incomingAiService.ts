import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';
import * as XLSX from 'xlsx';
import { formatVnDateOnly } from './dateFormat.ts';
import type {
  AiDetectedTask,
  AiExtractedAssignee,
  AiIncomingAnalysisResult,
  AiReportRequirement,
  AiSourceQuote,
  IncomingUrgencyLevel,
} from '../src/types.ts';

export const GEMINI_INCOMING_MODEL = 'gemini-4-hydrogen';

export function hasGeminiApiKey(): boolean {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getFileExtension(fileName: string): string {
  return path.extname(String(fileName || '')).toLowerCase();
}

export function inferMimeTypeFromFileName(fileName: string, providedMime?: string): string {
  const ext = getFileExtension(fileName);
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (ext === '.doc') return 'application/msword';
  if (ext === '.xlsx') return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (ext === '.xls') return 'application/vnd.ms-excel';
  if (ext === '.csv') return 'text/csv';
  if (ext === '.txt') return 'text/plain';
  return providedMime || 'application/octet-stream';
}

export async function extractTextFromOfficeOrTextBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ kind: 'text'; text: string } | { kind: 'binary'; mimeType: string; base64: string }> {
  const ext = getFileExtension(fileName);
  const mime = inferMimeTypeFromFileName(fileName, mimeType);

  // PDF and images go directly to Gemini native multimodal OCR/document parser
  if (mime === 'application/pdf' || mime.startsWith('image/')) {
    return {
      kind: 'binary',
      mimeType: mime,
      base64: buffer.toString('base64'),
    };
  }

  // DOCX -> mammoth raw text
  if (ext === '.docx' || mime.includes('wordprocessingml')) {
    const res = await mammoth.extractRawText({ buffer });
    const text = String(res.value || '').trim();
    if (!text) {
      throw new Error('Không trích xuất được nội dung chữ từ file DOCX (file rỗng hoặc chỉ chứa ảnh nhúng).');
    }
    return { kind: 'text', text };
  }

  // DOC -> word-extractor
  if (ext === '.doc' || mime === 'application/msword') {
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    const body = String(doc.getBody() || '').trim();
    const headers = typeof doc.getHeaders === 'function' ? String(doc.getHeaders() || '').trim() : '';
    const footers = typeof doc.getFooters === 'function' ? String(doc.getFooters() || '').trim() : '';
    const combined = [headers, body, footers].filter(Boolean).join('\n\n').trim();
    if (!combined) {
      throw new Error('Không trích xuất được nội dung chữ từ file DOC.');
    }
    return { kind: 'text', text: combined };
  }

  // XLS / XLSX / CSV -> tabular text across all sheets
  if (ext === '.xlsx' || ext === '.xls' || ext === '.csv' || mime.includes('spreadsheetml') || mime === 'application/vnd.ms-excel') {
    const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const parts: string[] = [];
    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName];
      if (!ws) continue;
      const csv = XLSX.utils.sheet_to_csv(ws, { blankrows: false });
      if (csv.trim()) {
        parts.push(`=== SHEET: ${sheetName} ===\n${csv}`);
      }
    }
    const combined = parts.join('\n\n').trim();
    if (!combined) {
      throw new Error('File bảng tính không có dữ liệu văn bản.');
    }
    return { kind: 'text', text: combined };
  }

  // Plain text / HTML / Markdown
  if (mime.startsWith('text/') || ['.txt', '.md', '.html', '.htm'].includes(ext)) {
    const text = buffer.toString('utf-8').trim();
    if (!text) {
      throw new Error('File văn bản rỗng.');
    }
    return { kind: 'text', text };
  }

  throw new Error(
    `Định dạng file "${fileName}" chưa được hỗ trợ phân tích. Hệ thống hỗ trợ: PDF (văn bản & scan), DOC, DOCX, XLS, XLSX, JPG, PNG, TXT.`
  );
}

const INCOMING_ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    soCv: { type: Type.STRING, description: 'Số công văn dạng số/chuỗi, ví dụ "123". Nếu không có ghi "Chưa xác định trong công văn".' },
    kyHieuCv: { type: Type.STRING, description: 'Ký hiệu văn bản phía sau dấu /, ví dụ "/PGDĐT-THCS". Nếu không có thì để chuỗi rỗng "".' },
    ngayBanHanh: { type: Type.STRING, description: 'Ngày ban hành theo định dạng DD/MM/YYYY. Nếu không có trong văn bản để chuỗi rỗng "".' },
    coQuanBanHanh: { type: Type.STRING, description: 'Tên cơ quan ban hành văn bản. Nếu không rõ ghi "Chưa xác định trong công văn".' },
    trichYeu: { type: Type.STRING, description: 'Tên loại và trích yếu nội dung chính của công văn (trung thực, súc tích).' },
    ngayNhan: { type: Type.STRING, description: 'Ngày nhận trên dấu công văn đến nếu có (DD/MM/YYYY), ngược lại để chuỗi rỗng "".' },
    nguoiTiepNhan: { type: Type.STRING, description: 'Người tiếp nhận nếu có ghi trong dấu đến hoặc nơi nhận, ngược lại để chuỗi rỗng "".' },
    doiTuongThucHien: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          tenDoiTuong: { type: Type.STRING },
          laSuyLuan: { type: Type.BOOLEAN },
          canCu: { type: Type.STRING },
        },
        required: ['tenDoiTuong', 'laSuyLuan', 'canCu'],
      },
    },
    nhiemVuTruong: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          tenNhiemVu: { type: Type.STRING },
          noiDungYeuCau: { type: Type.STRING },
          doiTuongThucHien: { type: Type.STRING },
          nguoiPhuTrachDeXuat: { type: Type.STRING },
          boPhanPhoiHop: { type: Type.STRING },
          thoiHanThucHien: { type: Type.STRING, description: 'DD/MM/YYYY hoặc "" nếu văn bản không nêu.' },
          coYeuCauBaoCao: { type: Type.BOOLEAN },
          tenBaoCao: { type: Type.STRING },
          doiTuongLapBaoCao: { type: Type.STRING },
          nguoiTongHop: { type: Type.STRING },
          capNhanBaoCao: { type: Type.STRING },
          hanCuoiBaoCao: { type: Type.STRING, description: 'DD/MM/YYYY hoặc "" nếu không có yêu cầu báo cáo / không nêu hạn.' },
          hinhThucGui: { type: Type.STRING },
          bieuMauKemTheo: { type: Type.STRING },
          mocTrungGian: { type: Type.ARRAY, items: { type: Type.STRING } },
          doanTrichNguon: { type: Type.STRING },
          laSuyLuan: { type: Type.BOOLEAN },
        },
        required: ['tenNhiemVu', 'noiDungYeuCau', 'doiTuongThucHien', 'coYeuCauBaoCao', 'hanCuoiBaoCao', 'doanTrichNguon', 'laSuyLuan'],
      },
    },
    coYeuCauBaoCao: { type: Type.BOOLEAN, description: 'TRUE chỉ khi văn bản thực sự yêu cầu gửi/nộp báo cáo, thống kê, danh sách, minh chứng.' },
    baoCaoPhaiNop: {
      type: Type.OBJECT,
      properties: {
        coYeuCau: { type: Type.BOOLEAN },
        tenBaoCao: { type: Type.STRING },
        doiTuongLap: { type: Type.STRING },
        boPhanTongHop: { type: Type.STRING },
        capNhanBaoCao: { type: Type.STRING },
        hanCuoi: { type: Type.STRING, description: 'DD/MM/YYYY hoặc "" khi coYeuCau=false hoặc văn bản không ghi hạn.' },
        hinhThucGui: { type: Type.STRING },
        hoSoKemTheo: { type: Type.STRING },
        noiDungYeuCau: { type: Type.STRING },
        ghiChu: { type: Type.STRING },
      },
      required: ['coYeuCau', 'tenBaoCao', 'hanCuoi'],
    },
    mocThoiGianTrungGian: { type: Type.ARRAY, items: { type: Type.STRING } },
    mucDoKhan: { type: Type.STRING, description: 'Một trong: BINH_THUONG | KHAN | THUONG_KHAN | HOA_TOC' },
    noiDungLuuY: { type: Type.STRING },
    canKiemTra: { type: Type.BOOLEAN },
    lyDoCanKiemTra: { type: Type.STRING },
    mucDoTinCay: { type: Type.STRING, description: 'CAO | TRUNG_BINH | THAP' },
    phanBietThongTin: {
      type: Type.OBJECT,
      properties: {
        ghiTrucTiep: { type: Type.ARRAY, items: { type: Type.STRING } },
        aiSuyLuan: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['ghiTrucTiep', 'aiSuyLuan'],
    },
    doanTrichCanCu: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          truongThongTin: { type: Type.STRING },
          doanVanBanGoc: { type: Type.STRING },
        },
        required: ['truongThongTin', 'doanVanBanGoc'],
      },
    },
  },
  required: [
    'soCv',
    'kyHieuCv',
    'ngayBanHanh',
    'coQuanBanHanh',
    'trichYeu',
    'doiTuongThucHien',
    'nhiemVuTruong',
    'coYeuCauBaoCao',
    'baoCaoPhaiNop',
    'mucDoKhan',
    'canKiemTra',
    'mucDoTinCay',
    'phanBietThongTin',
    'doanTrichCanCu',
  ],
};

function normalizeUrgency(val: unknown): IncomingUrgencyLevel {
  const s = String(val || '').toUpperCase().trim();
  if (s === 'HOA_TOC') return 'HOA_TOC';
  if (s === 'THUONG_KHAN') return 'THUONG_KHAN';
  if (s === 'KHAN') return 'KHAN';
  return 'BINH_THUONG';
}

function normalizeConfidence(val: unknown): 'CAO' | 'TRUNG_BINH' | 'THAP' {
  const s = String(val || '').toUpperCase().trim();
  if (s === 'CAO') return 'CAO';
  if (s === 'THAP') return 'THAP';
  return 'TRUNG_BINH';
}

export function normalizeIncomingAiResult(raw: any): AiIncomingAnalysisResult {
  const src = raw && typeof raw === 'object' ? raw : {};
  const docHasReport = Boolean(src.coYeuCauBaoCao || src.baoCaoPhaiNop?.coYeuCau);

  const rawReport = src.baoCaoPhaiNop && typeof src.baoCaoPhaiNop === 'object' ? src.baoCaoPhaiNop : {};
  const baoCaoPhaiNop: AiReportRequirement = {
    coYeuCau: docHasReport,
    tenBaoCao: docHasReport ? String(rawReport.tenBaoCao || '').trim() : '',
    doiTuongLap: docHasReport ? String(rawReport.doiTuongLap || '').trim() : '',
    boPhanTongHop: docHasReport ? String(rawReport.boPhanTongHop || '').trim() : '',
    capNhanBaoCao: docHasReport ? String(rawReport.capNhanBaoCao || '').trim() : '',
    hanCuoi: docHasReport ? formatVnDateOnly(rawReport.hanCuoi || '') : '',
    hinhThucGui: docHasReport ? String(rawReport.hinhThucGui || '').trim() : '',
    hoSoKemTheo: docHasReport ? String(rawReport.hoSoKemTheo || '').trim() : '',
    noiDungYeuCau: docHasReport ? String(rawReport.noiDungYeuCau || '').trim() : '',
    ghiChu: docHasReport
      ? String(rawReport.ghiChu || '').trim()
      : 'Không có yêu cầu báo cáo trong văn bản',
  };

  const assignees: AiExtractedAssignee[] = Array.isArray(src.doiTuongThucHien)
    ? src.doiTuongThucHien
        .map((a: any) => ({
          tenDoiTuong: String(a?.tenDoiTuong || '').trim(),
          laSuyLuan: Boolean(a?.laSuyLuan),
          canCu: String(a?.canCu || '').trim(),
        }))
        .filter((a: AiExtractedAssignee) => Boolean(a.tenDoiTuong))
    : [];

  const tasks: AiDetectedTask[] = Array.isArray(src.nhiemVuTruong)
    ? src.nhiemVuTruong
        .map((t: any) => {
          const taskHasReport = docHasReport ? Boolean(t?.coYeuCauBaoCao) : false;
          return {
            tenNhiemVu: String(t?.tenNhiemVu || '').trim(),
            noiDungYeuCau: String(t?.noiDungYeuCau || '').trim(),
            doiTuongThucHien: String(t?.doiTuongThucHien || '').trim(),
            nguoiPhuTrachDeXuat: String(t?.nguoiPhuTrachDeXuat || '').trim(),
            boPhanPhoiHop: String(t?.boPhanPhoiHop || '').trim(),
            thoiHanThucHien: formatVnDateOnly(t?.thoiHanThucHien || ''),
            coYeuCauBaoCao: taskHasReport,
            tenBaoCao: taskHasReport ? String(t?.tenBaoCao || baoCaoPhaiNop.tenBaoCao || '').trim() : '',
            doiTuongLapBaoCao: taskHasReport ? String(t?.doiTuongLapBaoCao || '').trim() : '',
            nguoiTongHop: taskHasReport ? String(t?.nguoiTongHop || '').trim() : '',
            capNhanBaoCao: taskHasReport ? String(t?.capNhanBaoCao || '').trim() : '',
            // Never invent report deadlines when task has no report requirement
            hanCuoiBaoCao: taskHasReport ? formatVnDateOnly(t?.hanCuoiBaoCao || '') : '',
            hinhThucGui: taskHasReport ? String(t?.hinhThucGui || '').trim() : '',
            bieuMauKemTheo: taskHasReport ? String(t?.bieuMauKemTheo || '').trim() : '',
            mocTrungGian: Array.isArray(t?.mocTrungGian)
              ? t.mocTrungGian.map((m: unknown) => String(m || '').trim()).filter(Boolean)
              : [],
            doanTrichNguon: String(t?.doanTrichNguon || '').trim(),
            laSuyLuan: Boolean(t?.laSuyLuan),
          };
        })
        .filter((t: AiDetectedTask) => Boolean(t.tenNhiemVu || t.noiDungYeuCau))
    : [];

  const quotes: AiSourceQuote[] = Array.isArray(src.doanTrichCanCu)
    ? src.doanTrichCanCu
        .map((q: any) => ({
          truongThongTin: String(q?.truongThongTin || '').trim(),
          doanVanBanGoc: String(q?.doanVanBanGoc || '').trim(),
        }))
        .filter((q: AiSourceQuote) => Boolean(q.truongThongTin && q.doanVanBanGoc))
    : [];

  const soCv = String(src.soCv || '').trim() || 'Chưa xác định trong công văn';
  const ngayBanHanh = formatVnDateOnly(src.ngayBanHanh || '');
  const coQuanBanHanh = String(src.coQuanBanHanh || '').trim() || 'Chưa xác định trong công văn';

  const autoCheckReasons: string[] = [];
  if (src.lyDoCanKiemTra && String(src.lyDoCanKiemTra).trim()) {
    autoCheckReasons.push(String(src.lyDoCanKiemTra).trim());
  }
  if (soCv === 'Chưa xác định trong công văn') autoCheckReasons.push('Không xác định rõ Số công văn.');
  if (!ngayBanHanh) autoCheckReasons.push('Chưa trích xuất được Ngày ban hành.');
  if (coQuanBanHanh === 'Chưa xác định trong công văn') autoCheckReasons.push('Chưa xác định rõ Cơ quan ban hành.');

  const canKiemTra = Boolean(src.canKiemTra) || autoCheckReasons.length > 0;

  return {
    soCv,
    kyHieuCv: String(src.kyHieuCv || '').trim(),
    ngayBanHanh,
    coQuanBanHanh,
    trichYeu: String(src.trichYeu || '').trim(),
    ngayNhan: formatVnDateOnly(src.ngayNhan || ''),
    nguoiTiepNhan: String(src.nguoiTiepNhan || '').trim(),
    doiTuongThucHien: assignees,
    nhiemVuTruong: tasks,
    coYeuCauBaoCao: docHasReport,
    baoCaoPhaiNop,
    mocThoiGianTrungGian: Array.isArray(src.mocThoiGianTrungGian)
      ? src.mocThoiGianTrungGian.map((x: unknown) => String(x || '').trim()).filter(Boolean)
      : [],
    mucDoKhan: normalizeUrgency(src.mucDoKhan),
    noiDungLuuY: String(src.noiDungLuuY || '').trim(),
    canKiemTra,
    lyDoCanKiemTra: autoCheckReasons.join(' '),
    mucDoTinCay: normalizeConfidence(src.mucDoTinCay),
    phanBietThongTin: {
      ghiTrucTiep: Array.isArray(src.phanBietThongTin?.ghiTrucTiep)
        ? src.phanBietThongTin.ghiTrucTiep.map((x: unknown) => String(x || '').trim()).filter(Boolean)
        : [],
      aiSuyLuan: Array.isArray(src.phanBietThongTin?.aiSuyLuan)
        ? src.phanBietThongTin.aiSuyLuan.map((x: unknown) => String(x || '').trim()).filter(Boolean)
        : [],
    },
    doanTrichCanCu: quotes,
  };
}

export async function analyzeIncomingDocumentWithAi(input: {
  fileName: string;
  mimeType: string;
  base64: string;
  schoolName?: string;
}): Promise<{ ok: true; analysis: AiIncomingAnalysisResult; extractedCharCount?: number }> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Chưa cấu hình GEMINI_API_KEY hợp lệ trên máy chủ backend. Không thể chạy phân tích AI; file vẫn được tải lên Google Drive để Văn thư nhập/kiểm tra thủ công.'
    );
  }

  const buffer = Buffer.from(input.base64, 'base64');
  if (buffer.length === 0) {
    throw new Error('Nội dung file tải lên rỗng.');
  }

  const prepared = await extractTextFromOfficeOrTextBuffer(buffer, input.fileName, input.mimeType);
  const schoolName = input.schoolName || 'Trường TH&THCS Ba Vì (cấp Tiểu học và Trung học cơ sở)';

  const systemInstruction = `Bạn là trợ lý văn thư - hành chính chuyên nghiệp của ${schoolName}.
Hãy đọc toàn bộ công văn đến (kể cả tiêu đề, bảng biểu, phụ lục, trang scan, chữ ký, dấu đến, phần "Nơi nhận") và trả về JSON chính xác theo schema.

QUY TẮC BẮT BUỘC CHỐNG BỊA DỮ LIỆU:
1. KHÔNG ĐƯỢC BỊA số công văn, ngày ban hành, cơ quan ban hành, người giao hay hạn báo cáo nếu văn bản không nêu rõ.
2. Nếu không thấy thông tin trong văn bản:
   - Trường chữ bắt buộc (soCv, coQuanBanHanh) ghi: "Chưa xác định trong công văn".
   - Các ngày tháng không nêu rõ (ngayBanHanh, ngayNhan, thoiHanThucHien, hanCuoiBaoCao, hanCuoi) PHẢI để chuỗi rỗng "".
3. PHÂN BIỆT NGHIÊM NGẶT thông tin ghi trực tiếp vs AI suy luận hợp lý:
   - Mục ghi trực tiếp: có câu chữ rõ ràng trong công văn.
   - Mục AI suy luận (đánh dấu laSuyLuan=true và liệt kê trong phanBietThongTin.aiSuyLuan): chỉ suy luận theo chức năng nhiệm vụ nhà trường khi công văn không chỉ đích danh từng cá nhân (ví dụ: công tác dạy học THCS -> Tổ chuyên môn THCS / Phó Hiệu trưởng phụ trách chuyên môn; công tác lớp -> GVCN; học phí/tài chính -> Kế toán; Đội TNTP -> Tổng phụ trách Đội; thi cử -> Ban giám hiệu & Tổ chuyên môn...).
   - KHÔNG mặc định mọi văn bản đều gán chung chung cho "Toàn trường". Phải đọc kỹ đối tượng cụ thể.
4. NHẬN DIỆN YÊU CẦU BÁO CÁO:
   - Nếu văn bản CHỈ phổ biến, thông báo, mời họp hoặc hướng dẫn chung mà KHÔNG yêu cầu nộp báo cáo/thống kê/danh sách/minh chứng: ĐẶT coYeuCauBaoCao = false, baoCaoPhaiNop.coYeuCau = false, hanCuoi = "", hanCuoiBaoCao = "", ghi chú rõ "Không có yêu cầu báo cáo trong văn bản". Tuyệt đối KHÔNG tự tạo hạn báo cáo giả.
   - Nếu văn bản CÓ yêu cầu báo cáo/nộp biểu mẫu/tổng hợp số liệu: trích xuất đầy đủ tên báo cáo, người lập, bộ phận tổng hợp, cấp nhận báo cáo, hạn cuối (DD/MM/YYYY), hình thức gửi, biểu mẫu đính kèm và các mốc trung gian.
5. Nếu văn bản scan mờ, thiếu trang, ngày tháng mâu thuẫn hoặc có nhiều mốc thời gian dễ nhầm lẫn: đặt canKiemTra = true, ghi rõ lyDoCanKiemTra và trích dẫn nguyên văn câu gốc vào doanTrichCanCu.`;

  const promptText = `Hãy phân tích công văn đến từ file "${input.fileName}" dành cho ${schoolName}. Trích xuất chính xác toàn bộ thông tin, đối tượng triển khai, nhiệm vụ, yêu cầu báo cáo (nếu có) và trích dẫn đoạn gốc làm căn cứ.`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const parts: any[] = [];
  if (prepared.kind === 'binary') {
    parts.push({
      inlineData: {
        mimeType: prepared.mimeType,
        data: prepared.base64,
      },
    });
    parts.push({ text: promptText });
  } else {
    parts.push({
      text: `${promptText}\n\n=== NỘI DUNG VĂN BẢN TRÍCH XUẤT TỪ FILE ===\n${prepared.text.slice(0, 120000)}`,
    });
  }

  const response = await ai.models.generateContent({
    model: GEMINI_INCOMING_MODEL,
    contents: parts,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: INCOMING_ANALYSIS_SCHEMA,
    },
  });

  const rawText = response.text || '';
  if (!rawText.trim()) {
    throw new Error('AI không trả về dữ liệu phân tích.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Kết quả phân tích từ AI không đúng định dạng JSON.');
  }

  return {
    ok: true,
    analysis: normalizeIncomingAiResult(parsed),
    extractedCharCount: prepared.kind === 'text' ? prepared.text.length : undefined,
  };
}
