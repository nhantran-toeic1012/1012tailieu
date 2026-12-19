import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FolderOpen,
  ImagePlus,
  KeyRound,
  LayoutGrid,
  Loader2,
  Lock,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Table2,
  Trash2,
} from 'lucide-react';
import {
  FORMAT_LABELS,
  MaterialFormat,
  MaterialItem,
  SortOption,
  ViewMode,
} from '../types/portal';
import { canDownloadMaterial, formatDateVi } from '../utils/portalLogic';
import { FormatIcon, getExtensionLabel, getFormatAccentClasses } from './FormatIcon';

interface MaterialWorkspaceProps {
  allMaterialsCount: number;
  filteredMaterials: MaterialItem[];
  foldersCount: number;
  selectedFolder: string;
  formatFilter: MaterialFormat | 'all';
  onFormatFilterChange: (format: MaterialFormat | 'all') => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  isAdmin: boolean;
  downloadsLocked: boolean;
  isLoading: boolean;
  loadError: string | null;
  onRefresh: () => void;
  onPreview: (material: MaterialItem) => void;
  onDownload: (material: MaterialItem) => void;
  onToggleAllowDownload: (material: MaterialItem) => void;
  onOpenEdit: (material: MaterialItem) => void;
  onOpenFileKey: (material: MaterialItem) => void;
  onRequestDelete: (material: MaterialItem) => void;
  onOpenUpload: () => void;
  searchQuery: string;
  onResetFilters: () => void;
}

const FORMAT_FILTER_OPTIONS: (MaterialFormat | 'all')[] = [
  'all',
  'html',
  'pdf',
  'audio',
  'video',
  'image',
  'document',
  'link',
];

