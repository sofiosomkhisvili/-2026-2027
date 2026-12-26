import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BLOG_ORIGIN = 'https://roboticsclub169.blogspot.com';
const VALID_SLUG_RE = /^(?:p|20\d{2}\/\d{2})\/[a-zA-Z0-9._-]+\.html$/;
const VALID_SECTIONS = new Set(['home', 'meetings', 'resources', 'projects', 'page']);
const VIDEO_EMBED_RE =
  /https:\/\/(?:www|draft)\.blogger\.com\/video\.g\?token=[A-Za-z0-9_-]+/g;

const SYNC_CACHE_TTL_MS = 60 * 1000;
const FRESH_COOLDOWN_MS = 10 * 1000;
const VIDEO_CACHE_TTL_MS = 10 * 60 * 1000;

const DEFAULT_TITLE = '169-ე სკოლის რობოტიკის კლუბი | STEAM განათლება';
const DEFAULT_DESC =
  '169-ე საჯარო სკოლის რობოტიკის კლუბის ვებგვერდი — ჩვენი შეხვედრები, მოსწავლეთა პროექტები და სასწავლო რესურსები.';
const DEFAULT_IMAGE =
  'https://blogger.googleusercontent.com/img/a/AVvXsEgPBvMPRBU4EcFDD8alDshkMkVeXO2-KADMuCgzmewpZNSh_iootYNw8H0ERYY5U7pkvjk67LJxAyDBPLB3xF9ZusW3dqAA-n07dWpdqtEZzrB5OeKl8h2RWjt7NQBZq9vgRLbyUNaVJE5zRbFomtstcLDPIkvMwKwgMLEJliCCYcvF2Jcp7m8b7eSkJ3rd=s800';

interface RawBlogEntry {
  id: string;
  kind: 'post' | 'page';
  title: string;
  published: string;
  updated: string;
  url: string;
  rawHtml: string;
}

interface NavTab {
  label: string;
  url: string;
  slug: string;
}

interface BlogSnapshotData {
  syncedAt: string;
  blogTitle: string;
  posts: RawBlogEntry[];
  pages: RawBlogEntry[];
  bloggerVideos: Record<string, string[]>;
  navTabs: NavTab[];
}

interface BloggerFeedJson {
  feed?: {
    title?: { $t?: string };
    entry?: Array<{
      id?: { $t?: string };
      title?: { $t?: string };
      published?: { $t?: string };
      updated?: { $t?: string };
      content?: { $t?: string };
      link?: Array<{ rel?: string; href?: string }>;
    }>;
  };
}

let cachedDiskSnapshot: { mtimeMs: number; data: BlogSnapshotData } | null = null;
let cachedLiveSnapshot: { fetchedAt: number; data: BlogSnapshotData } | null = null;
let inFlightSync: Promise<BlogSnapshotData> | null = null;
const videoCache = new Map<string, { fetchedAt: number; urls: string[] }>();

function getDiskSnapshot(): BlogSnapshotData {
  const snapshotPath = path.resolve(__dirname, 'src/data/blogSnapshot.json');
  try {
    const stat = fs.statSync(snapshotPath);
    if (cachedDiskSnapshot && cachedDiskSnapshot.mtimeMs === stat.mtimeMs) {
      return cachedDiskSnapshot.data;
    }
    const parsed = JSON.parse(fs.readFileSync(snapshotPath, 'utf8')) as Partial<BlogSnapshotData>;
    const data: BlogSnapshotData = {
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : new Date(0).toISOString(),
      blogTitle: typeof parsed.blogTitle === 'string' ? parsed.blogTitle : 'რობოტიკის კლუბი',
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      pages: Array.isArray(parsed.pages) ? parsed.pages : [],
      bloggerVideos:
        parsed.bloggerVideos && typeof parsed.bloggerVideos === 'object'
          ? parsed.bloggerVideos
          : {},
      navTabs: Array.isArray(parsed.navTabs) ? parsed.navTabs : [],
    };
    cachedDiskSnapshot = { mtimeMs: stat.mtimeMs, data };
    return data;
  } catch {
    return {
      syncedAt: new Date(0).toISOString(),
      blogTitle: 'რობოტიკის კლუბი',
      posts: [],
      pages: [],
      bloggerVideos: {},
      navTabs: [],
    };
  }
}

function getBestSnapshotEntries(): RawBlogEntry[] {
  const snap = cachedLiveSnapshot?.data ?? getDiskSnapshot();
  return [...snap.posts, ...snap.pages];
}

function sanitizeBlogUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (parsed.hostname !== 'roboticsclub169.blogspot.com') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function extractSlug(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).pathname.replace(/^\/+|\/+$/g, '');
  } catch {
    return '';
  }
}

