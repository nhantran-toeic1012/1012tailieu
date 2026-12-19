import {
  MaterialExtension,
  MaterialFormat,
  MaterialItem,
  SortOption,
  StudentAccessCode,
} from '../types/portal';

export interface DetectedFileInfo {
  format: MaterialFormat;
  extension: MaterialExtension;
}

export const ADMIN_PIN = '10121406';
export const SUPABASE_SAFE_SINGLE_FILE_BYTES = 40 * 1024 * 1024; // 40 MB (Supabase Free Tier cap is 50 MB)
export const SUPABASE_CHUNK_SIZE_BYTES = 28 * 1024 * 1024; // 28 MB per chunk
export const CHUNKED_MANIFEST_SUFFIX = '.toeicparts.json';

export function isChunkedManifestUrl(fileUrl: string): boolean {
  if (!fileUrl) return false;
  const clean = fileUrl.split('?')[0].split('#')[0].toLowerCase();
  return clean.endsWith(CHUNKED_MANIFEST_SUFFIX);
}

export function formatUploadErrorMessage(rawMessage: string, bucketName = 'documents'): string {
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes('exceeded the maximum allowed size') ||
    lower.includes('payload too large') ||
    lower.includes('http 413')
  ) {
    return `Tệp vượt quá dung lượng tối đa cho phép của bucket "${bucketName}" (gói Supabase miễn phí giới hạn 50 MB/tệp). Hệ thống sẽ tự động chia nhỏ tệp, hoặc bạn có thể chuyển sang lưu trên Google Drive.`;
  }
  return `Không thể tải file lên bucket "${bucketName}": ${rawMessage}`;
}

export function verifyAdminPin(inputPin: string): boolean {
  return inputPin.trim() === ADMIN_PIN;
}

export function canDownloadMaterial(options: {
  isAdmin: boolean;
  lockDownloads: boolean;
  allowDownload?: boolean;
}): boolean {
  if (options.isAdmin) return true;
  if (!options.lockDownloads) return true;
  return Boolean(options.allowDownload);
}

export function verifyStudentAccessCode(
  inputCode: string,
  studentCodes: StudentAccessCode[],
): StudentAccessCode | null {
  const cleaned = inputCode.trim().toUpperCase();
  if (!cleaned) return null;
  return (
    studentCodes.find(
      (entry) => entry.active && entry.code.trim().toUpperCase() === cleaned,
    ) ?? null
  );
}

export function isExternalMaterialUrl(fileUrl: string, fileName: string): boolean {
  const cleanName = fileName.trim().toLowerCase();
  if (cleanName === 'external-link.url' || cleanName.endsWith('.url')) {
    return true;
  }
  if (!fileUrl) return false;
  return (
    !fileUrl.includes('/storage/v1/object/public/') &&
    !fileUrl.includes('drive.google.com')
  );
}

export function detectFileFormat(fileName: string, fileUrl = ''): DetectedFileInfo {
  if (isExternalMaterialUrl(fileUrl, fileName)) {
    return { format: 'link', extension: 'url' };
  }

  const cleanName = (fileName || fileUrl).split('?')[0].split('#')[0].trim().toLowerCase();
  const dotIdx = cleanName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? cleanName.slice(dotIdx + 1) : '';

  switch (ext) {
    case 'html':
    case 'htm':
      return { format: 'html', extension: 'html' };
    case 'pdf':
      return { format: 'pdf', extension: 'pdf' };
    case 'docx':
    case 'doc':
      return { format: 'document', extension: 'docx' };
    case 'xlsx':
    case 'xls':
      return { format: 'document', extension: 'xlsx' };
    case 'tex':
      return { format: 'document', extension: 'tex' };
    case 'mp3':
      return { format: 'audio', extension: 'mp3' };
    case 'wav':
      return { format: 'audio', extension: 'wav' };
    case 'm4a':
      return { format: 'audio', extension: 'm4a' };
    case 'mp4':
    case 'webm':
      return { format: 'video', extension: 'mp4' };
    case 'png':
      return { format: 'image', extension: 'png' };
    case 'jpg':
    case 'jpeg':
      return { format: 'image', extension: 'jpg' };
    case 'webp':
    case 'gif':
      return { format: 'image', extension: 'webp' };
    default:
      return { format: 'document', extension: 'docx' };
  }
}

export function parseTitleFromFilename(fileName: string): string {
  const trimmed = fileName.trim();
  if (!trimmed) return '';
  const withoutExt = trimmed.replace(/\.[^/.]+$/, '');
  const normalized = withoutExt
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized || trimmed;
}

