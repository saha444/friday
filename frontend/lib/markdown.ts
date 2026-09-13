import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: true });

/**
 * Renders markdown to sanitized HTML for canvas/PRD previews.
 * Sanitization strips scripts/event handlers — PRD content is user-authored.
 */
export function renderMarkdown(markdown: string): string {
  const raw = marked.parse(markdown || '', { async: false }) as string;
  return DOMPurify.sanitize(raw, {
    ADD_ATTR: ['target'],
    FORBID_TAGS: ['iframe', 'object', 'embed', 'form'],
  });
}

/** Converts the legacy structured PRD (sections/items) to a markdown document. */
export function sectionsToMarkdown(
  title: string,
  problem: string,
  sections: Array<{ title: string; items: string[] }>,
): string {
  const parts: string[] = [];
  parts.push(`# ${title || 'Product Requirements'}`);
  if (problem.trim()) parts.push(problem.trim());
  for (const s of sections) {
    parts.push(`## ${s.title || 'Section'}`);
    for (const item of s.items) parts.push(`- ${item}`);
  }
  return parts.join('\n\n');
}

/** Extracts H2/H3 section headings from a markdown PRD (for functional points). */
export function markdownSections(markdown: string): Array<{ title: string; level: 2 | 3 }> {
  const out: Array<{ title: string; level: 2 | 3 }> = [];
  for (const line of (markdown || '').split('\n')) {
    const m = line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/);
    if (m) out.push({ title: m[2].trim(), level: m[1].length === 2 ? 2 : 3 });
  }
  return out;
}

/**
 * Extracts functional points from a markdown PRD: each H2 section with its
 * top-level bullet items (bullets under H3 subsections are kept with the
 * section). Sections without bullets are dropped.
 */
export function markdownFunctionalPoints(
  markdown: string,
): Array<{ section: string; points: string[] }> {
  const out: Array<{ section: string; points: string[] }> = [];
  let current: { section: string; points: string[] } | null = null;
  for (const line of (markdown || '').split('\n')) {
    const h2 = line.match(/^##\s+(.+?)\s*#*\s*$/);
    if (h2) {
      current = { section: h2[1].trim(), points: [] };
      out.push(current);
      continue;
    }
    if (!current) continue;
    const bullet = line.match(/^\s*(?:[-*]|\d+[.)])\s+(.+?)\s*$/);
    if (bullet && !line.startsWith('#')) current.points.push(bullet[1].trim());
  }
  return out.filter((s) => s.points.length > 0);
}
