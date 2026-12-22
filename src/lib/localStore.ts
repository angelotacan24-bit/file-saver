import { reconcileBuiltIns } from '../data/builtins';
import type { BackupPayload, FileRecord, FolderRecord } from '../types/files';
import { validateBackupPayload } from '../utils/security';

const DB_NAME = 'files_saver_db_v1';
const DB_VERSION = 1;
const STORE_FOLDERS = 'folders';
const STORE_FILES = 'files';
const WAL_KEY = 'files_saver_wal_v1';
const OPFS_FILE = 'files_saver_mirror.json';

interface WalSnapshot {
  ts: number;
  folders: FolderRecord[];
  files: FileRecord[];
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FOLDERS)) {
        db.createObjectStore(STORE_FOLDERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
  });
}

function idbGetAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function idbReplaceAll<T extends { id: string }>(
  db: IDBDatabase,
  storeName: string,
  items: T[]
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Write emergency write-ahead log (stores lightweight records + skips oversized dataUrls if quota hits). */
function writeWal(folders: FolderRecord[], files: FileRecord[]): void {
  try {
    const lightFiles = files.map((f) =>
      f.dataUrl && f.dataUrl.length > 250_000 ? { ...f, dataUrl: undefined } : f
    );
    const snap: WalSnapshot = { ts: Date.now(), folders, files: lightFiles };
    localStorage.setItem(WAL_KEY, JSON.stringify(snap));
  } catch {
    // Graceful when localStorage quota is full
  }
}

function readWal(): WalSnapshot | null {
  try {
    const raw = localStorage.getItem(WAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WalSnapshot;
    if (Array.isArray(parsed.folders) && Array.isArray(parsed.files)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/** Mirror workspace to Origin Private File System (OPFS) when supported by browser. */
async function writeOpfsMirror(folders: FolderRecord[], files: FileRecord[]): Promise<void> {
  try {
    if (!navigator.storage || typeof navigator.storage.getDirectory !== 'function') return;
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(OPFS_FILE, { create: true });
    const writable = await handle.createWritable();
    const payload: BackupPayload = {
      schemaVersion: 1,
      app: 'Files Saver',
      exportedAt: new Date().toISOString(),
      folders,
      files,
    };
    await writable.write(JSON.stringify(payload));
    await writable.close();
  } catch {
    // OPFS may be restricted in private browsing / iframes
  }
}

async function readOpfsMirror(): Promise<BackupPayload | null> {
  try {
    if (!navigator.storage || typeof navigator.storage.getDirectory !== 'function') return null;
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(OPFS_FILE, { create: false });
    const file = await handle.getFile();
    const text = await file.text();
    const validated = validateBackupPayload(JSON.parse(text));
    return validated.ok ? validated.data : null;
  } catch {
    return null;
  }
}

/** Load local workspace from IndexedDB (falling back to OPFS / WAL) and reconcile built-in files. */
export async function loadLocalWorkspace(): Promise<{
  folders: FolderRecord[];
  files: FileRecord[];
}> {
  let rawFolders: FolderRecord[] = [];
  let rawFiles: FileRecord[] = [];

  try {
    const db = await openDatabase();
    const [flds, fls] = await Promise.all([
      idbGetAll<FolderRecord>(db, STORE_FOLDERS),
      idbGetAll<FileRecord>(db, STORE_FILES),
    ]);
    rawFolders = flds;
    rawFiles = fls;
    db.close();
  } catch {
    const opfs = await readOpfsMirror();
    if (opfs) {
      rawFolders = opfs.folders;
      rawFiles = opfs.files;
    } else {
      const wal = readWal();
      if (wal) {
        rawFolders = wal.folders;
        rawFiles = wal.files;
      }
    }
  }

  // Emergency WAL recovery if IDB came back empty
  if (rawFolders.length === 0 && rawFiles.length === 0) {
    const opfs = await readOpfsMirror();
    if (opfs && (opfs.folders.length > 0 || opfs.files.length > 0)) {
      rawFolders = opfs.folders;
      rawFiles = opfs.files;
    } else {
      const wal = readWal();
      if (wal && (wal.folders.length > 0 || wal.files.length > 0)) {
        rawFolders = wal.folders;
        rawFiles = wal.files;
      }
    }
  }

  const reconciled = reconcileBuiltIns(rawFolders, rawFiles);
  if (reconciled.changed) {
    await persistLocalWorkspace(reconciled.folders, reconciled.files);
  }
  return { folders: reconciled.folders, files: reconciled.files };
}

/** Persist folders & files across IndexedDB, emergency WAL, and OPFS mirror. */
export async function persistLocalWorkspace(
  folders: FolderRecord[],
  files: FileRecord[]
): Promise<void> {
  writeWal(folders, files);
  try {
    const db = await openDatabase();
    await Promise.all([
      idbReplaceAll(db, STORE_FOLDERS, folders),
      idbReplaceAll(db, STORE_FILES, files),
    ]);
    db.close();
  } catch (err) {
    console.warn('IndexedDB write failed, WAL retained:', err);
  }
  void writeOpfsMirror(folders, files);
}

/** Create shutdown-safe JSON backup blob. */
export function buildBackupJson(folders: FolderRecord[], files: FileRecord[]): string {
  const payload: BackupPayload = {
    schemaVersion: 1,
    app: 'Files Saver',
    exportedAt: new Date().toISOString(),
    folders,
    files,
  };
  return JSON.stringify(payload, null, 2);
}

export function triggerBackupDownload(folders: FolderRecord[], files: FileRecord[]): void {
  const blob = new Blob([buildBackupJson(folders, files)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `files-saver-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Parse and validate an imported JSON backup file and reconcile with protected built-ins. */
export async function parseBackupFile(file: File): Promise<{
  ok: true;
  folders: FolderRecord[];
  files: FileRecord[];
} | {
  ok: false;
  error: string;
}> {
  try {
    const text = await file.text();
    const json = JSON.parse(text);
    const validated = validateBackupPayload(json);
    if (!validated.ok) return validated;
    const reconciled = reconcileBuiltIns(validated.data.folders, validated.data.files);
    return { ok: true, folders: reconciled.folders, files: reconciled.files };
  } catch {
    return { ok: false, error: 'Could not read or parse the backup JSON file.' };
  }
}

export async function estimateStorageUsage(): Promise<{
  usedBytes: number;
  quotaBytes: number;
}> {
  try {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      return {
        usedBytes: Number(est.usage || 0),
        quotaBytes: Number(est.quota || 0),
      };
    }
  } catch {
    // ignore
  }
  return { usedBytes: 0, quotaBytes: 0 };
}
