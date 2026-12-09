import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Database,
  Folder,
  FolderPlus,
  GraduationCap,
  KeyRound,
  Layers,
  Pencil,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { FolderItem, WorkspaceSection } from '../types/portal';

interface FolderSidebarProps {
  folders: FolderItem[];
  folderCounts: Record<string, number>;
  totalMaterials: number;
  selectedFolder: string;
  activeSection: WorkspaceSection;
  onSelectFolder: (folderName: string) => void;
  onSelectSection: (section: WorkspaceSection) => void;
  onCreateFolder: (name: string) => void;
  onRenameFolder: (folder: FolderItem, newName: string) => void;
  onDeleteFolder: (folder: FolderItem) => void;
  onOpenSyncModal: () => void;
  onOpenSettingsModal: () => void;
  isAdmin: boolean;
  isDriveConnected: boolean;
  activeStudentCodesCount: number;
  promoVisible: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function FolderSidebar({
  folders,
  folderCounts,
  totalMaterials,
  selectedFolder,
  activeSection,
  onSelectFolder,
  onSelectSection,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onOpenSyncModal,
  onOpenSettingsModal,
  isAdmin,
  isDriveConnected,
  activeStudentCodesCount,
  promoVisible,
  mobileOpen,
  onCloseMobile,
}: FolderSidebarProps) {
  const [creating, setCreating] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    onCreateFolder(trimmed);
    setNewFolderName('');
    setCreating(false);
  };

