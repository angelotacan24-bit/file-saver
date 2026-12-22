import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Upload,
  Users,
} from 'lucide-react';
import {
  OWNERS,
  type DriveQuotaInfo,
  type DriveRemoteItem,
  type FileRecord,
  type FolderRecord,
} from '../types/files';
import { formatBytes } from '../utils/security';

export function DriveSyncPanel({
  user,
  token,
  quota,
  remoteItems,
  loading,
  folders,
  onSignIn,
  onSignOut,
  onRefresh,
  onSearch,
  onImportRemote,
  onSyncCloudPush,
  onSyncCloudPull,
  syncBusy,
}: {
  user: User | null;
  token: string | null;
  quota: DriveQuotaInfo | null;
  remoteItems: DriveRemoteItem[];
  loading: boolean;
  folders: FolderRecord[];
  onSignIn: () => void;
  onSignOut: () => void;
  onRefresh: () => void;
  onSearch: (q: string) => void;
  onImportRemote: (item: DriveRemoteItem, targetFolderId: string) => void;
  onSyncCloudPush: () => void;
  onSyncCloudPull: () => void;
  syncBusy: boolean;
}) {
  const [driveSearch, setDriveSearch] = useState('');
  const [importFolderId, setImportFolderId] = useState('');

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-12 px-6 text-center bg-white/90 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-3xl">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FCEBF0] dark:bg-[#3A222C] flex items-center justify-center text-[#B65373] dark:text-[#F0A8BF] mb-4">
          <Cloud className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-semibold text-[#2A1D24] dark:text-[#F4ECF0]">
          Google Drive
        </h2>
        <p className="text-sm text-[#7A626D] dark:text-[#B9A3AE] mt-2 leading-relaxed">
          Optional cloud sync and Drive import.
        </p>
        <div className="mt-6 flex justify-center">
          <button type="button" onClick={onSignIn} className="gsi-material-button">
            <span className="gsi-material-button-icon">
              <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
            </span>
            <span>Sign in with Google</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Section 1: Connected account & Cloud Sync */}
      <div className="bg-white/90 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Google user'}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-[#F0E2E7]"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#B65373] text-white font-semibold flex items-center justify-center">
              {(user.displayName || 'U')[0]}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{user.displayName || 'Connected account'}</div>
            <div className="text-xs text-[#7A626D] dark:text-[#B9A3AE] truncate">
              {user.email}
              {quota && quota.limitBytes > 0 && (
                <> · {formatBytes(quota.usageBytes)} / {formatBytes(quota.limitBytes)}</>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncBusy}
            onClick={onSyncCloudPush}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white disabled:opacity-60 whitespace-nowrap"
          >
            {syncBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
            Push
          </button>
          <button
            type="button"
            disabled={syncBusy}
            onClick={onSyncCloudPull}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-[#4E7F78] hover:bg-[#3E6963] text-white disabled:opacity-60 whitespace-nowrap"
          >
            <CloudDownload className="w-3.5 h-3.5" />
            Pull
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCF4F6] dark:hover:bg-[#2F242B] whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {/* Section 2: Drive File List with Folder Assignment */}
      <div className="bg-white/90 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#F0E2E7] dark:border-[#362A31] flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Drive</h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Assign imported files to folder"
              value={importFolderId}
              onChange={(e) => setImportFolderId(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl border border-[#E7CED7] dark:border-[#493742] bg-[#FCF9FA] dark:bg-[#161215] focus:outline-none focus:border-[#B65373]"
            >
              <option value="">Library</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearch(driveSearch);
              }}
              className="relative"
            >
              <Search className="w-3.5 h-3.5 text-[#A38894] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={driveSearch}
                onChange={(e) => setDriveSearch(e.target.value)}
                placeholder="Search Drive…"
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#E7CED7] dark:border-[#493742] bg-[#FCF9FA] dark:bg-[#161215] focus:outline-none focus:border-[#B65373] w-40"
              />
            </form>
            <button
              type="button"
              disabled={loading || !token}
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {!token ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs text-[#7A626D] dark:text-[#B9A3AE]">
              Reconnect Drive to browse files.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-xl bg-[#B65373] text-white text-xs font-medium"
            >
              Reconnect
            </button>
          </div>
        ) : loading ? (
          <div className="p-8 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#B65373]" />
          </div>
        ) : remoteItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#7A626D] dark:text-[#B9A3AE]">
            No Drive files yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#F0E2E7] dark:border-[#362A31] text-[#7A626D] dark:text-[#B9A3AE]">
                  <th className="py-2.5 px-4 font-medium">Name</th>
                  <th className="py-2.5 px-4 font-medium text-right">Size</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5E7EC] dark:divide-[#32262E]">
                {remoteItems.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FCF5F7] dark:hover:bg-[#2A2026]">
                    <td className="py-2.5 px-4 font-medium max-w-[260px] truncate">
                      {item.name}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#7A626D] dark:text-[#B9A3AE]">
                      {formatBytes(item.size)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onImportRemote(item, importFolderId)}
                          className="text-[#4E7F78] dark:text-[#8EC4BC] hover:underline font-medium"
                        >
                          Import
                        </button>
                        {item.webViewLink && (
                          <a
                            href={item.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#B65373] dark:text-[#F0A8BF] hover:underline inline-flex items-center gap-1"
                          >
                            Open
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function DeviceBackupPanel({
  folders,
  files,
  storageEst,
  onExportBackup,
  onImportBackup,
}: {
  folders: FolderRecord[];
  files: FileRecord[];
  storageEst: { usedBytes: number; quotaBytes: number };
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const userFolders = folders.filter((f) => !f.isBuiltIn).length;
  const userFiles = files.filter((f) => !f.isBuiltIn).length;
  const starredCount = files.filter((f) => f.isStarred).length;

  return (
    <div className="space-y-6">
      {/* Section 1: Library Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white/90 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-2xl p-5">
          <div className="text-xs text-[#7A626D] dark:text-[#B9A3AE]">Folders</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#B65373] dark:text-[#F0A8BF]">
            {userFolders}
          </div>
        </div>
        <div className="bg-white/90 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-2xl p-5">
          <div className="text-xs text-[#7A626D] dark:text-[#B9A3AE]">Saved files</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#4E7F78] dark:text-[#8EC4BC]">
            {userFiles}
          </div>
        </div>
        <div className="bg-white/90 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-2xl p-5">
          <div className="text-xs text-[#7A626D] dark:text-[#B9A3AE]">Starred</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1">
            {starredCount}
          </div>
        </div>
      </div>

      {/* Section 2: Export & Restore Snapshot */}
      <div className="bg-white/90 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-2xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FCEBF0] dark:bg-[#3A222C] text-[#B65373] dark:text-[#F0A8BF] flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold">Backup</h3>
            <p className="text-xs text-[#7A626D] dark:text-[#B9A3AE] mt-1 leading-relaxed">
              Saved locally on this device. Export or restore a JSON snapshot anytime.
            </p>
            {storageEst.quotaBytes > 0 && (
              <p className="text-xs font-mono tabular-nums text-[#4E7F78] dark:text-[#8EC4BC] mt-2">
                {formatBytes(storageEst.usedBytes)} / {formatBytes(storageEst.quotaBytes)}
              </p>
            )}
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              onImportBackup(f);
              e.target.value = '';
            }
          }}
        />

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#F0E2E7] dark:border-[#362A31]">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4E7F78] hover:bg-[#3E6963] text-white text-xs font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D] text-xs font-medium transition-colors"
          >
            <Upload className="w-4 h-4" />
            Import JSON
          </button>
        </div>
      </div>

      {/* Section 3: Assigned Section Owners */}
      <div className="bg-white/90 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Users className="w-4 h-4 text-[#B65373]" />
          <h3 className="font-display text-base font-semibold">Owners</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {OWNERS.map((owner) => (
            <div
              key={owner.name}
              className="px-4 py-3 rounded-xl bg-[#FCF9FA] dark:bg-[#191418] border border-[#F0E2E7] dark:border-[#362A31] flex items-center justify-between gap-2"
            >
              <span className="text-sm font-medium text-[#2A1D24] dark:text-[#F4ECF0]">
                {owner.name}
              </span>
              <span className="text-xs text-[#4E7F78] dark:text-[#8EC4BC] text-right">
                {owner.role}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
