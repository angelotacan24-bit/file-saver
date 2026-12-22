import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Lock,
  Maximize2,
  Minimize2,
  Pencil,
  Save,
  Share2,
  X,
} from 'lucide-react';
import type { FileRecord } from '../types/files';
import {
  buildCssPortalPreview,
  combineHtmlWithLinkedCss,
  extractExternalLinks,
  isHtmlPortalFile,
} from '../utils/portalResolver';
import { formatBytes, formatDate } from '../utils/security';
import { PdfCanvasViewer } from './PdfCanvasViewer';
import { FileTypeTile } from './BrandAssets';

interface FilePreviewDrawerProps {
  file: FileRecord;
  allFiles: FileRecord[];
  initialEdit?: boolean;
  onClose: () => void;
  onSaveContent: (file: FileRecord, nextContent: string, createCopy: boolean) => FileRecord;
  onDownload: (file: FileRecord) => void;
  onShare: (file: FileRecord) => void;
}

const TEXT_EXTENSIONS = new Set([
  'c', 'h', 'cpp', 'js', 'jsx', 'ts', 'tsx', 'html', 'htm', 'css',
  'json', 'txt', 'md', 'csv', 'xml', 'sql', 'py', 'sh', 'yaml', 'yml', 'log',
]);

export function FilePreviewDrawer({
  file,
  allFiles,
  initialEdit = false,
  onClose,
  onSaveContent,
  onDownload,
  onShare,
}: FilePreviewDrawerProps) {
  const ext = file.extension.toLowerCase();
  const isPdf = ext === 'pdf' || file.mimeType === 'application/pdf';
  const isImage = file.mimeType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext);
  const isHtml = isHtmlPortalFile(file);
  const isCss = ext === 'css';
  const isText =
    file.content !== undefined ||
    TEXT_EXTENSIONS.has(ext) ||
    file.mimeType.startsWith('text/');

  const [mode, setMode] = useState<'portal' | 'review' | 'edit'>(() => {
    if (initialEdit && isText && !isPdf && !isImage) return 'edit';
    return isHtml ? 'portal' : 'review';
  });
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState(file.content || '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [dirty, setDirty] = useState(false);
  const autoSaveTimer = useRef<number | null>(null);

  useEffect(() => {
    setDraft(file.content || '');
    setDirty(false);
    const editableText =
      file.content !== undefined ||
      TEXT_EXTENSIONS.has(file.extension.toLowerCase()) ||
      file.mimeType.startsWith('text/');
    if (initialEdit && editableText && file.extension.toLowerCase() !== 'pdf') {
      setMode('edit');
    } else {
      setMode(isHtmlPortalFile(file) ? 'portal' : 'review');
    }
  }, [file.id, initialEdit]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mode === 'edit') {
          setDraft(file.content || '');
          setDirty(false);
          setMode('review');
        } else {
          onClose();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && mode === 'edit') {
        e.preventDefault();
        handleSave(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Debounced auto-save for editable (unlocked) user files
  useEffect(() => {
    if (mode !== 'edit' || !dirty || file.isLocked) return;
    if (autoSaveTimer.current) window.clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = window.setTimeout(() => {
      onSaveContent(file, draft, false);
      setDirty(false);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    }, 1200);
    return () => {
      if (autoSaveTimer.current) window.clearTimeout(autoSaveTimer.current);
    };
  }, [dirty, draft, file, mode, onSaveContent]);

  const handleSave = (doneAfter: boolean) => {
    if (autoSaveTimer.current) window.clearTimeout(autoSaveTimer.current);
    const updated = onSaveContent(file, draft, file.isLocked);
    setDirty(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
    if (doneAfter || file.isLocked) {
      setMode(isHtmlPortalFile(updated) ? 'portal' : 'review');
    }
  };

  const handleTabIndent = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const ta = e.currentTarget;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const next = draft.slice(0, start) + '  ' + draft.slice(end);
    setDraft(next);
    setDirty(true);
    window.requestAnimationFrame(() => {
      ta.selectionStart = ta.selectionEnd = start + 2;
    });
  };

  const combinedPortalHtml = useMemo(() => {
    if (isHtml) return combineHtmlWithLinkedCss({ ...file, content: draft }, allFiles);
    if (isCss) return buildCssPortalPreview({ ...file, content: draft }, allFiles);
    return '';
  }, [allFiles, draft, file, isCss, isHtml]);

  const externalLinks = useMemo(
    () => (isHtml ? extractExternalLinks(draft) : []),
    [draft, isHtml]
  );

  const lines = useMemo(() => (draft || '').split(/\r?\n/), [draft]);

  const pdfSource = useMemo(() => {
    if (file.assetUrl) return file.assetUrl;
    if (file.dataUrl) return file.dataUrl;
    return null;
  }, [file.assetUrl, file.dataUrl]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#2E1F27]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${file.name}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`h-full w-full ${
          expanded ? 'max-w-full' : 'max-w-5xl'
        } bg-white dark:bg-[#1E171C] text-[#2E1F27] dark:text-[#F5ECEF] shadow-2xl border-l border-[#EDD8DF] dark:border-[#3A2D35] flex flex-col transition-all duration-200`}
      >
        {/* Top Drawer Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#EDD8DF] dark:border-[#3A2D35] flex flex-wrap items-center justify-between gap-3 bg-[#FCF4F6] dark:bg-[#271E25]">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeTile
              extension={file.extension}
              mimeType={file.mimeType}
              isPortal={isHtml}
              size={38}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm sm:text-base font-semibold truncate">
                  {file.name}
                </h2>
                {file.isLocked && (
                  <Lock
                    className="w-3.5 h-3.5 text-[#B65373] shrink-0"
                    aria-label="Locked built-in file"
                  />
                )}
              </div>
              <div className="text-[11.5px] text-[#725864] dark:text-[#B9A3AE] font-mono tabular-nums flex items-center gap-2">
                <span>{formatBytes(file.sizeBytes)}</span>
                <span aria-hidden="true">·</span>
                <span>{formatDate(file.updatedAt)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher for HTML/CSS */}
            {(isHtml || isCss) && mode !== 'edit' && (
              <div className="inline-flex rounded-xl p-0.5 bg-[#F5E2E8] dark:bg-[#36252E] border border-[#EBCAD5] dark:border-[#4E313F]">
                <button
                  type="button"
                  onClick={() => setMode('portal')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    mode === 'portal'
                      ? 'bg-white dark:bg-[#1E171C] text-[#B65373] dark:text-[#F2AFC4] shadow-2xs'
                      : 'text-[#725864] dark:text-[#C5B0BA]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Portal Output
                </button>
                <button
                  type="button"
                  onClick={() => setMode('review')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    mode === 'review'
                      ? 'bg-white dark:bg-[#1E171C] text-[#B65373] dark:text-[#F2AFC4] shadow-2xs'
                      : 'text-[#725864] dark:text-[#C5B0BA]'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Review
                </button>
              </div>
            )}

            {/* Edit Controls */}
            {isText && mode !== 'edit' && (
              <button
                type="button"
                onClick={() => setMode('edit')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white transition-colors whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                {file.isLocked ? 'Edit Copy' : 'Edit'}
              </button>
            )}

            {mode === 'edit' && (
              <>
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-[#4E7F78] hover:bg-[#3E6963] text-white transition-colors whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white transition-colors whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  Done
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(file.content || '');
                    setDirty(false);
                    setMode(isHtml ? 'portal' : 'review');
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D] whitespace-nowrap"
                >
                  Cancel
                </button>
              </>
            )}

            {savedNotice && (
              <span className="text-xs font-medium text-[#4E7F78] dark:text-[#8EC4BC] whitespace-nowrap">
                Saved
              </span>
            )}

            <button
              type="button"
              onClick={() => onDownload(file)}
              title="Save to device"
              className="p-2 rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onShare(file)}
              title="Share"
              className="p-2 rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              title={expanded ? 'Collapse drawer' : 'Expand full width'}
              className="hidden sm:inline-flex p-2 rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]"
            >
              {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-2 rounded-xl border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Drawer Content */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Sandboxed HTML/CSS Portal Preview (NO allow-same-origin!) */}
          {(isHtml || isCss) && mode === 'portal' && (
            <div className="flex-1 flex flex-col min-h-0">
              {externalLinks.length > 0 && (
                <div className="px-4 py-2 border-b border-[#EDD8DF] dark:border-[#3A2D35] bg-[#FCF2F5] dark:bg-[#2A2027] flex items-center gap-2 overflow-x-auto text-xs">
                  <span className="font-medium text-[#B65373] dark:text-[#F0A8BF] whitespace-nowrap shrink-0">
                    External links:
                  </span>
                  {externalLinks.slice(0, 6).map((lnk) => (
                    <a
                      key={lnk.url}
                      href={lnk.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-[#1E171C] border border-[#EBCAD5] dark:border-[#4E313F] text-[#4E7F78] dark:text-[#8EC4BC] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span className="max-w-[160px] truncate">{lnk.label}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
              <iframe
                title={`Portal preview — ${file.name}`}
                srcDoc={combinedPortalHtml}
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                className="flex-1 w-full bg-white border-0"
              />
            </div>
          )}

          {/* Native PDF Preview */}
          {isPdf && pdfSource && mode !== 'edit' && (
            <PdfCanvasViewer source={pdfSource} fileName={file.name} />
          )}

          {/* Safe Image Preview */}
          {isImage && !isPdf && (file.dataUrl || file.assetUrl) && (
            <div className="flex-1 overflow-auto fs-scroll bg-[#FDF8F9] dark:bg-[#141014] p-6 flex items-center justify-center">
              <img
                src={file.dataUrl || file.assetUrl}
                alt={file.name}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[76vh] rounded-xl shadow-md object-contain border border-[#EDD8DF] dark:border-[#3A2D35]"
              />
            </div>
          )}

          {/* Line-Numbered Code / Text Review Mode */}
          {isText && !isPdf && !isImage && mode === 'review' && (
            <div className="flex-1 overflow-auto fs-scroll bg-[#FDF8F9] dark:bg-[#141014] p-4">
              <div className="rounded-2xl border border-[#EDD8DF] dark:border-[#3A2D35] bg-white dark:bg-[#1E171C] overflow-x-auto">
                <table className="w-full border-collapse font-mono text-[12.5px] leading-6">
                  <tbody>
                    {lines.map((line, i) => (
                      <tr key={i} className="hover:bg-[#FCF0F4] dark:hover:bg-[#2A2027]">
                        <td className="select-none text-right pr-4 pl-3 text-[#A28994] border-r border-[#F0DFE5] dark:border-[#33272F] w-12 align-top tabular-nums">
                          {i + 1}
                        </td>
                        <td className="pl-4 pr-4 whitespace-pre text-[#2E1F27] dark:text-[#F5ECEF]">
                          {line || ' '}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Editable Code / Text Mode */}
          {isText && mode === 'edit' && (
            <div className="flex-1 flex flex-col min-h-0">
              {file.isLocked && (
                <div className="px-4 py-2 bg-[#FCEBF0] dark:bg-[#342029] border-b border-[#EBCAD5] dark:border-[#4E313F] text-xs text-[#7D2E48] dark:text-[#F4C4D4]">
                  This is a protected built-in file. Saving creates an editable copy without modifying the locked original.
                </div>
              )}
              <textarea
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setDirty(true);
                }}
                onKeyDown={handleTabIndent}
                spellCheck={false}
                className="flex-1 w-full p-5 font-mono text-[13px] leading-6 bg-[#FDF8F9] dark:bg-[#141014] text-[#2E1F27] dark:text-[#F5ECEF] resize-none focus:outline-none"
              />
            </div>
          )}

          {/* Fallback for binary non-previewable files */}
          {!isPdf && !isImage && !isText && (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <FileTypeTile extension={file.extension} mimeType={file.mimeType} size={72} />
              <p className="mt-4 text-sm font-medium">{file.name}</p>
              <p className="mt-1 text-xs text-[#725864] dark:text-[#B9A3AE] max-w-sm">
                This file type cannot be previewed inline. Save it to your device or share it.
              </p>
              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDownload(file)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white text-xs font-medium"
                >
                  <Download className="w-4 h-4" />
                  Save to device
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Quiet drawer footer */}
        <div className="px-4 py-2 border-t border-[#EDD8DF] dark:border-[#3A2D35] bg-[#FCF4F6] dark:bg-[#271E25] flex items-center justify-between text-[11px] text-[#725864] dark:text-[#B9A3AE]">
          <span className="truncate flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            {mode === 'portal'
              ? 'Portal'
              : mode === 'edit'
                ? 'Editing · ⌘S save'
                : isPdf
                  ? 'PDF'
                  : 'Review'}
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap">
            {file.extension ? `.${file.extension}` : file.mimeType}
          </span>
        </div>
      </div>
    </div>
  );
}
