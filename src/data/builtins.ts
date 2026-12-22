import type { FileRecord, FolderRecord } from '../types/files';

const EPOCH = 1734825600000;

export const BUILTIN_FOLDER_IDS = {
  IT111: 'builtin_folder_it111',
  IT112: 'builtin_folder_it112',
} as const;

export function getCanonicalBuiltInFolders(): FolderRecord[] {
  return [
    {
      id: BUILTIN_FOLDER_IDS.IT111,
      name: 'IT111',
      description: 'IoT & documents',
      parentId: '',
      iconKey: 'iot',
      isBuiltIn: true,
      isLocked: true,
      createdAt: EPOCH,
      updatedAt: EPOCH,
    },
    {
      id: BUILTIN_FOLDER_IDS.IT112,
      name: 'IT112',
      description: 'Code & activities',
      parentId: '',
      iconKey: 'code',
      isBuiltIn: true,
      isLocked: true,
      createdAt: EPOCH,
      updatedAt: EPOCH,
    },
  ];
}

export function getCanonicalBuiltInFiles(): FileRecord[] {
  return [];
}

export const PROTECTED_BUILTIN_FOLDER_IDS = new Set(
  getCanonicalBuiltInFolders().map((f) => f.id)
);

export const PROTECTED_BUILTIN_FILE_IDS = new Set<string>();

/**
 * Reconciliation utility:
 * - Preserves ALL user custom folders and files untouched.
 * - Ensures IT111 and IT112 folders exist and start with zero built-in files.
 * - Removes any previously persisted built-in files from storage.
 */
export function reconcileBuiltIns(
  existingFolders: FolderRecord[],
  existingFiles: FileRecord[]
): { folders: FolderRecord[]; files: FileRecord[]; changed: boolean } {
  const canonicalFolders = getCanonicalBuiltInFolders();
  const canonFolderIds = new Set(canonicalFolders.map((f) => f.id));

  let changed = false;

  const userFolders = existingFolders.filter((f) => {
    if (f.isBuiltIn && !canonFolderIds.has(f.id)) {
      changed = true;
      return false;
    }
    return !canonFolderIds.has(f.id);
  });

  const existingByFolderId = new Map(existingFolders.map((f) => [f.id, f]));
  for (const cf of canonicalFolders) {
    const prev = existingByFolderId.get(cf.id);
    if (!prev || !prev.isLocked || !prev.isBuiltIn || prev.name !== cf.name) {
      changed = true;
    }
  }

  const userFiles = existingFiles.filter((f) => {
    if (
      f.isBuiltIn ||
      f.id.startsWith('builtin_it111_') ||
      f.id.startsWith('builtin_it112_')
    ) {
      changed = true;
      return false;
    }
    return true;
  });

  return {
    folders: [...canonicalFolders, ...userFolders],
    files: userFiles,
    changed,
  };
}
