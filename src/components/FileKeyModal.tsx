import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { MaterialItem } from '../types/portal';
import { generateRandomFileKey } from '../utils/portalLogic';

interface FileKeyModalProps {
  material: MaterialItem | null;
  teacherKey: string;
  isKeyVaultUnlocked: boolean;
  onUnlockKeyVault: () => void;
  onClose: () => void;
  onSaveFileKey: (material: MaterialItem, newKey: string) => void;
}

export function FileKeyModal({
  material,
  teacherKey,
  isKeyVaultUnlocked,
  onUnlockKeyVault,
  onClose,
  onSaveFileKey,
}: FileKeyModalProps) {
  const [teacherInput, setTeacherInput] = useState('');
  const [showTeacher, setShowTeacher] = useState(false);
  const [verified, setVerified] = useState(false);
  const [fileKeyInput, setFileKeyInput] = useState('');
  const [showFileKey, setShowFileKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!material) return;
    setTeacherInput('');
    setShowTeacher(false);
    setVerified(isKeyVaultUnlocked);
    setFileKeyInput(material.fileKey ?? '');
    setShowFileKey(isKeyVaultUnlocked);
    setCopied(false);
    setError('');
  }, [material, isKeyVaultUnlocked]);

  if (!material) return null;

  const handleVerifyTeacher = () => {
    if (teacherInput.trim() === teacherKey) {
      setVerified(true);
      onUnlockKeyVault();
      setError('');
    } else {
      setError('Key Giáo viên chưa chính xác.');
    }
  };

  const handleCopyCurrent = async () => {
    const val = fileKeyInput.trim() || material.fileKey;
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verified) {
      setError('Vui lòng xác thực Key Giáo viên trước khi lưu mã Key.');
      return;
    }
    onSaveFileKey(material, fileKeyInput.trim());
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-key-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1A1A]/50 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md bg-white rounded-[20px] border border-[#F2C6C6] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <KeyRound className="w-4 h-4 text-[#C93B4B] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="file-key-modal-title"
                className="font-display text-base font-bold text-[#1A1A1A] truncate"
              >
                Đặt Key khóa tài liệu ({material.code})
              </h2>
              <p className="text-xs text-[#6E3B41] truncate">{material.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại Đặt Key"
            className="p-1.5 rounded-full text-[#6B1D26] hover:bg-white/70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="rounded-[14px] border border-[#F2D2D2] bg-[#FFF7F7] p-3.5 flex items-start gap-2.5 text-xs text-[#6E3B41] leading-relaxed">
            <AlertCircle className="w-4 h-4 text-[#C93B4B] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Mỗi tệp tài liệu được bảo vệ bằng một <strong>Key riêng</strong>. Chỉ người có{' '}
              <strong>Key Giáo viên</strong> mới có quyền xem hoặc thay đổi mã key của tài liệu
              này.
            </span>
          </div>

          {/* Step 1: Teacher Key Verification */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#1A1A1A]">
              1. Nhập Key Giáo viên (bắt buộc để thay đổi mã key)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={showTeacher ? 'text' : 'password'}
                  value={teacherInput}
                  onChange={(e) => {
                    setTeacherInput(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={verified ? 'Đã xác thực' : 'Nhập Key Giáo viên...'}
                  className="w-full rounded-[14px] border border-[#F28482] bg-[#FFF7F7] px-3.5 py-2 pr-9 text-sm font-mono text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                />
                <button
                  type="button"
                  onClick={() => setShowTeacher((v) => !v)}
                  aria-label="Hiện hoặc ẩn Key Giáo viên"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E3B41] hover:text-[#C93B4B] cursor-pointer"
                >
                  {showTeacher ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleVerifyTeacher}
                className="px-4 py-2 rounded-full bg-white border border-[#F28482] hover:bg-[#FCE4E4] text-xs font-semibold text-[#6B1D26] cursor-pointer whitespace-nowrap"
              >
                Xác thực
              </button>
            </div>

            {verified && (
              <div className="rounded-[12px] bg-[#DCFCE7] border border-[#BBF7D0] px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#166534] font-semibold">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Đã xác thực GV · Key hiện tại:{' '}
                    <span className="font-mono">{material.fileKey || 'Chưa khóa'}</span>
                  </span>
                </span>
                {(fileKeyInput.trim() || material.fileKey) && (
                  <button
                    type="button"
                    onClick={() => void handleCopyCurrent()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#86EFAC] text-[11px] font-semibold text-[#166534] cursor-pointer shrink-0"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Đã chép' : 'Chép key'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Step 2: File Key */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#1A1A1A]">
                2. Mã Key riêng cho tài liệu {material.code}
              </label>
              {verified && (
                <button
                  type="button"
                  onClick={() => setFileKeyInput(generateRandomFileKey(material.code))}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C93B4B] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>Tạo key ngẫu nhiên</span>
                </button>
              )}
            </div>

            <div className="relative">
              <input
                type={showFileKey ? 'text' : 'password'}
                disabled={!verified}
                value={fileKeyInput}
                onChange={(e) => setFileKeyInput(e.target.value)}
                placeholder="Để trống nếu muốn mở khóa tài liệu..."
                className="w-full rounded-[14px] border border-[#F2C6C6] bg-[#FFF7F7] px-4 py-2.5 pr-10 text-sm font-mono font-semibold text-[#1A1A1A] disabled:opacity-55 focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
              />
              <button
                type="button"
                disabled={!verified}
                onClick={() => setShowFileKey((v) => !v)}
                aria-label="Hiện hoặc ẩn mã Key tài liệu"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E3B41] hover:text-[#C93B4B] disabled:opacity-40 cursor-pointer"
              >
                {showFileKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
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
              disabled={!verified}
              className="px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              Lưu mã Key tài liệu
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
