import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BLOG_ORIGIN = 'https://roboticsclub169.blogspot.com';
const VALID_SLUG_RE = /^(?:p|20\d{2}\/\d{2})\/[a-zA-Z0-9._-]+\.html$/;
const VALID_SECTIONS = new Set(['home', 'meetings', 'resources', 'projects']);
const VIDEO_EMBED_RE =
  /https:\/\/(?:www|draft)\.blogger\.com\/video\.g\?token=[A-Za-z0-9_-]+/g;

const DEFAULT_TITLE = '169-ე სკოლის რობოტიკის კლუბი | STEAM განათლება';
const DEFAULT_DESC =
  '169-ე საჯარო სკოლის რობოტიკის კლუბის ვებგვერდი — ჩვენი შეხვედრები, მოსწავლეთა პროექტები და სასწავლო რესურსები.';
const DEFAULT_IMAGE =
  'https://blogger.googleusercontent.com/img/a/AVvXsEgPBvMPRBU4EcFDD8alDshkMkVeXO2-KADMuCgzmewpZNSh_iootYNw8H0ERYY5U7pkvjk67LJxAyDBPLB3xF9ZusW3dqAA-n07dWpdqtEZzrB5OeKl8h2RWjt7NQBZq9vgRLbyUNaVJE5zRbFomtstcLDPIkvMwKwgMLEJliCCYcvF2Jcp7m8b7eSkJ3rd=s800';

interface SnapshotEntry {
  title?: string;
  url?: string;
  rawHtml?: string;
}

interface SnapshotData {
  posts?: SnapshotEntry[];
  pages?: SnapshotEntry[];
}

let cachedSnapshot: { mtimeMs: number; entries: SnapshotEntry[] } | null = null;

function getSnapshotEntries(): SnapshotEntry[] {
  const snapshotPath = path.resolve(__dirname, 'src/data/blogSnapshot.json');
  try {
    const stat = fs.statSync(snapshotPath);
    if (cachedSnapshot && cachedSnapshot.mtimeMs === stat.mtimeMs) {
      return cachedSnapshot.entries;
    }
    const parsed = JSON.parse(fs.readFileSync(snapshotPath, 'utf8')) as SnapshotData;
    const entries = [...(parsed.posts ?? []), ...(parsed.pages ?? [])];
    cachedSnapshot = { mtimeMs: stat.mtimeMs, entries };
    return entries;
  } catch {
    return [];
  }
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function decodeBasicEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function extractSlug(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).pathname.replace(/^\/+|\/+$/g, '');
  } catch {
    return '';
  }
}

function upgradeBloggerImg(url: string): string {
  return url.replace(/\/(s\d+|w\d+-h\d+|w\d+|h\d+)(\/[^/]+)$/, '/s1200$2');
}

function buildEntryMeta(entry: SnapshotEntry) {
  const cleanTitle = (entry.title ?? '').replace(/\s+/g, ' ').trim();
  const title = cleanTitle
    ? `${cleanTitle} | 169-ე სკოლის რობოტიკის კლუბი`
    : DEFAULT_TITLE;

  const rawHtml = entry.rawHtml ?? '';
  const withoutBlocks = rawHtml
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  const plainText = decodeBasicEntities(withoutBlocks).replace(/\s+/g, ' ').trim();
  const description =
    plainText.length > 180
      ? `${plainText.slice(0, 177).trim()}...`
      : plainText || DEFAULT_DESC;

  let image = DEFAULT_IMAGE;
  const imgMatch = rawHtml.match(/<img[^>]+src="([^"]+)"/i);
  if (imgMatch && /^https?:\/\//i.test(imgMatch[1])) {
    image = upgradeBloggerImg(imgMatch[1]);
  } else {
    const ytMatch = rawHtml.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]+)/i);
    if (ytMatch) {
      image = `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg`;
    }
  }

  return { title, description, image };
}

