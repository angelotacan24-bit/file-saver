import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  PROTECTED_BUILTIN_FILE_IDS,
  PROTECTED_BUILTIN_FOLDER_IDS,
  reconcileBuiltIns,
} from '../data/builtins';
import type { FileRecord, FolderRecord } from '../types/files';
import { sanitizeFilename } from '../utils/security';

/**
 * Push ONLY user-owned custom folders & lightweight file metadata to Firestore.
 * Handles both first-time create and subsequent metadata updates safely under strict rules,
 * and never overwrites protected built-in file or folder IDs.
 */
export async function pushUserWorkspaceToCloud(
  uid: string,
  folders: FolderRecord[],
  files: FileRecord[]
): Promise<{ pushedFolders: number; pushedFiles: number }> {
  let pushedFolders = 0;
  let pushedFiles = 0;

  const existingFolderIds = new Set<string>();
  const existingFileIds = new Set<string>();

  try {
    const fSnap = await getDocs(
      query(collection(db, 'folders'), where('ownerId', '==', uid), limit(250))
    );
    fSnap.docs.forEach((d) => existingFolderIds.add(d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'folders');
  }

  try {
    const flSnap = await getDocs(
      query(collection(db, 'files'), where('ownerId', '==', uid), limit(450))
    );
    flSnap.docs.forEach((d) => existingFileIds.add(d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'files');
  }

  const userFolders = folders.filter(
    (f) => !f.isBuiltIn && !PROTECTED_BUILTIN_FOLDER_IDS.has(f.id)
  );
  for (const fld of userFolders) {
    const path = `folders/${fld.id}`;
    const safeParentId = PROTECTED_BUILTIN_FOLDER_IDS.has(fld.parentId) ? '' : (fld.parentId || '');
    const safeIconKey = fld.iconKey === 'iot' ? 'folder' : (fld.iconKey || 'folder');
    try {
      if (existingFolderIds.has(fld.id)) {
        await updateDoc(doc(db, 'folders', fld.id), {
          name: sanitizeFilename(fld.name).slice(0, 120),
          description: (fld.description || '').slice(0, 300),
          iconKey: safeIconKey,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'folders', fld.id), {
          isStarred: Boolean(fld.isStarred),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'folders', fld.id), {
          ownerId: uid,
          name: sanitizeFilename(fld.name).slice(0, 120),
          description: (fld.description || '').slice(0, 300),
          parentId: safeParentId,
          iconKey: safeIconKey,
          driveFolderId: fld.driveFolderId || '',
          isSystem: false,
          isStarred: Boolean(fld.isStarred),
          isTrashed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      pushedFolders++;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  const userFiles = files.filter(
    (f) => !f.isBuiltIn && !PROTECTED_BUILTIN_FILE_IDS.has(f.id)
  );
  for (const fl of userFiles) {
    const path = `files/${fl.id}`;
    const safeFolderId = PROTECTED_BUILTIN_FOLDER_IDS.has(fl.folderId) ? '' : (fl.folderId || '');
    try {
      if (existingFileIds.has(fl.id)) {
        await updateDoc(doc(db, 'files', fl.id), {
          name: sanitizeFilename(fl.name).slice(0, 200),
          description: (fl.description || '').slice(0, 300),
          extension: (fl.extension || '').slice(0, 24),
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'files', fl.id), {
          isStarred: Boolean(fl.isStarred),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'files', fl.id), {
          ownerId: uid,
          name: sanitizeFilename(fl.name).slice(0, 200),
          description: (fl.description || '').slice(0, 300),
          folderId: safeFolderId,
          mimeType: (fl.mimeType || 'application/octet-stream').slice(0, 150),
          extension: (fl.extension || '').slice(0, 24),
          sizeBytes: Math.max(0, Number(fl.sizeBytes || 0)),
          driveFileId: (fl.driveFileId || '').slice(0, 200),
          driveWebViewLink: (fl.driveWebViewLink || '').slice(0, 500),
          driveThumbnailLink: '',
          isStarred: Boolean(fl.isStarred),
          isTrashed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          lastOpenedAt: serverTimestamp(),
        });
      }
      pushedFiles++;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  return { pushedFolders, pushedFiles };
}

/**
 * Pull user-owned metadata from Firestore and merge safely without ever touching
 * protected built-in files or folders.
 */
export async function pullAndMergeCloudWorkspace(
  uid: string,
  localFolders: FolderRecord[],
  localFiles: FileRecord[]
): Promise<{ folders: FolderRecord[]; files: FileRecord[]; mergedCount: number }> {
  let remoteFolders: FolderRecord[] = [];
  let remoteFiles: FileRecord[] = [];

  try {
    const fSnap = await getDocs(
      query(collection(db, 'folders'), where('ownerId', '==', uid), limit(200))
    );
    remoteFolders = fSnap.docs
      .filter((d) => !PROTECTED_BUILTIN_FOLDER_IDS.has(d.id))
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: sanitizeFilename(String(data.name || 'Folder')),
          description: String(data.description || ''),
          parentId: String(data.parentId || ''),
          iconKey: (data.iconKey as FolderRecord['iconKey']) || 'folder',
          isBuiltIn: false,
          isLocked: false,
          isStarred: Boolean(data.isStarred),
          driveFolderId: data.driveFolderId ? String(data.driveFolderId) : undefined,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'folders');
  }

  try {
    const fileSnap = await getDocs(
      query(collection(db, 'files'), where('ownerId', '==', uid), limit(400))
    );
    remoteFiles = fileSnap.docs
      .filter((d) => !PROTECTED_BUILTIN_FILE_IDS.has(d.id))
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: sanitizeFilename(String(data.name || 'file')),
          description: String(data.description || ''),
          folderId: String(data.folderId || ''),
          mimeType: String(data.mimeType || 'application/octet-stream'),
          extension: String(data.extension || ''),
          sizeBytes: Number(data.sizeBytes || 0),
          isStarred: Boolean(data.isStarred),
          driveFileId: data.driveFileId ? String(data.driveFileId) : undefined,
          driveWebViewLink: data.driveWebViewLink ? String(data.driveWebViewLink) : undefined,
          isBuiltIn: false,
          isLocked: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          lastOpenedAt: Date.now(),
        };
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'files');
  }

  let mergedCount = 0;
  const folderMap = new Map(localFolders.map((f) => [f.id, f]));
  for (const rf of remoteFolders) {
    if (!PROTECTED_BUILTIN_FOLDER_IDS.has(rf.id) && !folderMap.has(rf.id)) {
      folderMap.set(rf.id, rf);
      mergedCount++;
    }
  }

  const fileMap = new Map(localFiles.map((f) => [f.id, f]));
  for (const rfl of remoteFiles) {
    if (!PROTECTED_BUILTIN_FILE_IDS.has(rfl.id) && !fileMap.has(rfl.id)) {
      fileMap.set(rfl.id, rfl);
      mergedCount++;
    }
  }

  const reconciled = reconcileBuiltIns(
    Array.from(folderMap.values()),
    Array.from(fileMap.values())
  );
  return { folders: reconciled.folders, files: reconciled.files, mergedCount };
}