export function MaterialWorkspace({
  allMaterialsCount,
  filteredMaterials,
  foldersCount,
  selectedFolder,
  formatFilter,
  onFormatFilterChange,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
  isAdmin,
  downloadsLocked,
  isLoading,
  loadError,
  onRefresh,
  onPreview,
  onDownload,
  onToggleAllowDownload,
  onOpenEdit,
  onOpenFileKey,
  onRequestDelete,
  onOpenUpload,
  searchQuery,
  onResetFilters,
}: MaterialWorkspaceProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const markThumbFailed = (id: string) => {
    setFailedThumbIds((prev) => ({ ...prev, [id]: true }));
  };

  const hasActiveFilter =
    selectedFolder !== 'all' ||
    formatFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const handleCopyCode = async (item: MaterialItem) => {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopiedId(String(item.id));
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1A1A1A] tracking-tight">
            {selectedFolder === 'all' ? 'Tất cả tài liệu giảng dạy' : selectedFolder}
          </h1>
          <p className="text-sm text-[#6E3B41] mt-1">
            Quản lý tập trung toàn bộ học liệu TOEIC 1012 · Hiển thị{' '}
            <span className="font-semibold text-[#1A1A1A] tabular-nums">
              {filteredMaterials.length}
            </span>{' '}
            trên{' '}
            <span className="font-semibold text-[#1A1A1A] tabular-nums">
              {allMaterialsCount}
            </span>{' '}
            tài liệu
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] hover:border-[#F28482] text-xs font-semibold text-[#6B1D26] transition-colors self-start sm:self-auto cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Đồng bộ Supabase</span>
        </button>
      </div>

      {/* KPI Summary Cards (hide Supabase storage card from students) */}
      <section
        aria-label="Thống kê kho tài liệu"
        className={`grid grid-cols-1 gap-4 ${isAdmin ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}
      >
        <div className="rounded-[20px] border border-[#F2D2D2] bg-[#FFF7F7]/80 px-5 py-4">
          <p className="text-xs font-semibold text-[#6E3B41]">Tổng số tài liệu</p>
          <p className="font-display text-3xl font-extrabold text-[#1A1A1A] tabular-nums mt-1.5">
            {allMaterialsCount}
          </p>
          <p className="text-xs text-[#6E3B41] mt-1">
            {isAdmin ? 'Đồng bộ trực tuyến bảng materials' : 'Học liệu trực tuyến TOEIC 1012'}
          </p>
        </div>

        {isAdmin && (
          <div className="rounded-[20px] border border-[#F2D2D2] bg-[#FFF7F7]/80 px-5 py-4">
            <p className="text-xs font-semibold text-[#6E3B41]">Kho lưu trữ đám mây</p>
            <p className="font-display text-3xl font-extrabold text-[#C93B4B] mt-1.5">
              Supabase
            </p>
            <p className="text-xs text-[#6E3B41] mt-1">
              Lưu bền vững tệp gốc (Bucket documents)
            </p>
          </div>
        )}

        <div className="rounded-[20px] border border-[#F2D2D2] bg-[#FFF7F7]/80 px-5 py-4">
          <p className="text-xs font-semibold text-[#6E3B41]">Số thư mục chuyên đề</p>
          <p className="font-display text-3xl font-extrabold text-[#1A1A1A] tabular-nums mt-1.5">
            {foldersCount}
          </p>
          <p className="text-xs text-[#6E3B41] mt-1">Phân loại theo Khóa học &amp; Part</p>
        </div>
      </section>

      {/* Format Filter Pills + Sort + Grid/Table Switcher */}
      <section
        aria-label="Bộ lọc định dạng và chế độ hiển thị"
        className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#FCE4E4]"
      >
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Lọc theo định dạng"
        >
          {FORMAT_FILTER_OPTIONS.map((fmt) => {
            const active = formatFilter === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => onFormatFilterChange(fmt)}
                aria-pressed={active}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#C93B4B] text-white'
                    : 'bg-[#FFF7F7] text-[#6E3B41] border border-[#F2C6C6] hover:border-[#F28482] hover:text-[#1A1A1A]'
                }`}
              >
                {FORMAT_LABELS[fmt]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 w-full xl:w-auto shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <label
              htmlFor="sort-materials-select"
              className="text-xs font-semibold text-[#6E3B41] whitespace-nowrap"
            >
              Sắp xếp:
            </label>
            <select
              id="sort-materials-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="rounded-full bg-[#FFF7F7] border border-[#F2C6C6] px-3 py-1.5 text-xs font-medium text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B] cursor-pointer"
            >
              <option value="newest">Mới nhất</option>
              <option value="oldest">Cũ nhất</option>
              <option value="title_asc">Theo Tiêu đề (A–Z)</option>
              <option value="code_asc">Theo Mã ID (A–Z)</option>
            </select>
          </div>

          <div
            className="inline-flex items-center p-1 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] shrink-0"
            role="group"
            aria-label="Chuyển đổi giao diện hiển thị"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#C93B4B] text-white'
                  : 'text-[#6E3B41] hover:text-[#1A1A1A]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lưới</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#C93B4B] text-white'
                  : 'text-[#6E3B41] hover:text-[#1A1A1A]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bảng</span>
            </button>
          </div>
        </div>
      </section>

      {/* Loading / Error / Empty / List */}
      {isLoading && allMaterialsCount === 0 ? (
        <section className="rounded-[20px] border border-[#F2D2D2] bg-[#FFF7F7] py-14 px-6 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-7 h-7 text-[#C93B4B] animate-spin" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#6E3B41]">
            Đang tải danh sách tài liệu từ Supabase...
          </p>
        </section>
      ) : loadError ? (
        <section className="rounded-[20px] border border-[#F28482] bg-[#FFF7F7] py-10 px-6 text-center space-y-3">
          <p className="font-display text-base font-bold text-[#B81D24]">
            Không thể tải tài liệu
          </p>
          <p className="text-sm text-[#6E3B41] max-w-lg mx-auto">{loadError}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="px-5 py-2 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-semibold text-xs cursor-pointer"
          >
            Thử lại
          </button>
        </section>
      ) : filteredMaterials.length === 0 ? (
        <section className="rounded-[20px] border-2 border-dashed border-[#F28482] bg-[#FFF7F7] py-14 px-6 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FCE4E4] text-[#C93B4B] flex items-center justify-center mb-4">
            <FolderOpen className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#1A1A1A]">
            {hasActiveFilter ? 'Không tìm thấy tài liệu phù hợp' : 'Chưa có tài liệu nào'}
          </h2>
          <p className="text-sm text-[#6E3B41] mt-1.5 max-w-md mx-auto">
            {hasActiveFilter
              ? 'Thử xóa từ khóa tìm kiếm hoặc chọn lại thư mục / định dạng Tất cả.'
              : isAdmin
                ? 'Nhấn "+ Tải tài liệu lên" ở thanh phía trên để đẩy tệp mới lên Supabase.'
                : 'Chưa có tài liệu nào được đăng tải trong thư mục này.'}
          </p>
          {hasActiveFilter ? (
            <div className="mt-5">
              <button
                type="button"
                onClick={onResetFilters}
                className="px-5 py-2.5 rounded-full bg-white border border-[#F28482] text-[#6B1D26] font-semibold text-sm hover:bg-[#FCE4E4] transition-colors cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            isAdmin && (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="px-5 py-2.5 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-sm transition-colors cursor-pointer"
                >
                  + Tải tài liệu lên ngay
                </button>
              </div>
            )
          )}
        </section>
      ) : viewMode === 'grid' ? (
        /* Grid Card View */
        <section
          aria-label="Danh sách tài liệu dạng lưới"
          data-testid="materials-grid"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
        >
          {filteredMaterials.map((item) => {
            const isCopied = copiedId === String(item.id);
            const itemCanDownload = canDownloadMaterial({
              isAdmin,
              lockDownloads: downloadsLocked,
              allowDownload: item.allowDownload,
            });
            const studentAllowed = !downloadsLocked || item.allowDownload;

            const hasValidThumb = Boolean(
              item.thumbnailUrl && !failedThumbIds[String(item.id)],
            );

            return (
              <article
                key={String(item.id)}
                className="rounded-[20px] bg-white border border-[#F2D2D2] shadow-soft-red hover:shadow-card-hover hover:border-[#F28482] transition-all p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  {hasValidThumb && (
                    <div className="mb-3.5 rounded-[14px] overflow-hidden border border-[#F2D2D2] bg-[#FFF7F7] aspect-[16/9]">
                      <img
                        src={item.thumbnailUrl}
                        alt={`Ảnh minh họa ${item.title}`}
                        referrerPolicy="no-referrer"
                        onError={() => markThumbFailed(String(item.id))}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${getFormatAccentClasses(
                          item.format,
                        )}`}
                      >
                        <FormatIcon format={item.format} extension={item.extension} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-mono font-bold text-[#C93B4B]">
                            {item.code}
                          </span>
                          <span aria-hidden="true" className="text-[#F28482]">·</span>
                          <span className="font-mono font-semibold text-[#6E3B41]">
                            {getExtensionLabel(item.extension)}
                          </span>
                        </div>
                        <p className="text-xs text-[#6E3B41] truncate mt-0.5">{item.folder}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyCode(item)}
                      title={`Sao chép Mã ID ${item.code}`}
                      aria-label={`Sao chép Mã ID ${item.code}`}
                      className="p-1.5 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] transition-colors cursor-pointer shrink-0"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <h2 className="mt-3.5 font-display text-base font-bold text-[#1A1A1A] leading-snug line-clamp-2">
                    {item.title}
                  </h2>

                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6E3B41]">
                    <span
                      className={
                        item.accessCategory === 'Có đáp án GV'
                          ? 'font-semibold text-[#C93B4B]'
                          : item.accessCategory === 'Khóa mật khẩu'
                            ? 'font-semibold text-[#6B1D26]'
                            : ''
                      }
                    >
                      {item.accessCategory}
                    </span>
                    {item.fileKey && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#B81D24]">
                          <KeyRound className="w-3 h-3" aria-hidden="true" />
                          Khóa Key
                        </span>
                      </>
                    )}
                    {item.format !== 'link' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            studentAllowed
                              ? 'font-semibold text-[#15803D]'
                              : 'text-[#6E3B41]'
                          }
                        >
                          {studentAllowed ? 'Được phép tải' : 'Khóa tải xuống'}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateVi(item.created_at)}</span>
                  </div>

                  {item.description && (
                    <p className="mt-2 text-xs text-[#6E3B41]/90 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-3.5 border-t border-[#FCE4E4] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onPreview(item)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FCE4E4] hover:bg-[#C93B4B] text-[#6B1D26] hover:text-white font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Xem trước</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {item.format === 'link' ? (
                      <a
                        href={item.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Mở đường link ngoài"
                        aria-label={`Mở link ${item.title}`}
                        className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </a>
                    ) : itemCanDownload ? (
                      <button
                        type="button"
                        onClick={() => onDownload(item)}
                        title="Tải tệp về máy"
                        aria-label={`Tải về ${item.title}`}
                        className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onDownload(item)}
                        title="Chưa được giáo viên cấp phép tải xuống"
                        aria-label="Chưa được giáo viên cấp phép tải xuống"
                        className="p-2 rounded-full text-[#6E3B41]/55 hover:text-[#B81D24] hover:bg-[#FFF7F7] transition-colors cursor-pointer"
                      >
                        <Lock className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}

                    {isAdmin && (
                      <>
                        {item.format !== 'link' && (
                          <button
                            type="button"
                            onClick={() => onToggleAllowDownload(item)}
                            title={
                              item.allowDownload
                                ? 'Đang cấp phép học viên tải xuống (nhấn để khóa)'
                                : 'Cấp phép học viên tải bài tập này xuống'
                            }
                            aria-label={`Cấp hoặc khóa quyền tải ${item.title}`}
                            className={`p-2 rounded-full transition-colors cursor-pointer ${
                              item.allowDownload
                                ? 'text-[#15803D] bg-[#DCFCE7] hover:bg-[#BBF7D0]'
                                : 'text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7]'
                            }`}
                          >
                            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenEdit(item)}
                          title={
                            item.thumbnailUrl
                              ? 'Đổi hoặc gỡ ảnh minh họa bài học'
                              : 'Gắn ảnh minh họa cho bài học'
                          }
                          aria-label={`Gắn ảnh cho ${item.title}`}
                          className={`p-2 rounded-full transition-colors cursor-pointer ${
                            item.thumbnailUrl
                              ? 'text-[#C93B4B] bg-[#FCE4E4] hover:bg-[#F8D0D0]'
                              : 'text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7]'
                          }`}
                        >
                          <ImagePlus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenFileKey(item)}
                          title="Đặt / Đổi Key khóa tài liệu"
                          aria-label={`Đặt Key cho ${item.title}`}
                          className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] transition-colors cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenEdit(item)}
                          title="Chỉnh sửa thông tin tài liệu"
                          aria-label={`Sửa ${item.title}`}
                          className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(item)}
                          title="Xóa tài liệu"
                          aria-label={`Xóa ${item.title}`}
                          className="p-2 rounded-full text-[#6E3B41] hover:text-[#B81D24] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        /* Table View */
        <section
          aria-label="Danh sách tài liệu dạng bảng"
          data-testid="materials-table"
          className="rounded-[20px] border border-[#F2D2D2] bg-white shadow-soft-red overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FFF7F7] border-b border-[#FCE4E4] text-xs font-bold text-[#6B1D26]">
                  <th className="py-3.5 px-4 whitespace-nowrap">Mã ID</th>
                  <th className="py-3.5 px-4">Tên tài liệu</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Thư mục</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Định dạng</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Quyền tải</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Ngày đăng</th>
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FCE4E4] text-sm">
                {filteredMaterials.map((item) => {
                  const isCopied = copiedId === String(item.id);
                  const itemCanDownload = canDownloadMaterial({
                    isAdmin,
                    lockDownloads: downloadsLocked,
                    allowDownload: item.allowDownload,
                  });
                  const studentAllowed = !downloadsLocked || item.allowDownload;

                  return (
                    <tr
                      key={String(item.id)}
                      className="hover:bg-[#FFF7F7]/75 transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleCopyCode(item)}
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#C93B4B] hover:underline cursor-pointer"
                        >
                          <span>{item.code}</span>
                          {isCopied ? (
                            <Check className="w-3 h-3 text-[#15803D]" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-60" />
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex items-center gap-3 min-w-0">
                          {item.thumbnailUrl && !failedThumbIds[String(item.id)] && (
                            <img
                              src={item.thumbnailUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              onError={() => markThumbFailed(String(item.id))}
                              className="w-11 h-8 rounded-lg object-cover border border-[#F2C6C6] shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1A1A1A] truncate">
                              {item.title}
                            </div>
                            <div className="text-xs font-mono text-[#6E3B41] truncate">
                              {item.file_name}
                            </div>
                          </div>
                        </div>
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

                      <td className="py-3.5 px-4 text-xs font-medium whitespace-nowrap">
                        {item.format === 'link' ? (
                          <span className="text-[#6E3B41]">Link ngoài</span>
                        ) : studentAllowed ? (
                          <span className="text-[#15803D] font-semibold">Được phép tải</span>
                        ) : (
                          <span className="text-[#6E3B41]">Khóa tải xuống</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs tabular-nums text-[#6E3B41] whitespace-nowrap">
                        {formatDateVi(item.created_at)}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPreview(item)}
                            title="Xem trước"
                            aria-label={`Xem trước ${item.title}`}
                            className="p-2 rounded-full text-[#C93B4B] hover:bg-[#FCE4E4] transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>

                          {item.format === 'link' ? (
                            <a
                              href={item.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Mở link"
                              aria-label={`Mở link ${item.title}`}
                              className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] transition-colors"
                            >
                              <ExternalLink className="w-4 h-4" aria-hidden="true" />
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onDownload(item)}
                              title={
                                itemCanDownload
                                  ? 'Tải về'
                                  : 'Chưa được giáo viên cấp phép tải xuống'
                              }
                              aria-label={`Tải về ${item.title}`}
                              className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] transition-colors cursor-pointer"
                            >
                              {itemCanDownload ? (
                                <Download className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <Lock className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          )}

                          {isAdmin && (
                            <>
                              {item.format !== 'link' && (
                                <button
                                  type="button"
                                  onClick={() => onToggleAllowDownload(item)}
                                  title={
                                    item.allowDownload
                                      ? 'Khóa quyền tải xuống'
                                      : 'Cấp phép học viên tải xuống'
                                  }
                                  aria-label={`Cấp hoặc khóa quyền tải ${item.title}`}
                                  className={`p-2 rounded-full transition-colors cursor-pointer ${
                                    item.allowDownload
                                      ? 'text-[#15803D] bg-[#DCFCE7]'
                                      : 'text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7]'
                                  }`}
                                >
                                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenEdit(item)}
                                title="Gắn / Đổi ảnh minh họa"
                                aria-label={`Gắn ảnh ${item.title}`}
                                className={`p-2 rounded-full transition-colors cursor-pointer ${
                                  item.thumbnailUrl
                                    ? 'text-[#C93B4B] bg-[#FCE4E4]'
                                    : 'text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7]'
                                }`}
                              >
                                <ImagePlus className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenFileKey(item)}
                                title="Đặt Key"
                                aria-label={`Đặt Key ${item.title}`}
                                className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] transition-colors cursor-pointer"
                              >
                                <KeyRound className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenEdit(item)}
                                title="Sửa"
                                aria-label={`Sửa ${item.title}`}
                                className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] transition-colors cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestDelete(item)}
                                title="Xóa"
                                aria-label={`Xóa ${item.title}`}
                                className="p-2 rounded-full text-[#6E3B41] hover:text-[#B81D24] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