export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function formatDateVi(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 100 ? 0 : 2)} MB`;
}

export function buildSafeStoragePath(
  fileName: string,
  timestamp = Date.now(),
  uniqueSuffix = '',
): string {
  const trimmed = fileName.trim() || 'document';
  const dotIdx = trimmed.lastIndexOf('.');
  const rawBase = dotIdx > 0 ? trimmed.slice(0, dotIdx) : trimmed;
  const rawExt = dotIdx > 0 ? trimmed.slice(dotIdx) : '';

  const safeBase =
    normalizeVietnamese(rawBase)
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 64) || 'file';
  const safeExt = rawExt.toLowerCase().replace(/[^a-z0-9.]/g, '');
  const cleanSuffix = uniqueSuffix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12);

  return cleanSuffix
    ? `${timestamp}_${cleanSuffix}_${safeBase}${safeExt}`
    : `${timestamp}_${safeBase}${safeExt}`;
}

export function extractStoragePathFromPublicUrl(
  fileUrl: string,
  bucketName = 'documents',
  fallbackFileName = '',
): string {
  const marker = `/storage/v1/object/public/${bucketName}/`;
  const idx = fileUrl.indexOf(marker);
  if (idx !== -1) {
    const rawPath = fileUrl.slice(idx + marker.length).split('?')[0].split('#')[0];
    try {
      return decodeURIComponent(rawPath);
    } catch {
      return rawPath;
    }
  }
  return fallbackFileName.trim();
}

export function getFolderPrefix(folderName: string): string {
  const words = normalizeVietnamese(folderName)
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase().padEnd(2, 'X');
  }
  return 'TL';
}

export function suggestMaterialCode(folderName: string, existingCodes: string[]): string {
  const prefix = getFolderPrefix(folderName);
  const existingSet = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  let counter = 1;
  while (counter < 9999) {
    const candidate = `${prefix}_${String(counter).padStart(2, '0')}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
    counter += 1;
  }
  return `${prefix}_${Date.now().toString().slice(-4)}`;
}

export function generateRandomFileKey(code = 'TL'): string {
  const cleanPrefix = code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'KEY';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${cleanPrefix}-${suffix}`;
}

export function generateBatchStudentCodes(
  count: number,
  prefix = 'HV1012',
  existingCodes: string[] = [],
): string[] {
  const safeCount = Math.max(1, Math.min(50, Math.floor(count)));
  const cleanPrefix = prefix.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'HV1012';
  const used = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const generated: string[] = [];

  let attempts = 0;
  while (generated.length < safeCount && attempts < safeCount * 20) {
    attempts += 1;
    let rand = '';
    for (let i = 0; i < 4; i += 1) {
      rand += chars[Math.floor(Math.random() * chars.length)];
    }
    const candidate = `${cleanPrefix}-${rand}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      generated.push(candidate);
    }
  }

  return generated;
}

export interface FilterPortalMaterialsOptions {
  folder: string;
  format: MaterialFormat | 'all';
  searchQuery: string;
  sortBy: SortOption;
}

export function filterAndSortMaterials(
  materials: MaterialItem[],
  options: FilterPortalMaterialsOptions,
): MaterialItem[] {
  const query = normalizeVietnamese(options.searchQuery.trim());

  const filtered = materials.filter((item) => {
    if (options.folder !== 'all' && item.folder !== options.folder) {
      return false;
    }
    if (options.format !== 'all' && item.format !== options.format) {
      return false;
    }
    if (query) {
      const haystack = normalizeVietnamese(
        `${item.code} ${item.title} ${item.folder} ${item.file_name} ${item.description}`,
      );
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered];
  switch (options.sortBy) {
    case 'oldest':
      sorted.sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
      break;
    case 'title_asc':
      sorted.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
      break;
    case 'code_asc':
      sorted.sort((a, b) => a.code.localeCompare(b.code, 'en'));
      break;
    case 'newest':
    default:
      sorted.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      break;
  }

  return sorted;
}

export interface ExportMaterialEntry {
  folder: string;
  id: string;
  title: string;
  type: MaterialFormat;
  url: string;
  category: string;
  locked?: boolean;
}

export function buildExportEntries(
  materials: MaterialItem[],
  baseUrl: string,
  studentOnly: boolean,
): ExportMaterialEntry[] {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  return materials
    .filter((item) => (studentOnly ? item.accessCategory === 'Bản học viên' : true))
    .map((item) => {
      const url =
        item.file_url ||
        item.externalUrl ||
        `${normalizedBase}/${encodeURIComponent(item.file_name)}`;
      return {
        folder: item.folder,
        id: item.code,
        title: item.title,
        type: item.format,
        url,
        category: item.accessCategory,
        ...(item.fileKey ? { locked: true } : {}),
      };
    });
}

export function generateMaterialsDataJs(
  materials: MaterialItem[],
  baseUrl: string,
  studentOnly: boolean,
): string {
  const entries = buildExportEntries(materials, baseUrl, studentOnly);
  const timestamp = new Date().toISOString();
  return `// TOEIC 1012 — Dữ liệu đồng bộ Portal Học viên (Supabase)\n// Xuất lúc: ${timestamp}\nconst MATERIALS_DATA = ${JSON.stringify(entries, null, 2)};\n`;
}

export function generateMaterialsIndexJson(
  materials: MaterialItem[],
  baseUrl: string,
  studentOnly: boolean,
): string {
  const entries = buildExportEntries(materials, baseUrl, studentOnly);
  return JSON.stringify(
    {
      portal: 'TOEIC 1012',
      exportedAt: new Date().toISOString(),
      total: entries.length,
      materials: entries,
    },
    null,
    2,
  );
}

/**
 * Executes async tasks with a bounded concurrency pool while preserving item ordering.
 */
export async function runWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
  signal?: AbortSignal,
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  const workerCount = Math.max(1, Math.min(concurrency, items.length));
  let cursor = 0;

  async function next(): Promise<void> {
    while (cursor < items.length) {
      if (signal?.aborted) {
        throw new Error('Đã hủy quá trình tải lên.');
      }
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => next()));
  return results;
}
