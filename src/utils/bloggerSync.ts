import { BlogSnapshot, RawBlogEntry } from '../types';
import rawSnapshot from '../data/blogSnapshot.json';

const SNAPSHOT_CACHE_KEY = 'rb169_blog_snapshot_v1';

interface BloggerJsonpFeed {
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

function isValidSnapshot(value: unknown): value is BlogSnapshot {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<BlogSnapshot>;
  return (
    typeof candidate.syncedAt === 'string' &&
    Array.isArray(candidate.posts) &&
    Array.isArray(candidate.pages) &&
    candidate.posts.length > 0 &&
    candidate.pages.length > 0
  );
}

function saveCachedSnapshot(snapshot: BlogSnapshot): void {
  try {
    window.localStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function getInitialSnapshot(): BlogSnapshot {
  const bundled = rawSnapshot as BlogSnapshot;
  try {
    const stored = window.localStorage.getItem(SNAPSHOT_CACHE_KEY);
    if (!stored) return bundled;
    const parsed: unknown = JSON.parse(stored);
    if (isValidSnapshot(parsed)) {
      const storedTime = Date.parse(parsed.syncedAt);
      const bundledTime = Date.parse(bundled.syncedAt);
      if (Number.isFinite(storedTime) && storedTime > (Number.isFinite(bundledTime) ? bundledTime : 0)) {
        return {
          ...bundled,
          ...parsed,
          bloggerVideos: {
            ...(bundled.bloggerVideos ?? {}),
            ...(parsed.bloggerVideos ?? {}),
          },
          navTabs:
            Array.isArray(parsed.navTabs) && parsed.navTabs.length > 0
              ? parsed.navTabs
              : bundled.navTabs,
        };
      }
    }
  } catch {
    // Ignore corrupt local cache
  }
  return bundled;
}

export function haveSnapshotsChanged(a: BlogSnapshot, b: BlogSnapshot): boolean {
  if (a.blogTitle !== b.blogTitle) return true;
  if (a.posts.length !== b.posts.length || a.pages.length !== b.pages.length) return true;

  const entriesChanged = (left: RawBlogEntry[], right: RawBlogEntry[]) => {
    for (let i = 0; i < left.length; i += 1) {
      if (
        left[i].id !== right[i].id ||
        left[i].updated !== right[i].updated ||
        left[i].title !== right[i].title ||
        left[i].rawHtml.length !== right[i].rawHtml.length
      ) {
        return true;
      }
    }
    return false;
  };

  if (entriesChanged(a.posts, b.posts) || entriesChanged(a.pages, b.pages)) {
    return true;
  }

  const aKeys = Object.keys(a.bloggerVideos ?? {});
  const bKeys = Object.keys(b.bloggerVideos ?? {});
  if (aKeys.length !== bKeys.length) return true;
  for (const key of bKeys) {
    const av = a.bloggerVideos?.[key] ?? [];
    const bv = b.bloggerVideos?.[key] ?? [];
    if (av.length !== bv.length) return true;
    for (let i = 0; i < bv.length; i += 1) {
      if (av[i] !== bv[i]) return true;
    }
  }

  const aTabs = a.navTabs ?? [];
  const bTabs = b.navTabs ?? [];
  if (aTabs.length !== bTabs.length) return true;
  for (let i = 0; i < bTabs.length; i += 1) {
    if (
      aTabs[i]?.slug !== bTabs[i]?.slug ||
      aTabs[i]?.label !== bTabs[i]?.label ||
      aTabs[i]?.url !== bTabs[i]?.url
    ) {
      return true;
    }
  }

  return false;
}

function loadJsonp(url: string): Promise<BloggerJsonpFeed> {
  return new Promise((resolve, reject) => {
    const cb = `rb169Sync_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const script = document.createElement('script');
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('ბლოგთან კავშირის დრო ამოიწურა'));
    }, 15000);

    const cleanup = () => {
      window.clearTimeout(timer);
      delete (window as unknown as Record<string, unknown>)[cb];
      if (script.parentNode) script.parentNode.removeChild(script);
    };

    (window as unknown as Record<string, unknown>)[cb] = (data: BloggerJsonpFeed) => {
      cleanup();
      resolve(data);
    };

    script.src = `${url}${url.includes('?') ? '&' : '?'}alt=json-in-script&callback=${cb}`;
    script.onerror = () => {
      cleanup();
      reject(new Error('ბლოგიდან მონაცემების ჩატვირთვა ვერ მოხერხდა'));
    };
    document.body.appendChild(script);
  });
}

function normalizeEntries(feed: BloggerJsonpFeed, kind: 'post' | 'page'): RawBlogEntry[] {
  return (feed.feed?.entry ?? []).map((e) => ({
    id: e.id?.$t ?? `${kind}-${Math.random()}`,
    kind,
    title: e.title?.$t ?? '',
    published: e.published?.$t ?? '',
    updated: e.updated?.$t ?? '',
    url: e.link?.find((l) => l.rel === 'alternate')?.href ?? '',
    rawHtml: e.content?.$t ?? '',
  }));
}

function mergeWithCurrent(current: BlogSnapshot, incoming: BlogSnapshot): BlogSnapshot {
  const merged: BlogSnapshot = {
    syncedAt: incoming.syncedAt || new Date().toISOString(),
    blogTitle: incoming.blogTitle || current.blogTitle,
    posts: incoming.posts.length > 0 ? incoming.posts : current.posts,
    pages: incoming.pages.length > 0 ? incoming.pages : current.pages,
    bloggerVideos: {
      ...(current.bloggerVideos ?? {}),
      ...(incoming.bloggerVideos ?? {}),
    },
    navTabs:
      Array.isArray(incoming.navTabs) && incoming.navTabs.length > 0
        ? incoming.navTabs
        : current.navTabs,
  };
  saveCachedSnapshot(merged);
  return merged;
}

async function syncViaServer(
  currentSnapshot: BlogSnapshot,
  fresh?: boolean
): Promise<BlogSnapshot> {
  const query = fresh ? '?fresh=1' : '';
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 16000);
  try {
    const resp = await fetch(`/api/blogger-sync${query}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: fresh ? 'no-store' : 'default',
    });
    if (!resp.ok) {
      throw new Error(`Sync API status ${resp.status}`);
    }
    const data: unknown = await resp.json();
    if (!isValidSnapshot(data)) {
      throw new Error('Invalid sync API payload');
    }
    return mergeWithCurrent(currentSnapshot, data);
  } finally {
    window.clearTimeout(timeout);
  }
}

async function syncViaJsonpFallback(currentSnapshot: BlogSnapshot): Promise<BlogSnapshot> {
  const base = 'https://roboticsclub169.blogspot.com';
  const [postsFeed, pagesFeed] = await Promise.all([
    loadJsonp(`${base}/feeds/posts/default?max-results=50`),
    loadJsonp(`${base}/feeds/pages/default?max-results=100`),
  ]);

  const posts = normalizeEntries(postsFeed, 'post');
  const pages = normalizeEntries(pagesFeed, 'page');
  const resolvedPosts = posts.length > 0 ? posts : currentSnapshot.posts;
  const resolvedPages = pages.length > 0 ? pages : currentSnapshot.pages;

  let mergedBloggerVideos = { ...(currentSnapshot.bloggerVideos ?? {}) };

  try {
    const videoSlugs = [...resolvedPosts, ...resolvedPages]
      .filter(
        (entry) =>
          entry.url &&
          (entry.rawHtml.includes('BLOG_video_class') ||
            entry.rawHtml.includes('video.g'))
      )
      .map((entry) => {
        try {
          return new URL(entry.url).pathname.replace(/^\/+/, '');
        } catch {
          return '';
        }
      })
      .filter(Boolean);

    if (videoSlugs.length > 0) {
      const resp = await fetch(
        `/api/blogger-videos?slugs=${encodeURIComponent(videoSlugs.join(','))}`
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          bloggerVideos?: Record<string, string[]>;
        };
        if (data.bloggerVideos) {
          mergedBloggerVideos = {
            ...mergedBloggerVideos,
            ...data.bloggerVideos,
          };
        }
      }
    }
  } catch {
    // Keep existing bloggerVideos map if server route is unreachable
  }

  return mergeWithCurrent(currentSnapshot, {
    syncedAt: new Date().toISOString(),
    blogTitle: postsFeed.feed?.title?.$t || currentSnapshot.blogTitle,
    posts: resolvedPosts,
    pages: resolvedPages,
    bloggerVideos: mergedBloggerVideos,
  });
}

export async function syncLiveWithBlogspot(
  currentSnapshot: BlogSnapshot,
  options?: { fresh?: boolean }
): Promise<BlogSnapshot> {
  try {
    return await syncViaServer(currentSnapshot, options?.fresh);
  } catch {
    return syncViaJsonpFallback(currentSnapshot);
  }
}
