import {
  InlineRun,
  ParsedBlogEntry,
  ParsedFlowBlock,
  ParsedImageItem,
  ParsedLink,
  RawBlogEntry,
} from '../types';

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
    const nextHref = tag === 'a' ? (el.getAttribute('href')?.trim() ?? href) : href;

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
      imageItems: [],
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

  // 1. Images + optional caption (.tr-caption / figcaption) + optional project href
  const imageSet = new Set<string>();
  const imageItems: ParsedImageItem[] = [];
  const imageKeySet = new Set<string>();

  root.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') ?? '';
    const parentAnchor = img.closest('a');
    const anchorHref = parentAnchor?.getAttribute('href') ?? '';
    const isBloggerImgLink = anchorHref.includes('blogger.googleusercontent.com');
    const bestUrl = isBloggerImgLink ? anchorHref : src;
    if (!bestUrl) return;

    const upgradedUrl = upgradeBloggerImageUrl(bestUrl);
    const projectHref = anchorHref && !isBloggerImgLink ? anchorHref : undefined;

    const captionContainer = img.closest('table.tr-caption-container');
    const captionEl =
      captionContainer?.querySelector('.tr-caption') ??
      img.closest('figure')?.querySelector('figcaption');
    const captionText = captionEl?.textContent
      ?.replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const caption = captionText || undefined;

    imageSet.add(upgradedUrl);
    const itemKey = `${upgradedUrl}|${projectHref ?? ''}|${caption ?? ''}`;
    if (!imageKeySet.has(itemKey)) {
      imageKeySet.add(itemKey);
      imageItems.push({
        src: upgradedUrl,
        caption,
        href: projectHref,
      });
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

  // 4. Paragraphs & exact document-order flowBlocks
  const bloggerVideoEmbeds = bloggerVideosMap[fileName] ?? [];
  const paragraphs: Array<{ runs: InlineRun[]; listKind?: 'ul' | 'ol' }> = [];
  const flowBlocks: ParsedFlowBlock[] = [];
  let bvCursor = 0;
  let lastParagraphText = '';
  const seenFlowImages = new Set<number>();
  const seenFlowYt = new Set<string>();
  const seenFlowMc = new Set<string>();

  const blockTags = new Set([
    'p',
    'div',
    'ul',
    'ol',
    'li',
    'blockquote',
    'h1',
    'h2',
    'h3',
    'h4',
    'table',
    'figure',
  ]);

  const shouldSkipElement = (el: Element): boolean => {
    if (el.classList.contains('tr-caption-container') && el.querySelector('img')) {
      return true;
    }
    if (
      el.classList.contains('tr-caption') &&
      el.closest('table.tr-caption-container')?.querySelector('img')
    ) {
      return true;
    }
    if (el.tagName.toLowerCase() === 'figcaption' && el.closest('figure')?.querySelector('img')) {
      return true;
    }
    return false;
  };

  const emitEmbeddedMedia = (container: Element) => {
    container.querySelectorAll('iframe, object, img').forEach((node) => {
      const tag = node.tagName.toLowerCase();
      if (tag === 'img') {
        const src = node.getAttribute('src') ?? '';
        const anchorHref = node.closest('a')?.getAttribute('href') ?? '';
        const isBloggerImgLink = anchorHref.includes('blogger.googleusercontent.com');
        const bestUrl = isBloggerImgLink ? anchorHref : src;
        if (!bestUrl) return;
        const upgraded = upgradeBloggerImageUrl(bestUrl);
        const idx = imageItems.findIndex((item) => item.src === upgraded);
        if (idx !== -1 && !seenFlowImages.has(idx)) {
          seenFlowImages.add(idx);
          flowBlocks.push({ type: 'image', index: idx });
        }
      } else if (tag === 'iframe') {
        const src = node.getAttribute('src') ?? '';
        if (src.includes('youtube.com/embed/') && !seenFlowYt.has(src)) {
          seenFlowYt.add(src);
          flowBlocks.push({ type: 'youtube', src });
        } else if (src.includes('arcade.makecode.com')) {
          const m = src.match(/(?:id=|#pub:)([_a-zA-Z0-9-]+)/);
          if (m && !seenFlowMc.has(m[1])) {
            seenFlowMc.add(m[1]);
            flowBlocks.push({ type: 'makecode', id: m[1] });
          }
        }
      } else if (tag === 'object' && node.classList.contains('BLOG_video_class')) {
        const videoSrc = bloggerVideoEmbeds[bvCursor];
        bvCursor += 1;
        if (videoSrc) {
          flowBlocks.push({ type: 'bloggerVideo', src: videoSrc });
        }
      }
    });
  };

  const pushParagraph = (runs: InlineRun[], listKind?: 'ul' | 'ol') => {
    const joined = runs.map((r) => r.text).join('').trim();
    if (!joined || /^-+$/.test(joined)) return;
    paragraphs.push({ runs, listKind });

    if (
      makecodeSet.size > 0 &&
      (/^(\d+\s*[.,:)\-]*)$/.test(joined) || joined.toLowerCase() === 'x')
    ) {
      return;
    }
    if (joined !== lastParagraphText) {
      lastParagraphText = joined;
      flowBlocks.push({ type: 'paragraph', runs, listKind });
    }
  };

  const collectBlocks = (parent: Element, activeListKind?: 'ul' | 'ol') => {
    if (shouldSkipElement(parent)) {
      emitEmbeddedMedia(parent);
      return;
    }

    const parentTag = parent.tagName.toLowerCase();
    const listKindForChildren =
      parentTag === 'ul'
        ? 'ul'
        : parentTag === 'ol'
          ? 'ol'
          : parentTag === 'li'
            ? activeListKind
            : undefined;

    const children = Array.from(parent.children);
    const hasBlockChildren = children.some((c) =>
      blockTags.has(c.tagName.toLowerCase())
    );

    if (!hasBlockChildren) {
      emitEmbeddedMedia(parent);
      pushParagraph(extractInlineRuns(parent), activeListKind);
      return;
    }

    // Collect loose inline nodes between block children or recurse into blocks
    let inlineBuffer: Node[] = [];
    const flushBuffer = () => {
      if (inlineBuffer.length === 0) return;
      const temp = doc.createElement('div');
      inlineBuffer.forEach((n) => temp.appendChild(n.cloneNode(true)));
      emitEmbeddedMedia(temp);
      pushParagraph(extractInlineRuns(temp), activeListKind);
      inlineBuffer = [];
    };

    Array.from(parent.childNodes).forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        if (shouldSkipElement(el)) {
          flushBuffer();
          emitEmbeddedMedia(el);
          return;
        }
        if (blockTags.has(el.tagName.toLowerCase())) {
          flushBuffer();
          collectBlocks(el, listKindForChildren);
          return;
        }
      }
      inlineBuffer.push(node);
    });
    flushBuffer();
  };

  collectBlocks(root);

  // Ensure any remaining blogger videos not matched by <object> tags still appear
  while (bvCursor < bloggerVideoEmbeds.length) {
    flowBlocks.push({ type: 'bloggerVideo', src: bloggerVideoEmbeds[bvCursor] });
    bvCursor += 1;
  }

  // Deduplicate identical consecutive paragraphs and strip orphan embed labels
  // (e.g. "1.", "2,", "x" that originally sat right above extracted MakeCode iframes)
  const uniqueParagraphs: InlineRun[][] = [];
  const uniqueListKinds: Array<'ul' | 'ol' | null> = [];
  for (const p of paragraphs) {
    const txt = p.runs.map((r) => r.text).join('').trim();
    if (!txt) continue;
    if (
      makecodeSet.size > 0 &&
      (/^(\d+\s*[.,:)\-]*)$/.test(txt) || txt.toLowerCase() === 'x')
    ) {
      continue;
    }
    const prevTxt = uniqueParagraphs[uniqueParagraphs.length - 1]
      ?.map((r) => r.text)
      .join('')
      .trim();
    if (txt !== prevTxt) {
      uniqueParagraphs.push(p.runs);
      uniqueListKinds.push(p.listKind ?? null);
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
    paragraphListKinds: uniqueListKinds,
    images: Array.from(imageSet),
    imageItems,
    youtubeEmbeds: Array.from(youtubeSet),
    bloggerVideoEmbeds,
    makecodeIds: Array.from(makecodeSet),
    links,
    flowBlocks,
  };
}
