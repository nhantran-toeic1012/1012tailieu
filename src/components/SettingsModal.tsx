import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Shield, X } from 'lucide-react';
import { TeacherSettings } from '../types/portal';

interface SettingsModalProps {
  open: boolean;
  settings: TeacherSettings;
  isAdmin: boolean;
  onOpenAdminLogin: () => void;
  onClose: () => void;
  onSaveSettings: (nextSettings: TeacherSettings) => void;
}

export function SettingsModal({
  open,
  settings,
  isAdmin,
  onOpenAdminLogin,
  onClose,
  onSaveSettings,
}: SettingsModalProps) {
  const [teacherKey, setTeacherKey] = useState(settings.teacherKey);
  const [showTeacherKey, setShowTeacherKey] = useState(false);
  const [lockDownloads, setLockDownloads] = useState(settings.lockDownloads);
  const [requireStudentCodeOnEntry, setRequireStudentCodeOnEntry] = useState(
    settings.requireStudentCodeOnEntry,
  );
  const [defaultBaseUrl, setDefaultBaseUrl] = useState(settings.defaultBaseUrl);

  useEffect(() => {
    if (!open) return;
    setTeacherKey(settings.teacherKey);
    setShowTeacherKey(false);
    setLockDownloads(settings.lockDownloads);
    setRequireStudentCodeOnEntry(settings.requireStudentCodeOnEntry);
    setDefaultBaseUrl(settings.defaultBaseUrl);
  }, [open, settings]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    onSaveSettings({
      ...settings,
      teacherKey: teacherKey.trim() || '1012',
      lockDownloads,
      requireStudentCodeOnEntry,
      defaultBaseUrl: defaultBaseUrl.trim() || 'https://toeic1012.github.io/materials',
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1A1A]/50 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg bg-white rounded-[20px] border border-[#F2C6C6] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#C93B4B]" aria-hidden="true" />
            <h2
              id="settings-modal-title"
              className="font-display text-base font-bold text-[#1A1A1A]"
            >
              Cài đặt mã PIN &amp; Bảo mật
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại cài đặt"
            className="p-1.5 rounded-full text-[#6B1D26] hover:bg-white/70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {!isAdmin && (
            <div className="rounded-[16px] border border-[#F28482] bg-[#FFF7F7] p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-[#6B1D26]">
                <Lock className="w-4 h-4 text-[#C93B4B] shrink-0" aria-hidden="true" />
                <span>Vui lòng mở khóa Chế độ Quản trị (PIN) để thay đổi cài đặt bảo mật.</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminLogin();
                }}
                className="px-4 py-1.5 rounded-full bg-[#C93B4B] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Mở khóa Quản trị
              </button>
            </div>
          )}

          <div className="rounded-[14px] border border-[#FCE4E4] bg-[#FFF7F7] px-4 py-3 text-xs text-[#6E3B41]">
            Mã PIN mở khóa Chế độ Quản trị (hiển thị nút Tải lên &amp; Xóa):{' '}
            <strong className="font-mono text-[#6B1D26]">10121406</strong>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
              Key Giáo viên (dùng mở khóa mục Quản lý mã Key &amp; cấp/đổi Mã học viên)
            </label>
            <div className="relative">
              <input
                type={showTeacherKey ? 'text' : 'password'}
                disabled={!isAdmin}
                value={teacherKey}
                onChange={(e) => setTeacherKey(e.target.value)}
                className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-4 py-2.5 pr-10 text-sm font-mono font-semibold text-[#1A1A1A] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
              />
              <button
                type="button"
                onClick={() => setShowTeacherKey((v) => !v)}
                aria-label="Hiện hoặc ẩn Key Giáo viên"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E3B41] hover:text-[#C93B4B] cursor-pointer"
              >
                {showTeacherKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 text-xs text-[#1A1A1A] cursor-pointer">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={lockDownloads}
                onChange={(e) => setLockDownloads(e.target.checked)}
                className="mt-0.5 rounded border-[#F28482] text-[#C93B4B] focus:ring-[#C93B4B]"
              />
              <span>
                <strong>Khóa chức năng tải bài tập/tài liệu xuống</strong> (chỉ được tải những
                tài liệu đã được giáo viên bấm cấp phép tải, hoặc khi tắt tùy chọn khóa này).
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#1A1A1A] cursor-pointer">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={requireStudentCodeOnEntry}
                onChange={(e) => setRequireStudentCodeOnEntry(e.target.checked)}
                className="mt-0.5 rounded border-[#F28482] text-[#C93B4B] focus:ring-[#C93B4B]"
              />
              <span>
                <strong>Khóa cổng truy cập bằng Mã xác thực Học viên</strong> (bắt buộc nhập mã
                do giáo viên cấp từ database khi mở ứng dụng).
              </span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
              Đường dẫn gốc mặc định (MATERIALS_DATA Export)
            </label>
            <input
              type="url"
              disabled={!isAdmin}
              value={defaultBaseUrl}
              onChange={(e) => setDefaultBaseUrl(e.target.value)}
              className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-4 py-2 text-xs font-mono text-[#1A1A1A] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-[#6E3B41] font-semibold text-xs cursor-pointer"
            >
              Đóng
            </button>
            {isAdmin && (
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs transition-colors cursor-pointer"
              >
                Lưu cài đặt
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
