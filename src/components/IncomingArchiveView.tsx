import React, { useCallback, useEffect, useState } from 'react';
import { FolderOpen, Search, ExternalLink, FileText, RefreshCw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { getCurrentSchoolYear, getSchoolYearOptions } from '../lib/incomingHelpers';
import type { IncomingArchiveFileRecord } from '../types';

interface ArchiveRow extends IncomingArchiveFileRecord {
  soCv?: string;
  noiDung?: string;
  namHoc?: string;
}

interface IncomingArchiveViewProps {
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const IncomingArchiveView: React.FC<IncomingArchiveViewProps> = ({ onNotify }) => {
  const [schoolYear, setSchoolYear] = useState<string>(getCurrentSchoolYear());
  const [fileType, setFileType] = useState<string>('');
  const [searchText, setSearchText] = useState<string>('');
  const [files, setFiles] = useState<ArchiveRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (schoolYear) params.set('namHoc', schoolYear);
      if (fileType) params.set('loaiFile', fileType);
      if (searchText.trim()) params.set('q', searchText.trim());

      const res = await apiFetch<{ ok: boolean; items: ArchiveRow[] }>(
        `/api/incoming/archive?${params.toString()}`
      );
      setFiles(res.items || []);
    } catch (err: any) {
      onNotify('error', err?.message || 'Không tải được kho lưu trữ Google Drive.');
    } finally {
      setLoading(false);
    }
  }, [schoolYear, fileType, searchText, onNotify]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadFiles();
    }, 180);
    return () => clearTimeout(t);
  }, [loadFiles]);

  const fileTypeLabel = (loai: string) => {
    if (loai === 'CONG_VAN_GOC') return 'File công văn gốc';
    if (loai === 'BAO_CAO') return 'Báo cáo thực hiện';
    return 'Phụ lục / Minh chứng';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Kho lưu trữ công văn &amp; báo cáo (Google Drive)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Cây thư mục chuẩn: QUẢN LÝ VĂN BẢN / CÔNG VĂN ĐẾN / NĂM HỌC / Năm / Tháng / File công văn gốc &amp; Báo cáo liên quan.
          </p>
        </div>
        <button
          type="button"
          onClick={loadFiles}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Làm mới
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-600">Tìm tên file, mã hồ sơ, số CV</label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm nhanh trong kho Drive..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600">Năm học</label>
          <select
            value={schoolYear}
            onChange={(e) => setSchoolYear(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {getSchoolYearOptions().map((sy) => (
              <option key={sy} value={sy}>
                {sy}
              </option>
            ))}
            <option value="">Tất cả năm học</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600">Phân loại tệp</label>
          <select
            value={fileType}
            onChange={(e) => setFileType(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Tất cả loại tệp</option>
            <option value="CONG_VAN_GOC">File công văn gốc</option>
            <option value="BAO_CAO">Báo cáo thực hiện</option>
            <option value="PHU_LUC">Phụ lục / Tài liệu liên quan</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
              <th className="px-4 py-3">Tên file trên Google Drive</th>
              <th className="px-4 py-3">Loại tệp</th>
              <th className="px-4 py-3">Hồ sơ công văn</th>
              <th className="px-4 py-3">Thư mục lưu trữ</th>
              <th className="px-4 py-3">Người tải</th>
              <th className="px-4 py-3 text-right">Mở Drive</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  Đang tải danh sách tệp lưu trữ...
                </td>
              </tr>
            ) : files.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  Chưa có tệp nào được lưu trữ trong năm học này.
                </td>
              </tr>
            ) : (
              files.map((f) => (
                <tr key={f.maFile} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-start gap-2">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                      <div>
                        <p className="font-semibold text-slate-900">{f.tenFile}</p>
                        <p className="font-mono-tabular text-[11px] text-slate-500">
                          ID: {f.driveFileId}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">{fileTypeLabel(f.loaiFile)}</td>
                  <td className="px-4 py-3">
                    <p className="font-mono-tabular font-semibold text-blue-800">{f.maHoSo}</p>
                    {f.soCv && <p className="text-[11px] text-slate-500">Số CV: {f.soCv}</p>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <FolderOpen className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{f.thuMucDrive || 'Google Drive'}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{f.nguoiTaiLen}</td>
                  <td className="px-4 py-3 text-right">
                    {f.urlDrive && (
                      <a
                        href={f.urlDrive}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Mở file
                      </a>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
