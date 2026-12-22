import React from 'react';
import {
  Archive,
  Code2,
  Cpu,
  Download,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Film,
  Folder,
  Globe,
  Music,
} from 'lucide-react';
import type { FileRecord, FolderIconKey } from '../types/files';

/** Permanent blush-pink folder emblem matching IT111 & IT112 folder art. */
export function FolderGearSvg({ size = 32 }: { size?: number }) {
  const id = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-label="Files Saver logo"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`logo-flap-${id}`} x1="8" y1="22" x2="56" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8D5E0" />
          <stop offset="100%" stopColor="#EBB4C6" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#FCF0F4" />
      <path
        d="M11 18C11 15.24 13.24 13 16 13H26.4C28.1 13 29.7 13.85 30.65 15.25L32.15 17.5C32.75 18.4 33.75 18.95 34.85 18.95H48C50.76 18.95 53 21.19 53 23.95V45.5C53 48.26 50.76 50.5 48 50.5H16C13.24 50.5 11 48.26 11 45.5V18Z"
        fill="#CE7E99"
      />
      <rect x="16" y="19.5" width="32" height="10" rx="2.5" fill="#FFFDFD" />
      <path
        d="M9.5 27.5C9.5 24.74 11.74 22.5 14.5 22.5H49.5C52.26 22.5 54.5 24.74 54.5 27.5V46C54.5 48.76 52.26 51 49.5 51H14.5C11.74 51 9.5 48.76 9.5 46V27.5Z"
        fill={`url(#logo-flap-${id})`}
      />
      <path
        d="M10.5 25.2C11.5 23.8 12.9 23.2 14.5 23.2H49.5C51.1 23.2 52.5 23.8 53.5 25.2"
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <rect x="23" y="30" width="18" height="13" rx="3" fill="#FFFDFD" fillOpacity="0.88" stroke="#78354D" strokeWidth="1.35" />
      <path d="M23.5 33.5H40.5" stroke="#78354D" strokeWidth="1.25" />
      <circle cx="26.5" cy="31.7" r="0.85" fill="#B65373" />
      <circle cx="29.3" cy="31.7" r="0.85" fill="#4E7F78" />
    </svg>
  );
}

/** Website brand logo matching the IT111 & IT112 blush-pink folder design. */
export function BrandLogo({ size = 34 }: { size?: number }) {
  return <FolderGearSvg size={size} />;
}

/** Matte blush-pink folder mark shared across IT111, IT112, and user folders. */
export function IrisFolderTile({
  iconKey = 'folder',
  size = 54,
}: {
  iconKey?: FolderIconKey;
  size?: number;
}) {
  const id = React.useId().replace(/:/g, '');
  const Glyph = (() => {
    switch (iconKey) {
      case 'iot':
        return Cpu;
      case 'code':
        return Code2;
      case 'documents':
        return FileText;
      case 'downloads':
        return Download;
      case 'music':
        return Music;
      case 'pictures':
        return FileImage;
      case 'videos':
        return Film;
      case 'archive':
        return Archive;
      default:
        return Folder;
    }
  })();

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size * 0.86 }}
    >
      <svg
        width={size}
        height={size * 0.86}
        viewBox="0 0 80 68"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`blush-front-${id}`} x1="6" y1="20" x2="74" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8D5E0" />
            <stop offset="100%" stopColor="#EBB4C6" />
          </linearGradient>
        </defs>
        <path
          d="M6 14C6 9.58 9.58 6 14 6H29.5C32.1 6 34.5 7.25 36 9.4L38.2 12.6C39.1 13.9 40.6 14.7 42.2 14.7H66C70.42 14.7 74 18.28 74 22.7V54C74 58.42 70.42 62 66 62H14C9.58 62 6 58.42 6 54V14Z"
          fill="#CE7E99"
        />
        <rect x="14" y="16" width="52" height="16" rx="3.5" fill="#FFFDFD" />
        <path
          d="M4 28C4 23.58 7.58 20 12 20H68C72.42 20 76 23.58 76 28V54C76 59.52 71.52 64 66 64H14C8.48 64 4 59.52 4 54V28Z"
          fill={`url(#blush-front-${id})`}
        />
        <path
          d="M7 22.5C8.3 21.3 10.1 20.8 12 20.8H68C69.9 20.8 71.7 21.3 73 22.5"
          stroke="#FFFFFF"
          strokeOpacity="0.6"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
      <Glyph
        className="text-[#78354D] absolute pointer-events-none"
        style={{ width: size * 0.32, height: size * 0.32, top: '46%' }}
        strokeWidth={1.7}
      />
    </div>
  );
}

