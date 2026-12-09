import React, { useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { StudentAccessCode } from '../types/portal';
import { SyncBackendMode } from '../services/supabaseStudentCodesService';
import { formatDateVi, generateBatchStudentCodes } from '../utils/portalLogic';

interface StudentCodesPanelProps {
  studentCodes: StudentAccessCode[];
  syncBackend: SyncBackendMode;
  isSyncing: boolean;
  syncError: string | null;
  teacherKey: string;
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onRefreshFromDatabase: () => Promise<void>;
  onUpdateStudentCodes: (nextCodes: StudentAccessCode[]) => Promise<void>;
}

export function StudentCodesPanel({
  studentCodes,
  syncBackend,
  isSyncing,
  syncError,
  teacherKey,
  isUnlocked,
  onUnlock,
  onLock,
  onRefreshFromDatabase,
  onUpdateStudentCodes,
}: StudentCodesPanelProps) {
  const [teacherInput, setTeacherInput] = useState('');
  const [showTeacherInput, setShowTeacherInput] = useState(false);
  const [authError, setAuthError] = useState('');

  // Batch & single creation state
  const [batchCount, setBatchCount] = useState(5);
  const [batchPrefix, setBatchPrefix] = useState('HV1012');
  const [batchLabel, setBatchLabel] = useState('Lớp TOEIC 1012');
  const [manualCode, setManualCode] = useState('');

  // Inline edit (Đổi mã) state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCodeValue, setEditingCodeValue] = useState('');
  const [editingLabelValue, setEditingLabelValue] = useState('');
  const [formError, setFormError] = useState('');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (teacherInput.trim() === teacherKey) {
      setAuthError('');
      setTeacherInput('');
      onUnlock();
    } else {
      setAuthError('Key Giáo viên chưa chính xác.');
    }
  };

  const handleBatchGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked || isSyncing) return;
    setFormError('');
    const existing = studentCodes.map((c) => c.code);
    const createdCodes = generateBatchStudentCodes(batchCount, batchPrefix, existing);
    const now = new Date().toISOString();
    const newEntries: StudentAccessCode[] = createdCodes.map((code, idx) => ({
      id: `sc_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      code,
      label: batchLabel.trim() || 'Học viên TOEIC 1012',
      createdAt: now,
      active: true,
    }));
    await onUpdateStudentCodes([...newEntries, ...studentCodes]);
  };

  const handleAddSingleCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked || isSyncing) return;
    const trimmed = manualCode.trim().toUpperCase();
    if (!trimmed) {
      setFormError('Vui lòng nhập mã học viên muốn cấp.');
      return;
    }
    if (studentCodes.some((c) => c.code.toUpperCase() === trimmed)) {
      setFormError(`Mã "${trimmed}" đã tồn tại trong danh sách.`);
      return;
    }
    setFormError('');
    const entry: StudentAccessCode = {
      id: `sc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      code: trimmed,
      label: batchLabel.trim() || 'Học viên TOEIC 1012',
      createdAt: new Date().toISOString(),
      active: true,
    };
    await onUpdateStudentCodes([entry, ...studentCodes]);
    setManualCode('');
  };

  const startEditingCode = (entry: StudentAccessCode) => {
    if (!isUnlocked) return;
    setEditingId(entry.id);
    setEditingCodeValue(entry.code);
    setEditingLabelValue(entry.label);
    setFormError('');
  };

  const handleSaveEditedCode = async (e: React.FormEvent, entry: StudentAccessCode) => {
    e.preventDefault();
    if (!isUnlocked || isSyncing) return;
    const nextCode = editingCodeValue.trim().toUpperCase();
    if (!nextCode) {
      setFormError('Mã xác thực không được để trống.');
      return;
    }
    if (
      studentCodes.some(
        (c) => c.id !== entry.id && c.code.trim().toUpperCase() === nextCode,
      )
    ) {
      setFormError(`Mã "${nextCode}" đã tồn tại ở mục khác.`);
      return;
    }

    setFormError('');
    const nextList = studentCodes.map((c) =>
      c.id === entry.id
        ? {
            ...c,
            code: nextCode,
            label: editingLabelValue.trim() || c.label,
          }
        : c,
    );
    await onUpdateStudentCodes(nextList);
    setEditingId(null);
  };

  const handleCopy = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore
    }
  };

  const handleCopyAllActive = async () => {
    const activeList = studentCodes.filter((c) => c.active).map((c) => c.code);
    if (activeList.length === 0) return;
    try {
      await navigator.clipboard.writeText(activeList.join('\n'));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleToggleActive = async (id: string) => {
    if (!isUnlocked || isSyncing) return;
    await onUpdateStudentCodes(
      studentCodes.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
    );
  };

  const handleDeleteCode = async (id: string) => {
    if (!isUnlocked || isSyncing) return;
    await onUpdateStudentCodes(studentCodes.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1A1A1A] tracking-tight">
            Quản lý Mã xác thực Học viên
          </h1>
          <p className="text-sm text-[#6E3B41] mt-1">
            Cấp phát, đổi mã &amp; tạo hàng loạt nhiều mã học viên cùng lúc · Đồng bộ trực tuyến
            trên Database Supabase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
          <button
            type="button"
            onClick={() => void onRefreshFromDatabase()}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] hover:border-[#F28482] text-xs font-semibold text-[#6B1D26] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Đồng bộ Database</span>
          </button>

          {isUnlocked && studentCodes.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCopyAllActive()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#F28482] hover:bg-[#FFF7F7] text-xs font-semibold text-[#6B1D26] cursor-pointer"
            >
              {copiedAll ? (
                <Check className="w-3.5 h-3.5 text-[#15803D]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedAll ? 'Đã chép tất cả' : 'Chép tất cả mã bật'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sync Info Strip */}
      <div className="rounded-[16px] border border-[#F2D2D2] bg-[#FFF7F7] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-2 text-[#6B1D26] font-medium">
          <Database className="w-3.5 h-3.5 text-[#C93B4B]" aria-hidden="true" />
          {syncBackend === 'table'
            ? 'Đang đồng bộ trực tiếp với bảng student_codes trên Supabase.'
            : syncBackend === 'bucket'
              ? 'Đang đồng bộ trực tuyến trên Supabase Storage (documents).'
              : 'Chưa kết nối Supabase — mã chỉ đang lưu tạm cục bộ.'}
        </span>
        {isSyncing && (
          <span className="inline-flex items-center gap-1.5 text-[#C93B4B] font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            <span>Đang đồng bộ...</span>
          </span>
        )}
      </div>

      {syncError && (
        <div
          role="alert"
          className="rounded-[16px] border border-[#F28482] bg-[#FFF7F7] px-4 py-3 text-xs font-semibold text-[#B81D24]"
        >
          {syncError}
        </div>
      )}

      {/* Teacher Key Lock Banner */}
      {!isUnlocked ? (
        <form
          onSubmit={handleVerify}
          className="rounded-[20px] border border-[#F28482] bg-[#FFF7F7] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FCE4E4] text-[#C93B4B] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#1A1A1A]">
                Mục Mã học viên đang được khóa bảo vệ
              </h2>
              <p className="text-xs text-[#6E3B41] mt-0.5 leading-relaxed">
                Chỉ giáo viên nhập đúng <strong>Key Giáo viên</strong> mới có quyền xem, cấp mới
                hàng loạt, đổi mã hoặc thu hồi mã xác thực học viên.
              </p>
              {authError && (
                <p role="alert" className="text-xs font-semibold text-[#B81D24] mt-1.5">
                  {authError}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <div className="relative">
              <input
                type={showTeacherInput ? 'text' : 'password'}
                value={teacherInput}
                onChange={(e) => {
                  setTeacherInput(e.target.value);
                  if (authError) setAuthError('');
                }}
                placeholder="Nhập Key Giáo viên (mặc định: 1012)"
                className="w-full sm:w-64 rounded-full bg-white border border-[#F28482] px-4 py-2 pr-10 text-xs font-mono text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
              />
              <button
                type="button"
                onClick={() => setShowTeacherInput((v) => !v)}
                aria-label="Hiện hoặc ẩn Key Giáo viên"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E3B41] hover:text-[#C93B4B] cursor-pointer"
              >
                {showTeacherInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs whitespace-nowrap cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xác thực Key GV</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-[20px] border border-[#BBF7D0] bg-[#F0FDF4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-[#166534]">
              <ShieldCheck className="w-5 h-5 text-[#15803D] shrink-0" aria-hidden="true" />
              <span>
                <strong>Đã xác thực Key Giáo viên.</strong> Bạn có thể cấp nhiều mã cùng lúc,
                đổi mã hoặc xóa mã và đồng bộ trực tiếp lên Database.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                onLock();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border border-[#86EFAC] text-xs font-semibold text-[#166534] cursor-pointer self-start sm:self-auto"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Khóa lại</span>
            </button>
          </div>

          {formError && (
            <p role="alert" className="text-xs font-semibold text-[#B81D24]">
              {formError}
            </p>
          )}

          {/* Batch Generator + Single Code Form */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={(e) => void handleBatchGenerate(e)}
              className="rounded-[20px] border border-[#F2D2D2] bg-white p-5 space-y-3.5 shadow-soft-red"
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#C93B4B]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-[#1A1A1A]">
                  Tạo hàng loạt nhiều mã học viên cùng lúc
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                    Số lượng mã
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={batchCount}
                    onChange={(e) => setBatchCount(Number(e.target.value) || 1)}
                    className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] px-3 py-2 text-xs font-mono font-bold text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                    Tiền tố mã
                  </label>
                  <input
                    type="text"
                    value={batchPrefix}
                    onChange={(e) => setBatchPrefix(e.target.value)}
                    placeholder="HV1012"
                    className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] px-3 py-2 text-xs font-mono font-bold text-[#C93B4B] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                    Nhãn / Lớp học
                  </label>
                  <input
                    type="text"
                    value={batchLabel}
                    onChange={(e) => setBatchLabel(e.target.value)}
                    placeholder="Lớp TOEIC 1012"
                    className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] px-3 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tạo ngay {Math.max(1, Math.min(50, batchCount))} mã học viên</span>
              </button>
            </form>

            <form
              onSubmit={(e) => void handleAddSingleCode(e)}
              className="rounded-[20px] border border-[#F2D2D2] bg-white p-5 space-y-3.5 shadow-soft-red flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#C93B4B]" aria-hidden="true" />
                  <h2 className="font-display text-sm font-bold text-[#1A1A1A]">
                    Cấp mã riêng tùy chỉnh
                  </h2>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#6E3B41] mb-1">
                    Mã học viên muốn cấp
                  </label>
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="VD: TOEIC-LOP-A1"
                    className="w-full rounded-[12px] border border-[#F2C6C6] bg-[#FFF7F7] px-3.5 py-2 text-xs font-mono font-bold text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                  />
                </div>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-white border border-[#F28482] hover:bg-[#FCE4E4] text-[#6B1D26] font-display font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thêm mã thủ công</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Codes Table */}
      <div className="rounded-[20px] border border-[#F2D2D2] bg-white shadow-soft-red overflow-hidden">
        {studentCodes.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-[#6E3B41]">
            Chưa có mã học viên nào trên Database. Hãy xác thực Key Giáo viên để tạo hàng loạt
            mã học viên.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FFF7F7] border-b border-[#FCE4E4] text-xs font-bold text-[#6B1D26]">
                  <th className="py-3.5 px-4">Mã học viên</th>
                  <th className="py-3.5 px-4">Lớp / Nhãn</th>
                  <th className="py-3.5 px-4">Ngày tạo</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FCE4E4] text-sm">
                {studentCodes.map((entry) => {
                  const isEditing = isUnlocked && editingId === entry.id;
                  return (
                    <tr key={entry.id} className="hover:bg-[#FFF7F7]/65 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#C93B4B] whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editingCodeValue}
                            onChange={(e) => setEditingCodeValue(e.target.value)}
                            className="w-40 rounded-full border border-[#F28482] bg-white px-3 py-1 text-xs font-mono font-bold text-[#C93B4B] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                          />
                        ) : isUnlocked ? (
                          entry.code
                        ) : (
                          '••••••••••'
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs font-medium text-[#1A1A1A]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editingLabelValue}
                            onChange={(e) => setEditingLabelValue(e.target.value)}
                            className="w-44 rounded-full border border-[#F2C6C6] bg-white px-3 py-1 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                          />
                        ) : (
                          entry.label
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs tabular-nums text-[#6E3B41] whitespace-nowrap">
                        {formatDateVi(entry.createdAt)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            entry.active ? 'text-[#15803D]' : 'text-[#6E3B41]'
                          }`}
                        >
                          {entry.active ? 'Đang kích hoạt' : 'Đã tạm khóa'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => void handleSaveEditedCode(e, entry)}
                              disabled={isSyncing}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#C93B4B] text-white text-xs font-semibold cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Lưu mã</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#F2C6C6] text-xs font-semibold text-[#6E3B41] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Hủy</span>
                            </button>
                          </div>
                        ) : isUnlocked ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleCopy(entry.id, entry.code)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#F2C6C6] text-xs font-semibold text-[#6B1D26] cursor-pointer"
                            >
                              {copiedId === entry.id ? (
                                <Check className="w-3.5 h-3.5 text-[#15803D]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedId === entry.id ? 'Đã chép' : 'Chép'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditingCode(entry)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FCE4E4] hover:bg-[#C93B4B] text-[#6B1D26] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" aria-hidden="true" />
                              <span>Đổi mã</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleActive(entry.id)}
                              disabled={isSyncing}
                              className="px-3 py-1.5 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-xs font-semibold text-[#6E3B41] hover:text-[#1A1A1A] cursor-pointer"
                            >
                              {entry.active ? 'Tạm khóa' : 'Kích hoạt'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteCode(entry.id)}
                              disabled={isSyncing}
                              aria-label={`Xóa mã ${entry.code}`}
                              className="p-1.5 rounded-full text-[#B81D24] hover:bg-[#FEE2E2] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-[#6E3B41]">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Cần Key GV
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
