import React from 'react';
import {
  CloudUpload,
  Copy,
  Download,
  Eye,
  FolderArchive,
  FolderInput,
  Lock,
  Pencil,
  Share2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { ActionSheetState, FileRecord, FolderRecord } from '../types/files';

interface ActionSheetProps {
  sheet: ActionSheetState;
  onClose: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onDownload: () => void;
  onDownloadZip: () => void;
  onToggleStar: () => void;
  onShare: () => void;
  onExportDrive: () => void;
  onDuplicate: () => void;
  onRename: () => void;
  onMove: () => void;
  onDelete: () => void;
}

export function ActionSheet({
  sheet,
  onClose,
  onOpen,
  onEdit,
  onDownload,
  onDownloadZip,
  onToggleStar,
  onShare,
  onExportDrive,
  onDuplicate,
  onRename,
  onMove,
  onDelete,
}: ActionSheetProps) {
  const isFile = sheet.target.kind === 'file';
  const item = sheet.target.item;
  const isLocked = item.isLocked;
  const isStarred = Boolean(item.isStarred);
  const file = isFile ? (item as FileRecord) : null;
  const folder = !isFile ? (item as FolderRecord) : null;

  const actions: Array<{
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
    danger?: boolean;
    hidden?: boolean;
  }> = [
    {
      label: 'Open',
      icon: <Eye className="w-4 h-4" />,
      onClick: onOpen,
    },
    {
      label: isLocked ? 'Edit copy' : 'Edit',
      icon: <Pencil className="w-4 h-4" />,
      onClick: onEdit,
      hidden: !isFile || (!file?.content && !file?.mimeType.startsWith('text/')),
    },
    {
      label: isStarred ? 'Unstar' : 'Star',
      icon: <Star className={`w-4 h-4 ${isStarred ? 'fill-[#C87D32] text-[#C87D32]' : ''}`} />,
      onClick: onToggleStar,
    },
    {
      label: 'Download',
      icon: <Download className="w-4 h-4" />,
      onClick: onDownload,
      hidden: !isFile,
    },
    {
      label: 'Download .zip',
      icon: <FolderArchive className="w-4 h-4" />,
      onClick: onDownloadZip,
      hidden: isFile,
    },
    {
      label: 'Share',
      icon: <Share2 className="w-4 h-4" />,
      onClick: onShare,
      hidden: !isFile,
    },
    {
      label: 'Export to Drive',
      icon: <CloudUpload className="w-4 h-4" />,
      onClick: onExportDrive,
      hidden: !isFile,
    },
    {
      label: 'Duplicate',
      icon: <Copy className="w-4 h-4" />,
      onClick: onDuplicate,
      hidden: !isFile,
    },
    {
      label: 'Rename',
      icon: <Pencil className="w-4 h-4" />,
      onClick: onRename,
      hidden: Boolean(isLocked),
    },
    {
      label: 'Move',
      icon: <FolderInput className="w-4 h-4" />,
      onClick: onMove,
      hidden: Boolean(isLocked),
    },
    {
      label: 'Delete',
      icon: <Trash2 className="w-4 h-4" />,
      onClick: onDelete,
      danger: true,
      hidden: Boolean(isLocked || folder?.isBuiltIn),
    },
  ].filter((a) => !a.hidden);

  const clampedLeft = Math.max(
    12,
    Math.min(sheet.anchorX, window.innerWidth - 236)
  );
  const clampedTop = Math.max(
    12,
    Math.min(sheet.anchorY, window.innerHeight - Math.min(actions.length * 40 + 64, 460))
  );

  if (sheet.mode === 'bottom') {
    return (
      <div
        className="fixed inset-0 z-50 bg-[#2E1F27]/40 flex items-end justify-center"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-[#231C21] border-t border-[#EDD8DF] dark:border-[#3A2D35] shadow-2xl overflow-hidden pb-safe">
          <div className="px-5 py-3.5 border-b border-[#EDD8DF] dark:border-[#3A2D35] flex items-center justify-between gap-3 bg-[#FCF4F6] dark:bg-[#2A2027]">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate text-[#2E1F27] dark:text-[#F5ECEF] flex items-center gap-1.5">
                {item.name}
                {isLocked && <Lock className="w-3.5 h-3.5 text-[#B65373] shrink-0" />}
              </div>
              {isLocked && (
                <p className="text-[11px] text-[#B65373] dark:text-[#F0A8BF]">
                  Protected
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[#F7DDE5] dark:hover:bg-[#3A2630]"
              aria-label="Close actions"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="py-1.5 max-h-[70vh] overflow-y-auto fs-scroll">
            {actions.map((act) => (
              <button
                key={act.label}
                type="button"
                onClick={() => {
                  onClose();
                  act.onClick();
                }}
                className={`w-full px-5 py-3 flex items-center gap-3 text-sm font-medium text-left transition-colors ${
                  act.danger
                    ? 'text-[#A63A4C] hover:bg-[#FCEEEF] dark:hover:bg-[#3A2226]'
                    : 'text-[#2E1F27] dark:text-[#F5ECEF] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]'
                }`}
              >
                {act.icon}
                <span>{act.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        className="fixed w-56 rounded-2xl bg-white dark:bg-[#231C21] border border-[#EDD8DF] dark:border-[#3A2D35] shadow-xl py-1.5 text-sm overflow-hidden"
        style={{ left: clampedLeft, top: clampedTop }}
      >
        <div className="px-3.5 py-2 border-b border-[#EDD8DF] dark:border-[#3A2D35] text-xs font-semibold truncate text-[#2E1F27] dark:text-[#F5ECEF] flex items-center gap-1.5">
          <span className="truncate">{item.name}</span>
          {isLocked && <Lock className="w-3 h-3 text-[#B65373] shrink-0" />}
        </div>
        {actions.map((act) => (
          <button
            key={act.label}
            type="button"
            onClick={() => {
              onClose();
              act.onClick();
            }}
            className={`w-full px-3.5 py-2 flex items-center gap-2.5 text-[13px] font-medium text-left transition-colors ${
              act.danger
                ? 'text-[#A63A4C] hover:bg-[#FCEEEF] dark:hover:bg-[#3A2226]'
                : 'text-[#2E1F27] dark:text-[#F5ECEF] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]'
            }`}
          >
            {act.icon}
            <span>{act.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
