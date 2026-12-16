import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import * as XLSX from 'xlsx';
import type { IncomingDocRecord } from '../src/types.ts';
import { formatVnDateOnly } from './dateFormat.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveFontFile(fileName: string): string {
  const candidates = [
    path.resolve(process.cwd(), 'server', 'fonts', fileName),
    path.resolve(__dirname, 'fonts', fileName),
    path.resolve('/usr/share/fonts/truetype/noto', fileName),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return '';
}

export function buildIncomingExcelBuffer(options: {
  tenTruong: string;
  schoolYear: string;
  documents: IncomingDocRecord[];
}): Buffer {
  const wb = XLSX.utils.book_new();
  const headerRows: any[][] = [
    [options.tenTruong.toUpperCase()],
    ['SỔ THEO DÕI CÔNG VĂN GỬI ĐẾN'],
    [`NĂM HỌC ${options.schoolYear}`],
    [],
    [
      'STT',
      'Số CV',
      'Ngày ban hành',
      'Cơ quan ban hành',
      'Nội dung công văn',
      'Ngày nhận',
      'Người nhận',
      'Người triển khai thực hiện',
      'Ghi chú',
    ],
  ];

  const dataRows = options.documents.map((doc, idx) => [
    doc.stt > 0 ? doc.stt : idx + 1,
    [doc.soCv, doc.kyHieuCv].filter(Boolean).join(' '),
    formatVnDateOnly(doc.ngayBanHanh),
    doc.coQuanBanHanh,
    doc.noiDung,
    formatVnDateOnly(doc.ngayNhan),
    doc.nguoiNhan,
    doc.nguoiTrienKhai,
    doc.ghiChu,
  ]);

  const ws = XLSX.utils.aoa_to_sheet([...headerRows, ...dataRows]);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 14 },
    { wch: 24 },
    { wch: 46 },
    { wch: 14 },
    { wch: 20 },
    { wch: 26 },
    { wch: 22 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, `CV_DEN_${options.schoolYear}`.slice(0, 31));
  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}

