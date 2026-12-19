import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { isSupabaseConfigured } from './lib/supabase';
import {
  addExternalLinkToSupabase,
  BatchUploadProgressEvent,
  deleteMaterialFromSupabase,
  fetchMaterials,
  resolveMaterialBlob,
  updateMaterialInSupabase,
  uploadMaterialImageToSupabase,
  uploadMaterialsBatchToSupabase,
} from './services/supabaseMaterialsService';
import {
  DEFAULT_TEACHER_SETTINGS,
  portalMetadataService,
} from './services/portalMetadataService';
import {
  fetchSyncedPortalConfig,
  fetchSyncedStudentCodes,
  SyncBackendMode,
  syncPortalConfigToDatabase,
  syncStudentCodesToDatabase,
} from './services/supabaseStudentCodesService';
import {
  clearGoogleAccessToken,
  getGoogleAccessToken,
  getStoredGoogleProfile,
  GoogleAccountProfile,
  googleLogout,
  googleSignIn,
  initGoogleAuth,
} from './services/googleAuthService';
import {
  deleteDriveFile,
  downloadDriveFileBlob,
  DriveAuthExpiredError,
  DriveFileEntry,
  DriveFolderInfo,
  ensureAppFolder,
  listDriveFiles,
  uploadFileToDrive,
} from './services/googleDriveService';
import { coursePromoService } from './services/coursePromoService';
import {
  AccessCategory,
  CoursePromoConfig,
  CourseRegistrationRecord,
  FolderItem,
  MaterialFormat,
  MaterialItem,
  MaterialMetadataOverride,
  PortalBackupPayload,
  SortOption,
  StorageSource,
  StudentAccessCode,
  SupabaseMaterialRecord,
  TeacherSettings,
  ViewMode,
  WorkspaceSection,
} from './types/portal';
import {
  canDownloadMaterial,
  filterAndSortMaterials,
  isChunkedManifestUrl,
  runWithConcurrency,
  verifyStudentAccessCode,
} from './utils/portalLogic';
import { PortalHeader } from './components/PortalHeader';
import { FolderSidebar } from './components/FolderSidebar';
import { MaterialWorkspace } from './components/MaterialWorkspace';
import { CoursePromoModule } from './components/CoursePromoModule';
import {
  StagedUploadFileItem,
  StagedUrlPayload,
  UploadModal,
} from './components/UploadModal';
import { EditMaterialModal } from './components/EditMaterialModal';
import { FileKeyModal } from './components/FileKeyModal';
import { PreviewModal } from './components/PreviewModal';
import { KeyManagementWorkspace } from './components/KeyManagementWorkspace';
import { StudentCodesPanel } from './components/StudentCodesPanel';
import { StudentAccessGate } from './components/StudentAccessGate';
import { GoogleDriveWorkspace } from './components/GoogleDriveWorkspace';
import { SyncBackupModal } from './components/SyncBackupModal';
import { SettingsModal } from './components/SettingsModal';
import { AdminPinModal } from './components/AdminPinModal';
import { ConfirmDialog } from './components/ConfirmDialog';

const VERIFIED_STUDENT_CODE_SESSION_KEY = 'toeic1012_verified_student_code_v1';

