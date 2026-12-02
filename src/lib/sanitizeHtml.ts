import DOMPurify from 'dompurify';

const ALLOWED_BLOG_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'blockquote',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'a',
  'img',
  'code',
  'pre',
  'hr',
  'span',
  'div',
  'figure',
  'figcaption',
];

const ALLOWED_BLOG_ATTRS = [
  'href',
  'target',
  'rel',
  'src',
  'alt',
  'title',
  'width',
  'height',
  'colspan',
  'rowspan',
  'class',
];

const SAFE_URL_PATTERN = /^(https?:\/\/|mailto:|\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i;

let hooksInitialized = false;

function ensureDomPurifyHooks(): void {
  if (hooksInitialized || typeof window === 'undefined') return;
  hooksInitialized = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = (node.getAttribute('href') || '').trim();
      if (!SAFE_URL_PATTERN.test(href)) {
        node.removeAttribute('href');
      } else if (/^https?:\/\//i.test(href)) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      }
    }

    if (node.tagName === 'IMG') {
      const src = (node.getAttribute('src') || '').trim();
      if (!SAFE_URL_PATTERN.test(src)) {
        node.removeAttribute('src');
      }
      node.setAttribute('loading', 'lazy');
    }
  });
}

export function isLikelyHtmlContent(raw: string): boolean {
  if (!raw) return false;
  return /<\/?(p|div|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|strong|b|em|i|u|br|a|img|pre|code|hr|figure)\b[^>]*>/i.test(
    raw
  );
}

export function sanitizeBlogHtml(rawHtml: string): string {
  const input = String(rawHtml || '').trim();
  if (!input) return '';

  if (typeof window === 'undefined') {
    // Fallback strip for SSR/Node environments
    return input
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
      .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/javascript:/gi, '');
  }

  ensureDomPurifyHooks();
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: ALLOWED_BLOG_TAGS,
    ALLOWED_ATTR: ALLOWED_BLOG_ATTRS,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'button', 'svg', 'math'],
    FORBID_ATTR: ['style', 'srcset', 'onerror', 'onload', 'onclick', 'onmouseover', 'onfocus'],
    ALLOW_DATA_ATTR: false,
  });
}

export function plainTextToHtml(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return '<p></p>';
  if (isLikelyHtmlContent(clean)) return sanitizeBlogHtml(clean);

  const paragraphs = clean.split(/\n{2,}/);
  const html = paragraphs
    .map((block) => {
      const escaped = block
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      const lines = escaped.split('\n');
      if (lines.every((l) => /^[-*•]\s+/.test(l.trim()))) {
        const items = lines
          .map((l) => `<li>${l.trim().replace(/^[-*•]\s+/, '')}</li>`)
          .join('');
        return `<ul>${items}</ul>`;
      }
      return `<p>${lines.join('<br />')}</p>`;
    })
    .join('');
  return sanitizeBlogHtml(html);
}

export function extractPlainTextFromHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