function normalizeFeedEntries(feed: BloggerFeedJson, kind: 'post' | 'page'): RawBlogEntry[] {
  const list = Array.isArray(feed.feed?.entry) ? feed.feed.entry : [];
  return list.map((e, idx) => {
    const altHref = Array.isArray(e.link)
      ? e.link.find((l) => l.rel === 'alternate')?.href
      : '';
    return {
      id: typeof e.id?.$t === 'string' && e.id.$t ? e.id.$t : `${kind}-${idx}`,
      kind,
      title: typeof e.title?.$t === 'string' ? e.title.$t : '',
      published: typeof e.published?.$t === 'string' ? e.published.$t : '',
      updated: typeof e.updated?.$t === 'string' ? e.updated.$t : '',
      url: sanitizeBlogUrl(altHref),
      rawHtml: typeof e.content?.$t === 'string' ? e.content.$t : '',
    };
  });
}

async function fetchWithRetry(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 15000,
  retries = 1
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers,
      });
      if (response.ok) return response;
      lastErr = new Error(`Upstream status ${response.status}`);
      if (response.status < 500 && response.status !== 429) {
        throw lastErr;
      }
    } catch (err) {
      lastErr = err;
    }
    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Upstream fetch failed');
}

async function fetchBloggerVideosForSlugs(
  rawSlugs: string[]
): Promise<Record<string, string[]>> {
  const validSlugs = Array.from(
    new Set(
      rawSlugs
        .map((s) => s.trim().replace(/^\/+/, ''))
        .filter((s) => VALID_SLUG_RE.test(s))
    )
  ).slice(0, 25);

  const now = Date.now();
  const result: Record<string, string[]> = {};
  const toFetch: string[] = [];

  for (const slug of validSlugs) {
    const fileName = slug.split('/').pop();
    if (!fileName) continue;
    const cached = videoCache.get(slug);
    if (cached && now - cached.fetchedAt < VIDEO_CACHE_TTL_MS) {
      if (cached.urls.length > 0) {
        result[fileName] = cached.urls;
      }
    } else {
      toFetch.push(slug);
    }
  }

  await Promise.all(
    toFetch.map(async (slug) => {
      const targetUrl = `${BLOG_ORIGIN}/${slug}`;
      try {
        const response = await fetchWithRetry(targetUrl, { Accept: 'text/html' }, 8000, 0);
        const html = await response.text();
        const matches = html.match(VIDEO_EMBED_RE);
        const urls = matches ? Array.from(new Set(matches)) : [];
        videoCache.set(slug, { fetchedAt: Date.now(), urls });
        const fileName = slug.split('/').pop();
        if (urls.length > 0 && fileName) {
          result[fileName] = urls;
        }
      } catch {
        // Keep previous cached entry if available
        const fileName = slug.split('/').pop();
        const cached = videoCache.get(slug);
        if (cached && cached.urls.length > 0 && fileName) {
          result[fileName] = cached.urls;
        }
      }
    })
  );

  return result;
}

