import {
  DEFAULT_MATERIAL_CATEGORIES,
  FolderItem,
  MaterialItem,
  MaterialMetadataOverride,
  SupabaseMaterialRecord,
  TeacherSettings,
} from '../types/portal';
import {
  detectFileFormat,
  getFolderPrefix,
  isExternalMaterialUrl,
} from '../utils/portalLogic';

const FOLDERS_KEY = 'toeic1012_portal_folders_v2';
const METADATA_KEY = 'toeic1012_portal_metadata_v2';
const SETTINGS_KEY = 'toeic1012_portal_settings_v3';

export const DEFAULT_TEACHER_SETTINGS: TeacherSettings = {
  teacherKey: '1012',
  lockDownloads: true,
  requireStudentCodeOnEntry: true,
  defaultBaseUrl: 'https://toeic1012.github.io/materials',
  studentCodes: [],
};

function createDefaultFolders(): FolderItem[] {
  const now = new Date().toISOString();
  return DEFAULT_MATERIAL_CATEGORIES.map((name, idx) => ({
    id: `folder_default_${idx + 1}`,
    name,
    createdAt: now,
  }));
}

export const portalMetadataService = {
  getFolders(): FolderItem[] {
    try {
      const raw = localStorage.getItem(FOLDERS_KEY);
      if (!raw) return createDefaultFolders();
      const parsed = JSON.parse(raw) as FolderItem[];
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : createDefaultFolders();
    } catch {
      return createDefaultFolders();
    }
  },

  saveFolders(folders: FolderItem[]): void {
    try {
      localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
    } catch {
      // Ignore storage quota errors
    }
  },

  getMetadataMap(): Record<string, MaterialMetadataOverride> {
    try {
      const raw = localStorage.getItem(METADATA_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, MaterialMetadataOverride>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  },

  saveMetadataMap(map: Record<string, MaterialMetadataOverride>): void {
    try {
      localStorage.setItem(METADATA_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
  },

  setMaterialMetadata(id: string | number, patch: MaterialMetadataOverride): void {
    const key = String(id);
    const current = this.getMetadataMap();
    current[key] = { ...(current[key] ?? {}), ...patch };
    this.saveMetadataMap(current);
  },

  deleteMaterialMetadata(id: string | number): void {
    const key = String(id);
    const current = this.getMetadataMap();
    if (key in current) {
      delete current[key];
      this.saveMetadataMap(current);
    }
  },

  getSettings(): TeacherSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_TEACHER_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<TeacherSettings>;
      return {
        ...DEFAULT_TEACHER_SETTINGS,
        ...parsed,
        studentCodes: Array.isArray(parsed.studentCodes) ? parsed.studentCodes : [],
      };
    } catch {
      return { ...DEFAULT_TEACHER_SETTINGS };
    }
  },

  saveSettings(settings: TeacherSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  },

  hydrateMaterials(
    records: SupabaseMaterialRecord[],
    metadataMap: Record<string, MaterialMetadataOverride>,
  ): MaterialItem[] {
    const folderCounters: Record<string, number> = {};

    return records.map((record) => {
      const key = String(record.id);
      const override = metadataMap[key] ?? {};
      const folder = record.category?.trim() || 'Smart Listening';
      const detected = detectFileFormat(record.file_name, record.file_url);
      const isExternal = isExternalMaterialUrl(record.file_url, record.file_name);

      const prefix = getFolderPrefix(folder);
      folderCounters[prefix] = (folderCounters[prefix] ?? 0) + 1;
      const autoCode = `${prefix}_${String(folderCounters[prefix]).padStart(2, '0')}`;

      const sourceType = override.driveFileId
        ? 'gdrive'
        : isExternal
          ? 'url'
          : 'supabase';

      return {
        ...record,
        folder,
        code: override.code?.trim() || autoCode,
        format: detected.format,
        extension: detected.extension,
        fileSize: override.fileSize ?? 0,
        description: override.description ?? '',
        accessCategory: override.accessCategory ?? 'Bản học viên',
        allowDownload: override.allowDownload ?? false,
        thumbnailUrl: override.thumbnailUrl?.trim() || undefined,
        fileKey: override.fileKey?.trim() || undefined,
        externalUrl: isExternal ? record.file_url : undefined,
        sourceType,
        driveFileId: override.driveFileId,
        driveWebViewLink: override.driveWebViewLink,
      };
    });
  },
};