function readStoredStudentSessionCode(): string | null {
  try {
    const val = sessionStorage.getItem(VERIFIED_STUDENT_CODE_SESSION_KEY);
    return val ? val.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

function writeStoredStudentSessionCode(code: string | null): void {
  try {
    if (code) {
      sessionStorage.setItem(VERIFIED_STUDENT_CODE_SESSION_KEY, code.trim().toUpperCase());
    } else {
      sessionStorage.removeItem(VERIFIED_STUDENT_CODE_SESSION_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [rawRecords, setRawRecords] = useState<SupabaseMaterialRecord[]>([]);
  const [metadataById, setMetadataById] = useState<
    Record<string, MaterialMetadataOverride>
  >(() => portalMetadataService.getMetadataMap());
  const [folders, setFolders] = useState<FolderItem[]>(() =>
    portalMetadataService.getFolders(),
  );
  const [settings, setSettings] = useState<TeacherSettings>(() =>
    portalMetadataService.getSettings(),
  );

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Supabase Student Codes & Config sync state
  const [isLoadingCodes, setIsLoadingCodes] = useState(isSupabaseConfigured);
  const [isSyncingCodes, setIsSyncingCodes] = useState(false);
  const [syncBackend, setSyncBackend] = useState<SyncBackendMode>(
    isSupabaseConfigured ? 'bucket' : 'local',
  );
  const [codeSyncError, setCodeSyncError] = useState<string | null>(null);

  // Student mode by default (isAdmin = false)
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPinModalOpen, setAdminPinModalOpen] = useState(false);
  const [verifiedStudentCode, setVerifiedStudentCode] = useState<string | null>(() =>
    readStoredStudentSessionCode(),
  );

  // Course Promo & Registration state (LocalStorage + Supabase sync)
  const [promoConfig, setPromoConfig] = useState<CoursePromoConfig>(() =>
    coursePromoService.getLocalPromoConfig(),
  );
  const [promoRegistrations, setPromoRegistrations] = useState<
    CourseRegistrationRecord[]
  >(() => coursePromoService.getLocalRegistrations());
  const [isSyncingPromo, setIsSyncingPromo] = useState(false);
  const [promoSyncBackend, setPromoSyncBackend] = useState<SyncBackendMode>(
    isSupabaseConfigured ? 'bucket' : 'local',
  );

  // Navigation & filter state
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('materials');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<MaterialFormat | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Teacher Key Vault & per-material unlocks
  const [isKeyVaultUnlocked, setIsKeyVaultUnlocked] = useState(false);
  const [isStudentCodesUnlocked, setIsStudentCodesUnlocked] = useState(false);
  const [unlockedMaterialIds, setUnlockedMaterialIds] = useState<Set<string>>(
    () => new Set(),
  );

  // Modals
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<MaterialItem | null>(null);
  const [fileKeyMaterial, setFileKeyMaterial] = useState<MaterialItem | null>(null);
  const [previewMaterial, setPreviewMaterial] = useState<MaterialItem | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MaterialItem | null>(null);
  const [pendingDeleteFolder, setPendingDeleteFolder] = useState<FolderItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Google Drive state
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(() =>
    getGoogleAccessToken(),
  );
  const [googleProfile, setGoogleProfile] = useState<GoogleAccountProfile | null>(() =>
    getStoredGoogleProfile(),
  );
  const [driveFolder, setDriveFolder] = useState<DriveFolderInfo | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFileEntry[]>([]);
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const persistPortalConfigToSupabase = useCallback(
    (
      nextSettings: TeacherSettings,
      nextFolders: FolderItem[],
      nextMetadata: Record<string, MaterialMetadataOverride>,
    ) => {
      if (!isSupabaseConfigured) return;
      void syncPortalConfigToDatabase({
        lockDownloads: nextSettings.lockDownloads,
        requireStudentCodeOnEntry: nextSettings.requireStudentCodeOnEntry,
        teacherKey: nextSettings.teacherKey,
        folders: nextFolders,
        metadataById: nextMetadata,
        updatedAt: new Date().toISOString(),
      }).catch(() => {
        // Keep local cache usable if Storage write policy restricts config file
      });
    },
    [],
  );

  // Auto-lock Key Vault and Student Codes when switching sections
  const handleSelectSection = (section: WorkspaceSection) => {
    if (section !== 'keys') {
      setIsKeyVaultUnlocked(false);
    }
    if (section !== 'student_codes') {
      setIsStudentCodesUnlocked(false);
    }
    setActiveSection(section);
  };

  // Load Student Codes & Portal Config from Supabase Database
  const loadStudentCodesAndConfig = useCallback(async (): Promise<StudentAccessCode[]> => {
    if (!isSupabaseConfigured) {
      setSyncBackend('local');
      setIsLoadingCodes(false);
      return portalMetadataService.getSettings().studentCodes;
    }

    setIsLoadingCodes(true);
    setCodeSyncError(null);
    try {
      const [codesRes, syncedConfig] = await Promise.all([
        fetchSyncedStudentCodes(),
        fetchSyncedPortalConfig(),
      ]);

      setSyncBackend(codesRes.backend);

      let resolvedCodes = portalMetadataService.getSettings().studentCodes;
      setSettings((prev) => {
        resolvedCodes =
          codesRes.backend !== 'local' ? codesRes.codes : prev.studentCodes;
        const next: TeacherSettings = {
          ...prev,
          ...(syncedConfig
            ? {
                lockDownloads: syncedConfig.lockDownloads,
                requireStudentCodeOnEntry: syncedConfig.requireStudentCodeOnEntry,
                teacherKey: syncedConfig.teacherKey || prev.teacherKey,
              }
            : {}),
          studentCodes: resolvedCodes,
        };
        portalMetadataService.saveSettings(next);
        return next;
      });

      if (syncedConfig?.folders && syncedConfig.folders.length > 0) {
        setFolders(syncedConfig.folders);
        portalMetadataService.saveFolders(syncedConfig.folders);
      }

      if (syncedConfig?.metadataById && typeof syncedConfig.metadataById === 'object') {
        setMetadataById((prev) => {
          const merged = { ...prev, ...syncedConfig.metadataById };
          portalMetadataService.saveMetadataMap(merged);
          return merged;
        });
      }

      return codesRes.backend !== 'local' ? codesRes.codes : resolvedCodes;
    } catch (err) {
      setCodeSyncError(
        err instanceof Error
          ? err.message
          : 'Không thể đồng bộ Mã học viên từ Database Supabase.',
      );
      return portalMetadataService.getSettings().studentCodes;
    } finally {
      setIsLoadingCodes(false);
    }
  }, []);

  // Load materials from Supabase (ordered newest-first by created_at)
  const loadMaterials = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      setLoadError(null);
      setRawRecords([]);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const rows = await fetchMaterials();
      setRawRecords(rows);

      // Ensure any category from Supabase exists in folders list
      setFolders((prev) => {
        const existingNames = new Set(prev.map((f) => f.name));
        const additions: FolderItem[] = [];
        for (const row of rows) {
          const cat = row.category?.trim();
          if (cat && !existingNames.has(cat)) {
            existingNames.add(cat);
            additions.push({
              id: `folder_sb_${Date.now()}_${additions.length}`,
              name: cat,
              createdAt: new Date().toISOString(),
            });
          }
        }
        if (additions.length === 0) return prev;
        const next = [...prev, ...additions];
        portalMetadataService.saveFolders(next);
        return next;
      });
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Không thể tải danh sách tài liệu từ Supabase.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadPromoData = useCallback(async () => {
    setIsSyncingPromo(true);
    try {
      const [configRes, regRes] = await Promise.all([
        coursePromoService.fetchSyncedPromoConfig(),
        coursePromoService.fetchSyncedRegistrations(),
      ]);
      setPromoConfig(configRes.config);
      setPromoRegistrations(regRes.records);
      setPromoSyncBackend(configRes.backend);
    } catch {
      // Keep localStorage cache intact
    } finally {
      setIsSyncingPromo(false);
    }
  }, []);

  useEffect(() => {
    void loadMaterials();
    void loadStudentCodesAndConfig();
    void loadPromoData();
  }, [loadMaterials, loadStudentCodesAndConfig, loadPromoData]);

  // Re-validate active student session code against live synced database codes
  useEffect(() => {
    if (isLoadingCodes || !verifiedStudentCode) return;
    const stillValid = verifyStudentAccessCode(verifiedStudentCode, settings.studentCodes);
    if (!stillValid) {
      setVerifiedStudentCode(null);
      writeStoredStudentSessionCode(null);
    }
  }, [isLoadingCodes, verifiedStudentCode, settings.studentCodes]);

  useEffect(() => {
    void initGoogleAuth().catch(() => {});
  }, []);

  const refreshDriveWorkspace = useCallback(async (token: string) => {
    setIsSyncingDrive(true);
    setDriveError(null);
    try {
      const folder = await ensureAppFolder(token);
      setDriveFolder(folder);
      const files = await listDriveFiles(token, folder.id);
      setDriveFiles(files);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearGoogleAccessToken();
        setGoogleAccessToken(null);
        setGoogleProfile(null);
        setDriveError(err.message);
      } else {
        setDriveError(
          err instanceof Error ? err.message : 'Không thể kết nối Google Drive.',
        );
      }
    } finally {
      setIsSyncingDrive(false);
    }
  }, []);

  useEffect(() => {
    if (googleAccessToken) {
      void refreshDriveWorkspace(googleAccessToken);
    }
  }, [googleAccessToken, refreshDriveWorkspace]);

  // Hydrated materials
  const materials = useMemo(
    () => portalMetadataService.hydrateMaterials(rawRecords, metadataById),
    [rawRecords, metadataById],
  );

  // Sync live preview material when metadata/title updates
  const activePreviewMaterial = useMemo(() => {
    if (!previewMaterial) return null;
    return materials.find((m) => m.id === previewMaterial.id) ?? previewMaterial;
  }, [materials, previewMaterial]);

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of materials) {
      counts[m.folder] = (counts[m.folder] ?? 0) + 1;
    }
    return counts;
  }, [materials]);

  const filteredMaterials = useMemo(
    () =>
      filterAndSortMaterials(materials, {
        folder: selectedFolder,
        format: formatFilter,
        searchQuery,
        sortBy,
      }),
    [materials, selectedFolder, formatFilter, searchQuery, sortBy],
  );

  const existingCodes = useMemo(() => materials.map((m) => m.code), [materials]);

  const activeStudentCodesCount = useMemo(
    () => settings.studentCodes.filter((c) => c.active).length,
    [settings.studentCodes],
  );

  // Metadata helper (local + Supabase sync)
  const updateMetadataForId = useCallback(
    (id: string | number, patch: MaterialMetadataOverride) => {
      const key = String(id);
      setMetadataById((prev) => {
        const next = {
          ...prev,
          [key]: { ...(prev[key] ?? {}), ...patch },
        };
        portalMetadataService.saveMetadataMap(next);
        persistPortalConfigToSupabase(settings, folders, next);
        return next;
      });
    },
    [folders, persistPortalConfigToSupabase, settings],
  );

  // Upload handlers (Concurrent Supabase bucket `documents` + batch `materials` insert, or Google Drive)
  const handleUploadFiles = async (
    items: StagedUploadFileItem[],
    storageTarget: StorageSource,
    options?: {
      signal?: AbortSignal;
      onItemProgress?: (localId: string, event: BatchUploadProgressEvent) => void;
    },
  ) => {
    const createdRows: SupabaseMaterialRecord[] = [];
    const newMetadata: Record<string, MaterialMetadataOverride> = {};

    if (storageTarget === 'gdrive') {
      if (!googleAccessToken) {
        throw new Error('Vui lòng đăng nhập Google trước khi tải lên Google Drive.');
      }
      const folderInfo = driveFolder ?? (await ensureAppFolder(googleAccessToken));
      setDriveFolder(folderInfo);

      const results = await runWithConcurrency(
        items,
        3,
        async (item) => {
          options?.onItemProgress?.(item.localId, { stage: 'uploading', percent: 15 });
          const driveEntry = await uploadFileToDrive(
            googleAccessToken,
            folderInfo.id,
            item.file,
          );
          options?.onItemProgress?.(item.localId, { stage: 'saving', percent: 85 });
          const driveUrl =
            driveEntry.webViewLink || `https://drive.google.com/file/d/${driveEntry.id}/view`;
          const row = await addExternalLinkToSupabase({
            title: item.title,
            category: item.folder,
            url: driveUrl,
            fileName: item.file.name,
          });
          options?.onItemProgress?.(item.localId, { stage: 'done', percent: 100 });
          return { item, row, driveEntry, driveUrl };
        },
        options?.signal,
      );

      for (const { item, row, driveEntry, driveUrl } of results) {
        createdRows.push(row);
        newMetadata[String(row.id)] = {
          code: item.code,
          accessCategory: item.accessCategory,
          allowDownload: item.allowDownload,
          thumbnailUrl: item.thumbnailUrl.trim() || undefined,
          fileKey: item.fileKey || undefined,
          description: item.description,
          fileSize: item.file.size,
          driveFileId: driveEntry.id,
          driveWebViewLink: driveUrl,
        };
      }
    } else {
      const batchEntries = await uploadMaterialsBatchToSupabase(
        items.map((item) => ({
          localId: item.localId,
          title: item.title,
          category: item.folder,
          file: item.file,
        })),
        {
          concurrency: 4,
          signal: options?.signal,
          onItemProgress: options?.onItemProgress,
        },
      );

      for (let i = 0; i < batchEntries.length; i += 1) {
        const { record } = batchEntries[i];
        const sourceItem = items[i];
        createdRows.push(record);
        newMetadata[String(record.id)] = {
          code: sourceItem.code,
          accessCategory: sourceItem.accessCategory,
          allowDownload: sourceItem.allowDownload,
          thumbnailUrl: sourceItem.thumbnailUrl.trim() || undefined,
          fileKey: sourceItem.fileKey || undefined,
          description: sourceItem.description,
          fileSize: sourceItem.file.size,
        };
      }
    }

    setMetadataById((prev) => {
      const next = { ...prev, ...newMetadata };
      portalMetadataService.saveMetadataMap(next);
      persistPortalConfigToSupabase(settings, folders, next);
      return next;
    });
    setRawRecords((prev) => [...createdRows.reverse(), ...prev]);

    if (storageTarget === 'gdrive' && googleAccessToken) {
      void refreshDriveWorkspace(googleAccessToken);
    }

    showToast(`Đã tải lên thành công ${createdRows.length} tài liệu`);
  };

  const handleAddExternalUrl = async (payload: StagedUrlPayload) => {
    const row = await addExternalLinkToSupabase({
      title: payload.title,
      category: payload.folder,
      url: payload.url,
      fileName: 'external-link.url',
    });

    // Ensure custom category appears in sidebar
    let nextFolders = folders;
    if (!folders.some((f) => f.name === payload.folder)) {
      nextFolders = [
        ...folders,
        {
          id: `folder_${Date.now()}`,
          name: payload.folder,
          createdAt: new Date().toISOString(),
        },
      ];
      setFolders(nextFolders);
      portalMetadataService.saveFolders(nextFolders);
    }

    const key = String(row.id);
    setMetadataById((prev) => {
      const next = {
        ...prev,
        [key]: {
          ...(prev[key] ?? {}),
          code: payload.code,
          accessCategory: payload.accessCategory,
          allowDownload: false,
          thumbnailUrl: payload.thumbnailUrl.trim() || undefined,
          fileKey: payload.fileKey || undefined,
          description: payload.description,
        },
      };
      portalMetadataService.saveMetadataMap(next);
      persistPortalConfigToSupabase(settings, nextFolders, next);
      return next;
    });

    setRawRecords((prev) => [row, ...prev]);
    showToast(`Đã thêm liên kết "${row.title}"`);
  };

  // Edit material
  const handleSaveEditMaterial = async (
    material: MaterialItem,
    updates: {
      title: string;
      folder: string;
      code: string;
      accessCategory: AccessCategory;
      allowDownload: boolean;
      fileKey: string;
      description: string;
      thumbnailUrl: string;
    },
  ) => {
    const updatedRow = await updateMaterialInSupabase(material.id, {
      title: updates.title,
      category: updates.folder,
    });

    setRawRecords((prev) =>
      prev.map((row) => (row.id === updatedRow.id ? updatedRow : row)),
    );

    updateMetadataForId(material.id, {
      code: updates.code,
      accessCategory: updates.accessCategory,
      allowDownload: updates.allowDownload,
      thumbnailUrl: updates.thumbnailUrl.trim() || undefined,
      fileKey: updates.fileKey || undefined,
      description: updates.description,
    });

    showToast(`Đã cập nhật "${updatedRow.title}"`);
  };

  // Quick toggle download permission per material (Admin only)
  const handleToggleAllowDownload = (material: MaterialItem) => {
    if (!isAdmin) return;
    const nextAllow = !material.allowDownload;
    updateMetadataForId(material.id, { allowDownload: nextAllow });
    showToast(
      nextAllow
        ? `Đã cấp phép học viên tải "${material.title}"`
        : `Đã khóa tải xuống "${material.title}"`,
    );
  };

  // Save per-material File Key
  const handleSaveFileKey = (material: MaterialItem, newKey: string) => {
    updateMetadataForId(material.id, {
      fileKey: newKey || undefined,
    });
    showToast(
      newKey
        ? `Đã cập nhật mã Key cho ${material.code}`
        : `Đã gỡ khóa Key cho ${material.code}`,
    );
  };

  // Confirm delete material (Supabase `materials` table + `documents` bucket)
  const handleConfirmDeleteMaterial = async () => {
    if (!pendingDelete || !isAdmin) return;
    const target = pendingDelete;
    setPendingDelete(null);

    try {
      await deleteMaterialFromSupabase(target);
      portalMetadataService.deleteMaterialMetadata(target.id);
      setMetadataById((prev) => {
        const next = { ...prev };
        delete next[String(target.id)];
        persistPortalConfigToSupabase(settings, folders, next);
        return next;
      });
      setRawRecords((prev) => prev.filter((item) => item.id !== target.id));
      if (previewMaterial?.id === target.id) {
        setPreviewMaterial(null);
      }
      showToast(`Đã xóa tài liệu "${target.title}"`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể xóa tài liệu. Vui lòng thử lại.',
      );
    }
  };

  // Download material (strictly blocked unless Admin or Teacher granted allowDownload)
  const handleDownloadMaterial = async (material: MaterialItem) => {
    if (
      material.fileKey &&
      !isAdmin &&
      !unlockedMaterialIds.has(String(material.id))
    ) {
      showToast('Tài liệu này đang khóa bằng Key riêng. Hãy mở khóa trước khi tải.');
      setPreviewMaterial(material);
      return;
    }

    if (
      !canDownloadMaterial({
        isAdmin,
        lockDownloads: settings.lockDownloads,
        allowDownload: material.allowDownload,
      })
    ) {
      showToast('Bài tập này chưa được giáo viên cấp phép tải xuống.');
      return;
    }

    if (material.format === 'link' || !material.file_url) {
      if (material.file_url) {
        window.open(material.file_url, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    const downloadName = material.file_name || `${material.code}-${material.title}`;
    try {
      if (isChunkedManifestUrl(material.file_url)) {
        showToast(`Đang ghép & tải xuống ${downloadName}...`);
      }
      const blob = await resolveMaterialBlob(material.file_url);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      showToast(`Đang tải xuống ${downloadName}`);
    } catch {
      if (isChunkedManifestUrl(material.file_url)) {
        showToast('Không thể tải các phần dữ liệu của tệp lớn. Vui lòng thử lại.');
        return;
      }
      const link = document.createElement('a');
      link.href = material.file_url;
      link.download = downloadName;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // Folder CRUD
  const handleCreateFolder = (name: string) => {
    if (!isAdmin) return;
    if (folders.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
      showToast(`Thư mục "${name}" đã tồn tại`);
      return;
    }
    const next: FolderItem[] = [
      ...folders,
      { id: `folder_${Date.now()}`, name, createdAt: new Date().toISOString() },
    ];
    setFolders(next);
    portalMetadataService.saveFolders(next);
    persistPortalConfigToSupabase(settings, next, metadataById);
    showToast(`Đã tạo thư mục "${name}"`);
  };

  const handleRenameFolder = async (folder: FolderItem, newName: string) => {
    if (!isAdmin) return;
    const nextFolders = folders.map((f) =>
      f.id === folder.id ? { ...f, name: newName } : f,
    );
    setFolders(nextFolders);
    portalMetadataService.saveFolders(nextFolders);
    persistPortalConfigToSupabase(settings, nextFolders, metadataById);
    if (selectedFolder === folder.name) {
      setSelectedFolder(newName);
    }

    // Update affected materials in Supabase
    const affected = rawRecords.filter((r) => r.category === folder.name);
    for (const row of affected) {
      try {
        const updated = await updateMaterialInSupabase(row.id, {
          title: row.title,
          category: newName,
        });
        setRawRecords((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
      } catch {
        // Ignore individual row failures
      }
    }
    showToast(`Đã đổi tên thư mục thành "${newName}"`);
  };

  const handleConfirmDeleteFolder = () => {
    if (!pendingDeleteFolder || !isAdmin) return;
    const target = pendingDeleteFolder;
    setPendingDeleteFolder(null);
    const next = folders.filter((f) => f.id !== target.id);
    setFolders(next);
    portalMetadataService.saveFolders(next);
    persistPortalConfigToSupabase(settings, next, metadataById);
    if (selectedFolder === target.name) {
      setSelectedFolder('all');
    }
    showToast(`Đã xóa thư mục "${target.name}" khỏi thanh bên`);
  };

  // Settings & Student codes (synced to Supabase Database)
  const handleSaveSettings = (nextSettings: TeacherSettings) => {
    setSettings(nextSettings);
    portalMetadataService.saveSettings(nextSettings);
    persistPortalConfigToSupabase(nextSettings, folders, metadataById);
    showToast('Đã lưu và đồng bộ cài đặt bảo mật');
  };

  const handleUpdateStudentCodes = async (nextCodes: StudentAccessCode[]) => {
    const previousCodes = settings.studentCodes;
    setIsSyncingCodes(true);
    setCodeSyncError(null);
    try {
      const backend = await syncStudentCodesToDatabase(nextCodes, previousCodes);
      setSyncBackend(backend);

      const nextSettings: TeacherSettings = {
        ...settings,
        studentCodes: nextCodes,
      };
      setSettings(nextSettings);
      portalMetadataService.saveSettings(nextSettings);
      showToast(
        backend === 'local'
          ? 'Đã cập nhật Mã học viên (lưu cục bộ)'
          : 'Đã đồng bộ Mã học viên lên Database Supabase',
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể đồng bộ Mã học viên lên Database.';
      setCodeSyncError(message);
      showToast(message);
    } finally {
      setIsSyncingCodes(false);
    }
  };

  // Backup & Restore
  const handleExportBackup = (): PortalBackupPayload => ({
    version: 2,
    exportedAt: new Date().toISOString(),
    folders,
    metadataById,
    settings,
    materialsSnapshot: materials,
  });

  const handleImportBackup = (payload: PortalBackupPayload) => {
    let nextFolders = folders;
    let nextMetadata = metadataById;
    let nextSettings = settings;

    if (Array.isArray(payload.folders) && payload.folders.length > 0) {
      nextFolders = payload.folders;
      setFolders(nextFolders);
      portalMetadataService.saveFolders(nextFolders);
    }
    if (payload.metadataById && typeof payload.metadataById === 'object') {
      nextMetadata = payload.metadataById;
      setMetadataById(nextMetadata);
      portalMetadataService.saveMetadataMap(nextMetadata);
    }
    if (payload.settings && typeof payload.settings === 'object') {
      nextSettings = {
        ...DEFAULT_TEACHER_SETTINGS,
        ...payload.settings,
      };
      setSettings(nextSettings);
      portalMetadataService.saveSettings(nextSettings);
      if (isSupabaseConfigured && Array.isArray(nextSettings.studentCodes)) {
        void syncStudentCodesToDatabase(
          nextSettings.studentCodes,
          settings.studentCodes,
        ).catch(() => {});
      }
    }
    persistPortalConfigToSupabase(nextSettings, nextFolders, nextMetadata);
  };

  // Google Drive handlers
  const handleGoogleSignIn = async () => {
    setIsSigningInGoogle(true);
    setDriveError(null);
    try {
      const { accessToken, profile } = await googleSignIn();
      setGoogleAccessToken(accessToken);
      setGoogleProfile(profile);
      showToast(`Đã kết nối Google Drive (${profile.email})`);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Đăng nhập Google không thành công.',
      );
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleGoogleSignOut = () => {
    googleLogout();
    setGoogleAccessToken(null);
    setGoogleProfile(null);
    setDriveFolder(null);
    setDriveFiles([]);
    showToast('Đã đăng xuất Google Drive');
  };

  const handleDownloadDriveFile = async (file: DriveFileEntry) => {
    if (!googleAccessToken) return;
    try {
      const blob = await downloadDriveFileBlob(googleAccessToken, file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Không thể tải tệp từ Google Drive.',
      );
    }
  };

  const handleDeleteDriveFile = async (file: DriveFileEntry) => {
    if (!googleAccessToken || !isAdmin) return;
    try {
      await deleteDriveFile(googleAccessToken, file.id);
      setDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
      showToast(`Đã xóa "${file.name}" trên Google Drive`);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Không thể xóa tệp trên Google Drive.',
      );
    }
  };

  const handleSavePromoConfig = useCallback(async (nextConfig: CoursePromoConfig) => {
    setPromoConfig(nextConfig);
    try {
      const backend = await coursePromoService.savePromoConfig(nextConfig);
      setPromoSyncBackend(backend);
    } catch {
      setPromoSyncBackend('local');
    }
  }, []);

  const handleSubmitPromoRegistration = useCallback(
    async (record: CourseRegistrationRecord) => {
      const res = await coursePromoService.appendRegistration(record);
      setPromoRegistrations(res.records);
      setPromoSyncBackend(res.backend);
    },
    [],
  );

  const handleDeletePromoRegistration = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      const next = promoRegistrations.filter((item) => item.id !== id);
      setPromoRegistrations(next);
      try {
        const backend = await coursePromoService.saveAllRegistrations(next);
        setPromoSyncBackend(backend);
        showToast('Đã xóa hồ sơ đăng ký');
      } catch {
        setPromoSyncBackend('local');
        showToast('Đã xóa hồ sơ đăng ký (lưu cục bộ)');
      }
    },
    [isAdmin, promoRegistrations, showToast],
  );

  // Mandatory Student Access Gate on entry unless unlocked with a valid synced code or Admin PIN
  const hasValidStudentSession = Boolean(
    verifiedStudentCode &&
      verifyStudentAccessCode(verifiedStudentCode, settings.studentCodes),
  );
  const showStudentGate =
    settings.requireStudentCodeOnEntry && !hasValidStudentSession && !isAdmin;

  const promoModuleNode = (
    <CoursePromoModule
      config={promoConfig}
      registrations={promoRegistrations}
      isAdmin={isAdmin}
      isSyncing={isSyncingPromo}
      syncBackend={promoSyncBackend}
      onSaveConfig={handleSavePromoConfig}
      onUploadBannerImage={(file) => coursePromoService.uploadBannerImage(file)}
      onSubmitRegistration={handleSubmitPromoRegistration}
      onDeleteRegistration={handleDeletePromoRegistration}
      onRefreshData={loadPromoData}
      onNotify={showToast}
    />
  );

  return (
    <>
      {showStudentGate ? (
        <StudentAccessGate
          studentCodes={settings.studentCodes}
          isLoadingCodes={isLoadingCodes}
          onRefreshCodes={loadStudentCodesAndConfig}
          onUnlockStudent={(matchedCode) => {
            setVerifiedStudentCode(matchedCode.code);
            writeStoredStudentSessionCode(matchedCode.code);
            showToast(`Đã xác thực Mã học viên ${matchedCode.code}`);
          }}
          onOpenAdminLogin={() => setAdminPinModalOpen(true)}
          coursePromoSection={promoConfig.isVisible ? promoModuleNode : undefined}
        />
      ) : (
        <div className="min-h-screen bg-white text-[#1A1A1A] flex flex-col">
          <PortalHeader
            searchQuery={searchQuery}
            onSearchChange={(q) => {
              setSearchQuery(q);
              if (activeSection !== 'materials' && q.trim()) {
                handleSelectSection('materials');
              }
            }}
            isAdmin={isAdmin}
            onOpenAdminLogin={() => setAdminPinModalOpen(true)}
            onExitAdmin={() => {
              setIsAdmin(false);
              setPendingDelete(null);
              setEditingMaterial(null);
              setFileKeyMaterial(null);
              showToast('Đã thoát chế độ Quản trị');
            }}
            onOpenUpload={() => setUploadModalOpen(true)}
            onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
            showStudentLockButton={
              settings.requireStudentCodeOnEntry && hasValidStudentSession && !isAdmin
            }
            onLockStudentSession={() => {
              setVerifiedStudentCode(null);
              writeStoredStudentSessionCode(null);
              showToast('Đã khóa phiên học viên');
            }}
          />

          <div className="flex-1 flex min-h-0">
            <FolderSidebar
              folders={folders}
              folderCounts={folderCounts}
              totalMaterials={materials.length}
              selectedFolder={selectedFolder}
              activeSection={activeSection}
              onSelectFolder={setSelectedFolder}
              onSelectSection={handleSelectSection}
              onCreateFolder={handleCreateFolder}
              onRenameFolder={(f, nextName) => void handleRenameFolder(f, nextName)}
              onDeleteFolder={setPendingDeleteFolder}
              onOpenSyncModal={() => setSyncModalOpen(true)}
              onOpenSettingsModal={() => setSettingsModalOpen(true)}
              isAdmin={isAdmin}
              isDriveConnected={Boolean(googleAccessToken)}
              activeStudentCodesCount={activeStudentCodesCount}
              promoVisible={promoConfig.isVisible}
              mobileOpen={mobileMenuOpen}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />

            <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 space-y-6 overflow-y-auto">
              {!isSupabaseConfigured && (
                <section
                  role="alert"
                  className="rounded-[20px] border-2 border-[#F28482] bg-[#FFF7F7] p-5 flex items-start gap-3.5"
                >
                  <AlertTriangle
                    className="w-5 h-5 text-[#C93B4B] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-1 text-xs sm:text-sm text-[#6B1D26]">
                    <p className="font-display font-bold">
                      Chưa cấu hình biến môi trường Supabase
                    </p>
                    <p className="text-[#6E3B41] leading-relaxed">
                      Hãy cấu hình{' '}
                      <code className="font-mono font-semibold">VITE_SUPABASE_URL</code> và{' '}
                      <code className="font-mono font-semibold">VITE_SUPABASE_ANON_KEY</code>{' '}
                      (kèm bảng <code className="font-mono font-semibold">materials</code> và
                      bucket <code className="font-mono font-semibold">documents</code>) để đồng
                      bộ tài liệu trực tuyến.
                    </p>
                  </div>
                </section>
              )}

              {activeSection === 'materials' && (
                <>
                  <MaterialWorkspace
                    allMaterialsCount={materials.length}
                    filteredMaterials={filteredMaterials}
                    foldersCount={folders.length}
                    selectedFolder={selectedFolder}
                    formatFilter={formatFilter}
                    onFormatFilterChange={setFormatFilter}
                    sortBy={sortBy}
                    onSortChange={setSortBy}
                    viewMode={viewMode}
                    onViewModeChange={setViewMode}
                    isAdmin={isAdmin}
                    downloadsLocked={settings.lockDownloads}
                    isLoading={isLoading}
                    loadError={loadError}
                    onRefresh={() => void loadMaterials()}
                    onPreview={setPreviewMaterial}
                    onDownload={(item) => void handleDownloadMaterial(item)}
                    onToggleAllowDownload={handleToggleAllowDownload}
                    onOpenEdit={setEditingMaterial}
                    onOpenFileKey={setFileKeyMaterial}
                    onRequestDelete={setPendingDelete}
                    onOpenUpload={() => setUploadModalOpen(true)}
                    searchQuery={searchQuery}
                    onResetFilters={() => {
                      setSelectedFolder('all');
                      setFormatFilter('all');
                      setSearchQuery('');
                    }}
                  />
                  {(promoConfig.isVisible || isAdmin) && (
                    <div className="pt-2">{promoModuleNode}</div>
                  )}
                </>
              )}

              {activeSection === 'promo' && promoModuleNode}

              {activeSection === 'keys' && (
                <KeyManagementWorkspace
                  materials={materials}
                  folders={folders}
                  teacherKey={settings.teacherKey}
                  isUnlocked={isKeyVaultUnlocked}
                  onUnlock={() => setIsKeyVaultUnlocked(true)}
                  onLock={() => setIsKeyVaultUnlocked(false)}
                  onUpdateTeacherKey={(newKey) =>
                    handleSaveSettings({ ...settings, teacherKey: newKey })
                  }
                  onOpenFileKeyModal={setFileKeyMaterial}
                />
              )}

              {activeSection === 'student_codes' && (
                <StudentCodesPanel
                  studentCodes={settings.studentCodes}
                  syncBackend={syncBackend}
                  isSyncing={isLoadingCodes || isSyncingCodes}
                  syncError={codeSyncError}
                  teacherKey={settings.teacherKey}
                  isUnlocked={isStudentCodesUnlocked}
                  onUnlock={() => setIsStudentCodesUnlocked(true)}
                  onLock={() => setIsStudentCodesUnlocked(false)}
                  onRefreshFromDatabase={async () => {
                    await loadStudentCodesAndConfig();
                  }}
                  onUpdateStudentCodes={handleUpdateStudentCodes}
                />
              )}

              {activeSection === 'gdrive' && (
                <GoogleDriveWorkspace
                  materials={materials}
                  isSignedIn={Boolean(googleAccessToken)}
                  isSigningIn={isSigningInGoogle}
                  isSyncing={isSyncingDrive}
                  googleProfile={googleProfile}
                  driveFolder={driveFolder}
                  driveFiles={driveFiles}
                  driveError={driveError}
                  isAdmin={isAdmin}
                  onSignIn={handleGoogleSignIn}
                  onSignOut={handleGoogleSignOut}
                  onRefreshDrive={async () => {
                    if (googleAccessToken) await refreshDriveWorkspace(googleAccessToken);
                  }}
                  onDownloadDriveFile={handleDownloadDriveFile}
                  onDeleteDriveFile={handleDeleteDriveFile}
                />
              )}
            </main>
          </div>
        </div>
      )}

      {/* Modals */}
      <AdminPinModal
        open={adminPinModalOpen}
        onClose={() => setAdminPinModalOpen(false)}
        onSuccess={() => {
          setIsAdmin(true);
          setAdminPinModalOpen(false);
          showToast('Đã mở khóa Chế độ Quản trị (Admin)');
        }}
      />

      <UploadModal
        open={uploadModalOpen}
        folders={folders}
        defaultFolder={selectedFolder}
        existingCodes={existingCodes}
        isDriveSignedIn={Boolean(googleAccessToken)}
        googleProfile={googleProfile}
        onGoogleSignIn={handleGoogleSignIn}
        onUploadThumbnailImage={uploadMaterialImageToSupabase}
        onClose={() => setUploadModalOpen(false)}
        onUploadFiles={handleUploadFiles}
        onAddExternalUrl={handleAddExternalUrl}
      />

      <EditMaterialModal
        material={editingMaterial}
        folders={folders}
        onUploadThumbnailImage={uploadMaterialImageToSupabase}
        onClose={() => setEditingMaterial(null)}
        onSave={handleSaveEditMaterial}
      />

      <FileKeyModal
        material={fileKeyMaterial}
        teacherKey={settings.teacherKey}
        isKeyVaultUnlocked={isKeyVaultUnlocked}
        onUnlockKeyVault={() => setIsKeyVaultUnlocked(true)}
        onClose={() => setFileKeyMaterial(null)}
        onSaveFileKey={handleSaveFileKey}
      />

      <PreviewModal
        material={activePreviewMaterial}
        isAdmin={isAdmin}
        downloadsLocked={settings.lockDownloads}
        unlockedMaterialIds={unlockedMaterialIds}
        onUnlockMaterial={(id) =>
          setUnlockedMaterialIds((prev) => {
            const next = new Set(prev);
            next.add(id);
            return next;
          })
        }
        onOpenFileKeyModal={setFileKeyMaterial}
        onClose={() => setPreviewMaterial(null)}
        onDownload={(item) => void handleDownloadMaterial(item)}
      />

      <SyncBackupModal
        open={syncModalOpen}
        materials={materials}
        defaultBaseUrl={settings.defaultBaseUrl}
        isAdmin={isAdmin}
        onClose={() => setSyncModalOpen(false)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      <SettingsModal
        open={settingsModalOpen}
        settings={settings}
        isAdmin={isAdmin}
        onOpenAdminLogin={() => setAdminPinModalOpen(true)}
        onClose={() => setSettingsModalOpen(false)}
        onSaveSettings={handleSaveSettings}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Xác nhận xóa tài liệu"
        description={
          pendingDelete
            ? `Bạn có chắc muốn xóa tài liệu "${pendingDelete.title}" (${pendingDelete.code})? Dữ liệu trong bảng materials và tệp trong bucket documents sẽ bị xóa vĩnh viễn.`
            : ''
        }
        confirmLabel="Xóa tài liệu"
        onConfirm={() => void handleConfirmDeleteMaterial()}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteFolder)}
        title="Xác nhận xóa thư mục"
        description={
          pendingDeleteFolder
            ? `Xóa thư mục "${pendingDeleteFolder.name}" khỏi thanh điều hướng bên trái?`
            : ''
        }
        confirmLabel="Xóa thư mục"
        onConfirm={handleConfirmDeleteFolder}
        onCancel={() => setPendingDeleteFolder(null)}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#6B1D26] text-white text-xs font-semibold shadow-xl"
        >
          <CheckCircle2 className="w-4 h-4 text-[#F28482] shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </>
  );
}
