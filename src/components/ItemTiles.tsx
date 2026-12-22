import { useState } from 'react';
import { Check, Lock, MoreVertical, Star } from 'lucide-react';
import { useLongPress } from '../hooks/useLongPress';
import type { ActionSheetState, FileRecord, FolderRecord } from '../types/files';
import { formatBytes, formatDate } from '../utils/security';
import { FileThumbnailPreview, FileTypeTile, IrisFolderTile } from './BrandAssets';

/** Google Drive-inspired blush folder card supporting drag-to-move drop targets. */
export function FolderGridCard({
  folder,
  itemCount,
  onOpen,
  onOpenActions,
  onDropFile,
}: {
  folder: FolderRecord;
  itemCount: number;
  onOpen: () => void;
  onOpenActions: (sheet: ActionSheetState) => void;
  onDropFile?: (fileId: string, targetFolderId: string) => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const lp = useLongPress({
    onClick: onOpen,
    onLongPress: ({ x, y, mode }) =>
      onOpenActions({ target: { kind: 'folder', item: folder }, anchorX: x, anchorY: y, mode }),
  });

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-fs-file-id')) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        setDragOver(false);
        const fileId = e.dataTransfer.getData('application/x-fs-file-id');
        if (fileId && onDropFile) {
          e.preventDefault();
          onDropFile(fileId, folder.id);
        }
      }}
      {...lp}
      className={`group relative border rounded-2xl px-4 py-3.5 flex items-center gap-3.5 text-left transition-all duration-150 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B65373] ${
        dragOver
          ? 'border-[#B65373] bg-[#FCEBF0] dark:bg-[#3A222C] scale-[1.01]'
          : 'bg-[#FCF7F9] dark:bg-[#231B20] border-[#F0E2E7] dark:border-[#362A31] hover:border-[#DDA3B6] dark:hover:border-[#8C4B61] hover:bg-white dark:hover:bg-[#2A2026]'
      }`}
    >
      <div className="shrink-0 transition-transform duration-150 group-hover:scale-105">
        <IrisFolderTile iconKey={folder.iconKey} size={42} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-medium text-sm text-[#2A1D24] dark:text-[#F4ECF0] truncate">
            {folder.name}
          </span>
          {folder.isStarred && (
            <Star className="w-3 h-3 fill-[#C87D32] text-[#C87D32] shrink-0" aria-label="Starred" />
          )}
          {folder.isLocked && (
            <Lock className="w-3 h-3 text-[#B65373]/80 shrink-0" aria-label="Protected" />
          )}
        </div>
        <div className="text-[11px] font-mono tabular-nums text-[#8A707C] dark:text-[#A9929D] mt-0.5 truncate">
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
          {folder.description ? ` · ${folder.description}` : ''}
        </div>
      </div>

      <button
        type="button"
        aria-label={`Actions for ${folder.name}`}
        onClick={(e) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          onOpenActions({
            target: { kind: 'folder', item: folder },
            anchorX: rect.right,
            anchorY: rect.bottom + 4,
            mode: window.innerWidth < 768 ? 'bottom' : 'context',
          });
        }}
        className="p-1.5 rounded-lg text-[#A38894] opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 hover:bg-[#F7DDE5] dark:hover:bg-[#3A2630] hover:text-[#B65373] transition-all shrink-0"
      >
        <MoreVertical className="w-4 h-4" />
      </button>
    </div>
  );
}

