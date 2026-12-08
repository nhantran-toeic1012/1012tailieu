import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Database,
  FilePlus2,
  Link2,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ACCESS_CATEGORIES,
  AccessCategory,
  FolderItem,
  StorageSource,
} from '../types/portal';
import {
  detectFileFormat,
  formatFileSize,
  parseTitleFromFilename,
  suggestMaterialCode,
} from '../utils/portalLogic';
import { GoogleAccountProfile } from '../services/googleAuthService';
import { GoogleSignInButton } from './GoogleSignInButton';

export interface StagedUploadFileItem {
  localId: string;
  file: File;
  title: string;
  code: string;
  folder: string;
  accessCategory: AccessCategory;
  fileKey: string;
  description: string;
}

export interface StagedUrlPayload {
  title: string;
  code: string;
  folder: string;
  accessCategory: AccessCategory;
  fileKey: string;
  description: string;
  url: string;
}

interface UploadModalProps {
  open: boolean;
  folders: FolderItem[];
  defaultFolder: string;
  existingCodes: string[];
  isDriveSignedIn: boolean;
  googleProfile: GoogleAccountProfile | null;
  onGoogleSignIn: () => Promise<void>;
  onClose: () => void;
  onUploadFiles: (
    items: StagedUploadFileItem[],
    storageTarget: StorageSource,
  ) => Promise<void>;
  onAddExternalUrl: (payload: StagedUrlPayload) => Promise<void>;
}

const CUSTOM_CATEGORY_VALUE = '__custom__';