  const handleRenameSubmit = (e: React.FormEvent, folder: FolderItem) => {
    e.preventDefault();
    const trimmed = editingName.trim();
    if (trimmed && trimmed !== folder.name) {
      onRenameFolder(folder, trimmed);
    }
    setEditingFolderId(null);
    setEditingName('');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#FFF7F7] border-r border-[#F2D2D2]">
      {/* Header */}
      <div className="px-4 py-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-[#6B1D26] tracking-tight">
          Khóa học &amp; Chuyên đề
        </h2>
        <div className="flex items-center gap-1.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#F2C6C6] hover:border-[#C93B4B] text-xs font-semibold text-[#6B1D26] transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mới</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng thanh bên"
            className="lg:hidden p-1.5 rounded-full text-[#6B1D26] hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inline New Folder Form (Admin) */}
      {isAdmin && creating && (
        <form onSubmit={handleCreateSubmit} className="px-4 pb-3">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Tên thư mục mới..."
              autoFocus
              className="flex-1 min-w-0 rounded-full bg-white border border-[#F28482] px-3 py-1.5 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
            />
            <button
              type="submit"
              aria-label="Lưu thư mục mới"
              className="p-1.5 rounded-full bg-[#C93B4B] text-white hover:bg-[#B32E3D] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setNewFolderName('');
              }}
              aria-label="Hủy tạo thư mục"
              className="p-1.5 rounded-full bg-white border border-[#F2C6C6] text-[#6E3B41] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      )}

      {/* Main Nav Sections */}
      <nav aria-label="Điều hướng chính" className="px-3 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            onSelectSection('materials');
            onSelectFolder('all');
            onCloseMobile();
          }}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            activeSection === 'materials' && selectedFolder === 'all'
              ? 'bg-[#C93B4B] text-white shadow-sm'
              : 'text-[#6B1D26] hover:bg-[#FCE4E4]/70'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Tất cả tài liệu</span>
          </span>
          <span className="font-mono tabular-nums text-[11px] opacity-90">{totalMaterials}</span>
        </button>

        {(promoVisible || isAdmin) && (
          <button
            type="button"
            onClick={() => {
              onSelectSection('promo');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeSection === 'promo'
                ? 'bg-[#234F82] text-white shadow-sm'
                : 'text-[#234F82] hover:bg-[#FDF2EB]'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Khóa học &amp; Đăng ký</span>
            </span>
            {!promoVisible && isAdmin && (
              <span className="text-[10px] font-medium opacity-80 whitespace-nowrap">
                Đang ẩn
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onSelectSection('keys');
            onCloseMobile();
          }}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            activeSection === 'keys'
              ? 'bg-[#C93B4B] text-white shadow-sm'
              : 'text-[#6B1D26] hover:bg-[#FCE4E4]/70'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Quản lý mã Key</span>
          </span>
          <span className="font-mono tabular-nums text-[11px] opacity-90">{totalMaterials}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectSection('student_codes');
            onCloseMobile();
          }}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            activeSection === 'student_codes'
              ? 'bg-[#C93B4B] text-white shadow-sm'
              : 'text-[#6B1D26] hover:bg-[#FCE4E4]/70'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Mã học viên</span>
          </span>
          <span className="font-mono tabular-nums text-[11px] opacity-90">
            {activeStudentCodesCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectSection('gdrive');
            onCloseMobile();
          }}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
            activeSection === 'gdrive'
              ? 'bg-[#C93B4B] text-white shadow-sm'
              : 'text-[#6B1D26] hover:bg-[#FCE4E4]/70'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Cloud className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Google Drive</span>
          </span>
          <span className="text-[11px] font-medium opacity-90 whitespace-nowrap">
            {isDriveConnected ? 'Đã kết nối' : 'Kết nối'}
          </span>
        </button>
      </nav>

      {/* Topic Folders List */}
      <div className="mt-5 px-4 pb-2 flex items-center justify-between">
        <span className="text-[11px] font-bold text-[#6E3B41]">
          Thư mục chuyên đề ({folders.length})
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-3 space-y-1 pb-4">
        {folders.map((folder) => {
          const isSelected = activeSection === 'materials' && selectedFolder === folder.name;
          const count = folderCounts[folder.name] ?? 0;

          if (editingFolderId === folder.id) {
            return (
              <form
                key={folder.id}
                onSubmit={(e) => handleRenameSubmit(e, folder)}
                className="flex items-center gap-1 px-2 py-1"
              >
                <input
                  type="text"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  autoFocus
                  className="flex-1 min-w-0 rounded-full bg-white border border-[#F28482] px-2.5 py-1 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                />
                <button
                  type="submit"
                  aria-label="Lưu tên thư mục"
                  className="p-1 rounded-full bg-[#C93B4B] text-white cursor-pointer"
                >
                  <Check className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingFolderId(null)}
                  aria-label="Hủy đổi tên"
                  className="p-1 rounded-full bg-white border border-[#F2C6C6] text-[#6E3B41] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </form>
            );
          }

          return (
            <div
              key={folder.id}
              className={`group flex items-center justify-between gap-1.5 px-3 py-2 rounded-full text-xs transition-colors ${
                isSelected
                  ? 'bg-[#FCE4E4] text-[#6B1D26] font-bold'
                  : 'text-[#1A1A1A] hover:bg-white/80 font-medium'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectSection('materials');
                  onSelectFolder(folder.name);
                  onCloseMobile();
                }}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
              >
                <Folder
                  className={`w-4 h-4 shrink-0 ${
                    isSelected ? 'text-[#C93B4B]' : 'text-[#6E3B41]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{folder.name}</span>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                {isAdmin && (
                  <div className="hidden group-hover:flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFolderId(folder.id);
                        setEditingName(folder.name);
                      }}
                      aria-label={`Đổi tên thư mục ${folder.name}`}
                      className="p-1 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-white cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFolder(folder)}
                      aria-label={`Xóa thư mục ${folder.name}`}
                      className="p-1 rounded-full text-[#6E3B41] hover:text-[#B81D24] hover:bg-white cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
                <span className="font-mono tabular-nums text-[11px] text-[#6E3B41] px-1">
                  {count}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Utility Actions */}
      <div className="p-3 border-t border-[#F2D2D2] space-y-2 bg-[#FFF7F7]">
        <button
          type="button"
          onClick={() => {
            onOpenSyncModal();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-white border border-[#F28482] hover:bg-[#FCE4E4] text-xs font-semibold text-[#6B1D26] transition-colors cursor-pointer"
        >
          <Database className="w-3.5 h-3.5 text-[#C93B4B]" aria-hidden="true" />
          <span>Đồng bộ &amp; Sao lưu</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettingsModal();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-semibold text-[#6E3B41] hover:text-[#6B1D26] hover:bg-white/70 transition-colors cursor-pointer"
        >
          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Cài đặt mã PIN</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0">{sidebarContent}</aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1A1A1A]/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