/** Google Drive-style detailed visual thumbnail file card. */
export function FileGridCard({
  file,
  folderName,
  selectionMode,
  selected,
  onToggleSelect,
  onOpen,
  onOpenActions,
}: {
  file: FileRecord;
  folderName?: string;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
  onOpen: () => void;
  onOpenActions: (sheet: ActionSheetState) => void;
}) {
  const lp = useLongPress({
    onClick: () => {
      if (selectionMode && onToggleSelect) {
        onToggleSelect(file.id);
      } else {
        onOpen();
      }
    },
    onLongPress: ({ x, y, mode }) =>
      onOpenActions({ target: { kind: 'file', item: file }, anchorX: x, anchorY: y, mode }),
  });

  const isPortal = file.isPortal || file.extension === 'html';

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={!file.isLocked && !selectionMode}
      onDragStart={(e) => {
        if (!file.isLocked) {
          e.dataTransfer.setData('application/x-fs-file-id', file.id);
          e.dataTransfer.effectAllowed = 'move';
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (selectionMode && onToggleSelect) {
            onToggleSelect(file.id);
          } else {
            onOpen();
          }
        }
      }}
      {...lp}
      className={`group relative border rounded-2xl p-3 flex flex-col gap-2.5 transition-all duration-150 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B65373] ${
        selected
          ? 'border-[#B65373] bg-[#FCF0F4] dark:bg-[#342029]'
          : 'bg-[#FCF7F9] dark:bg-[#231B20] border-[#F0E2E7] dark:border-[#362A31] hover:border-[#DDA3B6] dark:hover:border-[#8C4B61] hover:bg-white dark:hover:bg-[#2A2026]'
      }`}
    >
      {/* Top Drive Card Header */}
      <div className="flex items-center gap-2 min-w-0">
        {selectionMode ? (
          <span
            aria-hidden="true"
            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
              selected
                ? 'bg-[#B65373] border-[#B65373] text-white'
                : 'border-[#DFC2CD] dark:border-[#4E3945] bg-white dark:bg-[#191418]'
            }`}
          >
            {selected && <Check className="w-3.5 h-3.5" />}
          </span>
        ) : (
          <FileTypeTile
            extension={file.extension}
            mimeType={file.mimeType}
            isPortal={isPortal}
            size={28}
          />
        )}

        <div className="flex items-center gap-1 min-w-0 flex-1">
          <span className="text-[13px] font-medium text-[#2A1D24] dark:text-[#F4ECF0] truncate">
            {file.name}
          </span>
          {file.isStarred && (
            <Star className="w-3 h-3 fill-[#C87D32] text-[#C87D32] shrink-0" aria-label="Starred" />
          )}
          {file.isLocked && (
            <Lock className="w-3 h-3 text-[#B65373]/80 shrink-0" aria-label="Protected" />
          )}
        </div>

        {!selectionMode && (
          <button
            type="button"
            aria-label={`Actions for ${file.name}`}
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              onOpenActions({
                target: { kind: 'file', item: file },
                anchorX: rect.right,
                anchorY: rect.bottom + 4,
                mode: window.innerWidth < 768 ? 'bottom' : 'context',
              });
            }}
            className="p-1 rounded-lg text-[#A38894] opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 hover:bg-[#F7DDE5] dark:hover:bg-[#3A2630] hover:text-[#B65373] transition-all shrink-0"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Live Visual Thumbnail */}
      <FileThumbnailPreview file={file} />

      {/* Crisp Footer Metadata */}
      <div className="text-[11px] font-mono tabular-nums text-[#8A707C] dark:text-[#A9929D] flex items-center justify-between gap-2 px-0.5 truncate">
        <span className="truncate">
          {folderName ? (
            <span className="font-sans text-[#B65373] dark:text-[#EE9EB8]">{folderName} · </span>
          ) : null}
          {formatBytes(file.sizeBytes)}
        </span>
        <span className="shrink-0">{formatDate(file.updatedAt)}</span>
      </div>
    </div>
  );
}

export function FolderListRow({
  folder,
  itemCount,
  onOpen,
  onOpenActions,
}: {
  folder: FolderRecord;
  itemCount: number;
  onOpen: () => void;
  onOpenActions: (sheet: ActionSheetState) => void;
}) {
  const lp = useLongPress({
    onClick: onOpen,
    onLongPress: ({ x, y, mode }) =>
      onOpenActions({ target: { kind: 'folder', item: folder }, anchorX: x, anchorY: y, mode }),
  });

  return (
    <tr
      {...lp}
      className="hover:bg-[#FCF5F7] dark:hover:bg-[#2A2026] cursor-pointer select-none transition-colors"
    >
      <td className="py-2.5 px-4">
        <div className="flex items-center gap-3 min-w-0">
          <IrisFolderTile iconKey={folder.iconKey} size={30} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-sm text-[#2A1D24] dark:text-[#F4ECF0] truncate">
                {folder.name}
              </span>
              {folder.isStarred && <Star className="w-3 h-3 fill-[#C87D32] text-[#C87D32] shrink-0" />}
              {folder.isLocked && <Lock className="w-3 h-3 text-[#B65373]/80 shrink-0" />}
            </div>
            {folder.description && (
              <div className="text-xs text-[#7A626D] dark:text-[#B9A3AE] truncate max-w-[280px]">
                {folder.description}
              </div>
            )}
          </div>
        </div>
      </td>
      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#8A707C] dark:text-[#A9929D] whitespace-nowrap">
        {itemCount} {itemCount === 1 ? 'item' : 'items'}
      </td>
      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#8A707C] dark:text-[#A9929D] whitespace-nowrap hidden sm:table-cell">
        {formatDate(folder.updatedAt)}
      </td>
      <td className="py-2.5 px-4 text-right">
        <button
          type="button"
          aria-label={`Actions for ${folder.name}`}
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            onOpenActions({
              target: { kind: 'folder', item: folder },
              anchorX: rect.right,
              anchorY: rect.bottom + 4,
              mode: window.innerWidth < 768 ? 'bottom' : 'context',
            });
          }}
          className="p-1.5 rounded-lg text-[#A38894] hover:bg-[#FCF0F4] dark:hover:bg-[#36262E] hover:text-[#B65373]"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </td>
    </tr>
  );
}

export function FileListRow({
  file,
  folderName,
  selectionMode,
  selected,
  onToggleSelect,
  onOpen,
  onOpenActions,
}: {
  file: FileRecord;
  folderName?: string;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
  onOpen: () => void;
  onOpenActions: (sheet: ActionSheetState) => void;
}) {
  const lp = useLongPress({
    onClick: () => {
      if (selectionMode && onToggleSelect) {
        onToggleSelect(file.id);
      } else {
        onOpen();
      }
    },
    onLongPress: ({ x, y, mode }) =>
      onOpenActions({ target: { kind: 'file', item: file }, anchorX: x, anchorY: y, mode }),
  });
  const isPortal = file.isPortal || file.extension === 'html';

  return (
    <tr
      {...lp}
      className={`cursor-pointer select-none transition-colors ${
        selected
          ? 'bg-[#FCF0F4] dark:bg-[#342029]'
          : 'hover:bg-[#FCF5F7] dark:hover:bg-[#2A2026]'
      }`}
    >
      <td className="py-2.5 px-4">
        <div className="flex items-center gap-3 min-w-0">
          {selectionMode && (
            <span
              aria-hidden="true"
              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                selected
                  ? 'bg-[#B65373] border-[#B65373] text-white'
                  : 'border-[#DFC2CD] dark:border-[#4E3945]'
              }`}
            >
              {selected && <Check className="w-3 h-3" />}
            </span>
          )}
          <FileTypeTile
            extension={file.extension}
            mimeType={file.mimeType}
            isPortal={isPortal}
            size={30}
          />
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-medium text-sm text-[#2A1D24] dark:text-[#F4ECF0] truncate max-w-[240px] sm:max-w-[340px]">
              {file.name}
            </span>
            {folderName && (
              <span className="text-xs text-[#B65373] dark:text-[#EE9EB8] hidden md:inline shrink-0">
                {folderName}
              </span>
            )}
            {isPortal && (
              <span className="text-[#4E7F78] dark:text-[#8EC4BC] text-[10px] font-semibold tracking-wider shrink-0">
                PORTAL
              </span>
            )}
            {file.isStarred && <Star className="w-3 h-3 fill-[#C87D32] text-[#C87D32] shrink-0" />}
            {file.isLocked && <Lock className="w-3 h-3 text-[#B65373]/80 shrink-0" />}
          </div>
        </div>
      </td>
      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#8A707C] dark:text-[#A9929D] whitespace-nowrap">
        {formatBytes(file.sizeBytes)}
      </td>
      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#8A707C] dark:text-[#A9929D] whitespace-nowrap hidden sm:table-cell">
        {formatDate(file.updatedAt)}
      </td>
      <td className="py-2.5 px-4 text-right">
        <button
          type="button"
          aria-label={`Actions for ${file.name}`}
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            onOpenActions({
              target: { kind: 'file', item: file },
              anchorX: rect.right,
              anchorY: rect.bottom + 4,
              mode: window.innerWidth < 768 ? 'bottom' : 'context',
            });
          }}
          className="p-1.5 rounded-lg text-[#A38894] hover:bg-[#FCF0F4] dark:hover:bg-[#36262E] hover:text-[#B65373]"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </td>
    </tr>
  );
}
