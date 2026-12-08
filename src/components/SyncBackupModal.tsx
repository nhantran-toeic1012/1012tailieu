import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Database,
  Download,
  Upload,
  X,
} from 'lucide-react';
import { MaterialItem, PortalBackupPayload } from '../types/portal';
import {
  generateMaterialsDataJs,
  generateMaterialsIndexJson,
} from '../utils/portalLogic';

interface SyncBackupModalProps {
  open: boolean;
  materials: MaterialItem[];
  defaultBaseUrl: string;
  isAdmin: boolean;
  onClose: () => void;
  onExportBackup: () => PortalBackupPayload;
  onImportBackup: (payload: PortalBackupPayload) => void;
}

export function SyncBackupModal({
  open,
  materials,
  defaultBaseUrl,
  isAdmin,
  onClose,
  onExportBackup,
  onImportBackup,
}: SyncBackupModalProps) {
  const [activeTab, setActiveTab] = useState<'export_code' | 'backup'>('export_code');
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
  const [exportFormat, setExportFormat] = useState<'js' | 'json'>('js');
  const [studentOnly, setStudentOnly] = useState(false);
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const codeOutput = useMemo(() => {
    if (exportFormat === 'json') {
      return generateMaterialsIndexJson(materials, baseUrl, studentOnly);
    }
    return generateMaterialsDataJs(materials, baseUrl, studentOnly);
  }, [materials, baseUrl, exportFormat, studentOnly]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleDownloadExport = () => {
    const filename = exportFormat === 'json' ? 'materials-index.json' : 'materials-data.js';
    const mime =
      exportFormat === 'json' ? 'application/json;charset=utf-8' : 'text/javascript;charset=utf-8';
    const blob = new Blob([codeOutput], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadFullBackup = () => {
    const payload = onExportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `toeic1012-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError('');
    setImportSuccess('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PortalBackupPayload;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.folders)) {
        throw new Error('Tệp sao lưu không đúng định dạng TOEIC 1012.');
      }
      onImportBackup(parsed);
      setImportSuccess('Đã khôi phục thư mục, cài đặt và mã khóa từ bản sao lưu.');
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Không thể đọc tệp sao lưu JSON.',
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1A1A1A]/50 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-white rounded-[20px] border border-[#F2C6C6] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="sync-modal-title" className="font-display text-lg font-bold text-[#1A1A1A]">
              Đồng bộ Portal Học viên &amp; Sao lưu dữ liệu
            </h2>
            <p className="text-xs text-[#6E3B41] mt-0.5">
              Xuất mảng MATERIALS_DATA / materials-index.json hoặc sao lưu cấu hình giữa các máy
              tính
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại Đồng bộ"
            className="p-1.5 rounded-full text-[#6B1D26] hover:bg-white/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4 pb-2 flex flex-wrap items-center gap-2 border-b border-[#FCE4E4]">
          <button
            type="button"
            onClick={() => setActiveTab('export_code')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              activeTab === 'export_code'
                ? 'bg-[#C93B4B] text-white'
                : 'bg-[#FFF7F7] text-[#6B1D26] border border-[#F2C6C6]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Xuất MATERIALS_DATA / JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('backup')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              activeTab === 'backup'
                ? 'bg-[#C93B4B] text-white'
                : 'bg-[#FFF7F7] text-[#6B1D26] border border-[#F2C6C6]'
            }`}
          >
            <Database className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sao lưu &amp; Khôi phục</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'export_code' ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                    Đường dẫn gốc trên GitHub Pages / Host (dự phòng nếu thiếu Public URL)
                  </label>
                  <input
                    type="url"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    className="w-full rounded-full border border-[#F2C6C6] bg-[#FFF7F7] px-4 py-2 text-xs font-mono text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setExportFormat('js')}
                    className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                      exportFormat === 'js'
                        ? 'bg-[#FCE4E4] border border-[#C93B4B] text-[#6B1D26]'
                        : 'bg-white border border-[#F2C6C6] text-[#6E3B41]'
                    }`}
                  >
                    JS (MATERIALS_DATA)
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('json')}
                    className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                      exportFormat === 'json'
                        ? 'bg-[#FCE4E4] border border-[#C93B4B] text-[#6B1D26]'
                        : 'bg-white border border-[#F2C6C6] text-[#6E3B41]'
                    }`}
                  >
                    JSON (index.json)
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1A1A1A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={studentOnly}
                  onChange={(e) => setStudentOnly(e.target.checked)}
                  className="rounded border-[#F28482] text-[#C93B4B] focus:ring-[#C93B4B]"
                />
                <span>
                  Chỉ xuất tài liệu thuộc nhóm <strong>Bản học viên</strong> (ẩn tài liệu Có đáp
                  án GV &amp; Khóa mật khẩu)
                </span>
              </label>

              <div className="rounded-[18px] border border-[#F2D2D2] overflow-hidden">
                <div className="px-4 py-2.5 bg-[#FCE4E4]/65 border-b border-[#F2D2D2] flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#6B1D26]">
                    {exportFormat === 'json' ? 'materials-index.json' : 'materials-data.js'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#F2C6C6] text-xs font-semibold text-[#6B1D26] cursor-pointer"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copied ? 'Đã sao chép' : 'Sao chép mã'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadExport}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tải xuống</span>
                    </button>
                  </div>
                </div>
                <pre className="p-4 text-xs font-mono text-[#1A1A1A] bg-[#FFF7F7]/50 max-h-80 overflow-auto leading-relaxed">
                  {codeOutput}
                </pre>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-[18px] border border-[#F2D2D2] bg-[#FFF7F7] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#1A1A1A]">
                    Tải xuống tệp sao lưu toàn bộ cấu hình (JSON)
                  </h3>
                  <p className="text-xs text-[#6E3B41] mt-1">
                    Bao gồm danh sách thư mục chuyên đề, mã ID, mã Key, mã học viên và bản chụp
                    danh mục tài liệu từ Supabase.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadFullBackup}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Tải bản sao lưu</span>
                </button>
              </div>

              <div className="rounded-[18px] border border-[#F2D2D2] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#1A1A1A]">
                    Khôi phục cấu hình từ tệp sao lưu (.json)
                  </h3>
                  <p className="text-xs text-[#6E3B41] mt-1">
                    {isAdmin
                      ? 'Nhập lại thư mục, cài đặt bảo mật và mã khóa từ tệp sao lưu trước đó.'
                      : 'Cần mở khóa chế độ Quản trị (PIN 10121406) để khôi phục cấu hình.'}
                  </p>
                </div>

                <input
                  ref={restoreInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleRestoreFile}
                />
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => restoreInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#FFF7F7] border border-[#F28482] text-[#6B1D26] font-display font-semibold text-xs shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Chọn tệp khôi phục</span>
                </button>
              </div>

              {importError && (
                <p role="alert" className="text-xs font-semibold text-[#B81D24]">
                  {importError}
                </p>
              )}
              {importSuccess && (
                <p role="status" className="text-xs font-semibold text-[#15803D]">
                  {importSuccess}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
