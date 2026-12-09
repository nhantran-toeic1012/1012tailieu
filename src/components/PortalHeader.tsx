import { Lock, LogOut, Menu, Plus, Search, ShieldCheck, X } from 'lucide-react';

interface PortalHeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  isAdmin: boolean;
  onOpenAdminLogin: () => void;
  onExitAdmin: () => void;
  onOpenUpload: () => void;
  onToggleMobileMenu: () => void;
  showStudentLockButton?: boolean;
  onLockStudentSession?: () => void;
}

export function PortalHeader({
  searchQuery,
  onSearchChange,
  isAdmin,
  onOpenAdminLogin,
  onExitAdmin,
  onOpenUpload,
  onToggleMobileMenu,
  showStudentLockButton = false,
  onLockStudentSession,
}: PortalHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26]">
      <div className="h-[60px] sm:h-[64px] px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        {/* Brand + Mobile Drawer Trigger */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label="Mở danh mục thư mục chuyên đề"
            className="lg:hidden p-2 rounded-full text-[#6B1D26] hover:bg-white/70 transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <img
            src={`${import.meta.env.BASE_URL}assets/logo-toeic-1012.png`}
            alt="TOEIC 1012"
            referrerPolicy="no-referrer"
            className="h-9 sm:h-10 w-auto object-contain shrink-0"
          />
          <span className="font-display font-extrabold text-base sm:text-lg tracking-tight text-[#1A1A1A] whitespace-nowrap">
            TOEIC 1012
          </span>
        </div>

        {/* Center Quick Search */}
        <div className="flex-1 max-w-md hidden md:block">
          <label htmlFor="portal-quick-search" className="sr-only">
            Tìm theo Mã ID hoặc tên tài liệu
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#6E3B41] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="portal-quick-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm theo Mã ID (vd: SL_01) hoặc tên tài liệu..."
              className="w-full rounded-full bg-white border border-[#F28482] pl-10 pr-9 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6E3B41]/65 focus:outline-none focus:ring-2 focus:ring-[#C93B4B] transition-shadow"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#6E3B41] hover:text-[#B81D24] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right Controls: Upload (Admin only) + Quản trị / Thoát Quản trị */}
        <div className="flex items-center gap-2 shrink-0">
          {showStudentLockButton && onLockStudentSession && (
            <button
              type="button"
              onClick={onLockStudentSession}
              title="Khóa cổng học viên"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:bg-[#FFF7F7] text-[#6B1D26] border border-[#F28482] font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Khóa cổng</span>
            </button>
          )}

          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={onOpenUpload}
                data-testid="open-upload-modal-button"
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Tải tài liệu lên</span>
                <span className="sm:hidden">Tải lên</span>
              </button>

              <button
                type="button"
                onClick={onExitAdmin}
                title="Thoát chế độ Quản trị (ẩn nút Tải lên & Xóa)"
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full bg-white hover:bg-[#FFF7F7] text-[#6B1D26] border border-[#F28482] font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Thoát Quản trị</span>
                <span className="sm:hidden">Thoát</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              data-testid="admin-mode-button"
              className="inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#6B1D26]"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Quản trị</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Search Row */}
      <div className="md:hidden px-3 pb-2.5">
        <label htmlFor="portal-mobile-search" className="sr-only">
          Tìm theo Mã ID hoặc tên tài liệu
        </label>
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#6E3B41] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="portal-mobile-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm Mã ID hoặc tên tài liệu..."
            className="w-full rounded-full bg-white border border-[#F28482] pl-10 pr-4 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6E3B41]/65 focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
          />
        </div>
      </div>
    </header>
  );
}
