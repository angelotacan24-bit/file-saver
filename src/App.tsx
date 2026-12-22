import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Archive,
  ArrowUpDown,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  Database,
  FilePlus2,
  FolderInput,
  FolderPlus,
  HardDrive,
  Home,
  Info,
  LayoutGrid,
  List,
  Moon,
  Plus,
  Search,
  Star,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PROTECTED_BUILTIN_FILE_IDS,
  PROTECTED_BUILTIN_FOLDER_IDS,
} from './data/builtins';
import {
  estimateStorageUsage,
  loadLocalWorkspace,
  parseBackupFile,
  persistLocalWorkspace,
  triggerBackupDownload,
} from './lib/localStore';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebase';
import {
  downloadDriveFileAsBlob,
  DriveAuthError,
  exportFileRecordToDrive,
  fetchDriveQuota,
  listDriveFiles,
} from './lib/drive';
import {
  pullAndMergeCloudWorkspace,
  pushUserWorkspaceToCloud,
} from './lib/cloudSync';
import {
  extractExt,
  formatBytes,
  safeId,
  sanitizeFilename,
} from './utils/security';
import { createZipBlob, type ZipEntryInput } from './utils/zipBuilder';
import {
  OWNERS,
  type ActionSheetState,
  type ActionTarget,
  type ConfirmModalState,
  type DriveQuotaInfo,
  type DriveRemoteItem,
  type FileRecord,
  type FolderIconKey,
  type FolderRecord,
  type NavSection,
  type SortOrder,
  type ViewMode,
} from './types/files';
import { BrandLogo, IrisFolderTile } from './components/BrandAssets';
import {
  FileGridCard,
  FileListRow,
  FolderGridCard,
  FolderListRow,
} from './components/ItemTiles';
import { DetailsInspector } from './components/DetailsInspector';
import { FilePreviewDrawer } from './components/FilePreviewDrawer';
import { ActionSheet } from './components/ActionSheet';
import {
  CommandPaletteModal,
  ConfirmModal,
  CreditsModal,
  ErrorBoundary,
  FolderFormModal,
  MoveModal,
  NewFileModal,
  RenameItemModal,
} from './components/CommonModals';
import { DeviceBackupPanel, DriveSyncPanel } from './components/SyncPanels';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';

const TEXT_EXTS = new Set([
  'c', 'h', 'cpp', 'js', 'jsx', 'ts', 'tsx', 'html', 'htm', 'css',
  'json', 'txt', 'md', 'csv', 'xml', 'sql', 'py', 'sh', 'yaml', 'yml',
]);

