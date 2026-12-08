import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, X } from 'lucide-react';
import { verifyAdminPin } from '../utils/portalLogic';

interface AdminPinModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminPinModal({ open, onClose, onSuccess }: AdminPinModalProps) {
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPinInput('');
    setShowPin(false);
    setError('');
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) {
      setError('Vui lòng nhập mã PIN Quản trị.');
      return;
    }
    if (!verifyAdminPin(pinInput)) {
      setError('Mã PIN Quản trị chưa chính xác. Vui lòng kiểm tra lại.');
      return;
    }
    setError('');
    onSuccess();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-pin-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1A1A]/50 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-sm bg-white rounded-[20px] border border-[#F2C6C6] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#C93B4B]" aria-hidden="true" />
            <h2
              id="admin-pin-modal-title"
              className="font-display text-base font-bold text-[#1A1A1A]"
            >
              Chế độ Quản trị (Admin)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại Quản trị"
            className="p-1.5 rounded-full text-[#6B1D26] hover:bg-white/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          <div className="flex items-center gap-3 p-3.5 rounded-[14px] bg-[#FFF7F7] border border-[#FCE4E4]">
            <div className="w-10 h-10 rounded-xl bg-[#FCE4E4] text-[#C93B4B] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-xs text-[#6E3B41] leading-relaxed">
              Nhập mã PIN Quản trị để mở khóa khung <strong>Tải tài liệu lên</strong> và nút{' '}
              <strong>Xóa</strong> tài liệu.
            </p>
          </div>

          <div>
            <label
              htmlFor="admin-pin-input"
              className="block text-xs font-bold text-[#1A1A1A] mb-1.5"
            >
              Mã PIN Quản trị
            </label>
            <div className="relative">
              <input
                id="admin-pin-input"
                type={showPin ? 'text' : 'password'}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Nhập mã PIN..."
                autoFocus
                className="w-full rounded-[14px] border border-[#F28482] bg-[#FFF7F7] focus:bg-white px-4 py-2.5 pr-11 text-sm font-mono font-semibold text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Ẩn mã PIN' : 'Hiện mã PIN'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#6E3B41] hover:text-[#C93B4B] cursor-pointer"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-2 text-xs font-semibold text-[#B81D24]">
                {error}
              </p>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-[#6E3B41] font-semibold text-xs cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs transition-colors cursor-pointer"
            >
              Xác nhận mở khóa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
