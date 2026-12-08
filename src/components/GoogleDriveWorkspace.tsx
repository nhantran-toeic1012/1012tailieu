import {
  Cloud,
  Download,
  ExternalLink,
  Loader2,
  LogOut,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { MaterialItem } from '../types/portal';
import { GoogleAccountProfile } from '../services/googleAuthService';
import { DriveFileEntry, DriveFolderInfo } from '../services/googleDriveService';
import { formatDateVi, formatFileSize } from '../utils/portalLogic';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleDriveWorkspaceProps {
  materials: MaterialItem[];
  isSignedIn: boolean;
  isSigningIn: boolean;
  isSyncing: boolean;
  googleProfile: GoogleAccountProfile | null;
  driveFolder: DriveFolderInfo | null;
  driveFiles: DriveFileEntry[];
  driveError: string | null;
  isAdmin: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => void;
  onRefreshDrive: () => Promise<void>;
  onDownloadDriveFile: (file: DriveFileEntry) => Promise<void>;
  onDeleteDriveFile: (file: DriveFileEntry) => Promise<void>;
}

export function GoogleDriveWorkspace({
  materials,
  isSignedIn,
  isSigningIn,
  isSyncing,
  googleProfile,
  driveFolder,
  driveFiles,
  driveError,
  isAdmin,
  onSignIn,
  onSignOut,
  onRefreshDrive,
  onDownloadDriveFile,
  onDeleteDriveFile,
}: GoogleDriveWorkspaceProps) {
  const driveTotalBytes = driveFiles.reduce((acc, f) => acc + (f.size || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1A1A1A] tracking-tight">
          Lưu trữ đám mây Google Drive
        </h1>
        <p className="text-sm text-[#6E3B41] mt-1">
          Mở rộng sức chứa ngoài Supabase, tải trực tiếp tệp nặng lên Google Drive và đồng bộ
          thư viện giữa nhiều máy tính của giáo viên.
        </p>
      </div>

      {/* 3 KPI Summary Cards matching r5-google-drive-section.png */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-[20px] border border-[#F2D2D2] bg-[#FFF7F7]/80 px-5 py-4">
          <p className="text-xs font-semibold text-[#6E3B41]">Lưu trên Google Drive</p>
          <p className="font-display text-3xl font-extrabold text-[#C93B4B] tabular-nums mt-1.5">
            {driveFiles.length} tệp
          </p>
          <p className="text-xs text-[#6E3B41] mt-1">
            Dung lượng Drive: {formatFileSize(driveTotalBytes)}
          </p>
        </div>

        <div className="rounded-[20px] border border-[#F2D2D2] bg-[#FFF7F7]/80 px-5 py-4">
          <p className="text-xs font-semibold text-[#6E3B41]">Đồng bộ Supabase</p>
          <p className="font-display text-3xl font-extrabold text-[#1A1A1A] tabular-nums mt-1.5">
            {materials.length} mục
          </p>
          <p className="text-xs text-[#6E3B41] mt-1">Lưu trực tuyến trên bảng materials</p>
        </div>

        <div className="rounded-[20px] border border-[#F2D2D2] bg-[#FFF7F7]/80 px-5 py-4">
          <p className="text-xs font-semibold text-[#6E3B41]">Thư mục lưu trên Drive</p>
          <p className="font-display text-lg font-extrabold text-[#1A1A1A] mt-2 truncate">
            {driveFolder?.name || 'TOEIC 1012 - Teacher Portal'}
          </p>
          <p className="text-xs text-[#6E3B41] mt-1">Chỉ quản lý tệp do TOEIC 1012 tạo ra</p>
        </div>
      </section>

      {driveError && (
        <div
          role="alert"
          className="rounded-[16px] border border-[#F28482] bg-[#FFF7F7] px-4 py-3 text-xs font-semibold text-[#B81D24]"
        >
          {driveError}
        </div>
      )}

      {!isSignedIn ? (
        <section className="rounded-[20px] border border-[#F28482] bg-[#FFF7F7] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#FCE4E4] text-[#C93B4B] flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-2xl">
              <h2 className="font-display text-base font-bold text-[#1A1A1A]">
                Đăng nhập Google để mở khóa kho lưu trữ Google Drive
              </h2>
              <p className="text-xs sm:text-sm text-[#6E3B41] leading-relaxed">
                Ứng dụng sẽ tạo một thư mục riêng mang tên{' '}
                <strong>TOEIC 1012 - Teacher Portal</strong> trên Google Drive của bạn để lưu
                file PDF, HTML, Audio, Video và bản sao lưu danh mục. Ứng dụng chỉ thao tác với
                các tệp do chính TOEIC 1012 tải lên và không truy cập tệp cá nhân khác của bạn.
              </p>
            </div>
          </div>

          <GoogleSignInButton onClick={onSignIn} loading={isSigningIn} />
        </section>
      ) : (
        <div className="space-y-4">
          <div className="rounded-[20px] border border-[#BBF7D0] bg-[#F0FDF4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#166534]">
              Đã kết nối tài khoản Google:{' '}
              <strong>{googleProfile?.email || 'Google Drive'}</strong>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void onRefreshDrive()}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#86EFAC] text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7] cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Làm mới Drive</span>
              </button>

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#F2C6C6] text-xs font-semibold text-[#6B1D26] hover:bg-[#FFF7F7] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đăng xuất Google</span>
              </button>
            </div>
          </div>

          <div className="rounded-[20px] border border-[#F2D2D2] bg-white shadow-soft-red overflow-hidden">
            {isSyncing && driveFiles.length === 0 ? (
              <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#6E3B41]">
                <Loader2 className="w-5 h-5 animate-spin text-[#C93B4B]" />
                <span>Đang đồng bộ danh sách tệp trên Google Drive...</span>
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="py-12 px-6 text-center text-sm text-[#6E3B41]">
                Thư mục <strong>TOEIC 1012 - Teacher Portal</strong> trên Google Drive hiện chưa
                có tệp nào. Bạn có thể chọn lưu lên Google Drive trong hộp thoại Tải tài liệu
                lên.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FFF7F7] border-b border-[#FCE4E4] text-xs font-bold text-[#6B1D26]">
                      <th className="py-3.5 px-4">Tên tệp trên Drive</th>
                      <th className="py-3.5 px-4">Dung lượng</th>
                      <th className="py-3.5 px-4">Cập nhật</th>
                      <th className="py-3.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FCE4E4] text-sm">
                    {driveFiles.map((file) => (
                      <tr key={file.id} className="hover:bg-[#FFF7F7]/65 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-[#1A1A1A]">{file.name}</td>
                        <td className="py-3.5 px-4 text-xs font-mono text-[#6E3B41]">
                          {formatFileSize(file.size)}
                        </td>
                        <td className="py-3.5 px-4 text-xs tabular-nums text-[#6E3B41]">
                          {formatDateVi(file.modifiedTime)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7]"
                                title="Mở trên Google Drive"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => void onDownloadDriveFile(file)}
                              className="p-2 rounded-full text-[#6E3B41] hover:text-[#C93B4B] hover:bg-[#FFF7F7] cursor-pointer"
                              title="Tải tệp xuống"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => void onDeleteDriveFile(file)}
                                className="p-2 rounded-full text-[#B81D24] hover:bg-[#FEE2E2] cursor-pointer"
                                title="Xóa tệp trên Drive"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
