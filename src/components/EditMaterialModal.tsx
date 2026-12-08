import React, { useEffect, useState } from 'react';
import { Loader2, Pencil, X } from 'lucide-react';
import {
  ACCESS_CATEGORIES,
  AccessCategory,
  FolderItem,
  MaterialItem,
} from '../types/portal';

interface EditMaterialModalProps {
  material: MaterialItem | null;
  folders: FolderItem[];
  onClose: () => void;
  onSave: (
    material: MaterialItem,
    updates: {
      title: string;
      folder: string;
      code: string;
      accessCategory: AccessCategory;
      fileKey: string;
      description: string;
    },
  ) => Promise<void>;
}

export function EditMaterialModal({
  material,
  folders,
  onClose,
  onSave,
}: EditMaterialModalProps) {
  const [title, setTitle] = useState('');
  const [folder, setFolder] = useState('');
  const [code, setCode] = useState('');
  const [accessCategory, setAccessCategory] = useState<AccessCategory>('Bản học viên');
  const [fileKey, setFileKey] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!material) return;
    setTitle(material.title);
    setFolder(material.folder);
    setCode(material.code);
    setAccessCategory(material.accessCategory);
    setFileKey(material.fileKey ?? '');
    setDescription(material.description);
    setSaving(false);
    setError('');
  }, [material]);

  if (!material) return null;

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
        fileKey: fileKey.trim(),
        description: description.trim(),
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
      <div className="w-full max-w-lg bg-white rounded-[20px] border border-[#F2C6C6] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between">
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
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
              disabled={saving}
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
