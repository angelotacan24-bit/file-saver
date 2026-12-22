import type { FileRecord } from '../types/files';
import { escapeHtmlAttr, neutralizeStyleTag, safeExternalUrl } from './security';

export interface PortalLink {
  label: string;
  url: string;
}

/** Determine whether a file represents an HTML/CSS Gateway Portal. */
export function isHtmlPortalFile(file: FileRecord): boolean {
  if (file.isPortal) return true;
  if (file.extension === 'html' || file.extension === 'htm' || file.mimeType === 'text/html') {
    return true;
  }
  return false;
}

/** Extract safe external http/https links from HTML markup. */
export function extractExternalLinks(html: string): PortalLink[] {
  const links: PortalLink[] = [];
  const seen = new Set<string>();
  const regex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const validated = safeExternalUrl(match[1]);
    if (!validated || seen.has(validated)) continue;
    seen.add(validated);
    const label = match[2].replace(/<[^>]+>/g, '').trim() || validated;
    links.push({ label: label.slice(0, 80), url: validated });
  }
  return links;
}

/** Pair linked relative .css files in the same folder and inline safely (neutralizing </style> breakouts). */
export function combineHtmlWithLinkedCss(
  htmlFile: FileRecord,
  allFiles: FileRecord[]
): string {
  const html = htmlFile.content || '';
  const folderFiles = allFiles.filter(
    (f) => f.folderId === htmlFile.folderId && f.extension === 'css' && f.content
  );

  let combined = html;
  const linkRegex = /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi;
  combined = combined.replace(linkRegex, (fullTag, href: string) => {
    const normalized = href.replace(/^\.\//, '').trim().toLowerCase();
    const matched = folderFiles.find(
      (f) => f.name.toLowerCase() === normalized
    );
    if (!matched || !matched.content) return fullTag;
    const safeCss = neutralizeStyleTag(matched.content);
    return `<style data-inlined="${escapeHtmlAttr(matched.name)}">\n${safeCss}\n</style>`;
  });

  return combined;
}

/** Build a clean "Portal Output" preview for standalone CSS files. */
export function buildCssPortalPreview(
  cssFile: FileRecord,
  allFiles: FileRecord[]
): string {
  const siblingHtml = allFiles.find(
    (f) =>
      f.folderId === cssFile.folderId &&
      (f.extension === 'html' || f.extension === 'htm') &&
      f.content
  );

  const safeCss = neutralizeStyleTag(cssFile.content || '');
  if (siblingHtml?.content) {
    if (/<\/head>/i.test(siblingHtml.content)) {
      return siblingHtml.content.replace(
        /<\/head>/i,
        `<style data-source="${escapeHtmlAttr(cssFile.name)}">\n${safeCss}\n</style>\n</head>`
      );
    }
    return `<style>\n${safeCss}\n</style>\n${siblingHtml.content}`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtmlAttr(cssFile.name)} — Portal Output</title>
<style>${safeCss}</style>
</head>
<body style="font-family:system-ui,sans-serif;padding:24px;background:#f8f9fb;color:#24292f;">
  <h1>${escapeHtmlAttr(cssFile.name)}</h1>
  <p>Previewing stylesheet applied to sample portal elements.</p>
  <button>Sample Button</button>
  <div class="card" style="margin-top:16px;padding:16px;border:1px solid #e1e4e8;border-radius:8px;background:#fff;">
    <h2>Card Heading</h2>
    <p>Paragraph text rendered with your stylesheet rules.</p>
  </div>
</body>
</html>`;
}