export async function generateIncomingPdfBuffer(options: {
  coQuanChuQuan: string;
  tenTruong: string;
  schoolYear: string;
  nguoiLapSo: string;
  thuTruongDonVi: string;
  documents: IncomingDocRecord[];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: 28, bottom: 34, left: 26, right: 26 },
      bufferPages: true,
      info: {
        Title: `SỔ THEO DÕI CÔNG VĂN GỬI ĐẾN - NĂM HỌC ${options.schoolYear}`,
        Author: options.tenTruong,
        Creator: 'Hệ thống Quản lý Văn bản - Trường TH&THCS Ba Vì',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const fontRegularPath = resolveFontFile('NotoSerif-Regular.ttf');
    const fontBoldPath = resolveFontFile('NotoSerif-Bold.ttf');
    const fontItalicPath = resolveFontFile('NotoSerif-Italic.ttf');

    const hasNoto = Boolean(fontRegularPath && fontBoldPath);
    if (hasNoto) {
      doc.registerFont('SerifRegular', fontRegularPath);
      doc.registerFont('SerifBold', fontBoldPath);
      doc.registerFont('SerifItalic', fontItalicPath || fontRegularPath);
    }
    const fRegular = hasNoto ? 'SerifRegular' : 'Times-Roman';
    const fBold = hasNoto ? 'SerifBold' : 'Times-Bold';
    const fItalic = hasNoto ? 'SerifItalic' : 'Times-Italic';

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const left = doc.page.margins.left;
    const right = pageWidth - doc.page.margins.right;
    const contentWidth = right - left;
    const bottomLimit = pageHeight - doc.page.margins.bottom - 20;

    // 9 columns strictly matching "SỔ THEO DÕI CÔNG VĂN GỬI ĐẾN"
    const baseColumns = [
      { key: 'stt', label: 'STT', width: 28, align: 'center' as const },
      { key: 'soCv', label: 'Số CV', width: 68, align: 'center' as const },
      { key: 'ngayBanHanh', label: 'Ngày ban hành', width: 66, align: 'center' as const },
      { key: 'coQuanBanHanh', label: 'Cơ quan ban hành', width: 108, align: 'left' as const },
      { key: 'noiDung', label: 'Nội dung công văn', width: 205, align: 'left' as const },
      { key: 'ngayNhan', label: 'Ngày nhận', width: 64, align: 'center' as const },
      { key: 'nguoiNhan', label: 'Người nhận', width: 78, align: 'left' as const },
      { key: 'nguoiTrienKhai', label: 'Người triển khai thực hiện', width: 105, align: 'left' as const },
      { key: 'ghiChu', label: 'Ghi chú', width: 68, align: 'left' as const },
    ];

    const totalW = baseColumns.reduce((acc, c) => acc + c.width, 0);
    const scale = contentWidth / totalW;
    const columns = baseColumns.map((c) => ({ ...c, width: c.width * scale }));

    doc.font(fRegular).fontSize(10).text(options.coQuanChuQuan.toUpperCase(), left, 26, { width: 220, align: 'center' });
    doc.font(fBold).fontSize(10.5).text(options.tenTruong.toUpperCase(), left, 40, { width: 220, align: 'center' });
    doc.moveTo(left + 55, 55).lineTo(left + 165, 55).lineWidth(0.7).stroke();

    doc.font(fBold).fontSize(13.5).text('SỔ THEO DÕI CÔNG VĂN GỬI ĐẾN', left, 64, { width: contentWidth, align: 'center' });
    doc.font(fBold).fontSize(11).text(`NĂM HỌC ${options.schoolYear}`, left, 83, { width: contentWidth, align: 'center' });

    let y = 108;

    const drawTableHeader = (startY: number): number => {
      doc.font(fBold).fontSize(8.5);
      let headerH = 26;
      for (const col of columns) {
        const h = doc.heightOfString(col.label, { width: col.width - 6, align: 'center' }) + 10;
        if (h > headerH) headerH = h;
      }
      let x = left;
      for (const col of columns) {
        doc.rect(x, startY, col.width, headerH).fillAndStroke('#e2e8f0', '#0f172a');
        doc.fillColor('#0f172a');
        const textH = doc.heightOfString(col.label, { width: col.width - 6, align: 'center' });
        doc.text(col.label, x + 3, startY + (headerH - textH) / 2, {
          width: col.width - 6,
          align: 'center',
        });
        x += col.width;
      }
      return startY + headerH;
    };

    y = drawTableHeader(y);

    if (options.documents.length === 0) {
      doc.rect(left, y, contentWidth, 28).stroke('#0f172a');
      doc.font(fItalic).fontSize(9).fillColor('#475569').text('Chưa có công văn đến nào được ghi sổ trong năm học này.', left, y + 8, {
        width: contentWidth,
        align: 'center',
      });
      y += 28;
    } else {
      const maxSinglePageContentH = bottomLimit - (doc.page.margins.top + 36);
      for (let i = 0; i < options.documents.length; i++) {
        const item = options.documents[i];
        const rowValues: Record<string, string> = {
          stt: String(item.stt > 0 ? item.stt : i + 1),
          soCv: [item.soCv, item.kyHieuCv].filter(Boolean).join(' '),
          ngayBanHanh: formatVnDateOnly(item.ngayBanHanh),
          coQuanBanHanh: item.coQuanBanHanh || '',
          noiDung: item.noiDung || '',
          ngayNhan: formatVnDateOnly(item.ngayNhan),
          nguoiNhan: item.nguoiNhan || '',
          nguoiTrienKhai: item.nguoiTrienKhai || '',
          ghiChu: item.ghiChu || '',
        };

        let rowFontSize = 8.4;
        const measureRowHeight = (fontSize: number): number => {
          doc.font(fRegular).fontSize(fontSize);
          let hMax = 22;
          for (const col of columns) {
            const h = doc.heightOfString(rowValues[col.key] || '', {
              width: col.width - 6,
              align: col.align,
            }) + 10;
            if (h > hMax) hMax = h;
          }
          return hMax;
        };

        let rowH = measureRowHeight(rowFontSize);
        if (rowH > maxSinglePageContentH * 0.75) {
          rowFontSize = 7.4;
          rowH = Math.min(measureRowHeight(rowFontSize), maxSinglePageContentH);
        }

        if (y + rowH > bottomLimit) {
          doc.addPage();
          y = doc.page.margins.top;
          y = drawTableHeader(y);
        }

        let x = left;
        const fill = i % 2 === 1 ? '#f8fafc' : '#ffffff';
        for (const col of columns) {
          doc.rect(x, y, col.width, rowH).fillAndStroke(fill, '#0f172a');
          doc.fillColor('#0f172a').font(fRegular).fontSize(rowFontSize);
          const val = rowValues[col.key] || '';
          const textH = doc.heightOfString(val, { width: col.width - 6, align: col.align });
          const offsetY = y + Math.max(4, (rowH - textH) / 2);
          doc.text(val, x + 3, offsetY, {
            width: col.width - 6,
            align: col.align,
            height: Math.max(12, rowH - 6),
            ellipsis: true,
          });
          x += col.width;
        }
        y += rowH;
      }
    }

    const sigHeight = 105;
    if (y + sigHeight + 16 > bottomLimit) {
      doc.addPage();
      y = doc.page.margins.top + 10;
    } else {
      y += 18;
    }

    const now = new Date();
    const dateLine = `Ba Vì, ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
    const colLeftX = left + 50;
    const colRightX = right - 260;

    doc.font(fItalic).fontSize(9.5).fillColor('#0f172a').text(dateLine, colRightX, y, { width: 220, align: 'center' });
    y += 16;
    doc.font(fBold).fontSize(10).text('NGƯỜI LẬP SỔ', colLeftX, y, { width: 220, align: 'center' });
    doc.font(fBold).fontSize(10).text('THỦ TRƯỞNG ĐƠN VỊ', colRightX, y, { width: 220, align: 'center' });
    y += 14;
    doc.font(fItalic).fontSize(8.5).text('(Ký, ghi rõ họ tên)', colLeftX, y, { width: 220, align: 'center' });
    doc.font(fItalic).fontSize(8.5).text('(Ký tên, đóng dấu)', colRightX, y, { width: 220, align: 'center' });
    y += 52;
    doc.font(fBold).fontSize(10).text(options.nguoiLapSo || '', colLeftX, y, { width: 220, align: 'center' });
    doc.font(fBold).fontSize(10).text(options.thuTruongDonVi || '', colRightX, y, { width: 220, align: 'center' });

    const range = doc.bufferedPageRange();
    const printStamp = `Ngày in: ${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.font(fItalic).fontSize(8).fillColor('#475569');
      doc.text(printStamp, left, pageHeight - 24, { width: 250, align: 'left', lineBreak: false });
      doc.text(`Trang ${i + 1} / ${range.count}`, right - 150, pageHeight - 24, { width: 150, align: 'right', lineBreak: false });
    }

    doc.end();
  });
}
