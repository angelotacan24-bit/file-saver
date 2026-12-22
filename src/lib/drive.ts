import type { DriveQuotaInfo, DriveRemoteItem, FileRecord } from '../types/files';
import { escapeDriveQueryValue, sanitizeFilename } from '../utils/security';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
export const ROOT_DRIVE_FOLDER_NAME = 'Files Saver';

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired. Please reconnect.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function driveFetch(
  token: string,
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) throw new DriveAuthError();
  if (!res.ok) {
    let msg = `Google Drive request failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error?.message) msg = json.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res;
}

export async function fetchDriveQuota(token: string): Promise<DriveQuotaInfo> {
  const res = await driveFetch(
    token,
    `${DRIVE_API}/about?fields=storageQuota,user(emailAddress,displayName)`
  );
  const data = await res.json();
  return {
    limitBytes: Number(data.storageQuota?.limit || 0),
    usageBytes: Number(data.storageQuota?.usage || 0),
    userEmail: String(data.user?.emailAddress || ''),
    userName: String(data.user?.displayName || ''),
  };
}

export async function findOrCreateRootFolder(token: string): Promise<string> {
  const escaped = escapeDriveQueryValue(ROOT_DRIVE_FOLDER_NAME);
  const q = encodeURIComponent(
    `name='${escaped}' and mimeType='${FOLDER_MIME}' and trashed=false and 'root' in parents`
  );
  const searchRes = await driveFetch(
    token,
    `${DRIVE_API}/files?q=${q}&fields=files(id,name)&pageSize=1`
  );
  const data = await searchRes.json();
  if (Array.isArray(data.files) && data.files[0]?.id) {
    return String(data.files[0].id);
  }
  const createRes = await driveFetch(token, `${DRIVE_API}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: ROOT_DRIVE_FOLDER_NAME, mimeType: FOLDER_MIME }),
  });
  const created = await createRes.json();
  return String(created.id || '');
}

export async function listDriveFiles(
  token: string,
  searchTerm = ''
): Promise<DriveRemoteItem[]> {
  let qStr = `trashed=false and mimeType!='${FOLDER_MIME}'`;
  if (searchTerm.trim()) {
    qStr += ` and name contains '${escapeDriveQueryValue(searchTerm.trim())}'`;
  }
  const q = encodeURIComponent(qStr);
  const fields = encodeURIComponent(
    'files(id,name,mimeType,size,modifiedTime,webViewLink,parents)'
  );
  const res = await driveFetch(
    token,
    `${DRIVE_API}/files?q=${q}&fields=${fields}&pageSize=60&orderBy=modifiedTime desc`
  );
  const data = await res.json();
  if (!Array.isArray(data.files)) return [];
  return data.files.map((f: Record<string, unknown>) => ({
    id: String(f.id || ''),
    name: sanitizeFilename(String(f.name || 'file')),
    mimeType: String(f.mimeType || 'application/octet-stream'),
    size: Number(f.size || 0),
    modifiedTime: String(f.modifiedTime || ''),
    webViewLink: String(f.webViewLink || ''),
    parents: Array.isArray(f.parents) ? (f.parents as string[]) : [],
  }));
}

export async function exportFileRecordToDrive(
  token: string,
  file: FileRecord
): Promise<{ id: string; webViewLink: string }> {
  const rootId = await findOrCreateRootFolder(token);
  let blob: Blob;
  if (file.content !== undefined) {
    blob = new Blob([file.content], { type: file.mimeType || 'text/plain' });
  } else if (file.dataUrl) {
    const res = await fetch(file.dataUrl);
    blob = await res.blob();
  } else if (file.assetUrl) {
    const res = await fetch(file.assetUrl);
    blob = await res.blob();
  } else {
    blob = new Blob([''], { type: 'text/plain' });
  }

  const metadata = {
    name: sanitizeFilename(file.name),
    mimeType: file.mimeType || blob.type || 'application/octet-stream',
    parents: rootId ? [rootId] : undefined,
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', blob, metadata.name);

  const res = await driveFetch(
    token,
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,webViewLink`,
    { method: 'POST', body: form }
  );
  const data = await res.json();
  return {
    id: String(data.id || ''),
    webViewLink: String(data.webViewLink || ''),
  };
}

export async function downloadDriveFileAsBlob(
  token: string,
  driveFileId: string
): Promise<Blob> {
  const res = await driveFetch(
    token,
    `${DRIVE_API}/files/${encodeURIComponent(driveFileId)}?alt=media`
  );
  return res.blob();
}
