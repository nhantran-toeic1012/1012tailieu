import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { StudentAccessCode } from '../types/portal';
import { verifyStudentAccessCode } from '../utils/portalLogic';

interface StudentAccessGateProps {
  studentCodes: StudentAccessCode[];
  isLoadingCodes: boolean;
  onRefreshCodes: () => Promise<StudentAccessCode[] | void>;
  onUnlockStudent: (matchedCode: StudentAccessCode) => void;
  onOpenAdminLogin: () => void;
  coursePromoSection?: React.ReactNode;
}

export function StudentAccessGate({
  studentCodes,
  isLoadingCodes,
  onRefreshCodes,
  onUnlockStudent,
  onOpenAdminLogin,
  coursePromoSection,
}: StudentAccessGateProps) {
  const [codeInput, setCodeInput] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setError('Vui lòng nhập Mã xác thực Học viên do giáo viên cấp.');
      return;
    }

    setVerifying(true);
    setError('');
    try {
      const matchedLocal = verifyStudentAccessCode(cleaned, studentCodes);
      if (matchedLocal) {
        onUnlockStudent(matchedLocal);
        return;
      }
      // Refresh from database once in case teacher just issued a new code on another device
      const refreshed = await onRefreshCodes();
      if (Array.isArray(refreshed)) {
        const matchedFresh = verifyStudentAccessCode(cleaned, refreshed);
        if (matchedFresh) {
          onUnlockStudent(matchedFresh);
          return;
        }
      }
      setError('Mã xác thực không hợp lệ, đã bị thu hồi hoặc chưa được kích hoạt.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7F7] flex flex-col">
      <header className="h-[64px] px-4 sm:px-6 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}assets/logo-toeic-1012.png`}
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
          data-testid="admin-mode-button"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>Quản trị</span>
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-10 space-y-8">
        <form
          onSubmit={(e) => void handleSubmit(e)}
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
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-bold text-[#1A1A1A]">
                Mã xác thực Học viên
              </label>
              <button
                type="button"
                onClick={() => void onRefreshCodes()}
                disabled={isLoadingCodes}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C93B4B] hover:underline cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3 h-3 ${isLoadingCodes ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Đồng bộ mã</span>
              </button>
            </div>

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
            disabled={verifying || isLoadingCodes}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            {(verifying || isLoadingCodes) && (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {isLoadingCodes ? 'Đang tải mã từ database...' : 'Mở khóa Kho tài liệu'}
            </span>
          </button>

          <p className="text-xs text-[#6E3B41] text-center leading-relaxed">
            Mã xác thực được đồng bộ trực tuyến từ cơ sở dữ liệu và chỉ được cấp hoặc đổi bởi
            giáo viên. Giáo viên nhấn nút <strong>Quản trị</strong> ở góc trên bên phải.
          </p>
        </form>

        {coursePromoSection && (
          <div className="w-full max-w-6xl">{coursePromoSection}</div>
        )}
      </main>
    </div>
  );
}
