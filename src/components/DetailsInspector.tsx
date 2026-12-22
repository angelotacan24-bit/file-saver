import { useMemo, useState } from 'react';
import { FolderArchive, Lock, X } from 'lucide-react';
import { BUILTIN_FOLDER_IDS } from '../data/builtins';
import { OWNERS, type FileRecord, type FolderRecord } from '../types/files';
import { formatBytes, formatDate } from '../utils/security';
import { IrisFolderTile } from './BrandAssets';

/** Google Drive-style Details & Activity Inspector drawer/panel. */
export function DetailsInspector({
  activeFolder,
  folders,
  files,
  onOpenFile,
  onDownloadFolderZip,
  onClose,
}: {
  activeFolder: FolderRecord | null;
  folders: FolderRecord[];
  files: FileRecord[];
  onOpenFile: (file: FileRecord) => void;
  onDownloadFolderZip: (folder: FolderRecord) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'details' | 'activity'>('details');

  const scopedFiles = useMemo(
    () => (activeFolder ? files.filter((f) => f.folderId === activeFolder.id) : files),
    [activeFolder, files]
  );

  const breakdown = useMemo(() => {
    let portalBytes = 0;
    let pdfBytes = 0;
    let codeBytes = 0;
    let otherBytes = 0;
    for (const f of scopedFiles) {
      const ext = f.extension.toLowerCase();
      if (f.isPortal || ext === 'html' || ext === 'htm') portalBytes += f.sizeBytes;
      else if (ext === 'pdf' || f.mimeType === 'application/pdf') pdfBytes += f.sizeBytes;
      else if (['c', 'h', 'css', 'js', 'ts', 'json', 'md', 'txt'].includes(ext)) codeBytes += f.sizeBytes;
      else otherBytes += f.sizeBytes;
    }
    const total = Math.max(1, portalBytes + pdfBytes + codeBytes + otherBytes);
    return {
      total: portalBytes + pdfBytes + codeBytes + otherBytes,
      rows: [
        { label: 'PDFs', bytes: pdfBytes, pct: Math.round((pdfBytes / total) * 100), color: 'bg-[#B65373]' },
        { label: 'Portals', bytes: portalBytes, pct: Math.round((portalBytes / total) * 100), color: 'bg-[#4E7F78]' },
        { label: 'Code & Text', bytes: codeBytes, pct: Math.round((codeBytes / total) * 100), color: 'bg-[#9A6388]' },
        { label: 'Other', bytes: otherBytes, pct: Math.round((otherBytes / total) * 100), color: 'bg-[#D7B2C0]' },
      ].filter((r) => r.bytes > 0),
    };
  }, [scopedFiles]);

  const recentActivity = useMemo(
    () =>
      scopedFiles
        .slice()
        .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)
        .slice(0, 7),
    [scopedFiles]
  );

  const assignedOwner = useMemo(() => {
    if (!activeFolder) return OWNERS[0];
    if (activeFolder.id === BUILTIN_FOLDER_IDS.IT111) return OWNERS[1];
    if (activeFolder.id === BUILTIN_FOLDER_IDS.IT112) return OWNERS[2];
    return OWNERS[0];
  }, [activeFolder]);

  return (
    <aside
      aria-label="Details inspector"
      className="w-full lg:w-72 shrink-0 bg-white/95 dark:bg-[#211A1F] border border-[#F0E2E7] dark:border-[#362A31] rounded-3xl flex flex-col overflow-hidden"
    >
      {/* Inspector Header */}
      <div className="px-4 py-3.5 border-b border-[#F0E2E7] dark:border-[#362A31] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <IrisFolderTile iconKey={activeFolder?.iconKey || 'folder'} size={24} />
          <span className="text-sm font-semibold truncate text-[#2A1D24] dark:text-[#F4ECF0]">
            {activeFolder ? activeFolder.name : 'My Folder Files'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="p-1 rounded-lg text-[#8A707C] hover:bg-[#FCF0F4] dark:hover:bg-[#31242B]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 border-b border-[#F0E2E7] dark:border-[#362A31] text-xs font-medium">
        <button
          type="button"
          onClick={() => setTab('details')}
          className={`py-2.5 text-center border-b-2 transition-colors ${
            tab === 'details'
              ? 'border-[#B65373] text-[#B65373] dark:text-[#F2AFC4]'
              : 'border-transparent text-[#7A626D] dark:text-[#B9A3AE]'
          }`}
        >
          Details
        </button>
        <button
          type="button"
          onClick={() => setTab('activity')}
          className={`py-2.5 text-center border-b-2 transition-colors ${
            tab === 'activity'
              ? 'border-[#B65373] text-[#B65373] dark:text-[#F2AFC4]'
              : 'border-transparent text-[#7A626D] dark:text-[#B9A3AE]'
          }`}
        >
          Activity
        </button>
      </div>

      {tab === 'details' ? (
        <div className="p-4 space-y-5 overflow-y-auto fs-scroll">
          {/* Visual Preview Emblem */}
          <div className="py-5 rounded-2xl bg-[#FCF7F9] dark:bg-[#181317] border border-[#F0E2E7] dark:border-[#32262E] flex flex-col items-center justify-center gap-2">
            <IrisFolderTile iconKey={activeFolder?.iconKey || 'folder'} size={60} />
            {activeFolder?.isLocked && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B65373] dark:text-[#EE9EB8]">
                <Lock className="w-3 h-3" />
                Protected
              </span>
            )}
          </div>

          {/* Storage Breakdown Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#2A1D24] dark:text-[#F4ECF0]">Storage</span>
              <span className="font-mono tabular-nums text-[#7A626D] dark:text-[#B9A3AE]">
                {formatBytes(breakdown.total)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#F5E7EC] dark:bg-[#32262E] overflow-hidden flex">
              {breakdown.rows.map((r) => (
                <div
                  key={r.label}
                  style={{ width: `${Math.max(4, r.pct)}%` }}
                  className={r.color}
                  title={`${r.label}: ${formatBytes(r.bytes)}`}
                />
              ))}
            </div>
            <div className="space-y-1.5 pt-1">
              {breakdown.rows.map((r) => (
                <div key={r.label} className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 text-[#7A626D] dark:text-[#B9A3AE]">
                    <span className={`w-2 h-2 rounded-xs ${r.color}`} />
                    {r.label}
                  </span>
                  <span className="font-mono tabular-nums text-[#2A1D24] dark:text-[#F4ECF0]">
                    {formatBytes(r.bytes)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Structured Properties Table */}
          <dl className="pt-3 border-t border-[#F0E2E7] dark:border-[#362A31] space-y-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[#8A707C]">Location</dt>
              <dd className="font-medium truncate">{activeFolder ? activeFolder.name : 'My Folder Files'}</dd>
            </div>
            {!activeFolder && (
              <div className="flex justify-between gap-2">
                <dt className="text-[#8A707C]">Folders</dt>
                <dd className="font-mono tabular-nums">{folders.length}</dd>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <dt className="text-[#8A707C]">Files</dt>
              <dd className="font-mono tabular-nums">{scopedFiles.length}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#8A707C]">Owner</dt>
              <dd className="font-medium truncate">{assignedOwner.name}</dd>
            </div>
            {activeFolder && (
              <div className="flex justify-between gap-2">
                <dt className="text-[#8A707C]">Updated</dt>
                <dd className="font-mono tabular-nums">{formatDate(activeFolder.updatedAt)}</dd>
              </div>
            )}
          </dl>

          {activeFolder && scopedFiles.length > 0 && (
            <button
              type="button"
              onClick={() => onDownloadFolderZip(activeFolder)}
              className="w-full py-2 rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCF0F4] dark:hover:bg-[#31242B] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <FolderArchive className="w-3.5 h-3.5 text-[#B65373]" />
              Download .zip
            </button>
          )}
        </div>
      ) : (
        <div className="p-3 space-y-1.5 overflow-y-auto fs-scroll">
          {recentActivity.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#8A707C]">No files yet</p>
          ) : (
            recentActivity.map((fl) => (
              <button
                key={fl.id}
                type="button"
                onClick={() => onOpenFile(fl)}
                className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#FCF5F7] dark:hover:bg-[#2A2026] transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate text-[#2A1D24] dark:text-[#F4ECF0]">
                    {fl.name}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#8A707C]">
                    {formatBytes(fl.sizeBytes)}
                  </div>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#8A707C] shrink-0">
                  {formatDate(fl.lastOpenedAt)}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </aside>
  );
}
