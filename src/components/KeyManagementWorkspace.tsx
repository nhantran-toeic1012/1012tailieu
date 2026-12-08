import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { FolderItem, MaterialItem } from '../types/portal';
import { FormatIcon, getExtensionLabel } from './FormatIcon';

interface KeyManagementWorkspaceProps {
  materials: MaterialItem[];
  folders: FolderItem[];
  teacherKey: string;
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onUpdateTeacherKey: (newKey: string) => void;
  onOpenFileKeyModal: (material: MaterialItem) => void;
}

export function KeyManagementWorkspace({
  materials,
  folders,
  teacherKey,
  isUnlocked,
  onUnlock,
  onLock,
  onUpdateTeacherKey,
  onOpenFileKeyModal,
}: KeyManagementWorkspaceProps) {
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [teacherInput, setTeacherInput] = useState('');
  const [showTeacherInput, setShowTeacherInput] = useState(false);
  const [authError, setAuthError] = useState('');
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  const [changingTeacherKey, setChangingTeacherKey] = useState(false);
  const [newTeacherKeyInput, setNewTeacherKeyInput] = useState('');

  const lockedCount = useMemo(
    () => materials.filter((m) => Boolean(m.fileKey)).length,
    [materials],
  );

  const folderTabs = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of materials) {
      counts[m.folder] = (counts[m.folder] ?? 0) + 1;
    }
    return folders
      .map((f) => ({ name: f.name, count: counts[f.name] ?? 0 }))
      .filter((t) => t.count > 0);
  }, [materials, folders]);

  const filtered = useMemo(() => {
    if (selectedFolder === 'all') return materials;
    return materials.filter((m) => m.folder === selectedFolder);
  }, [materials, selectedFolder]);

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

  const handleCopyKey = async (item: MaterialItem) => {
    if (!item.fileKey) return;
    try {
      await navigator.clipboard.writeText(item.fileKey);
      setCopiedKeyId(String(item.id));
      setTimeout(() => setCopiedKeyId(null), 1500);
    } catch {
      // Ignore
    }
  };

  const handleSaveTeacherKey = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTeacherKeyInput.trim();
    if (!trimmed) return;
    onUpdateTeacherKey(trimmed);
    setNewTeacherKeyInput('');
    setChangingTeacherKey(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1A1A1A] tracking-tight">
            Quản lý mã Key tài liệu
          </h1>
          <p className="text-sm text-[#6E3B41] mt-1">
            Mục quản lý tập trung mã Key riêng cho {lockedCount}/{materials.length} tài liệu ·
            Chỉ giáo viên nhập đúng Key Giáo viên mới được xem hoặc thay đổi.
          </p>
        </div>

        {isUnlocked && (
          <button
            type="button"
            onClick={() => setChangingTeacherKey((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#F28482] hover:bg-[#FFF7F7] text-xs font-semibold text-[#6B1D26] cursor-pointer self-start shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đổi Key Giáo viên</span>
          </button>
        )}
      </div>

      {/* Change Teacher Key Form */}
      {isUnlocked && changingTeacherKey && (
        <form
          onSubmit={handleSaveTeacherKey}
          className="rounded-[18px] border border-[#F28482] bg-[#FFF7F7] p-4 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <input
            type="text"
            value={newTeacherKeyInput}
            onChange={(e) => setNewTeacherKeyInput(e.target.value)}
            placeholder="Nhập Key Giáo viên mới..."
            className="flex-1 rounded-full bg-white border border-[#F2C6C6] px-4 py-2 text-xs font-mono text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white text-xs font-semibold cursor-pointer"
            >
              Lưu Key mới
            </button>
            <button
              type="button"
              onClick={() => setChangingTeacherKey(false)}
              className="px-4 py-2 rounded-full bg-white border border-[#F2C6C6] text-xs font-semibold text-[#6E3B41] cursor-pointer"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {/* Lock / Unlock Banner matching r4-key-vault-locked.png & r4-key-vault-unlocked.png */}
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
                Mục mã Key đang được khóa bảo vệ
              </h2>
              <p className="text-xs text-[#6E3B41] mt-0.5 leading-relaxed">
                Toàn bộ mã Key của từng file đang được ẩn và khóa chỉnh sửa. Hãy nhập{' '}
                <strong>Key Giáo viên</strong> để mở quyền xem, sao chép và đổi mã Key tài liệu.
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
        <div className="rounded-[20px] border border-[#BBF7D0] bg-[#F0FDF4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-white border border-[#86EFAC] text-[#15803D] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#14532D]">
                Đã xác thực Key Giáo viên
              </h2>
              <p className="text-xs text-[#166534] mt-0.5">
                Bạn có thể xem, sao chép hoặc đổi mã Key riêng cho từng tài liệu bên dưới. Khi rời
                khỏi mục này, quyền chỉnh sửa sẽ tự động khóa lại.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLock}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#86EFAC] text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7] cursor-pointer self-start sm:self-auto shrink-0"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Khóa lại mục Key</span>
          </button>
        </div>
      )}

      {/* Folder Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedFolder('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              selectedFolder === 'all'
                ? 'bg-[#C93B4B] text-white'
                : 'bg-[#FFF7F7] text-[#6E3B41] border border-[#F2C6C6]'
            }`}
          >
            Tất cả ({materials.length})
          </button>
          {folderTabs.map((tab) => (
            <button
              key={tab.name}
              type="button"
              onClick={() => setSelectedFolder(tab.name)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                selectedFolder === tab.name
                  ? 'bg-[#C93B4B] text-white'
                  : 'bg-[#FFF7F7] text-[#6E3B41] border border-[#F2C6C6]'
              }`}
            >
              {tab.name} ({tab.count})
            </button>
          ))}
        </div>

        <span className="text-xs text-[#6E3B41]">Hiển thị {filtered.length} tài liệu</span>
      </div>

      {/* Key Table */}
      <div className="rounded-[20px] border border-[#F2D2D2] bg-white shadow-soft-red overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FFF7F7] border-b border-[#FCE4E4] text-xs font-bold text-[#6B1D26]">
                <th className="py-3.5 px-4">Mã ID</th>
                <th className="py-3.5 px-4">Tên tài liệu</th>
                <th className="py-3.5 px-4">Thư mục</th>
                <th className="py-3.5 px-4">Định dạng</th>
                <th className="py-3.5 px-4">Mã Key tài liệu</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FCE4E4] text-sm">
              {filtered.map((item) => {
                const isCopied = copiedKeyId === String(item.id);
                return (
                  <tr key={String(item.id)} className="hover:bg-[#FFF7F7]/65 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#C93B4B] whitespace-nowrap">
                      {item.code}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-semibold text-[#1A1A1A] truncate">{item.title}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#6E3B41] whitespace-nowrap">
                      {item.folder}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#1A1A1A]">
                        <FormatIcon
                          format={item.format}
                          extension={item.extension}
                          className="w-4 h-4 text-[#C93B4B]"
                        />
                        {getExtensionLabel(item.extension)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {isUnlocked ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#1A1A1A]">
                          <KeyRound className="w-3.5 h-3.5 text-[#C93B4B]" aria-hidden="true" />
                          {item.fileKey || (
                            <span className="text-[#6E3B41]/60 font-sans">Chưa đặt Key</span>
                          )}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#6E3B41]">
                          <Lock className="w-3.5 h-3.5 text-[#C93B4B]" aria-hidden="true" />
                          ••••••••
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {isUnlocked ? (
                        <div className="inline-flex items-center gap-1.5">
                          {item.fileKey && (
                            <button
                              type="button"
                              onClick={() => void handleCopyKey(item)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#F2C6C6] hover:border-[#F28482] text-xs font-semibold text-[#6B1D26] cursor-pointer"
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5 text-[#15803D]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{isCopied ? 'Đã chép' : 'Chép'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenFileKeyModal(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FCE4E4] hover:bg-[#C93B4B] text-[#6B1D26] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Đổi Key</span>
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
      </div>
    </div>
  );
}