/** Quiet minimalist file-type icon tile. */
export function FileTypeTile({
  extension,
  mimeType,
  isPortal,
  size = 42,
}: {
  extension: string;
  mimeType: string;
  isPortal?: boolean;
  size?: number;
}) {
  const ext = extension.toLowerCase();
  let Icon = FileText;
  let bg = 'bg-[#FCF0F4] text-[#B65373] dark:bg-[#352029] dark:text-[#F0B4C7]';

  if (isPortal || ext === 'html' || ext === 'htm') {
    Icon = Globe;
    bg = 'bg-[#EDF5F3] text-[#45766E] dark:bg-[#1E312E] dark:text-[#98CCC4]';
  } else if (ext === 'pdf' || mimeType === 'application/pdf') {
    Icon = FileText;
    bg = 'bg-[#FCECEF] text-[#A23E54] dark:bg-[#391F26] dark:text-[#F2ABB9]';
  } else if (['c', 'h', 'js', 'ts', 'tsx', 'jsx', 'css', 'json', 'py', 'sql', 'sh', 'md'].includes(ext)) {
    Icon = FileCode2;
    bg = 'bg-[#F8EDF4] text-[#8E4A73] dark:bg-[#31202D] dark:text-[#E5B4D4]';
  } else if (mimeType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
    Icon = FileImage;
    bg = 'bg-[#EEF5F4] text-[#4E7F78] dark:bg-[#203330] dark:text-[#A4D1CA]';
  } else if (['csv', 'xlsx', 'xls'].includes(ext)) {
    Icon = FileSpreadsheet;
    bg = 'bg-[#EEF5F0] text-[#3E7253] dark:bg-[#1E3126] dark:text-[#9BD0B0]';
  } else if (mimeType.startsWith('audio/')) {
    Icon = Music;
    bg = 'bg-[#FDF0F6] text-[#A94973] dark:bg-[#38212E] dark:text-[#EFB3CE]';
  } else if (mimeType.startsWith('video/')) {
    Icon = Film;
    bg = 'bg-[#F6EEF7] text-[#7D4B82] dark:bg-[#2E2031] dark:text-[#D5B4DB]';
  } else if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
    Icon = Archive;
    bg = 'bg-[#F8F2EE] text-[#845F47] dark:bg-[#332720] dark:text-[#D9B8A3]';
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-xl flex items-center justify-center shrink-0 ${bg}`}
    >
      <Icon style={{ width: size * 0.46, height: size * 0.46 }} strokeWidth={1.75} />
    </div>
  );
}

/** Drive-style rich visual thumbnail preview inside Grid file cards. */
export function FileThumbnailPreview({ file }: { file: FileRecord }) {
  const ext = file.extension.toLowerCase();
  const isPortal = file.isPortal || ext === 'html' || ext === 'htm';
  const isPdf = ext === 'pdf' || file.mimeType === 'application/pdf';
  const isImage =
    file.mimeType.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext);

  if (isImage && (file.dataUrl || file.assetUrl)) {
    return (
      <div className="h-28 w-full rounded-xl overflow-hidden bg-[#FAF1F4] dark:bg-[#181216] border border-[#F0E2E7] dark:border-[#34272F]">
        <img
          src={file.dataUrl || file.assetUrl}
          alt={file.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  if (isPortal) {
    return (
      <div className="h-28 w-full rounded-xl overflow-hidden bg-[#F7FBFB] dark:bg-[#172120] border border-[#DCECE9] dark:border-[#273E3A] p-2.5 flex flex-col justify-between">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#CE7E99]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#4E7F78]" />
          <span className="h-2 flex-1 rounded bg-[#E6F1EF] dark:bg-[#233734]" />
        </div>
        <div className="rounded-lg bg-white dark:bg-[#1F2D2B] border border-[#E5F0EE] dark:border-[#2B4340] p-2 space-y-1.5">
          <div className="h-2.5 w-2/3 rounded bg-[#4E7F78]/25" />
          <div className="h-1.5 w-full rounded bg-[#DCECE9] dark:bg-[#2D4541]" />
          <div className="h-1.5 w-4/5 rounded bg-[#DCECE9] dark:bg-[#2D4541]" />
        </div>
        <div className="flex items-center justify-between text-[9px] font-mono text-[#4E7F78] dark:text-[#8EC4BC]">
          <span>HTML</span>
          <span>PORTAL</span>
        </div>
      </div>
    );
  }

  if (isPdf) {
    return (
      <div className="h-28 w-full rounded-xl overflow-hidden bg-[#FDF5F7] dark:bg-[#251A20] border border-[#F0DCE3] dark:border-[#3A2832] p-2.5 flex items-center justify-center">
        <div className="w-24 h-24 rounded-lg bg-white dark:bg-[#1B1418] border border-[#ECD6DE] dark:border-[#3E2B35] shadow-2xs p-2 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="h-2 w-12 rounded bg-[#B65373]/70" />
            <div className="h-1 w-full rounded bg-[#F0DFE5] dark:bg-[#35262E]" />
            <div className="h-1 w-5/6 rounded bg-[#F0DFE5] dark:bg-[#35262E]" />
            <div className="h-1 w-3/4 rounded bg-[#F0DFE5] dark:bg-[#35262E]" />
          </div>
          <div className="text-[9px] font-mono font-semibold text-[#B65373] dark:text-[#EE9EB8]">
            PDF
          </div>
        </div>
      </div>
    );
  }

  if (file.content !== undefined) {
    const previewLines = file.content
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .slice(0, 5)
      .join('\n');
    return (
      <div className="h-28 w-full rounded-xl overflow-hidden bg-[#FCF7F9] dark:bg-[#171216] border border-[#F0E2E7] dark:border-[#34272F] p-2.5">
        <pre className="font-mono text-[9.5px] leading-[1.45] text-[#6D5560] dark:text-[#B9A3AE] whitespace-pre-wrap break-all overflow-hidden h-full select-none">
          {previewLines || ' '}
        </pre>
      </div>
    );
  }

  return (
    <div className="h-28 w-full rounded-xl bg-[#FCF7F9] dark:bg-[#171216] border border-[#F0E2E7] dark:border-[#34272F] flex items-center justify-center">
      <FileTypeTile extension={file.extension} mimeType={file.mimeType} size={46} />
    </div>
  );
}
