import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { StudentAccessCode } from '../types/portal';

interface StudentAccessGateProps {
  studentCodes: StudentAccessCode[];
  onUnlockStudent: (codeUsed: string) => void;
  onOpenAdminLogin: () => void;
}

export function StudentAccessGate({
  studentCodes,
  onUnlockStudent,
  onOpenAdminLogin,
}: StudentAccessGateProps) {
  const [codeInput, setCodeInput] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setError('Vui lòng nhập Mã xác thực Học viên do giáo viên cấp.');
      return;
    }

    const matched = studentCodes.find(
      (c) => c.active && c.code.trim().toUpperCase() === cleaned,
    );
    if (!matched) {
      setError('Mã xác thực không hợp lệ hoặc đã bị tạm khóa.');
      return;
    }

    setError('');
    onUnlockStudent(matched.code);
  };

  return (
    <div className="min-h-screen bg-[#FFF7F7] flex flex-col">
      <header className="h-[64px] px-4 sm:px-6 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="./assets/logo-toeic-1012.png"
            alt="TOEIC 1012"
            referrerPolicy="no-referrer"
            className="h-10 w-auto object-contain shrink-0"
          />
          <span className="font-display font-extrabold text-lg tracking-tight text-[#1A1A1A]">
            TOEIC 1012
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenAdminLogin}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>Quản trị</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md bg-white rounded-[20px] border border-[#F2D2D2] shadow-soft-red p-7 space-y-5"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FCE4E4] text-[#C93B4B] flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-[#1A1A1A]">
                Xác thực Học viên TOEIC 1012
              </h1>
              <p className="text-xs text-[#6E3B41] mt-0.5">
                Nhập mã xác thực do giáo viên cấp để truy cập kho tài liệu
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
              Mã xác thực Học viên
            </label>
            <div className="relative">
              <input
                type={showCode ? 'text' : 'password'}
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Nhập mã học viên (vd: HV1012-XXXX)"
                autoFocus
                className="w-full rounded-[14px] border border-[#F28482] bg-[#FFF7F7] focus:bg-white px-4 py-2.5 pr-11 text-sm font-mono font-semibold text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
              />
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                aria-label="Hiện hoặc ẩn mã xác thực"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E3B41] hover:text-[#C93B4B] cursor-pointer"
              >
                {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-2 text-xs font-semibold text-[#B81D24]">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-sm transition-colors cursor-pointer"
          >
            Mở khóa Kho tài liệu
          </button>

          <p className="text-xs text-[#6E3B41] text-center">
            Giáo viên / Quản trị viên? Nhấn nút <strong>Quản trị</strong> ở góc trên bên phải.
          </p>
        </form>
      </main>
    </div>
  );
}
