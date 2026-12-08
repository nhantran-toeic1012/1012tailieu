import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { isSupabaseConfigured } from './lib/supabase';
import {
  addExternalLinkToSupabase,
  deleteMaterialFromSupabase,
  fetchMaterials,
  updateMaterialInSupabase,
  uploadMaterialToSupabase,
} from './services/supabaseMaterialsService';
import {
  DEFAULT_TEACHER_SETTINGS,
  portalMetadataService,
} from './services/portalMetadataService';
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
import {
  AccessCategory,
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
import { filterAndSortMaterials } from './utils/portalLogic';
import { PortalHeader } from './components/PortalHeader';
import { FolderSidebar } from './components/FolderSidebar';
import { MaterialWorkspace } from './components/MaterialWorkspace';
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

  // Student mode by default (isAdmin = false)
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPinModalOpen, setAdminPinModalOpen] = useState(false);
  const [studentSessionUnlocked, setStudentSessionUnlocked] = useState(false);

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

  useEffect(() => {
    void loadMaterials();
  }, [loadMaterials]);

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

  // Metadata helper
  const updateMetadataForId = useCallback(
    (id: string | number, patch: MaterialMetadataOverride) => {
      const key = String(id);
      setMetadataById((prev) => {
        const next = {
          ...prev,
          [key]: { ...(prev[key] ?? {}), ...patch },
        };
        portalMetadataService.saveMetadataMap(next);
        return next;
      });
    },
    [],
  );

  // Upload handlers (Supabase bucket `documents` + `materials` table, or Google Drive)
  const handleUploadFiles = async (
    items: StagedUploadFileItem[],
    storageTarget: StorageSource,
  ) => {
    const createdRows: SupabaseMaterialRecord[] = [];
    const newMetadata: Record<string, MaterialMetadataOverride> = {};

    for (const item of items) {
      let row: SupabaseMaterialRecord;

      if (storageTarget === 'gdrive') {
        if (!googleAccessToken) {
          throw new Error('Vui lòng đăng nhập Google trước khi tải lên Google Drive.');
        }
        const folderInfo = driveFolder ?? (await ensureAppFolder(googleAccessToken));
        setDriveFolder(folderInfo);
        const driveEntry = await uploadFileToDrive(
          googleAccessToken,
          folderInfo.id,
          item.file,
        );
        const driveUrl =
          driveEntry.webViewLink || `https://drive.google.com/file/d/${driveEntry.id}/view`;
        row = await addExternalLinkToSupabase({
          title: item.title,
          category: item.folder,
          url: driveUrl,
          fileName: item.file.name,
        });
        newMetadata[String(row.id)] = {
          code: item.code,
          accessCategory: item.accessCategory,
          fileKey: item.fileKey || undefined,
          description: item.description,
          fileSize: item.file.size,
          driveFileId: driveEntry.id,
          driveWebViewLink: driveUrl,
        };
      } else {
        row = await uploadMaterialToSupabase({
          title: item.title,
          category: item.folder,
          file: item.file,
        });
        newMetadata[String(row.id)] = {
          code: item.code,
          accessCategory: item.accessCategory,
          fileKey: item.fileKey || undefined,
          description: item.description,
          fileSize: item.file.size,
        };
      }

      createdRows.push(row);
    }

    setMetadataById((prev) => {
      const next = { ...prev, ...newMetadata };
      portalMetadataService.saveMetadataMap(next);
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
    if (!folders.some((f) => f.name === payload.folder)) {
      const nextFolders: FolderItem[] = [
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

    updateMetadataForId(row.id, {
      code: payload.code,
      accessCategory: payload.accessCategory,
      fileKey: payload.fileKey || undefined,
      description: payload.description,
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
      fileKey: string;
      description: string;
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
      fileKey: updates.fileKey || undefined,
      description: updates.description,
    });

    showToast(`Đã cập nhật "${updatedRow.title}"`);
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

  // Download material
  const handleDownloadMaterial = async (material: MaterialItem) => {
    if (settings.lockDownloads && !isAdmin) {
      showToast('Chức năng tải tài liệu xuống hiện đang được giáo viên khóa.');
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
      const response = await fetch(material.file_url);
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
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
    showToast(`Đã tạo thư mục "${name}"`);
  };

  const handleRenameFolder = async (folder: FolderItem, newName: string) => {
    if (!isAdmin) return;
    const nextFolders = folders.map((f) =>
      f.id === folder.id ? { ...f, name: newName } : f,
    );
    setFolders(nextFolders);
    portalMetadataService.saveFolders(nextFolders);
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
    if (selectedFolder === target.name) {
      setSelectedFolder('all');
    }
    showToast(`Đã xóa thư mục "${target.name}" khỏi thanh bên`);
  };

  // Settings & Student codes
  const handleSaveSettings = (nextSettings: TeacherSettings) => {
    setSettings(nextSettings);
    portalMetadataService.saveSettings(nextSettings);
    showToast('Đã lưu cài đặt bảo mật');
  };

  const handleUpdateStudentCodes = (nextCodes: StudentAccessCode[]) => {
    const nextSettings: TeacherSettings = {
      ...settings,
      studentCodes: nextCodes,
    };
    setSettings(nextSettings);
    portalMetadataService.saveSettings(nextSettings);
    showToast('Đã cập nhật danh sách Mã học viên');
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
    if (Array.isArray(payload.folders) && payload.folders.length > 0) {
      setFolders(payload.folders);
      portalMetadataService.saveFolders(payload.folders);
    }
    if (payload.metadataById && typeof payload.metadataById === 'object') {
      setMetadataById(payload.metadataById);
      portalMetadataService.saveMetadataMap(payload.metadataById);
    }
    if (payload.settings && typeof payload.settings === 'object') {
      const merged: TeacherSettings = {
        ...DEFAULT_TEACHER_SETTINGS,
        ...payload.settings,
      };
      setSettings(merged);
      portalMetadataService.saveSettings(merged);
    }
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

  // If teacher explicitly enabled Student Access Gate on entry & not Admin yet
  const showStudentGate =
    settings.requireStudentCodeOnEntry && !studentSessionUnlocked && !isAdmin;

  return (
    <>
      {showStudentGate ? (
        <StudentAccessGate
          studentCodes={settings.studentCodes}
          onUnlockStudent={() => {
            setStudentSessionUnlocked(true);
            showToast('Xác thực Mã học viên thành công');
          }}
          onOpenAdminLogin={() => setAdminPinModalOpen(true)}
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
              settings.requireStudentCodeOnEntry && studentSessionUnlocked && !isAdmin
            }
            onLockStudentSession={() => {
              setStudentSessionUnlocked(false);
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
              )}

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
                  teacherKey={settings.teacherKey}
                  isUnlocked={isStudentCodesUnlocked}
                  onUnlock={() => setIsStudentCodesUnlocked(true)}
                  onLock={() => setIsStudentCodesUnlocked(false)}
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
        onClose={() => setUploadModalOpen(false)}
        onUploadFiles={handleUploadFiles}
        onAddExternalUrl={handleAddExternalUrl}
      />

      <EditMaterialModal
        material={editingMaterial}
        folders={folders}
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
