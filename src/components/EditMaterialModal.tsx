import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Pencil, Trash2, X } from 'lucide-react';
import {
  ACCESS_CATEGORIES,
  AccessCategory,
  FolderItem,
  MaterialItem,
} from '../types/portal';

interface EditMaterialModalProps {
  material: MaterialItem | null;
  folders: FolderItem[];
  onUploadThumbnailImage: (file: File) => Promise<string>;
  onClose: () => void;
  onSave: (
    material: MaterialItem,
    updates: {
      title: string;
      folder: string;
      code: string;
      accessCategory: AccessCategory;
      allowDownload: boolean;
      fileKey: string;
      description: string;
      thumbnailUrl: string;
    },
  ) => Promise<void>;
}

export function EditMaterialModal({
  material,
  folders,
  onUploadThumbnailImage,
  onClose,
  onSave,
}: EditMaterialModalProps) {
  const [title, setTitle] = useState('');
  const [folder, setFolder] = useState('');
  const [code, setCode] = useState('');
  const [accessCategory, setAccessCategory] = useState<AccessCategory>('Bản học viên');
  const [allowDownload, setAllowDownload] = useState(false);
  const [fileKey, setFileKey] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [thumbError, setThumbError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const thumbInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!material) return;
    setTitle(material.title);
    setFolder(material.folder);
    setCode(material.code);
    setAccessCategory(material.accessCategory);
    setAllowDownload(Boolean(material.allowDownload));
    setFileKey(material.fileKey ?? '');
    setDescription(material.description);
    setThumbnailUrl(material.thumbnailUrl ?? '');
    setThumbError(false);
    setUploadingThumb(false);
    setSaving(false);
    setError('');
  }, [material]);

  if (!material) return null;

  const handleThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingThumb(true);
    setError('');
    try {
      const url = await onUploadThumbnailImage(file);
      setThumbnailUrl(url);
      setThumbError(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải ảnh minh họa lên.',
      );
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Tiêu đề tài liệu không được để trống.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(material, {
        title: title.trim(),
        folder: folder.trim() || material.folder,
        code: code.trim() || material.code,
        accessCategory,
        allowDownload,
        fileKey: fileKey.trim(),
        description: description.trim(),
        thumbnailUrl: thumbnailUrl.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật tài liệu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-material-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1A1A]/50 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg max-h-[92vh] bg-white rounded-[20px] border border-[#F2C6C6] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Pencil className="w-4 h-4 text-[#C93B4B]" aria-hidden="true" />
            <h2
              id="edit-material-modal-title"
              className="font-display text-base font-bold text-[#1A1A1A]"
            >
              Chỉnh sửa tài liệu ({material.code})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại chỉnh sửa"
            className="p-1.5 rounded-full text-[#6B1D26] hover:bg-white/70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
              Tiêu đề tài liệu *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full rounded-[14px] border border-[#F28482] bg-[#FFF7F7] focus:bg-white px-4 py-2.5 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                Danh mục / Thư mục
              </label>
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
              >
                {folders.map((f) => (
                  <option key={f.id} value={f.name}>
                    {f.name}
                  </option>
                ))}
                {!folders.some((f) => f.name === folder) && folder && (
                  <option value={folder}>{folder}</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                Mã ID
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-3.5 py-2.5 text-sm font-mono font-bold text-[#C93B4B] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                Phân loại học liệu
              </label>
              <select
                value={accessCategory}
                onChange={(e) => setAccessCategory(e.target.value as AccessCategory)}
                className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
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
                Mã Key riêng (Để trống = mở)
              </label>
              <input
                type="text"
                value={fileKey}
                onChange={(e) => setFileKey(e.target.value)}
                placeholder="VD: MR01-2026"
                className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-3.5 py-2.5 text-sm font-mono text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
              Mô tả tài liệu
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-4 py-2 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
            />
          </div>

          {/* Custom Lesson Thumbnail Image */}
          <div className="rounded-[14px] border border-[#F2D2D2] bg-[#FFF7F7] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#1A1A1A]">
                Ảnh minh họa bài học (Tùy chọn)
              </label>
              {thumbnailUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setThumbnailUrl('');
                    setThumbError(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#B81D24] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Gỡ ảnh</span>
                </button>
              )}
            </div>

            {thumbnailUrl && !thumbError && (
              <div className="rounded-xl overflow-hidden border border-[#F2C6C6] bg-white aspect-[16/9] max-h-40">
                <img
                  src={thumbnailUrl}
                  alt={`Ảnh minh họa ${title}`}
                  referrerPolicy="no-referrer"
                  onError={() => setThumbError(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={thumbnailUrl}
                onChange={(e) => {
                  setThumbnailUrl(e.target.value);
                  setThumbError(false);
                }}
                placeholder="Dán link ảnh hoặc chọn ảnh từ máy..."
                className="flex-1 min-w-0 rounded-[12px] border border-[#F2C6C6] bg-white px-3 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
              />
              <button
                type="button"
                onClick={() => thumbInputRef.current?.click()}
                disabled={uploadingThumb}
                data-testid="upload-material-thumb-button"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-white border border-[#F28482] hover:border-[#C93B4B] text-xs font-semibold text-[#6B1D26] cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {uploadingThumb ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Chọn ảnh từ máy</span>
              </button>
              <input
                ref={thumbInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleThumbUpload(e)}
                className="sr-only"
              />
            </div>
          </div>

          {material.format !== 'link' && (
            <label className="flex items-start gap-2.5 rounded-[14px] border border-[#F2D2D2] bg-[#FFF7F7] p-3.5 text-xs text-[#1A1A1A] cursor-pointer">
              <input
                type="checkbox"
                checked={allowDownload}
                onChange={(e) => setAllowDownload(e.target.checked)}
                className="mt-0.5 rounded border-[#F28482] text-[#C93B4B] focus:ring-[#C93B4B]"
              />
              <span>
                <strong>Cấp phép học viên tải bài tập này xuống</strong> (khi tắt, học viên chỉ
                xem trực tuyến trừ khi giáo viên mở khóa tải xuống chung).
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-xs font-semibold text-[#B81D24]">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-[#6E3B41] font-semibold text-xs cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving || uploadingThumb}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>Lưu thay đổi</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