export function UploadModal({
  open,
  folders,
  defaultFolder,
  existingCodes,
  isDriveSignedIn,
  googleProfile,
  onGoogleSignIn,
  onClose,
  onUploadFiles,
  onAddExternalUrl,
}: UploadModalProps) {
  const [activeTab, setActiveTab] = useState<'files' | 'url'>('files');
  const [storageTarget, setStorageTarget] = useState<'supabase' | 'gdrive'>('supabase');
  const [stagedFiles, setStagedFiles] = useState<StagedUploadFileItem[]>([]);
  const [dragOver, setDragOver] = useState(false);

  // URL form state
  const [urlValue, setUrlValue] = useState('');
  const [urlTitle, setUrlTitle] = useState('');
  const [urlFolder, setUrlFolder] = useState('');
  const [customUrlFolder, setCustomUrlFolder] = useState('');
  const [urlCode, setUrlCode] = useState('');
  const [urlAccess, setUrlAccess] = useState<AccessCategory>('Bản học viên');
  const [urlFileKey, setUrlFileKey] = useState('');
  const [urlDesc, setUrlDesc] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initialFolder =
    defaultFolder && defaultFolder !== 'all'
      ? defaultFolder
      : folders[0]?.name || 'Smart Listening';

  useEffect(() => {
    if (!open) return;
    setActiveTab('files');
    setStorageTarget('supabase');
    setStagedFiles([]);
    setDragOver(false);
    setUrlValue('');
    setUrlTitle('');
    setUrlFolder(initialFolder);
    setCustomUrlFolder('');
    setUrlCode(suggestMaterialCode(initialFolder, existingCodes));
    setUrlAccess('Bản học viên');
    setUrlFileKey('');
    setUrlDesc('');
    setSubmitting(false);
    setErrorMsg('');
  }, [open, initialFolder]);

  if (!open) return null;

  const appendFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const runningCodes = [
      ...existingCodes,
      ...stagedFiles.map((item) => item.code),
    ];

    const additions: StagedUploadFileItem[] = incoming.map((file, idx) => {
      const code = suggestMaterialCode(initialFolder, runningCodes);
      runningCodes.push(code);
      return {
        localId: `${Date.now()}_${idx}_${file.name}`,
        file,
        title: parseTitleFromFilename(file.name),
        code,
        folder: initialFolder,
        accessCategory: 'Bản học viên',
        fileKey: '',
        description: '',
      };
    });

    setStagedFiles((prev) => [...prev, ...additions]);
    setErrorMsg('');
  };

  const updateStagedItem = (
    localId: string,
    patch: Partial<StagedUploadFileItem>,
  ) => {
    setStagedFiles((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    );
  };

  const handleSubmitFiles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stagedFiles.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất 1 tệp để tải lên.');
      return;
    }
    if (storageTarget === 'gdrive' && !isDriveSignedIn) {
      setErrorMsg('Vui lòng đăng nhập Google trước khi lưu lên Google Drive.');
      return;
    }
    const invalid = stagedFiles.find((item) => !item.title.trim());
    if (invalid) {
      setErrorMsg(`Vui lòng nhập tiêu đề cho tệp "${invalid.file.name}".`);
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      await onUploadFiles(stagedFiles, storageTarget);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tải tài liệu lên.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveFolder =
      urlFolder === CUSTOM_CATEGORY_VALUE
        ? customUrlFolder.trim() || 'Smart Listening'
        : urlFolder;

    if (!urlValue.trim()) {
      setErrorMsg('Vui lòng nhập đường link tài liệu.');
      return;
    }
    if (!urlTitle.trim()) {
      setErrorMsg('Vui lòng nhập Tiêu đề tài liệu.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      await onAddExternalUrl({
        title: urlTitle.trim(),
        code: urlCode.trim() || suggestMaterialCode(effectiveFolder, existingCodes),
        folder: effectiveFolder,
        accessCategory: urlAccess,
        fileKey: urlFileKey.trim(),
        description: urlDesc.trim(),
        url: urlValue.trim(),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu đường link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1A1A1A]/50 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-3xl max-h-[92vh] bg-white rounded-[20px] border border-[#F2C6C6] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2
              id="upload-modal-title"
              className="font-display text-lg font-bold text-[#1A1A1A]"
            >
              Tải tài liệu giảng dạy lên hệ thống
            </h2>
            <p className="text-xs text-[#6E3B41] mt-0.5">
              Hỗ trợ kéo thả hàng loạt (.html, .pdf, .docx, .xlsx, .tex, .mp3, .wav, .mp4, ảnh)
              hoặc dán Link ngoài
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại tải tài liệu"
            className="p-1.5 rounded-full text-[#6B1D26] hover:bg-white/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4 pb-2 flex flex-wrap items-center gap-2 border-b border-[#FCE4E4]">
          <button
            type="button"
            onClick={() => {
              setActiveTab('files');
              setErrorMsg('');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'files'
                ? 'bg-[#C93B4B] text-white'
                : 'bg-[#FFF7F7] text-[#6B1D26] border border-[#F2C6C6]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tải tệp lên (Hàng loạt)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('url');
              setErrorMsg('');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'url'
                ? 'bg-[#C93B4B] text-white'
                : 'bg-[#FFF7F7] text-[#6B1D26] border border-[#F2C6C6]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Thêm bằng đường link (URL)</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'files' ? (
            <form id="upload-files-form" onSubmit={handleSubmitFiles} className="space-y-4">
              {/* Storage Destination Selector */}
              <div className="rounded-[16px] border border-[#F2D2D2] bg-[#FFF7F7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#1A1A1A]">Nơi lưu trữ tệp gốc</p>
                  <p className="text-xs text-[#6E3B41] mt-0.5">
                    {storageTarget === 'supabase'
                      ? 'Đẩy trực tiếp vào Supabase Storage bucket "documents" và bảng "materials".'
                      : 'Tải lên thư mục TOEIC 1012 trên Google Drive và đồng bộ danh mục lên Supabase.'}
                  </p>
                </div>

                <div className="inline-flex items-center p-1 rounded-full bg-white border border-[#F2C6C6] shrink-0">
                  <button
                    type="button"
                    onClick={() => setStorageTarget('supabase')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      storageTarget === 'supabase'
                        ? 'bg-[#C93B4B] text-white'
                        : 'text-[#6E3B41] hover:text-[#1A1A1A]'
                    }`}
                  >
                    <Database className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Supabase</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStorageTarget('gdrive')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      storageTarget === 'gdrive'
                        ? 'bg-[#C93B4B] text-white'
                        : 'text-[#6E3B41] hover:text-[#1A1A1A]'
                    }`}
                  >
                    <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Google Drive</span>
                  </button>
                </div>
              </div>

              {storageTarget === 'gdrive' && !isDriveSignedIn && (
                <div className="rounded-[16px] border border-[#F28482] bg-[#FFF7F7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-[#6B1D26] font-medium">
                    Bạn cần đăng nhập tài khoản Google để tải tệp trực tiếp lên Google Drive.
                  </p>
                  <GoogleSignInButton onClick={onGoogleSignIn} />
                </div>
              )}

              {storageTarget === 'gdrive' && isDriveSignedIn && googleProfile && (
                <div className="rounded-[14px] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-xs text-[#166534] font-medium">
                  Đang kết nối Google Drive: <strong>{googleProfile.email}</strong>
                </div>
              )}

              {/* Drag & Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (e.dataTransfer.files) appendFiles(e.dataTransfer.files);
                }}
                className={`rounded-[18px] border-2 border-dashed p-7 text-center transition-colors ${
                  dragOver
                    ? 'border-[#C93B4B] bg-[#FCE4E4]/50'
                    : 'border-[#F28482] bg-[#FFF7F7]/70'
                }`}
              >
                <div className="w-12 h-12 mx-auto rounded-2xl bg-white border border-[#F2C6C6] text-[#C93B4B] flex items-center justify-center mb-3">
                  <FilePlus2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <p className="font-display text-sm font-bold text-[#1A1A1A]">
                  Kéo và thả nhiều tệp vào đây (10–20 tệp cùng lúc)
                </p>
                <p className="text-xs text-[#6E3B41] mt-1">
                  {storageTarget === 'supabase'
                    ? 'Tệp sẽ được đẩy lên bucket "documents" và ghi nhận vào bảng "materials".'
                    : 'Tệp sẽ được tải trực tiếp lên thư mục TOEIC 1012 trên Google Drive.'}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  accept=".html,.htm,.pdf,.docx,.doc,.xlsx,.xls,.tex,.mp3,.wav,.m4a,.mp4,.webm,.png,.jpg,.jpeg,.webp,.gif"
                  onChange={(e) => {
                    if (e.target.files) appendFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 px-5 py-2 rounded-full bg-white border border-[#F28482] hover:border-[#C93B4B] text-xs font-semibold text-[#6B1D26] transition-colors cursor-pointer"
                >
                  Chọn tệp từ máy tính
                </button>
              </div>

              {/* Staged File List */}
              {stagedFiles.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-bold text-[#6B1D26]">
                    Hàng đợi tải lên ({stagedFiles.length} tệp)
                  </p>

                  {stagedFiles.map((item) => {
                    const detected = detectFileFormat(item.file.name);
                    return (
                      <div
                        key={item.localId}
                        className="rounded-[16px] border border-[#F2D2D2] bg-white p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-mono font-semibold text-[#C93B4B] truncate">
                              {item.file.name} · .{detected.extension.toUpperCase()} ·{' '}
                              {formatFileSize(item.file.size)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setStagedFiles((prev) =>
                                prev.filter((x) => x.localId !== item.localId),
                              )
                            }
                            aria-label={`Xóa tệp ${item.file.name} khỏi hàng đợi`}
                            className="p-1.5 rounded-full text-[#6E3B41] hover:text-[#B81D24] hover:bg-[#FEE2E2] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                          <div className="sm:col-span-5">
                            <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                              Tiêu đề tài liệu *
                            </label>
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                updateStagedItem(item.localId, { title: e.target.value })
                              }
                              required
                              className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] focus:bg-white px-3 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                              Danh mục / Thư mục
                            </label>
                            <select
                              value={item.folder}
                              onChange={(e) => {
                                const folder = e.target.value;
                                updateStagedItem(item.localId, {
                                  folder,
                                  code: suggestMaterialCode(folder, existingCodes),
                                });
                              }}
                              className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] px-3 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                            >
                              {folders.map((f) => (
                                <option key={f.id} value={f.name}>
                                  {f.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                              Mã ID
                            </label>
                            <input
                              type="text"
                              value={item.code}
                              onChange={(e) =>
                                updateStagedItem(item.localId, { code: e.target.value })
                              }
                              className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] px-3 py-2 text-xs font-mono font-bold text-[#C93B4B] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                              Phân loại
                            </label>
                            <select
                              value={item.accessCategory}
                              onChange={(e) =>
                                updateStagedItem(item.localId, {
                                  accessCategory: e.target.value as AccessCategory,
                                })
                              }
                              className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] px-2.5 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                            >
                              {ACCESS_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                              Mã Key khóa riêng (Tùy chọn)
                            </label>
                            <input
                              type="text"
                              value={item.fileKey}
                              onChange={(e) =>
                                updateStagedItem(item.localId, { fileKey: e.target.value })
                              }
                              placeholder="Để trống nếu mở tự do..."
                              className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] px-3 py-1.5 text-xs font-mono text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                              Mô tả ngắn (Tùy chọn)
                            </label>
                            <input
                              type="text"
                              value={item.description}
                              onChange={(e) =>
                                updateStagedItem(item.localId, {
                                  description: e.target.value,
                                })
                              }
                              placeholder="Ghi chú nội dung buổi học..."
                              className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] px-3 py-1.5 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </form>
          ) : (
            <form id="upload-url-form" onSubmit={handleSubmitUrl} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                  Đường link tài liệu (GitHub Pages, Quizlet, YouTube, PDF...) *
                </label>
                <input
                  type="url"
                  value={urlValue}
                  onChange={(e) => setUrlValue(e.target.value)}
                  placeholder="https://toeic1012.github.io/..."
                  required
                  className="w-full rounded-[14px] border border-[#F28482] bg-[#FFF7F7] focus:bg-white px-4 py-2.5 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                    Tiêu đề tài liệu *
                  </label>
                  <input
                    type="text"
                    value={urlTitle}
                    onChange={(e) => setUrlTitle(e.target.value)}
                    placeholder="Ví dụ: ETS 2026 — Full Test 01 Online"
                    required
                    className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] focus:bg-white px-4 py-2.5 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                    Danh mục / Thư mục
                  </label>
                  <select
                    value={urlFolder}
                    onChange={(e) => {
                      const next = e.target.value;
                      setUrlFolder(next);
                      if (next !== CUSTOM_CATEGORY_VALUE) {
                        setUrlCode(suggestMaterialCode(next, existingCodes));
                      }
                    }}
                    className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-4 py-2.5 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  >
                    {folders.map((f) => (
                      <option key={f.id} value={f.name}>
                        {f.name}
                      </option>
                    ))}
                    <option value={CUSTOM_CATEGORY_VALUE}>+ Nhập danh mục mới...</option>
                  </select>
                </div>
              </div>

              {urlFolder === CUSTOM_CATEGORY_VALUE && (
                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                    Tên danh mục mới
                  </label>
                  <input
                    type="text"
                    value={customUrlFolder}
                    onChange={(e) => setCustomUrlFolder(e.target.value)}
                    placeholder="Nhập tên chuyên đề..."
                    className="w-full rounded-[14px] border border-[#F28482] bg-[#FFF7F7] px-4 py-2.5 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                    Mã ID
                  </label>
                  <input
                    type="text"
                    value={urlCode}
                    onChange={(e) => setUrlCode(e.target.value)}
                    className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-4 py-2 text-sm font-mono font-bold text-[#C93B4B] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                    Phân loại học liệu
                  </label>
                  <select
                    value={urlAccess}
                    onChange={(e) => setUrlAccess(e.target.value as AccessCategory)}
                    className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-3 py-2 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  >
                    {ACCESS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                    Mã Key khóa (Tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={urlFileKey}
                    onChange={(e) => setUrlFileKey(e.target.value)}
                    placeholder="Để trống nếu mở"
                    className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-3 py-2 text-sm font-mono text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                  Mô tả ngắn
                </label>
                <textarea
                  rows={2}
                  value={urlDesc}
                  onChange={(e) => setUrlDesc(e.target.value)}
                  placeholder="Ghi chú hướng dẫn cho học viên..."
                  className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-4 py-2 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                />
              </div>
            </form>
          )}

          {errorMsg && (
            <p role="alert" className="text-xs font-semibold text-[#B81D24]">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FFF7F7] border-t border-[#FCE4E4] flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-[#6E3B41]">
            {activeTab === 'files'
              ? stagedFiles.length === 0
                ? 'Chưa có tệp nào trong hàng đợi'
                : `Sẵn sàng tải lên ${stagedFiles.length} tệp`
              : 'Lưu liên kết trực tuyến vào bảng materials'}
          </p>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2 rounded-full bg-white border border-[#F2C6C6] text-[#6E3B41] font-semibold text-xs hover:text-[#1A1A1A] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form={activeTab === 'files' ? 'upload-files-form' : 'upload-url-form'}
              disabled={submitting || (activeTab === 'files' && stagedFiles.length === 0)}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs transition-colors cursor-pointer disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <span>Lưu tài liệu</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