function FilesSaverApp() {
  // Core offline-first workspace state (opens immediately with NO login wall)
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [storageEst, setStorageEst] = useState({ usedBytes: 0, quotaBytes: 0 });

  // Navigation & view state
  const [section, setSection] = useState<NavSection>('home');
  const [activeFolderId, setActiveFolderId] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'starred' | 'portal' | 'pdf' | 'code'>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('default');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('files_saver_theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Modals / Drawers
  const [previewFile, setPreviewFile] = useState<FileRecord | null>(null);
  const [previewInitialEdit, setPreviewInitialEdit] = useState(false);
  const [actionSheet, setActionSheet] = useState<ActionSheetState | null>(null);
  const [folderModal, setFolderModal] = useState<{ mode: 'create' | 'rename'; folder?: FolderRecord } | null>(null);
  const [showNewFileModal, setShowNewFileModal] = useState(false);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [foldersTreeOpen, setFoldersTreeOpen] = useState(true);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [batchMoveOpen, setBatchMoveOpen] = useState(false);
  const [externalDropActive, setExternalDropActive] = useState(false);
  const [renameTarget, setRenameTarget] = useState<FileRecord | null>(null);
  const [moveTarget, setMoveTarget] = useState<{ kind: 'folder' | 'file'; item: FolderRecord | FileRecord } | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [showCredits, setShowCredits] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Optional Firebase + Google Drive state (token stays strictly in memory only)
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [driveQuota, setDriveQuota] = useState<DriveQuotaInfo | null>(null);
  const [driveItems, setDriveItems] = useState<DriveRemoteItem[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragCounterRef = useRef(0);

  const notify = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Sync Tailwind v4 `.dark` class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('files_saver_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Global Cmd/Ctrl+K Command Palette shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Hydrate offline workspace immediately on boot
  useEffect(() => {
    let active = true;
    loadLocalWorkspace().then((data) => {
      if (!active) return;
      setFolders(data.folders);
      setFiles(data.files);
      setHydrated(true);
    });
    void estimateStorageUsage().then((est) => {
      if (active) setStorageEst(est);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes to IndexedDB + WAL + OPFS mirror
  const commit = useCallback(
    (nextFolders: FolderRecord[], nextFiles: FileRecord[]) => {
      setFolders(nextFolders);
      setFiles(nextFiles);
      void persistLocalWorkspace(nextFolders, nextFiles);
      void estimateStorageUsage().then(setStorageEst);
    },
    []
  );

  // Optional auth listener
  useEffect(() => {
    return initAuth((signedUser, accessToken) => {
      setUser(signedUser);
      setToken(accessToken);
    });
  }, []);

  const refreshDrive = useCallback(
    async (accessToken: string | null, q = '') => {
      if (!accessToken) return;
      setDriveLoading(true);
      try {
        const [quota, items] = await Promise.all([
          fetchDriveQuota(accessToken),
          listDriveFiles(accessToken, q),
        ]);
        setDriveQuota(quota);
        setDriveItems(items);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setToken(null);
          notify('Google Drive session expired. Please reconnect.', 'err');
        } else {
          notify(err instanceof Error ? err.message : 'Drive fetch failed.', 'err');
        }
      } finally {
        setDriveLoading(false);
      }
    },
    [notify]
  );

  const handleGoogleSignIn = async () => {
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setToken(res.accessToken);
      if (res.accessToken) {
        void refreshDrive(res.accessToken);
      }
      notify('Connected to Google.');
    } catch {
      notify('Google sign-in was cancelled or blocked.', 'err');
    }
  };

  const handleGoogleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setDriveQuota(null);
    setDriveItems([]);
    notify('Signed out. Local offline files remain saved.');
  };

  // Folder & File CRUD
  const handleCreateOrRenameFolder = (data: {
    name: string;
    description: string;
    iconKey: FolderIconKey;
  }) => {
    const cleanName = sanitizeFilename(data.name, 'Folder');
    const now = Date.now();
    if (folderModal?.mode === 'rename' && folderModal.folder) {
      if (folderModal.folder.isLocked) {
        notify('Built-in folders cannot be renamed.', 'err');
        return;
      }
      const next = folders.map((f) =>
        f.id === folderModal.folder!.id
          ? { ...f, name: cleanName, description: data.description, iconKey: data.iconKey, updatedAt: now }
          : f
      );
      commit(next, files);
      notify(`Renamed to "${cleanName}".`);
    } else {
      const newFolder: FolderRecord = {
        id: safeId('fld'),
        name: cleanName,
        description: data.description,
        parentId: section === 'home' ? activeFolderId : '',
        iconKey: data.iconKey,
        isBuiltIn: false,
        isLocked: false,
        createdAt: now,
        updatedAt: now,
      };
      commit([...folders, newFolder], files);
      notify(`Created folder "${cleanName}".`);
    }
  };

  const handleAddFiles = async (fileList: FileList) => {
    const targetFolderId = section === 'home' ? activeFolderId : '';
    const additions: FileRecord[] = [];
    for (const f of Array.from(fileList)) {
      const cleanName = sanitizeFilename(f.name);
      const ext = extractExt(cleanName);
      const now = Date.now();
      const isText = TEXT_EXTS.has(ext) || f.type.startsWith('text/');

      if (isText) {
        const content = await f.text();
        additions.push({
          id: safeId('fil'),
          name: cleanName,
          description: '',
          folderId: targetFolderId,
          mimeType: f.type || (ext === 'html' ? 'text/html' : ext === 'css' ? 'text/css' : 'text/plain'),
          extension: ext,
          sizeBytes: f.size,
          content,
          isBuiltIn: false,
          isLocked: false,
          isPortal: ext === 'html' || ext === 'htm',
          createdAt: now,
          updatedAt: now,
          lastOpenedAt: now,
        });
      } else {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(f);
        });
        additions.push({
          id: safeId('fil'),
          name: cleanName,
          description: '',
          folderId: targetFolderId,
          mimeType: f.type || 'application/octet-stream',
          extension: ext,
          sizeBytes: f.size,
          dataUrl,
          isBuiltIn: false,
          isLocked: false,
          createdAt: now,
          updatedAt: now,
          lastOpenedAt: now,
        });
      }
    }
    if (additions.length > 0) {
      commit(folders, [...additions, ...files]);
      notify(`Added ${additions.length} ${additions.length === 1 ? 'file' : 'files'} offline.`);
    }
  };

  const handleOpenFile = (file: FileRecord, startInEdit = false) => {
    const now = Date.now();
    const updatedFiles = files.map((f) =>
      f.id === file.id ? { ...f, lastOpenedAt: now } : f
    );
    commit(folders, updatedFiles);
    setPreviewInitialEdit(startInEdit);
    setPreviewFile({ ...file, lastOpenedAt: now });
  };

  const handleCreateNewFile = (data: {
    name: string;
    folderId: string;
    mimeType: string;
    content: string;
  }) => {
    const cleanName = sanitizeFilename(data.name, 'untitled.txt');
    const ext = extractExt(cleanName);
    const now = Date.now();
    const sizeBytes = new TextEncoder().encode(data.content).length;
    const newFile: FileRecord = {
      id: safeId('fil'),
      name: cleanName,
      description: '',
      folderId: data.folderId,
      mimeType: data.mimeType || 'text/plain',
      extension: ext,
      sizeBytes,
      content: data.content,
      isBuiltIn: false,
      isLocked: false,
      isPortal: ext === 'html' || ext === 'htm',
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
    };
    commit(folders, [newFile, ...files]);
    setPreviewInitialEdit(true);
    setPreviewFile(newFile);
    notify(`Created "${cleanName}".`);
  };

  const handleSaveFileContent = useCallback(
    (file: FileRecord, nextContent: string, createCopy: boolean): FileRecord => {
      const now = Date.now();
      const sizeBytes = new TextEncoder().encode(nextContent).length;
      if (createCopy || file.isLocked || file.isBuiltIn) {
        const base = file.extension ? file.name.slice(0, -(file.extension.length + 1)) : file.name;
        const copyName = sanitizeFilename(
          `${base}_copy${file.extension ? `.${file.extension}` : ''}`
        );
        const copy: FileRecord = {
          ...file,
          id: safeId('fil'),
          name: copyName,
          content: nextContent,
          sizeBytes,
          isBuiltIn: false,
          isLocked: false,
          createdAt: now,
          updatedAt: now,
          lastOpenedAt: now,
        };
        const nextFiles = [copy, ...files];
        commit(folders, nextFiles);
        setPreviewFile(copy);
        notify(`Saved editable copy "${copyName}".`);
        return copy;
      }

      const updated: FileRecord = {
        ...file,
        content: nextContent,
        sizeBytes,
        updatedAt: now,
      };
      const nextFiles = files.map((f) => (f.id === file.id ? updated : f));
      commit(folders, nextFiles);
      setPreviewFile(updated);
      return updated;
    },
    [commit, files, folders, notify]
  );

  const getFileBlob = async (file: FileRecord): Promise<Blob> => {
    if (file.content !== undefined) {
      return new Blob([file.content], { type: file.mimeType || 'text/plain' });
    }
    if (file.dataUrl) {
      const res = await fetch(file.dataUrl);
      return res.blob();
    }
    if (file.assetUrl) {
      const res = await fetch(file.assetUrl);
      return res.blob();
    }
    return new Blob([''], { type: 'text/plain' });
  };

  const handleDownloadFile = async (file: FileRecord) => {
    try {
      const blob = await getFileBlob(file);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = sanitizeFilename(file.name);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(`Saved "${file.name}" to device.`);
    } catch {
      notify('Could not download file.', 'err');
    }
  };

  const handleShareFile = async (file: FileRecord) => {
    try {
      const blob = await getFileBlob(file);
      const shareFile = new File([blob], sanitizeFilename(file.name), {
        type: file.mimeType || blob.type || 'application/octet-stream',
      });
      if (navigator.canShare && navigator.canShare({ files: [shareFile] })) {
        await navigator.share({ title: file.name, files: [shareFile] });
        return;
      }
      if (file.content !== undefined && navigator.clipboard) {
        await navigator.clipboard.writeText(file.content);
        notify('Copied file content to clipboard.');
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(file.name);
        notify('Copied filename to clipboard.');
      }
    } catch {
      // user cancelled share sheet
    }
  };

  const handleExportToDrive = async (file: FileRecord) => {
    if (!token) {
      setSection('drive');
      notify('Sign in with Google Drive to export files.', 'err');
      return;
    }
    try {
      const res = await exportFileRecordToDrive(token, file);
      if (!file.isLocked) {
        const nextFiles = files.map((f) =>
          f.id === file.id
            ? { ...f, driveFileId: res.id, driveWebViewLink: res.webViewLink }
            : f
        );
        commit(folders, nextFiles);
      }
      void refreshDrive(token);
      notify(`Exported "${file.name}" to Google Drive.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearAccessToken();
        setToken(null);
      }
      notify(err instanceof Error ? err.message : 'Drive export failed.', 'err');
    }
  };

  const handleImportFromDrive = async (item: DriveRemoteItem, targetFolderId = '') => {
    if (!token) return;
    try {
      const blob = await downloadDriveFileAsBlob(token, item.id);
      const cleanName = sanitizeFilename(item.name);
      const ext = extractExt(cleanName);
      const now = Date.now();
      let content: string | undefined;
      let dataUrl: string | undefined;

      if (TEXT_EXTS.has(ext) || item.mimeType.startsWith('text/')) {
        content = await blob.text();
      } else {
        dataUrl = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.readAsDataURL(blob);
        });
      }

      const targetFolder = folders.find((f) => f.id === targetFolderId);
      const assignedFolderId = targetFolder ? targetFolder.id : '';

      const imported: FileRecord = {
        id: safeId('fil'),
        name: cleanName,
        description: 'Imported from Google Drive',
        folderId: assignedFolderId,
        mimeType: item.mimeType,
        extension: ext,
        sizeBytes: blob.size || item.size,
        content,
        dataUrl,
        isBuiltIn: false,
        isLocked: false,
        isPortal: ext === 'html' || ext === 'htm',
        driveFileId: item.id,
        driveWebViewLink: item.webViewLink,
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
      };
      commit(folders, [imported, ...files]);
      notify(
        targetFolder
          ? `Imported "${cleanName}" into ${targetFolder.name}.`
          : `Imported "${cleanName}" to Library.`
      );
    } catch {
      notify('Could not import Drive file.', 'err');
    }
  };

  const handleDuplicateFile = (file: FileRecord) => {
    const base = file.extension ? file.name.slice(0, -(file.extension.length + 1)) : file.name;
    const copyName = sanitizeFilename(`${base}_copy${file.extension ? `.${file.extension}` : ''}`);
    const now = Date.now();
    const copy: FileRecord = {
      ...file,
      id: safeId('fil'),
      name: copyName,
      isBuiltIn: false,
      isLocked: false,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
    };
    commit(folders, [copy, ...files]);
    notify(`Duplicated as "${copyName}".`);
  };

  const handleRenameFileSubmit = (file: FileRecord, newName: string) => {
    if (file.isLocked) {
      notify('Protected built-in files cannot be renamed.', 'err');
      return;
    }
    const clean = sanitizeFilename(newName, file.name);
    const ext = extractExt(clean);
    const next = files.map((f) =>
      f.id === file.id
        ? { ...f, name: clean, extension: ext, isPortal: ext === 'html' || ext === 'htm', updatedAt: Date.now() }
        : f
    );
    commit(folders, next);
    notify(`Renamed to "${clean}".`);
  };

  const getDescendantFolderIds = (rootId: string): Set<string> => {
    const set = new Set<string>([rootId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const f of folders) {
        if (set.has(f.parentId) && !set.has(f.id)) {
          set.add(f.id);
          changed = true;
        }
      }
    }
    return set;
  };

  const handleMoveItem = (targetFolderId: string) => {
    if (!moveTarget) return;
    if (moveTarget.item.isLocked) {
      notify('Protected built-in items cannot be moved.', 'err');
      return;
    }
    if (moveTarget.kind === 'folder') {
      const fld = moveTarget.item as FolderRecord;
      if (targetFolderId && getDescendantFolderIds(fld.id).has(targetFolderId)) {
        notify('Cannot move a folder inside itself.', 'err');
        return;
      }
      commit(
        folders.map((f) => (f.id === fld.id ? { ...f, parentId: targetFolderId, updatedAt: Date.now() } : f)),
        files
      );
      notify(`Moved "${fld.name}".`);
    } else {
      const fl = moveTarget.item as FileRecord;
      commit(
        folders,
        files.map((f) => (f.id === fl.id ? { ...f, folderId: targetFolderId, updatedAt: Date.now() } : f))
      );
      notify(`Moved "${fl.name}".`);
    }
  };

  const handleDropFileToFolder = (fileId: string, targetFolderId: string) => {
    const file = files.find((f) => f.id === fileId);
    const folder = folders.find((f) => f.id === targetFolderId);
    if (!file || !folder || file.isLocked || file.folderId === targetFolderId) {
      return;
    }
    commit(
      folders,
      files.map((f) => (f.id === file.id ? { ...f, folderId: targetFolderId, updatedAt: Date.now() } : f))
    );
    notify(`Moved "${file.name}" to ${folder.name}.`);
  };

  const handleToggleStar = (target: ActionTarget) => {
    const now = Date.now();
    if (target.kind === 'folder') {
      const nextStar = !target.item.isStarred;
      commit(
        folders.map((f) => (f.id === target.item.id ? { ...f, isStarred: nextStar, updatedAt: now } : f)),
        files
      );
      notify(nextStar ? `Starred "${target.item.name}".` : `Removed star from "${target.item.name}".`);
    } else {
      const nextStar = !target.item.isStarred;
      commit(
        folders,
        files.map((f) => (f.id === target.item.id ? { ...f, isStarred: nextStar, updatedAt: now } : f))
      );
      notify(nextStar ? `Starred "${target.item.name}".` : `Removed star from "${target.item.name}".`);
    }
  };

  const downloadZipEntries = async (targetFiles: FileRecord[], zipFilename: string) => {
    if (targetFiles.length === 0) {
      notify('No files to archive.', 'err');
      return;
    }
    try {
      notify(`Preparing ${zipFilename}…`);
      const usedPaths = new Set<string>();
      const entries: ZipEntryInput[] = [];
      for (const f of targetFiles) {
        const blob = await getFileBlob(f);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let entryName = sanitizeFilename(f.name);
        if (usedPaths.has(entryName)) {
          const ext = extractExt(entryName);
          const base = ext ? entryName.slice(0, -(ext.length + 1)) : entryName;
          let idx = 2;
          while (usedPaths.has(`${base}_${idx}${ext ? `.${ext}` : ''}`)) idx++;
          entryName = `${base}_${idx}${ext ? `.${ext}` : ''}`;
        }
        usedPaths.add(entryName);
        entries.push({ path: entryName, data: bytes, modifiedAt: f.updatedAt });
      }
      const zipBlob = createZipBlob(entries);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = sanitizeFilename(zipFilename, 'archive.zip');
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      notify(`Downloaded ${zipFilename} (${entries.length} ${entries.length === 1 ? 'file' : 'files'}).`);
    } catch {
      notify('Could not create ZIP archive.', 'err');
    }
  };

  const handleDownloadFolderZip = (folder: FolderRecord) => {
    const descIds = getDescendantFolderIds(folder.id);
    const folderFiles = files.filter((f) => descIds.has(f.folderId));
    const safeZipName = `${sanitizeFilename(folder.name, 'folder')}.zip`;
    void downloadZipEntries(folderFiles, safeZipName);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const handleBatchDownloadZip = () => {
    const picked = files.filter((f) => selectedIds.has(f.id));
    void downloadZipEntries(picked, 'FilesSaver_Archive.zip');
  };

  const handleBatchStar = () => {
    const picked = files.filter((f) => selectedIds.has(f.id));
    if (picked.length === 0) return;
    const allStarred = picked.every((f) => f.isStarred);
    const nextStar = !allStarred;
    const now = Date.now();
    commit(
      folders,
      files.map((f) => (selectedIds.has(f.id) ? { ...f, isStarred: nextStar, updatedAt: now } : f))
    );
    notify(nextStar ? `Starred ${picked.length} item(s).` : `Unstarred ${picked.length} item(s).`);
  };

  const handleBatchMove = (targetFolderId: string) => {
    const movableIds = new Set(
      files.filter((f) => selectedIds.has(f.id) && !f.isLocked).map((f) => f.id)
    );
    if (movableIds.size === 0) {
      notify('Selected built-in files cannot be moved.', 'err');
      return;
    }
    const now = Date.now();
    commit(
      folders,
      files.map((f) => (movableIds.has(f.id) ? { ...f, folderId: targetFolderId, updatedAt: now } : f))
    );
    notify(`Moved ${movableIds.size} file(s).`);
    clearSelection();
  };

  const handleBatchDelete = () => {
    const deletable = files.filter(
      (f) => selectedIds.has(f.id) && !f.isLocked && !PROTECTED_BUILTIN_FILE_IDS.has(f.id)
    );
    if (deletable.length === 0) {
      notify('Protected built-in files cannot be deleted.', 'err');
      return;
    }
    const deletableIds = new Set(deletable.map((f) => f.id));
    setConfirmModal({
      title: `Delete ${deletable.length} selected ${deletable.length === 1 ? 'file' : 'files'}?`,
      message: 'User files selected below will be deleted from Files Saver. Protected built-in files are automatically skipped.',
      items: deletable.map((f) => f.name),
      confirmLabel: 'Delete selected',
      destructive: true,
      onConfirm: () => {
        commit(
          folders,
          files.filter((f) => !deletableIds.has(f.id) || PROTECTED_BUILTIN_FILE_IDS.has(f.id))
        );
        notify(`Deleted ${deletable.length} file(s).`);
        clearSelection();
      },
    });
  };

  const requestDelete = (target: { kind: 'folder' | 'file'; item: FolderRecord | FileRecord }) => {
    if (target.item.isLocked || target.item.isBuiltIn) {
      notify('Protected built-in items cannot be deleted.', 'err');
      return;
    }
    setConfirmModal({
      title: target.kind === 'folder' ? 'Delete folder?' : 'Delete file?',
      message:
        target.kind === 'folder'
          ? `Delete "${target.item.name}" and any user files inside it? Built-in protected files are never affected.`
          : `Delete "${target.item.name}" from Files Saver? This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        if (target.kind === 'folder') {
          const rmIds = getDescendantFolderIds(target.item.id);
          const nextFolders = folders.filter(
            (f) => PROTECTED_BUILTIN_FOLDER_IDS.has(f.id) || !rmIds.has(f.id)
          );
          const nextFiles = files.filter(
            (f) => PROTECTED_BUILTIN_FILE_IDS.has(f.id) || !rmIds.has(f.folderId)
          );
          commit(nextFolders, nextFiles);
          if (rmIds.has(activeFolderId)) setActiveFolderId('');
        } else {
          commit(
            folders,
            files.filter((f) => f.id !== target.item.id || PROTECTED_BUILTIN_FILE_IDS.has(f.id))
          );
        }
        notify(`Deleted "${target.item.name}".`);
      },
    });
  };

  const handleImportBackup = async (file: File) => {
    const res = await parseBackupFile(file);
    if (!res.ok) {
      notify(res.error, 'err');
      return;
    }
    commit(res.folders, res.files);
    notify('Backup restored.');
  };

  const handleCloudPush = async () => {
    if (!user) return;
    setSyncBusy(true);
    try {
      const res = await pushUserWorkspaceToCloud(user.uid, folders, files);
      notify(`Synced ${res.pushedFolders} folder(s) & ${res.pushedFiles} file(s) to cloud.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cloud push failed.', 'err');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleCloudPull = async () => {
    if (!user) return;
    setSyncBusy(true);
    try {
      const res = await pullAndMergeCloudWorkspace(user.uid, folders, files);
      commit(res.folders, res.files);
      notify(
        res.mergedCount > 0
          ? `Merged ${res.mergedCount} item(s) from cloud.`
          : 'Cloud workspace is already up to date.'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cloud pull failed.', 'err');
    } finally {
      setSyncBusy(false);
    }
  };

  // Filtered view items & folder lookup
  const folderMap = useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  const activeFolder = useMemo(
    () => (activeFolderId ? folderMap.get(activeFolderId) || null : null),
    [activeFolderId, folderMap]
  );

  const breadcrumbs = useMemo(() => {
    const chain: FolderRecord[] = [];
    const seen = new Set<string>();
    let cur = activeFolder;
    while (cur && !seen.has(cur.id)) {
      chain.unshift(cur);
      seen.add(cur.id);
      cur = cur.parentId ? folderMap.get(cur.parentId) || null : null;
    }
    return chain;
  }, [activeFolder, folderMap]);

  const rootFolders = useMemo(
    () => folders.filter((f) => f.parentId === ''),
    [folders]
  );

  const folderItemCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of folders) {
      if (f.parentId) map.set(f.parentId, (map.get(f.parentId) || 0) + 1);
    }
    for (const fl of files) {
      if (fl.folderId) map.set(fl.folderId, (map.get(fl.folderId) || 0) + 1);
    }
    return map;
  }, [folders, files]);

  const { visibleFolders, visibleFiles } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let fldList: FolderRecord[] = [];
    let fileList: FileRecord[] = [];

    if (q) {
      fldList = folders.filter(
        (f) => f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)
      );
      fileList = files.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.extension.toLowerCase().includes(q)
      );
    } else if (section === 'recent') {
      fileList = files.slice().sort((a, b) => b.lastOpenedAt - a.lastOpenedAt).slice(0, 30);
    } else if (section === 'home') {
      fldList = folders.filter((f) => f.parentId === activeFolderId);
      if (activeFolderId) {
        fileList = files.filter((f) => f.folderId === activeFolderId);
      } else {
        fileList = files.filter((f) => f.folderId === '' && !f.isBuiltIn);
      }
    }

    if (typeFilter === 'starred') {
      fldList = fldList.filter((f) => f.isStarred);
      fileList = (section === 'home' && !activeFolderId && !q ? files : fileList).filter((f) => f.isStarred);
    } else if (typeFilter === 'portal') {
      fldList = [];
      fileList = fileList.filter((f) => f.isPortal || f.extension === 'html' || f.extension === 'htm');
    } else if (typeFilter === 'pdf') {
      fldList = [];
      fileList = fileList.filter((f) => f.extension === 'pdf' || f.mimeType === 'application/pdf');
    } else if (typeFilter === 'code') {
      fldList = [];
      fileList = fileList.filter((f) => ['c', 'h', 'txt', 'css', 'js', 'ts', 'json', 'md'].includes(f.extension));
    }

    if (sortOrder === 'name') {
      fldList = fldList.slice().sort((a, b) => a.name.localeCompare(b.name));
      fileList = fileList.slice().sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortOrder === 'newest') {
      fldList = fldList.slice().sort((a, b) => b.updatedAt - a.updatedAt);
      fileList = fileList.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    } else if (sortOrder === 'size') {
      fileList = fileList.slice().sort((a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0));
    }

    return { visibleFolders: fldList, visibleFiles: fileList };
  }, [activeFolderId, files, folders, searchQuery, section, sortOrder, typeFilter]);

  // Organized file sections
  const arrangedFileSections = useMemo(() => {
    if (visibleFiles.length === 0) return [];
    const isSearching = Boolean(searchQuery.trim());

    if (!isSearching && section === 'home' && !activeFolderId && typeFilter === 'all') {
      return [{ title: 'Files', items: visibleFiles }];
    }

    if (typeFilter === 'starred') {
      return [{ title: 'Starred', items: visibleFiles }];
    }

    return [{ title: visibleFolders.length > 0 ? 'Files' : '', items: visibleFiles }];
  }, [activeFolderId, searchQuery, section, typeFilter, visibleFiles, visibleFolders.length]);

  const totalLocalBytes = useMemo(
    () => files.reduce((sum, f) => sum + (f.sizeBytes || 0), 0),
    [files]
  );
  const storagePct = Math.min(
    100,
    Math.max(4, Math.round((totalLocalBytes / (10 * 1024 * 1024 * 1024)) * 100))
  );

  const navigateHome = () => {
    setSection('home');
    setActiveFolderId('');
    setTypeFilter('all');
    setSearchQuery('');
    clearSelection();
  };

  const openFolder = (id: string) => {
    setSection('home');
    setActiveFolderId(id);
    setSearchQuery('');
    setTypeFilter('all');
    clearSelection();
  };

  const navItems: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'My Folder Files', icon: Home },
    { id: 'recent', label: 'Recent', icon: Clock },
    { id: 'drive', label: 'Drive', icon: Cloud },
    { id: 'backup', label: 'Backup', icon: Database },
  ];

  return (
    <div
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          dragCounterRef.current += 1;
          setExternalDropActive(true);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDragLeave={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
          if (dragCounterRef.current === 0) setExternalDropActive(false);
        }
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          dragCounterRef.current = 0;
          setExternalDropActive(false);
          void handleAddFiles(e.dataTransfer.files);
        } else {
          dragCounterRef.current = 0;
          setExternalDropActive(false);
        }
      }}
      className="min-h-screen flex flex-col bg-[#FDF8F9] dark:bg-[#191418] text-[#2E1F27] dark:text-[#F5ECEF] fs-canvas-wave"
    >
      {/* Hidden upload input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleAddFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Google Drive-Inspired Blush Workspace Shell */}
      <div className="flex-1 flex min-h-0">
        {/* Left Navigation Rail (Desktop) */}
        <aside className="hidden lg:flex w-60 shrink-0 flex-col px-3.5 py-4 gap-4 select-none">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={navigateHome}
            className="flex items-center gap-2.5 px-2 py-1 text-left whitespace-nowrap shrink-0 focus:outline-none"
          >
            <BrandLogo size={34} />
            <span className="font-display text-lg font-semibold tracking-tight text-[#2A1D24] dark:text-[#F4ECF0]">
              Files <span className="text-[#B65373] dark:text-[#EE9EB8]">Saver</span>
            </span>
          </button>

          {/* Signature + New Pill Button with Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNewMenu((v) => !v)}
              className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-white dark:bg-[#271E24] hover:bg-[#FCF0F4] dark:hover:bg-[#33242D] border border-[#EDD8DF] dark:border-[#42313B] shadow-sm text-sm font-medium text-[#2A1D24] dark:text-[#F4ECF0] transition-all"
            >
              <Plus className="w-4 h-4 text-[#B65373]" />
              <span>New</span>
            </button>
            {showNewMenu && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowNewMenu(false)}
                />
                <div className="absolute left-0 top-13 z-40 w-48 rounded-2xl bg-white dark:bg-[#231C21] border border-[#EDD8DF] dark:border-[#3A2D35] shadow-xl py-1.5 text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewMenu(false);
                      setSection('home');
                      setFolderModal({ mode: 'create' });
                    }}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[#FCF0F4] dark:hover:bg-[#31242B] text-left text-[13px]"
                  >
                    <FolderPlus className="w-4 h-4 text-[#B65373]" />
                    <span>New folder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewMenu(false);
                      setShowNewFileModal(true);
                    }}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[#FCF0F4] dark:hover:bg-[#31242B] text-left text-[13px]"
                  >
                    <FilePlus2 className="w-4 h-4 text-[#4E7F78]" />
                    <span>New file</span>
                  </button>
                  <div className="my-1 border-t border-[#F3E2E8] dark:border-[#32262E]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewMenu(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[#FCF0F4] dark:hover:bg-[#31242B] text-left text-[13px]"
                  >
                    <Upload className="w-4 h-4 text-[#B65373]" />
                    <span>File upload</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Primary Drive Navigation */}
          <nav aria-label="Workspace" className="space-y-0.5 text-[13px] font-medium">
            <button
              type="button"
              onClick={navigateHome}
              className={`w-full px-3 py-2 rounded-full flex items-center gap-3 transition-colors ${
                section === 'home' && !activeFolderId && typeFilter !== 'starred'
                  ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#9D4260] dark:text-[#F4C4D4]'
                  : 'text-[#6A545F] dark:text-[#C5B0BA] hover:bg-[#F7EEF1] dark:hover:bg-[#271E24]'
              }`}
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>My Folder Files</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('home');
                setActiveFolderId('');
                setTypeFilter('starred');
                clearSelection();
              }}
              className={`w-full px-3 py-2 rounded-full flex items-center gap-3 transition-colors ${
                section === 'home' && typeFilter === 'starred'
                  ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#9D4260] dark:text-[#F4C4D4]'
                  : 'text-[#6A545F] dark:text-[#C5B0BA] hover:bg-[#F7EEF1] dark:hover:bg-[#271E24]'
              }`}
            >
              <Star className="w-4 h-4 shrink-0" />
              <span>Starred</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('recent');
                setTypeFilter('all');
                clearSelection();
              }}
              className={`w-full px-3 py-2 rounded-full flex items-center gap-3 transition-colors ${
                section === 'recent'
                  ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#9D4260] dark:text-[#F4C4D4]'
                  : 'text-[#6A545F] dark:text-[#C5B0BA] hover:bg-[#F7EEF1] dark:hover:bg-[#271E24]'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>Recent</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('drive');
                clearSelection();
              }}
              className={`w-full px-3 py-2 rounded-full flex items-center gap-3 transition-colors ${
                section === 'drive'
                  ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#9D4260] dark:text-[#F4C4D4]'
                  : 'text-[#6A545F] dark:text-[#C5B0BA] hover:bg-[#F7EEF1] dark:hover:bg-[#271E24]'
              }`}
            >
              <Cloud className="w-4 h-4 shrink-0" />
              <span>Google Drive</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('backup');
                clearSelection();
              }}
              className={`w-full px-3 py-2 rounded-full flex items-center gap-3 transition-colors ${
                section === 'backup'
                  ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#9D4260] dark:text-[#F4C4D4]'
                  : 'text-[#6A545F] dark:text-[#C5B0BA] hover:bg-[#F7EEF1] dark:hover:bg-[#271E24]'
              }`}
            >
              <Database className="w-4 h-4 shrink-0" />
              <span>Backup</span>
            </button>
          </nav>

          {/* Folder Tree */}
          <div className="pt-2 border-t border-[#F0E2E7] dark:border-[#32262E] flex-1 min-h-0 flex flex-col">
            <button
              type="button"
              onClick={() => setFoldersTreeOpen((v) => !v)}
              className="px-2 py-1.5 flex items-center justify-between text-xs font-medium text-[#7A626D] dark:text-[#B9A3AE] hover:text-[#2A1D24]"
            >
              <span>Folders</span>
              {foldersTreeOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
            {foldersTreeOpen && (
              <div className="mt-1 space-y-0.5 overflow-y-auto fs-scroll pr-1">
                {rootFolders.map((f) => {
                  const active = section === 'home' && activeFolderId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => openFolder(f.id)}
                      className={`w-full px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-xs transition-colors ${
                        active
                          ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#9D4260] dark:text-[#F4C4D4] font-medium'
                          : 'text-[#6A545F] dark:text-[#C5B0BA] hover:bg-[#F7EEF1] dark:hover:bg-[#271E24]'
                      }`}
                    >
                      <IrisFolderTile iconKey={f.iconKey} size={18} />
                      <span className="truncate flex-1 text-left">{f.name}</span>
                      <span className="text-[10px] font-mono tabular-nums text-[#9B818D]">
                        {folderItemCounts.get(f.id) || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Storage Bar */}
          <div className="pt-3 border-t border-[#F0E2E7] dark:border-[#32262E] px-2 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#7A626D] dark:text-[#B9A3AE]">
              <span className="inline-flex items-center gap-1.5">
                <HardDrive className="w-3 h-3 text-[#B65373]" />
                Storage
              </span>
              <span className="font-mono tabular-nums">{formatBytes(totalLocalBytes)}</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EFE0E6] dark:bg-[#32262D] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#B65373] transition-all duration-300"
                style={{ width: `${storagePct}%` }}
              />
            </div>
          </div>
        </aside>

        {/* Right Column: Top Search Bar + Workspace Sheet + Details Inspector */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar */}
          <header className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
            {/* Mobile Brand */}
            <button
              type="button"
              onClick={navigateHome}
              className="lg:hidden flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <BrandLogo size={30} />
              <span className="font-display text-lg font-semibold text-[#2A1D24] dark:text-[#F4ECF0]">
                Files <span className="text-[#B65373] dark:text-[#EE9EB8]">Saver</span>
              </span>
            </button>

            {/* Google-Drive-style Search Bar */}
            <div className="hidden sm:block flex-1 max-w-xl">
              <div className="relative">
                <Search className="w-4 h-4 text-[#9B818D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search in Files Saver…"
                  className="w-full pl-10 pr-14 py-2 text-sm rounded-full bg-[#F4EAEF] dark:bg-[#241C21] border border-transparent focus:border-[#B65373] focus:bg-white dark:focus:bg-[#2A2026] text-[#2A1D24] dark:text-[#F4ECF0] placeholder:text-[#9B818D] focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowCommandPalette(true)}
                  title="Quick Jump (Ctrl/Cmd + K)"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/80 dark:bg-[#31242B] text-[#7A626D] hover:text-[#B65373] border border-[#E7CED7] dark:border-[#3E2F38]"
                >
                  ⌘K
                </button>
              </div>
            </div>

            {/* Right Utility Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="hidden sm:block">
                <PWAInstallButton compact />
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="lg:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#B65373] text-white text-xs font-medium whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
              <button
                type="button"
                onClick={() => setShowInspector((v) => !v)}
                title="Details"
                aria-label="Toggle details inspector"
                className={`hidden lg:inline-flex p-2 rounded-full transition-colors ${
                  showInspector
                    ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#B65373] dark:text-[#F2AFC4]'
                    : 'text-[#7A626D] dark:text-[#C5B0BA] hover:bg-[#F4EAEF] dark:hover:bg-[#2A2026]'
                }`}
              >
                <Info className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                title={darkMode ? 'Light' : 'Dark'}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2 rounded-full text-[#7A626D] dark:text-[#C5B0BA] hover:bg-[#F4EAEF] dark:hover:bg-[#2A2026] transition-colors"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setSection('drive')}
                title={user ? `Signed in as ${user.email}` : 'Google Drive'}
                className="w-8 h-8 rounded-full bg-[#F7DDE5] dark:bg-[#3D2530] text-[#8E3552] dark:text-[#F5C6D5] border border-[#E6C1CE] dark:border-[#5D3849] flex items-center justify-center text-xs font-bold overflow-hidden shrink-0"
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{user ? (user.displayName || 'U')[0].toUpperCase() : 'FS'}</span>
                )}
              </button>
            </div>
          </header>

          {/* Mobile Search Bar */}
          {(section === 'home' || section === 'recent') && (
            <div className="sm:hidden px-4 pb-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#9B818D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search…"
                  className="w-full pl-10 pr-4 py-2 text-sm rounded-full bg-[#F4EAEF] dark:bg-[#241C21] text-[#2A1D24] dark:text-[#F4ECF0] placeholder:text-[#9B818D] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Main Elevated Drive Sheet + Right Details Inspector */}
          <div className="flex-1 min-h-0 px-3 sm:px-6 pb-20 lg:pb-5 flex gap-4">
            <main className="flex-1 min-w-0 bg-white/95 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-3xl p-5 sm:p-6 flex flex-col">
              {/* Sheet Header & Breadcrumbs */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="min-w-0">
                  {section === 'home' && activeFolder ? (
                    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-lg font-display font-semibold">
                      <button
                        type="button"
                        onClick={navigateHome}
                        className="text-[#7A626D] dark:text-[#B9A3AE] hover:text-[#B65373] transition-colors"
                      >
                        My Folder Files
                      </button>
                      {breadcrumbs.map((crumb, idx) => (
                        <span key={crumb.id} className="inline-flex items-center gap-1.5">
                          <ChevronRight className="w-4 h-4 text-[#B9A3AE]" />
                          {idx === breadcrumbs.length - 1 ? (
                            <span className="text-[#2A1D24] dark:text-[#F4ECF0]">{crumb.name}</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openFolder(crumb.id)}
                              className="text-[#7A626D] dark:text-[#B9A3AE] hover:text-[#B65373]"
                            >
                              {crumb.name}
                            </button>
                          )}
                        </span>
                      ))}
                    </nav>
                  ) : (
                    <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#2A1D24] dark:text-[#F4ECF0]">
                      {section === 'home'
                        ? typeFilter === 'starred'
                          ? 'Starred'
                          : 'My Folder Files'
                        : section === 'recent'
                          ? 'Recent'
                          : section === 'drive'
                            ? 'Google Drive'
                            : 'Backup'}
                    </h1>
                  )}
                </div>

                {/* Compact View & Action Controls */}
                {(section === 'home' || section === 'recent') && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (selectionMode) clearSelection();
                        else setSelectionMode(true);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border transition-colors whitespace-nowrap ${
                        selectionMode
                          ? 'bg-[#FCEBF0] dark:bg-[#3A222C] border-[#B65373] text-[#B65373] dark:text-[#F2AFC4]'
                          : 'border-[#E7CED7] dark:border-[#42313B] text-[#7A626D] dark:text-[#B9A3AE] hover:border-[#B65373]'
                      }`}
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>{selectionMode ? 'Done' : 'Select'}</span>
                    </button>

                    <div className="relative inline-flex items-center">
                      <ArrowUpDown className="w-3.5 h-3.5 text-[#8A707C] absolute left-2.5 pointer-events-none" />
                      <select
                        aria-label="Sort items"
                        value={sortOrder}
                        onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                        className="pl-7 pr-3 py-1.5 text-xs font-medium rounded-full bg-[#FAF2F5] dark:bg-[#281F25] text-[#6A545F] dark:text-[#C5B0BA] border border-[#F0E2E7] dark:border-[#3A2D35] focus:outline-none focus:border-[#B65373]"
                      >
                        <option value="default">Default</option>
                        <option value="name">Name</option>
                        <option value="newest">Newest</option>
                        <option value="size">Size</option>
                      </select>
                    </div>

                    <div className="inline-flex items-center rounded-full p-0.5 bg-[#FAF2F5] dark:bg-[#281F25] border border-[#F0E2E7] dark:border-[#3A2D35]">
                      <button
                        type="button"
                        onClick={() => setViewMode('grid')}
                        aria-label="Grid view"
                        className={`p-1.5 rounded-full transition-colors ${
                          viewMode === 'grid'
                            ? 'bg-white dark:bg-[#161215] text-[#B65373] dark:text-[#F2AFC4] shadow-2xs'
                            : 'text-[#7A626D] dark:text-[#B9A3AE]'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('list')}
                        aria-label="List view"
                        className={`p-1.5 rounded-full transition-colors ${
                          viewMode === 'list'
                            ? 'bg-white dark:bg-[#161215] text-[#B65373] dark:text-[#F2AFC4] shadow-2xs'
                            : 'text-[#7A626D] dark:text-[#B9A3AE]'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Minimalist Filter Strip */}
              {(section === 'home' || section === 'recent') && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-[#F5E7EC] dark:border-[#32262E]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'starred', 'portal', 'pdf', 'code'] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTypeFilter(key)}
                        className={`px-3 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                          typeFilter === key
                            ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#9D4260] dark:text-[#F4C4D4]'
                            : 'text-[#7A626D] dark:text-[#B9A3AE] hover:bg-[#FAF2F5] dark:hover:bg-[#2A2026]'
                        }`}
                      >
                        {key === 'all'
                          ? 'All'
                          : key === 'starred'
                            ? 'Starred'
                            : key === 'portal'
                              ? 'Portals'
                              : key === 'pdf'
                                ? 'PDFs'
                                : 'Code'}
                      </button>
                    ))}
                  </div>

                  {section === 'home' && (
                    <div className="flex items-center gap-1.5 lg:hidden">
                      <button
                        type="button"
                        onClick={() => setFolderModal({ mode: 'create' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full border border-[#E7CED7] dark:border-[#42313B]"
                      >
                        <FolderPlus className="w-3.5 h-3.5 text-[#B65373]" />
                        <span>Folder</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowNewFileModal(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full border border-[#E7CED7] dark:border-[#42313B]"
                      >
                        <FilePlus2 className="w-3.5 h-3.5 text-[#4E7F78]" />
                        <span>New</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Panel Switching */}
              {section === 'drive' ? (
                <DriveSyncPanel
                  user={user}
                  token={token}
                  quota={driveQuota}
                  remoteItems={driveItems}
                  loading={driveLoading}
                  folders={folders}
                  onSignIn={() => void handleGoogleSignIn()}
                  onSignOut={() => void handleGoogleSignOut()}
                  onRefresh={() => void refreshDrive(token)}
                  onSearch={(q) => void refreshDrive(token, q)}
                  onImportRemote={(item, targetFolderId) => void handleImportFromDrive(item, targetFolderId)}
                  onSyncCloudPush={() => void handleCloudPush()}
                  onSyncCloudPull={() => void handleCloudPull()}
                  syncBusy={syncBusy}
                />
              ) : section === 'backup' ? (
                <DeviceBackupPanel
                  folders={folders}
                  files={files}
                  storageEst={storageEst}
                  onExportBackup={() => {
                    triggerBackupDownload(folders, files);
                    notify('Exported JSON backup.');
                  }}
                  onImportBackup={(f) => void handleImportBackup(f)}
                />
              ) : !hydrated ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-28 rounded-2xl bg-[#FAF2F5] dark:bg-[#281F25] animate-pulse"
                    />
                  ))}
                </div>
              ) : visibleFolders.length === 0 && visibleFiles.length === 0 ? (
                <div className="py-16 text-center bg-[#FCF7F9] dark:bg-[#191418] border border-dashed border-[#E7CED7] dark:border-[#493742] rounded-3xl">
                  <IrisFolderTile iconKey="folder" size={58} />
                  <p className="mt-4 font-display text-base font-semibold">Empty</p>
                  <p className="text-xs text-[#7A626D] dark:text-[#B9A3AE] mt-1">
                    {searchQuery ? 'No matching items.' : 'Use New or drop files here.'}
                  </p>
                </div>
              ) : viewMode === 'grid' ? (
                <div className="space-y-7">
                  {/* Folder Sections */}
                  {visibleFolders.length > 0 && (() => {
                    const isRootHome = section === 'home' && !activeFolderId && !searchQuery.trim();
                    const builtInFolders = isRootHome ? visibleFolders.filter((f) => f.isBuiltIn) : [];
                    const customFolders = isRootHome ? visibleFolders.filter((f) => !f.isBuiltIn) : visibleFolders;

                    return (
                      <>
                        {builtInFolders.length > 0 && (
                          <section className="space-y-2.5">
                            <h2 className="text-xs font-medium text-[#7A626D] dark:text-[#B9A3AE]">
                              Collections
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                              {builtInFolders.map((folder) => (
                                <FolderGridCard
                                  key={folder.id}
                                  folder={folder}
                                  itemCount={folderItemCounts.get(folder.id) || 0}
                                  onOpen={() => openFolder(folder.id)}
                                  onOpenActions={setActionSheet}
                                  onDropFile={handleDropFileToFolder}
                                />
                              ))}
                            </div>
                          </section>
                        )}

                        {customFolders.length > 0 && (
                          <section className="space-y-2.5">
                            <h2 className="text-xs font-medium text-[#7A626D] dark:text-[#B9A3AE]">
                              Folders
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                              {customFolders.map((folder) => (
                                <FolderGridCard
                                  key={folder.id}
                                  folder={folder}
                                  itemCount={folderItemCounts.get(folder.id) || 0}
                                  onOpen={() => openFolder(folder.id)}
                                  onOpenActions={setActionSheet}
                                  onDropFile={handleDropFileToFolder}
                                />
                              ))}
                            </div>
                          </section>
                        )}
                      </>
                    );
                  })()}

                  {/* Arranged File Sections with Visual Thumbnails */}
                  {arrangedFileSections.map((group, idx) => (
                    <section key={group.title || idx} className="space-y-2.5">
                      {group.title && (
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-xs font-medium text-[#7A626D] dark:text-[#B9A3AE]">
                            {group.title}
                          </h2>
                          <span className="text-[11px] font-mono tabular-nums text-[#9B818D]">
                            {group.items.length}
                          </span>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                        {group.items.map((file) => {
                          const showFolderBadge =
                            section === 'recent' || Boolean(searchQuery.trim()) || typeFilter === 'starred';
                          const assignedFolder = showFolderBadge
                            ? folderMap.get(file.folderId)?.name || 'My Folder Files'
                            : undefined;
                          return (
                            <FileGridCard
                              key={file.id}
                              file={file}
                              folderName={assignedFolder}
                              selectionMode={selectionMode}
                              selected={selectedIds.has(file.id)}
                              onToggleSelect={toggleSelect}
                              onOpen={() => handleOpenFile(file)}
                              onOpenActions={setActionSheet}
                            />
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="border border-[#F0E2E7] dark:border-[#362A31] rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#F0E2E7] dark:border-[#362A31] text-xs font-medium text-[#7A626D] dark:text-[#B9A3AE] bg-[#FCF7F9] dark:bg-[#2A2026]">
                          <th className="py-2.5 px-4">Name</th>
                          <th className="py-2.5 px-4 text-right">Size</th>
                          <th className="py-2.5 px-4 text-right hidden sm:table-cell">Modified</th>
                          <th className="py-2.5 px-4 text-right w-12" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F5E7EC] dark:divide-[#32262E]">
                        {visibleFolders.map((folder) => (
                          <FolderListRow
                            key={folder.id}
                            folder={folder}
                            itemCount={folderItemCounts.get(folder.id) || 0}
                            onOpen={() => openFolder(folder.id)}
                            onOpenActions={setActionSheet}
                          />
                        ))}
                        {visibleFiles.map((file) => {
                          const showFolderBadge =
                            section === 'recent' || Boolean(searchQuery.trim()) || typeFilter === 'starred';
                          const assignedFolder = showFolderBadge
                            ? folderMap.get(file.folderId)?.name || 'My Folder Files'
                            : undefined;
                          return (
                            <FileListRow
                              key={file.id}
                              file={file}
                              folderName={assignedFolder}
                              selectionMode={selectionMode}
                              selected={selectedIds.has(file.id)}
                              onToggleSelect={toggleSelect}
                              onOpen={() => handleOpenFile(file)}
                              onOpenActions={setActionSheet}
                            />
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Quiet Credits Footer */}
              <footer className="mt-auto pt-10 pb-1 flex flex-wrap items-center justify-between gap-3 border-t border-[#F5E7EC] dark:border-[#32262E] text-[12px] text-[#7A626D] dark:text-[#B9A3AE]">
                <span>{OWNERS.map((o) => o.name).join(' · ')}</span>
                <button
                  type="button"
                  onClick={() => setShowCredits(true)}
                  className="text-[#B65373] dark:text-[#F0A8BF] hover:underline font-medium"
                >
                  Credits
                </button>
              </footer>
            </main>

            {/* Right-Hand Google Drive Details Inspector */}
            {showInspector && (section === 'home' || section === 'recent') && (
              <div className="hidden lg:flex">
                <DetailsInspector
                  activeFolder={activeFolder}
                  folders={folders}
                  files={files}
                  onOpenFile={(fl) => handleOpenFile(fl)}
                  onDownloadFolderZip={handleDownloadFolderZip}
                  onClose={() => setShowInspector(false)}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar (<= 15% viewport height cap) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#FDF8F9]/95 dark:bg-[#191418]/95 backdrop-blur-md border-t border-[#EDD8DF] dark:border-[#3A2D35] grid grid-cols-4"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                if (item.id === 'home') setActiveFolderId('');
                clearSelection();
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-[#B65373] dark:text-[#F0A8BF]' : 'text-[#725864] dark:text-[#B9A3AE]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* External Drag-and-Drop File Upload Overlay */}
      {externalDropActive && (
        <div className="fixed inset-0 z-50 bg-[#2E1F27]/35 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="w-full max-w-md rounded-3xl bg-white/95 dark:bg-[#231C21]/95 border-2 border-dashed border-[#B65373] p-8 text-center shadow-2xl">
            <Upload className="w-8 h-8 text-[#B65373] mx-auto mb-3" />
            <h2 className="font-display text-lg font-semibold text-[#2A1D24] dark:text-[#F4ECF0]">
              Drop to add
            </h2>
            <p className="text-xs text-[#7A626D] dark:text-[#B9A3AE] mt-1">
              {activeFolder ? activeFolder.name : 'Library'}
            </p>
          </div>
        </div>
      )}

      {/* Multi-Select Batch Action Bar */}
      {selectionMode && selectedIds.size > 0 && (
        <div className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-2xl bg-[#2A1D24] dark:bg-[#3A222C] text-white shadow-xl border border-[#5D3849] flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="px-2 font-mono tabular-nums text-[#F4C4D4]">
            {selectedIds.size} selected
          </span>
          <button
            type="button"
            onClick={handleBatchDownloadZip}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white"
          >
            <Archive className="w-3.5 h-3.5" />
            Zip
          </button>
          <button
            type="button"
            onClick={handleBatchStar}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20"
          >
            <Star className="w-3.5 h-3.5" />
            Star
          </button>
          <button
            type="button"
            onClick={() => setBatchMoveOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20"
          >
            <FolderInput className="w-3.5 h-3.5" />
            Move
          </button>
          <button
            type="button"
            onClick={handleBatchDelete}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#A63A4C] hover:bg-[#8E3040]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
          <button
            type="button"
            onClick={clearSelection}
            aria-label="Clear selection"
            className="p-1.5 rounded-lg hover:bg-white/15"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Preview Drawer */}
      {previewFile && (
        <FilePreviewDrawer
          file={previewFile}
          allFiles={files}
          initialEdit={previewInitialEdit}
          onClose={() => {
            setPreviewFile(null);
            setPreviewInitialEdit(false);
          }}
          onSaveContent={handleSaveFileContent}
          onDownload={(f) => void handleDownloadFile(f)}
          onShare={(f) => void handleShareFile(f)}
        />
      )}

      {/* Long-Press / Right-Click Action Sheet */}
      {actionSheet && (
        <ActionSheet
          sheet={actionSheet}
          onClose={() => setActionSheet(null)}
          onOpen={() => {
            if (actionSheet.target.kind === 'folder') {
              openFolder(actionSheet.target.item.id);
            } else {
              handleOpenFile(actionSheet.target.item as FileRecord);
            }
          }}
          onEdit={() => {
            if (actionSheet.target.kind === 'file') {
              handleOpenFile(actionSheet.target.item as FileRecord, true);
            }
          }}
          onDownload={() => {
            if (actionSheet.target.kind === 'file') {
              void handleDownloadFile(actionSheet.target.item as FileRecord);
            }
          }}
          onDownloadZip={() => {
            if (actionSheet.target.kind === 'folder') {
              handleDownloadFolderZip(actionSheet.target.item as FolderRecord);
            }
          }}
          onToggleStar={() => handleToggleStar(actionSheet.target)}
          onShare={() => {
            if (actionSheet.target.kind === 'file') {
              void handleShareFile(actionSheet.target.item as FileRecord);
            }
          }}
          onExportDrive={() => {
            if (actionSheet.target.kind === 'file') {
              void handleExportToDrive(actionSheet.target.item as FileRecord);
            }
          }}
          onDuplicate={() => {
            if (actionSheet.target.kind === 'file') {
              handleDuplicateFile(actionSheet.target.item as FileRecord);
            }
          }}
          onRename={() => {
            if (actionSheet.target.kind === 'folder') {
              setFolderModal({ mode: 'rename', folder: actionSheet.target.item as FolderRecord });
            } else {
              setRenameTarget(actionSheet.target.item as FileRecord);
            }
          }}
          onMove={() => setMoveTarget(actionSheet.target)}
          onDelete={() => requestDelete(actionSheet.target)}
        />
      )}

      {/* Modals */}
      {folderModal && (
        <FolderFormModal
          mode={folderModal.mode}
          initial={folderModal.folder}
          onClose={() => setFolderModal(null)}
          onSubmit={handleCreateOrRenameFolder}
        />
      )}
      {showNewFileModal && (
        <NewFileModal
          folders={folders}
          defaultFolderId={section === 'home' ? activeFolderId : ''}
          onClose={() => setShowNewFileModal(false)}
          onCreate={handleCreateNewFile}
        />
      )}
      {showCommandPalette && (
        <CommandPaletteModal
          folders={folders}
          files={files}
          onClose={() => setShowCommandPalette(false)}
          onOpenFolder={openFolder}
          onOpenFile={(f) => handleOpenFile(f)}
          onNewFile={() => setShowNewFileModal(true)}
          onNewFolder={() => setFolderModal({ mode: 'create' })}
          onUpload={() => fileInputRef.current?.click()}
          onExportBackup={() => {
            triggerBackupDownload(folders, files);
            notify('Exported JSON backup.');
          }}
        />
      )}
      {renameTarget && (
        <RenameItemModal
          initialName={renameTarget.name}
          onClose={() => setRenameTarget(null)}
          onSubmit={(name) => handleRenameFileSubmit(renameTarget, name)}
        />
      )}
      {moveTarget && (
        <MoveModal
          itemName={moveTarget.item.name}
          currentFolderId={
            moveTarget.kind === 'folder'
              ? (moveTarget.item as FolderRecord).parentId
              : (moveTarget.item as FileRecord).folderId
          }
          folders={folders}
          excludeIds={
            moveTarget.kind === 'folder'
              ? getDescendantFolderIds(moveTarget.item.id)
              : new Set()
          }
          onClose={() => setMoveTarget(null)}
          onMove={handleMoveItem}
        />
      )}
      {batchMoveOpen && (
        <MoveModal
          itemName={`${selectedIds.size} selected item(s)`}
          currentFolderId={activeFolderId}
          folders={folders}
          excludeIds={new Set()}
          onClose={() => setBatchMoveOpen(false)}
          onMove={handleBatchMove}
        />
      )}
      {confirmModal && (
        <ConfirmModal modal={confirmModal} onClose={() => setConfirmModal(null)} />
      )}
      {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}

      {/* Offline Banner & Toast */}
      <OfflineBanner />
      {toast && (
        <div
          role="status"
          className={`fixed bottom-16 md:bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl shadow-xl text-xs font-medium flex items-center gap-2 ${
            toast.tone === 'err' ? 'bg-[#A63A4C] text-white' : 'bg-[#2E1F27] text-white'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="opacity-75 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FilesSaverApp />
    </ErrorBoundary>
  );
}