async function syncBloggerSnapshot(forceFresh = false): Promise<{
  data: BlogSnapshotData;
  source: 'live' | 'cache' | 'snapshot';
}> {
  const now = Date.now();
  const ttl = forceFresh ? FRESH_COOLDOWN_MS : SYNC_CACHE_TTL_MS;

  if (cachedLiveSnapshot && now - cachedLiveSnapshot.fetchedAt < ttl) {
    return { data: cachedLiveSnapshot.data, source: 'cache' };
  }

  if (inFlightSync) {
    const data = await inFlightSync;
    return { data, source: 'live' };
  }

  inFlightSync = (async () => {
    const baseline = cachedLiveSnapshot?.data ?? getDiskSnapshot();
    const [postsResp, pagesResp, homeResp] = await Promise.all([
      fetchWithRetry(
        `${BLOG_ORIGIN}/feeds/posts/default?max-results=50&alt=json`,
        { Accept: 'application/json' },
        15000,
        1
      ),
      fetchWithRetry(
        `${BLOG_ORIGIN}/feeds/pages/default?max-results=100&alt=json`,
        { Accept: 'application/json' },
        15000,
        1
      ),
      fetchWithRetry(
        `${BLOG_ORIGIN}/`,
        { Accept: 'text/html' },
        10000,
        0
      ).catch(() => null),
    ]);

    const postsJson = (await postsResp.json()) as BloggerFeedJson;
    const pagesJson = (await pagesResp.json()) as BloggerFeedJson;
    const homeHtml = homeResp ? await homeResp.text().catch(() => '') : '';
    const parsedNavTabs = homeHtml ? parseBloggerNavTabs(homeHtml) : [];

    const posts = normalizeFeedEntries(postsJson, 'post');
    const pages = normalizeFeedEntries(pagesJson, 'page');

    const resolvedPosts = posts.length > 0 ? posts : baseline.posts;
    const resolvedPages = pages.length > 0 ? pages : baseline.pages;
    const resolvedNavTabs =
      parsedNavTabs.length > 0 ? parsedNavTabs : baseline.navTabs;

    const videoSlugs = [...resolvedPosts, ...resolvedPages]
      .filter(
        (entry) =>
          entry.url &&
          (entry.rawHtml.includes('BLOG_video_class') ||
            entry.rawHtml.includes('video.g'))
      )
      .map((entry) => extractSlug(entry.url))
      .filter((s) => VALID_SLUG_RE.test(s));

    const freshVideos =
      videoSlugs.length > 0 ? await fetchBloggerVideosForSlugs(videoSlugs) : {};

    const snapshot: BlogSnapshotData = {
      syncedAt: new Date().toISOString(),
      blogTitle: postsJson.feed?.title?.$t || baseline.blogTitle,
      posts: resolvedPosts,
      pages: resolvedPages,
      bloggerVideos: {
        ...baseline.bloggerVideos,
        ...freshVideos,
      },
      navTabs: resolvedNavTabs,
    };

    cachedLiveSnapshot = { fetchedAt: Date.now(), data: snapshot };
    return snapshot;
  })();

  try {
    const data = await inFlightSync;
    return { data, source: 'live' };
  } catch {
    if (cachedLiveSnapshot) {
      return { data: cachedLiveSnapshot.data, source: 'cache' };
    }
    return { data: getDiskSnapshot(), source: 'snapshot' };
  } finally {
    inFlightSync = null;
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

function parseBloggerNavTabs(homeHtml: string): NavTab[] {
  const widgetMatch =
    homeHtml.match(/id=['"]PageList4['"][\s\S]{0,8000}?<\/div>\s*<\/div>/i) ||
    homeHtml.match(/id=['"]PageList\d+['"][\s\S]{0,8000}?<\/div>\s*<\/div>/i);
  if (!widgetMatch) return [];

  const tabs: NavTab[] = [];
  const seen = new Set<string>();
  const linkMatches = widgetMatch[0].matchAll(
    /<a[^>]+href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi
  );

  for (const m of linkMatches) {
    const safeUrl = sanitizeBlogUrl(decodeBasicEntities(m[1]));
    if (!safeUrl || seen.has(safeUrl)) continue;
    const rawLabel = m[2].replace(/<[^>]+>/g, ' ');
    const label = decodeBasicEntities(rawLabel).replace(/\s+/g, ' ').trim();
    if (!label) continue;
    seen.add(safeUrl);
    tabs.push({
      label,
      url: safeUrl,
      slug: extractSlug(safeUrl),
    });
  }

  return tabs;
}

function upgradeBloggerImg(url: string): string {
  return url.replace(/\/(s\d+|w\d+-h\d+|w\d+|h\d+)(\/[^/]+)$/, '/s1200$2');
}

function buildEntryMeta(entry: RawBlogEntry) {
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

async function injectOpenGraph(html: string, req: express.Request): Promise<string> {
  const rawSlug = typeof req.query.slug === 'string' ? req.query.slug.trim() : '';
  const validSlug = VALID_SLUG_RE.test(rawSlug) ? rawSlug : '';
  const rawSection =
    typeof req.query.section === 'string' && VALID_SECTIONS.has(req.query.section)
      ? req.query.section
      : '';

  const ogUrl = buildOgUrl(req, rawSection, validSlug);
  const safeUrl = escapeAttr(ogUrl);

  let entry = validSlug
    ? getBestSnapshotEntries().find((e) => extractSlug(e.url) === validSlug)
    : undefined;

  if (validSlug && !entry) {
    // Refresh once if a brand-new Blogger slug isn't in cache yet
    await syncBloggerSnapshot(false);
    entry = getBestSnapshotEntries().find((e) => extractSlug(e.url) === validSlug);
  } else if (!cachedLiveSnapshot || Date.now() - cachedLiveSnapshot.fetchedAt > SYNC_CACHE_TTL_MS) {
    // Keep cache warm silently without delaying page load
    void syncBloggerSnapshot(false);
  }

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

  // Reliable server-side Blogger feed sync (avoids browser ad blockers, CORS, and JSONP failures)
  app.get('/api/blogger-sync', async (req, res) => {
    const forceFresh = req.query.fresh === '1';
    const { data, source } = await syncBloggerSnapshot(forceFresh);
    res.set({
      'Cache-Control': forceFresh
        ? 'no-store'
        : 'public, max-age=30, stale-while-revalidate=120',
      'X-Sync-Source': source,
    });
    res.json(data);
  });

  // Fetches signed Blogger native video embed URLs (video.g?token=...) for verified club blog pages
  app.get('/api/blogger-videos', async (req, res) => {
    const rawSlugs = typeof req.query.slugs === 'string' ? req.query.slugs : '';
    const slugs = rawSlugs.split(',');
    const bloggerVideos = await fetchBloggerVideosForSlugs(slugs);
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
        const withOg = await injectOpenGraph(transformed, req);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(withOg);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        const rawHtml = fs.readFileSync(indexFile, 'utf8');
        const withOg = await injectOpenGraph(rawHtml, req);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(withOg);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
    // Warm the live Blogger cache shortly after startup
    void syncBloggerSnapshot(false);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
