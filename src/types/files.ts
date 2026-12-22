export type FolderIconKey =
  | 'folder'
  | 'iot'
  | 'code'
  | 'documents'
  | 'downloads'
  | 'music'
  | 'pictures'
  | 'videos'
  | 'archive';

export type ViewMode = 'grid' | 'list';
export type NavSection = 'home' | 'recent' | 'drive' | 'backup';
export type SortOrder = 'default' | 'name' | 'newest' | 'size';

export interface FolderRecord {
  id: string;
  name: string;
  description: string;
  parentId: string; // '' for root
  iconKey: FolderIconKey;
  isBuiltIn: boolean;
  isLocked: boolean;
  isStarred?: boolean;
  driveFolderId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface FileRecord {
  id: string;
  name: string;
  description: string;
  folderId: string; // '' for root
  mimeType: string;
  extension: string;
  sizeBytes: number;
  /** Text content for code/text/html/css files */
  content?: string;
  /** Base64 data URL for user-uploaded binary files (images/PDFs/other) stored offline */
  dataUrl?: string;
  /** Static bundled public asset path for built-in PDFs */
  assetUrl?: string;
  /** True for undeleteable protected built-in files */
  isBuiltIn: boolean;
  /** True when file cannot be modified in place or deleted */
  isLocked: boolean;
  /** Marks HTML Gateway Portal files for PORTAL badge */
  isPortal?: boolean;
  /** User favorite / pinned flag */
  isStarred?: boolean;
  /** Optional Google Drive file ID */
  driveFileId?: string;
  driveWebViewLink?: string;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number;
}

export interface BackupPayload {
  schemaVersion: 1;
  app: 'Files Saver';
  exportedAt: string;
  folders: FolderRecord[];
  files: FileRecord[];
}

export interface DriveRemoteItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  modifiedTime: string;
  webViewLink: string;
  parents: string[];
}

export interface DriveQuotaInfo {
  limitBytes: number;
  usageBytes: number;
  userEmail: string;
  userName: string;
}

export interface ConfirmModalState {
  title: string;
  message: string;
  items?: string[];
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

export type ActionTarget =
  | { kind: 'folder'; item: FolderRecord }
  | { kind: 'file'; item: FileRecord };

export interface ActionSheetState {
  target: ActionTarget;
  anchorX: number;
  anchorY: number;
  mode: 'context' | 'bottom';
}

export const OWNERS = [
  { name: 'Irish Bautista', role: 'Library & Folder Architecture' },
  { name: 'Early Torres', role: 'IT111 Portal & Documents' },
  { name: 'Kesha Mae Bulan', role: 'IT112 C Programming Archive' },
  { name: 'May ann Cadagdagon', role: 'Google Drive & Offline Backup' },
] as const;
