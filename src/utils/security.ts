import type { BackupPayload, FileRecord, FolderRecord } from '../types/files';

/** Sanitize user-provided filenames to prevent path traversal and invalid characters. */
export function sanitizeFilename(raw: string, fallback = 'untitled'): string {
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\.\.+/g, '.')
    .trim()
    .replace(/^\.+/, '');
  return (cleaned || fallback).slice(0, 180);
}

/** Escape HTML text & attribute special characters. */
export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Neutralize closing </style> breakouts before injecting CSS into an HTML preview document. */
export function neutralizeStyleTag(css: string): string {
  return css.replace(/<\/(style)/gi, '<\\/$1');
}

/** Strictly allow only http/https external URLs (rejects javascript:, data:, vbscript:, etc.). */
export function safeExternalUrl(raw: string): string | null {
  try {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/** Escape a value for Google Drive API q= query string literals (backslash before quote). */
export function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/** Format byte size into human readable form. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, exp);
  return `${val >= 10 || exp === 0 ? Math.round(val) : val.toFixed(1)} ${units[exp]}`;
}

export function formatDate(ts: number): string {
  if (!ts) return '—';
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function extractExt(filename: string): string {
  const dot = filename.lastIndexOf('.');
  if (dot <= 0 || dot === filename.length - 1) return '';
  return filename.slice(dot + 1).toLowerCase().slice(0, 20);
}

export function safeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

/** Validate imported JSON backup schema before touching IndexedDB/OPFS. */
export function validateBackupPayload(input: unknown): {
  ok: true;
  data: BackupPayload;
} | {
  ok: false;
  error: string;
} {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Backup file must contain a JSON object.' };
  }
  const obj = input as Record<string, unknown>;
  if (!Array.isArray(obj.folders) || !Array.isArray(obj.files)) {
    return { ok: false, error: 'Backup file is missing folders or files arrays.' };
  }
  if (obj.folders.length > 1000 || obj.files.length > 5000) {
    return { ok: false, error: 'Backup exceeds safe record limits.' };
  }

  const folders: FolderRecord[] = [];
  for (const raw of obj.folders) {
    if (!raw || typeof raw !== 'object') continue;
    const f = raw as Record<string, unknown>;
    if (typeof f.id !== 'string' || typeof f.name !== 'string') continue;
    const cleanId = f.id.trim().slice(0, 128);
    if (!cleanId) continue;
    folders.push({
      id: cleanId,
      name: sanitizeFilename(f.name, 'Folder'),
      description: typeof f.description === 'string' ? f.description.slice(0, 300) : '',
      parentId: typeof f.parentId === 'string' ? f.parentId.slice(0, 128) : '',
      iconKey: typeof f.iconKey === 'string' ? (f.iconKey as FolderRecord['iconKey']) : 'folder',
      isBuiltIn: Boolean(f.isBuiltIn),
      isLocked: Boolean(f.isLocked),
      driveFolderId: typeof f.driveFolderId === 'string' ? f.driveFolderId.slice(0, 200) : undefined,
      createdAt: typeof f.createdAt === 'number' ? f.createdAt : Date.now(),
      updatedAt: typeof f.updatedAt === 'number' ? f.updatedAt : Date.now(),
    });
  }

  const files: FileRecord[] = [];
  for (const raw of obj.files) {
    if (!raw || typeof raw !== 'object') continue;
    const f = raw as Record<string, unknown>;
    if (typeof f.id !== 'string' || typeof f.name !== 'string') continue;
    const cleanId = f.id.trim().slice(0, 128);
    if (!cleanId) continue;
    const name = sanitizeFilename(f.name, 'file');
    files.push({
      id: cleanId,
      name,
      description: typeof f.description === 'string' ? f.description.slice(0, 300) : '',
      folderId: typeof f.folderId === 'string' ? f.folderId.slice(0, 128) : '',
      mimeType: typeof f.mimeType === 'string' ? f.mimeType.slice(0, 150) : 'application/octet-stream',
      extension: typeof f.extension === 'string' ? f.extension.slice(0, 20) : extractExt(name),
      sizeBytes: typeof f.sizeBytes === 'number' && f.sizeBytes >= 0 ? f.sizeBytes : 0,
      content: typeof f.content === 'string' ? f.content : undefined,
      dataUrl:
        typeof f.dataUrl === 'string' && f.dataUrl.startsWith('data:')
          ? f.dataUrl
          : undefined,
      assetUrl:
        typeof f.assetUrl === 'string' && f.assetUrl.startsWith('/')
          ? f.assetUrl
          : undefined,
      isBuiltIn: Boolean(f.isBuiltIn),
      isLocked: Boolean(f.isLocked),
      isPortal: Boolean(f.isPortal),
      driveFileId: typeof f.driveFileId === 'string' ? f.driveFileId.slice(0, 200) : undefined,
      driveWebViewLink:
        typeof f.driveWebViewLink === 'string' && safeExternalUrl(f.driveWebViewLink)
          ? f.driveWebViewLink
          : undefined,
      createdAt: typeof f.createdAt === 'number' ? f.createdAt : Date.now(),
      updatedAt: typeof f.updatedAt === 'number' ? f.updatedAt : Date.now(),
      lastOpenedAt: typeof f.lastOpenedAt === 'number' ? f.lastOpenedAt : Date.now(),
    });
  }

  return {
    ok: true,
    data: {
      schemaVersion: 1,
      app: 'Files Saver',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      folders,
      files,
    },
  };
}