function buildOgUrl(req: express.Request, rawSection: string, rawSlug: string): string {
  const protoHeader = req.get('x-forwarded-proto');
  const proto = protoHeader === 'https' || protoHeader === 'http' ? protoHeader : req.protocol;
  const rawHost = req.get('x-forwarded-host') || req.get('host') || '';
  const host = rawHost.split(',')[0].trim();
  if (!host || !/^[a-zA-Z0-9.-]+(?::\d+)?$/.test(host)) {
    return '';
  }
  const queryParts: string[] = [];
  if (rawSection) queryParts.push(`section=${encodeURIComponent(rawSection)}`);
  if (rawSlug) queryParts.push(`slug=${encodeURIComponent(rawSlug)}`);
  return queryParts.length > 0
    ? `${proto}://${host}/?${queryParts.join('&')}`
    : `${proto}://${host}/`;
}

function injectOpenGraph(html: string, req: express.Request): string {
  const rawSlug = typeof req.query.slug === 'string' ? req.query.slug.trim() : '';
  const validSlug = VALID_SLUG_RE.test(rawSlug) ? rawSlug : '';
  const rawSection =
    typeof req.query.section === 'string' && VALID_SECTIONS.has(req.query.section)
      ? req.query.section
      : '';

  const ogUrl = buildOgUrl(req, rawSection, validSlug);
  const safeUrl = escapeAttr(ogUrl);

  const entry = validSlug
    ? getSnapshotEntries().find((e) => extractSlug(e.url) === validSlug)
    : undefined;

  if (!entry) {
    if (!safeUrl) return html;
    return html.replace(
      /<meta\s+property="og:type"\s+content="website"\s*\/?>/i,
      `<meta property="og:type" content="website" />\n    <meta property="og:url" content="${safeUrl}" />`
    );
  }

  const meta = buildEntryMeta(entry);
  const safeTitle = escapeAttr(meta.title);
  const safeDesc = escapeAttr(meta.description);
  const safeImg = escapeAttr(meta.image);

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta property="og:image" content="${safeImg}" />`
    )
    .replace(
      /<meta\s+property="og:image:alt"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta property="og:image:alt" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta name="twitter:image" content="${safeImg}" />`
    );

  if (safeUrl) {
    out = out.replace(
      /<meta\s+property="og:type"\s+content="website"\s*\/?>/i,
      `<meta property="og:type" content="article" />\n    <meta property="og:url" content="${safeUrl}" />`
    );
  }

  return out;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Fetches signed Blogger native video embed URLs (video.g?token=...) for verified club blog pages
  app.get('/api/blogger-videos', async (req, res) => {
    const rawSlugs = typeof req.query.slugs === 'string' ? req.query.slugs : '';
    const slugs = rawSlugs
      .split(',')
      .map((s) => s.trim().replace(/^\/+/, ''))
      .filter((s) => VALID_SLUG_RE.test(s))
      .slice(0, 25);

    if (slugs.length === 0) {
      res.json({ bloggerVideos: {} });
      return;
    }

    const bloggerVideos: Record<string, string[]> = {};

    await Promise.all(
      slugs.map(async (slug) => {
        const targetUrl = `${BLOG_ORIGIN}/${slug}`;
        try {
          const response = await fetch(targetUrl, {
            signal: AbortSignal.timeout(8000),
            headers: {
              Accept: 'text/html',
            },
          });
          if (!response.ok) return;
          const html = await response.text();
          const matches = html.match(VIDEO_EMBED_RE);
          const fileName = slug.split('/').pop();
          if (matches && matches.length > 0 && fileName) {
            bloggerVideos[fileName] = Array.from(new Set(matches));
          }
        } catch {
          // Skip transient per-page fetch failures
        }
      })
    );

    res.json({ bloggerVideos });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.get('/', async (req, res, next) => {
      try {
        const rawTemplate = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const withOg = injectOpenGraph(transformed, req);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(withOg);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        const rawHtml = fs.readFileSync(indexFile, 'utf8');
        const withOg = injectOpenGraph(rawHtml, req);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(withOg);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
