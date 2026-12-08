export type MaterialFormat =
  | 'html'
  | 'pdf'
  | 'audio'
  | 'video'
  | 'image'
  | 'document'
  | 'link';

export type MaterialExtension =
  | 'html'
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'tex'
  | 'mp3'
  | 'wav'
  | 'm4a'
  | 'mp4'
  | 'png'
  | 'jpg'
  | 'webp'
  | 'url';

export type AccessCategory = 'Bản học viên' | 'Có đáp án GV' | 'Khóa mật khẩu';

export type StorageSource = 'supabase' | 'gdrive' | 'url';

export type SortOption = 'newest' | 'oldest' | 'title_asc' | 'code_asc';

export type ViewMode = 'grid' | 'table';

export type WorkspaceSection = 'materials' | 'keys' | 'student_codes' | 'gdrive';

/**
 * Exact row shape stored in Supabase `materials` table.
 */
export interface SupabaseMaterialRecord {
  id: string | number;
  title: string;
  category: string;
  file_url: string;
  file_name: string;
  created_at: string;
}

/**
 * Enriched portal item combining the Supabase `materials` record
 * with client-side portal metadata (Mã ID, access category, file key, description).
 */
export interface MaterialItem extends SupabaseMaterialRecord {
  folder: string;
  code: string;
  format: MaterialFormat;
  extension: MaterialExtension;
  fileSize: number;
  description: string;
  accessCategory: AccessCategory;
  fileKey?: string;
  externalUrl?: string;
  sourceType: StorageSource;
  driveFileId?: string;
  driveWebViewLink?: string;
}

export interface MaterialMetadataOverride {
  code?: string;
  description?: string;
  accessCategory?: AccessCategory;
  fileKey?: string;
  fileSize?: number;
  driveFileId?: string;
  driveWebViewLink?: string;
}

export interface FolderItem {
  id: string;
  name: string;
  createdAt: string;
}

export interface StudentAccessCode {
  id: string;
  code: string;
  label: string;
  note?: string;
  createdAt: string;
  active: boolean;
}

export interface TeacherSettings {
  teacherKey: string;
  lockDownloads: boolean;
  requireStudentCodeOnEntry: boolean;
  defaultBaseUrl: string;
  studentCodes: StudentAccessCode[];
}

export interface PortalBackupPayload {
  version: number;
  exportedAt: string;
  folders: FolderItem[];
  metadataById: Record<string, MaterialMetadataOverride>;
  settings: TeacherSettings;
  materialsSnapshot: MaterialItem[];
}

export const DEFAULT_MATERIAL_CATEGORIES = [
  'Smart Listening',
  'Master Reading',
  'TOEIC Part 1-7',
  'Ngữ pháp nền tảng',
  'Video & Audio',
] as const;

export const FORMAT_LABELS: Record<MaterialFormat | 'all', string> = {
  all: 'Tất cả',
  html: 'HTML Tương tác',
  pdf: 'PDF',
  audio: 'Audio',
  video: 'Video',
  image: 'Hình ảnh',
  document: 'Tài liệu (.docx/.xlsx/.tex)',
  link: 'Link ngoài',
};

export const ACCESS_CATEGORIES: AccessCategory[] = [
  'Bản học viên',
  'Có đáp án GV',
  'Khóa mật khẩu',
];
