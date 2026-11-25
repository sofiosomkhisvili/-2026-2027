import { InlineRun, ParsedBlogEntry, ParsedLink, RawBlogEntry } from '../types';

function upgradeBloggerImageUrl(url: string): string {
  // Replace small Blogger thumbnails (e.g. /s320/, /w200-h127/, /w151-h200/) with /s1400/
  return url.replace(
    /\/(s\d+|w\d+-h\d+|w\d+|h\d+)(\/[^/]+)$/,
    '/s1400$2'
  );
}

function getSlugFromUrl(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname.replace(/^\/+|\/+$/g, '');
  } catch {
    return url;
  }
}

function isStandaloneHtmlApp(rawHtml: string): boolean {
  return (
    rawHtml.includes(':root{--bg:') ||
    (rawHtml.includes('<style>') && rawHtml.includes('<script>')) ||
    rawHtml.includes('id="anatomy"')
  );
}

function extractInlineRuns(node: Node): InlineRun[] {
  const runs: InlineRun[] = [];

  const walk = (n: Node, bold: boolean, href?: string) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const text = (n.textContent ?? '').replace(/\u00a0/g, ' ');
      if (text) {
        runs.push({ text, bold: bold || undefined, href });
      }
      return;
    }

    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const el = n as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'img' || tag === 'iframe' || tag === 'object' || tag === 'script' || tag === 'style') {
      return;
    }

    if (tag === 'br') {
      runs.push({ text: '\n' });
      return;
    }

    const nextBold = bold || tag === 'b' || tag === 'strong';
    const nextHref = tag === 'a' ? el.getAttribute('href') ?? href : href;

    // Skip image-wrapper anchors that have no text
    if (tag === 'a' && !el.textContent?.trim()) {
      return;
    }

    el.childNodes.forEach((child) => walk(child, nextBold, nextHref));
  };

  walk(node, false);

  // Merge adjacent runs with identical formatting & clean whitespace
  const merged: InlineRun[] = [];
  for (const r of runs) {
    const prev = merged[merged.length - 1];
    if (prev && prev.bold === r.bold && prev.href === r.href) {
      prev.text += r.text;
    } else {
      merged.push({ ...r });
    }
  }

  return merged
    .map((r) => ({
      ...r,
      text: r.text.replace(/[ \t]+/g, ' '),
    }))
    .filter((r) => r.text.trim().length > 0 || r.href);
}

export function parseBlogEntry(
  entry: RawBlogEntry,
  bloggerVideosMap: Record<string, string[]> = {}
): ParsedBlogEntry {
  const slug = getSlugFromUrl(entry.url);
  const fileName = slug.split('/').pop() ?? '';
  const publishedFormatted = entry.published
    ? new Date(entry.published).toLocaleDateString('ka-GE', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  if (isStandaloneHtmlApp(entry.rawHtml)) {
    return {
      id: entry.id,
      kind: entry.kind,
      title: entry.title.trim(),
      published: entry.published,
      publishedFormatted,
      url: entry.url,
      slug,
      paragraphs: [],
      images: [],
      youtubeEmbeds: [],
      bloggerVideoEmbeds: [],
      makecodeIds: [],
      links: [],
      standaloneHtml: entry.rawHtml,
    };
  }

  const doc = new DOMParser().parseFromString(
    `<div id="__blog_root">${entry.rawHtml}</div>`,
    'text/html'
  );
  const root = doc.getElementById('__blog_root')!;

  // 1. Images (prefer parent <a href> high-res Blogger image if available)
  const imageSet = new Set<string>();
  root.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') ?? '';
    const parentAnchor = img.closest('a');
    const anchorHref = parentAnchor?.getAttribute('href') ?? '';
    const bestUrl =
      anchorHref && anchorHref.includes('blogger.googleusercontent.com')
        ? anchorHref
        : src;
    if (bestUrl) {
      imageSet.add(upgradeBloggerImageUrl(bestUrl));
    }
  });

  // 2. YouTube & MakeCode Arcade iframes
  const youtubeSet = new Set<string>();
  const makecodeSet = new Set<string>();
  root.querySelectorAll('iframe').forEach((iframe) => {
    const src = iframe.getAttribute('src') ?? '';
    if (src.includes('youtube.com/embed/')) {
      youtubeSet.add(src);
    } else if (src.includes('arcade.makecode.com')) {
      const m = src.match(/(?:id=|#pub:)([_a-zA-Z0-9-]+)/);
      if (m) makecodeSet.add(m[1]);
    }
  });

  // 3. Links
  const links: ParsedLink[] = [];
  const linkSeen = new Set<string>();
  root.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') ?? '';
    const label = (a.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!href || !label) return;
    if (href.includes('blogger.googleusercontent.com')) return;
    const key = `${href}|${label}`;
    if (linkSeen.has(key)) return;
    linkSeen.add(key);
    links.push({
      label,
      href,
      isInternalBlog: href.includes('roboticsclub169.blogspot.com'),
    });
  });

  // 4. Paragraphs (verbatim blocks)
  const paragraphs: InlineRun[][] = [];
  const blockTags = new Set(['p', 'div', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4']);

  const collectBlocks = (parent: Element) => {
    const children = Array.from(parent.children);
    const hasBlockChildren = children.some((c) =>
      blockTags.has(c.tagName.toLowerCase())
    );

    if (!hasBlockChildren) {
      const runs = extractInlineRuns(parent);
      const joined = runs.map((r) => r.text).join('').trim();
      if (joined && !/^-+$/.test(joined)) {
        paragraphs.push(runs);
      }
      return;
    }

    // Collect loose inline nodes between block children or recurse into blocks
    let inlineBuffer: Node[] = [];
    const flushBuffer = () => {
      if (inlineBuffer.length === 0) return;
      const temp = doc.createElement('div');
      inlineBuffer.forEach((n) => temp.appendChild(n.cloneNode(true)));
      const runs = extractInlineRuns(temp);
      const joined = runs.map((r) => r.text).join('').trim();
      if (joined && !/^-+$/.test(joined)) {
        paragraphs.push(runs);
      }
      inlineBuffer = [];
    };

    Array.from(parent.childNodes).forEach((node) => {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        blockTags.has((node as Element).tagName.toLowerCase())
      ) {
        flushBuffer();
        collectBlocks(node as Element);
      } else {
        inlineBuffer.push(node);
      }
    });
    flushBuffer();
  };

  collectBlocks(root);

  // Deduplicate identical consecutive paragraphs
  const uniqueParagraphs: InlineRun[][] = [];
  for (const p of paragraphs) {
    const txt = p.map((r) => r.text).join('').trim();
    const prevTxt = uniqueParagraphs[uniqueParagraphs.length - 1]
      ?.map((r) => r.text)
      .join('')
      .trim();
    if (txt && txt !== prevTxt) {
      uniqueParagraphs.push(p);
    }
  }

  return {
    id: entry.id,
    kind: entry.kind,
    title: entry.title.trim(),
    published: entry.published,
    publishedFormatted,
    url: entry.url,
    slug,
    paragraphs: uniqueParagraphs,
    images: Array.from(imageSet),
    youtubeEmbeds: Array.from(youtubeSet),
    bloggerVideoEmbeds: bloggerVideosMap[fileName] ?? [],
    makecodeIds: Array.from(makecodeSet),
    links,
  };
}
