import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  FileCode2,
  FilePlus2,
  FolderPlus,
  Globe,
  RotateCcw,
  Search,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  OWNERS,
  type ConfirmModalState,
  type FileRecord,
  type FolderIconKey,
  type FolderRecord,
} from '../types/files';
import { IrisFolderTile } from './BrandAssets';

function ModalFrame({
  title,
  onClose,
  maxWidth = 'max-w-md',
  children,
}: {
  title: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2E1F27]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} rounded-3xl bg-white dark:bg-[#231C21] border border-[#EDD8DF] dark:border-[#3A2D35] shadow-2xl overflow-hidden text-[#2E1F27] dark:text-[#F5ECEF]`}
      >
        <div className="px-5 py-4 border-b border-[#EDD8DF] dark:border-[#3A2D35] flex items-center justify-between bg-[#FCF4F6] dark:bg-[#2A2027]">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-[#F7DDE5] dark:hover:bg-[#3A2630] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  modal,
  onClose,
}: {
  modal: ConfirmModalState;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      await modal.onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame title={modal.title} onClose={onClose}>
      <div className="p-5 space-y-4">
        <p className="text-sm text-[#725864] dark:text-[#B9A3AE] leading-relaxed">
          {modal.message}
        </p>
        {modal.items && modal.items.length > 0 && (
          <ul className="max-h-32 overflow-y-auto fs-scroll text-xs font-mono bg-[#FDF8F9] dark:bg-[#191418] border border-[#EDD8DF] dark:border-[#3A2D35] rounded-xl p-3 space-y-1">
            {modal.items.map((item, i) => (
              <li key={i} className="truncate">• {item}</li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCF4F6] dark:hover:bg-[#2F242B]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void confirm()}
            className={`px-4 py-2 text-xs font-medium rounded-xl text-white disabled:opacity-60 ${
              modal.destructive
                ? 'bg-[#A63A4C] hover:bg-[#8E3040]'
                : 'bg-[#B65373] hover:bg-[#9D4260]'
            }`}
          >
            {modal.confirmLabel}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

const ICON_OPTIONS: FolderIconKey[] = [
  'folder', 'documents', 'downloads', 'code', 'iot', 'pictures', 'music', 'videos', 'archive',
];

export function FolderFormModal({
  mode,
  initial,
  onClose,
  onSubmit,
}: {
  mode: 'create' | 'rename';
  initial?: FolderRecord;
  onClose: () => void;
  onSubmit: (data: { name: string; description: string; iconKey: FolderIconKey }) => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [iconKey, setIconKey] = useState<FolderIconKey>(initial?.iconKey || 'folder');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), description: description.trim(), iconKey });
    onClose();
  };

  return (
    <ModalFrame title={mode === 'create' ? 'Add folder' : 'Rename folder'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#725864] dark:text-[#B9A3AE] mb-1.5">
            Folder name
          </label>
          <input
            autoFocus
            type="text"
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Research Notes"
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7CED7] dark:border-[#493742] bg-[#FDF8F9] dark:bg-[#191418] focus:outline-none focus:border-[#B65373]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#725864] dark:text-[#B9A3AE] mb-1.5">
            Description (optional)
          </label>
          <input
            type="text"
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short note about this folder"
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7CED7] dark:border-[#493742] bg-[#FDF8F9] dark:bg-[#191418] focus:outline-none focus:border-[#B65373]"
          />
        </div>
        <div>
          <span className="block text-xs font-medium text-[#725864] dark:text-[#B9A3AE] mb-2">
            Icon style
          </span>
          <div className="grid grid-cols-5 gap-2">
            {ICON_OPTIONS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setIconKey(k)}
                className={`p-2 rounded-xl border flex items-center justify-center transition-colors ${
                  iconKey === k
                    ? 'border-[#B65373] bg-[#FCEBF0] dark:bg-[#3A222C]'
                    : 'border-transparent hover:bg-[#FCF4F6] dark:hover:bg-[#2F242B]'
                }`}
              >
                <IrisFolderTile iconKey={k} size={36} />
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E7CED7] dark:border-[#493742]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white"
          >
            {mode === 'create' ? 'Create folder' : 'Save'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

const FILE_TEMPLATES = [
  {
    key: 'c',
    label: 'C Program',
    ext: 'c',
    mime: 'text/x-c',
    sample: `#include <stdio.h>\n\nint main(void) {\n    printf("Hello from Files Saver!\\n");\n    return 0;\n}\n`,
  },
  {
    key: 'html',
    label: 'Web Portal',
    ext: 'html',
    mime: 'text/html',
    sample: `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>My Portal</title>\n  <style>\n    body { font-family: system-ui, sans-serif; padding: 2rem; background: #fcf9fa; color: #2a1d24; }\n    h1 { color: #b65373; }\n  </style>\n</head>\n<body>\n  <h1>New Web Portal</h1>\n  <p>Edit this HTML file inside Files Saver and view Portal Output anytime.</p>\n</body>\n</html>\n`,
  },
  {
    key: 'css',
    label: 'Stylesheet',
    ext: 'css',
    mime: 'text/css',
    sample: `body {\n  font-family: system-ui, sans-serif;\n  color: #2a1d24;\n  background: #fcf9fa;\n}\n`,
  },
  {
    key: 'md',
    label: 'Notes (.md)',
    ext: 'md',
    mime: 'text/markdown',
    sample: `# Study Notes\n\n- Topic:\n- Summary:\n`,
  },
  {
    key: 'txt',
    label: 'Plain Text',
    ext: 'txt',
    mime: 'text/plain',
    sample: ``,
  },
] as const;

export function NewFileModal({
  folders,
  defaultFolderId,
  onClose,
  onCreate,
}: {
  folders: FolderRecord[];
  defaultFolderId: string;
  onClose: () => void;
  onCreate: (data: {
    name: string;
    folderId: string;
    mimeType: string;
    content: string;
  }) => void;
}) {
  const [tplKey, setTplKey] = useState<string>('c');
  const [name, setName] = useState('new_program.c');
  const [folderId, setFolderId] = useState(
    folders.some((f) => f.id === defaultFolderId) ? defaultFolderId : ''
  );

  const selectedTpl = FILE_TEMPLATES.find((t) => t.key === tplKey) || FILE_TEMPLATES[0];

  const handleSelectTpl = (key: string) => {
    setTplKey(key);
    const tpl = FILE_TEMPLATES.find((t) => t.key === key);
    if (!tpl) return;
    const base = name.replace(/\.[^.]+$/, '') || 'untitled';
    setName(`${base}.${tpl.ext}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      folderId,
      mimeType: selectedTpl.mime,
      content: selectedTpl.sample,
    });
    onClose();
  };

  return (
    <ModalFrame title="New file" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <div>
          <span className="block text-xs font-medium text-[#725864] dark:text-[#B9A3AE] mb-2">
            Template
          </span>
          <div className="grid grid-cols-3 gap-2">
            {FILE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.key}
                type="button"
                onClick={() => handleSelectTpl(tpl.key)}
                className={`px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
                  tplKey === tpl.key
                    ? 'border-[#B65373] bg-[#FCEBF0] dark:bg-[#3A222C] text-[#B65373] dark:text-[#F2AFC4]'
                    : 'border-[#EDD8DF] dark:border-[#3A2D35] hover:bg-[#FCF4F6] dark:hover:bg-[#2F242B]'
                }`}
              >
                {tpl.key === 'html' ? (
                  <Globe className="w-3.5 h-3.5" />
                ) : (
                  <FileCode2 className="w-3.5 h-3.5" />
                )}
                <span>{tpl.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#725864] dark:text-[#B9A3AE] mb-1.5">
            Filename
          </label>
          <input
            autoFocus
            type="text"
            maxLength={180}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2 text-sm font-mono rounded-xl border border-[#E7CED7] dark:border-[#493742] bg-[#FDF8F9] dark:bg-[#191418] focus:outline-none focus:border-[#B65373]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#725864] dark:text-[#B9A3AE] mb-1.5">
            Assign to folder
          </label>
          <select
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7CED7] dark:border-[#493742] bg-[#FDF8F9] dark:bg-[#191418] focus:outline-none focus:border-[#B65373]"
          >
            <option value="">Library (Root)</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E7CED7] dark:border-[#493742]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white"
          >
            Create &amp; Edit
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function CommandPaletteModal({
  folders,
  files,
  onClose,
  onOpenFolder,
  onOpenFile,
  onNewFile,
  onNewFolder,
  onUpload,
  onExportBackup,
}: {
  folders: FolderRecord[];
  files: FileRecord[];
  onClose: () => void;
  onOpenFolder: (id: string) => void;
  onOpenFile: (file: FileRecord) => void;
  onNewFile: () => void;
  onNewFolder: () => void;
  onUpload: () => void;
  onExportBackup: () => void;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedFolders = folders
      .filter((f) => !q || f.name.toLowerCase().includes(q))
      .slice(0, 6);
    const matchedFiles = files
      .filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          f.extension.toLowerCase().includes(q)
      )
      .slice(0, 8);
    return { matchedFolders, matchedFiles };
  }, [files, folders, query]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-[#2E1F27]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Jump"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#231C21] border border-[#EDD8DF] dark:border-[#3A2D35] shadow-2xl overflow-hidden text-[#2A1D24] dark:text-[#F4ECF0]">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#F0E2E7] dark:border-[#362A31]">
          <Search className="w-4 h-4 text-[#B65373] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to folder, file, or action…"
            className="flex-1 text-sm bg-transparent focus:outline-none placeholder:text-[#A38894]"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#FCF0F4] dark:bg-[#36262E] text-[#7A626D]"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto fs-scroll p-2 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 px-1 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNewFile();
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium bg-[#FCF4F6] dark:bg-[#2D2229] hover:bg-[#FCEBF0] text-[#B65373]"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New file
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNewFolder();
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium bg-[#FCF4F6] dark:bg-[#2D2229] hover:bg-[#FCEBF0]"
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#B65373]" />
              New folder
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onUpload();
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium bg-[#FCF4F6] dark:bg-[#2D2229] hover:bg-[#FCEBF0]"
            >
              <Upload className="w-3.5 h-3.5 text-[#4E7F78]" />
              Add files
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onExportBackup();
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium bg-[#FCF4F6] dark:bg-[#2D2229] hover:bg-[#FCEBF0]"
            >
              <FileCode2 className="w-3.5 h-3.5 text-[#4E7F78]" />
              Backup JSON
            </button>
          </div>

          {matches.matchedFolders.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[11px] font-medium text-[#8A707C]">Folders</div>
              {matches.matchedFolders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFolder(f.id);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-left text-sm hover:bg-[#FCF4F6] dark:hover:bg-[#2D2229]"
                >
                  <IrisFolderTile iconKey={f.iconKey} size={22} />
                  <span className="font-medium truncate">{f.name}</span>
                  <span className="text-xs text-[#8A707C] truncate ml-auto">{f.description}</span>
                </button>
              ))}
            </div>
          )}

          {matches.matchedFiles.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[11px] font-medium text-[#8A707C]">Files</div>
              {matches.matchedFiles.map((fl) => (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFile(fl);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-sm hover:bg-[#FCF4F6] dark:hover:bg-[#2D2229]"
                >
                  <span className="truncate font-medium">{fl.name}</span>
                  <span className="text-[11px] font-mono text-[#8A707C] shrink-0">
                    .{fl.extension || 'file'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RenameItemModal({
  initialName,
  onClose,
  onSubmit,
}: {
  initialName: string;
  onClose: () => void;
  onSubmit: (newName: string) => void;
}) {
  const [name, setName] = useState(initialName);
  return (
    <ModalFrame title="Rename file" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSubmit(name.trim());
          onClose();
        }}
        className="p-5 space-y-4"
      >
        <input
          autoFocus
          type="text"
          maxLength={180}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E7CED7] dark:border-[#493742] bg-[#FDF8F9] dark:bg-[#191418] focus:outline-none focus:border-[#B65373]"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E7CED7] dark:border-[#493742]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white"
          >
            Save
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function MoveModal({
  itemName,
  currentFolderId,
  folders,
  excludeIds,
  onClose,
  onMove,
}: {
  itemName: string;
  currentFolderId: string;
  folders: FolderRecord[];
  excludeIds: Set<string>;
  onClose: () => void;
  onMove: (targetFolderId: string) => void;
}) {
  const [selected, setSelected] = useState(currentFolderId);
  const targets = folders.filter((f) => !excludeIds.has(f.id));

  return (
    <ModalFrame title={`Move "${itemName}"`} onClose={onClose}>
      <div className="p-5 space-y-4">
        <div className="max-h-60 overflow-y-auto fs-scroll border border-[#EDD8DF] dark:border-[#3A2D35] rounded-2xl divide-y divide-[#F3E2E8] dark:divide-[#32262E]">
          <button
            type="button"
            onClick={() => setSelected('')}
            className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 ${
              selected === ''
                ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#B65373] dark:text-[#F2AFC4] font-semibold'
                : 'hover:bg-[#FDF8F9] dark:hover:bg-[#2F242B]'
            }`}
          >
            <IrisFolderTile iconKey="folder" size={24} />
            <span>Library (Root)</span>
          </button>
          {targets.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSelected(f.id)}
              className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 ${
                selected === f.id
                  ? 'bg-[#FCEBF0] dark:bg-[#3A222C] text-[#B65373] dark:text-[#F2AFC4] font-semibold'
                  : 'hover:bg-[#FDF8F9] dark:hover:bg-[#2F242B]'
              }`}
            >
              <IrisFolderTile iconKey={f.iconKey} size={24} />
              <span className="truncate">{f.name}</span>
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E7CED7] dark:border-[#493742]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={selected === currentFolderId}
            onClick={() => {
              onMove(selected);
              onClose();
            }}
            className="px-4 py-2 text-xs font-medium rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white disabled:opacity-50"
          >
            Move here
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

export function CreditsModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalFrame title="Credits & Owners" onClose={onClose}>
      <div className="p-5 space-y-4">
        <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FCEBF0] dark:bg-[#342029] border border-[#EBCAD5] dark:border-[#4E313F]">
          <Users className="w-5 h-5 text-[#B65373] dark:text-[#F0A8BF] shrink-0" />
          <div>
            <div className="font-display text-sm font-semibold text-[#2E1F27] dark:text-[#F5ECEF]">
              Files Saver
            </div>
            <div className="text-xs text-[#725864] dark:text-[#B9A3AE]">
              Created and maintained by the following project owners
            </div>
          </div>
        </div>
        <ul className="divide-y divide-[#F3E2E8] dark:divide-[#32262E] border border-[#EDD8DF] dark:border-[#3A2D35] rounded-2xl overflow-hidden">
          {OWNERS.map((owner) => (
            <li
              key={owner.name}
              className="px-4 py-3 flex items-center justify-between gap-3 bg-white dark:bg-[#1E171C]"
            >
              <span className="text-sm font-semibold text-[#2E1F27] dark:text-[#F5ECEF]">
                {owner.name}
              </span>
              <span className="text-xs text-[#4E7F78] dark:text-[#8EC4BC] font-medium">
                {owner.role}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white"
          >
            Close
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

interface EBState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  EBState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): EBState {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed?.error) readable = parsed.error;
    } catch {
      // plain message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#FDF8F9] dark:bg-[#191418] text-[#2E1F27] dark:text-[#F5ECEF]">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231C21] border border-[#EDD8DF] dark:border-[#3A2D35] shadow-lg p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[#A63A4C]">
              <AlertTriangle className="w-5 h-5" />
              <h1 className="font-display text-lg font-semibold">Files Saver encountered an error</h1>
            </div>
            <p className="text-sm text-[#725864] dark:text-[#B9A3AE] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reload Files Saver
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
