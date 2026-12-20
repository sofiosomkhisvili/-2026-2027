import { BlogSnapshot, RawBlogEntry } from '../types';
import rawSnapshot from '../data/blogSnapshot.json';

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

function loadJsonp(url: string): Promise<BloggerJsonpFeed> {
  return new Promise((resolve, reject) => {
    const cb = `rb169Sync_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const script = document.createElement('script');
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('ბლოგთან კავშირის დრო ამოიწურა'));
    }, 10000);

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

export function getInitialSnapshot(): BlogSnapshot {
  return rawSnapshot as BlogSnapshot;
}

export async function syncLiveWithBlogspot(
  currentSnapshot: BlogSnapshot
): Promise<BlogSnapshot> {
  const base = 'https://roboticsclub169.blogspot.com';
  const [postsFeed, pagesFeed] = await Promise.all([
    loadJsonp(`${base}/feeds/posts/default?max-results=50`),
    loadJsonp(`${base}/feeds/pages/default?max-results=100`),
  ]);

  const posts = normalizeEntries(postsFeed, 'post');
  const pages = normalizeEntries(pagesFeed, 'page');

  const resolvedPosts = posts.length > 0 ? posts : currentSnapshot.posts;
  const resolvedPages = pages.length > 0 ? pages : currentSnapshot.pages;

  let mergedBloggerVideos = { ...currentSnapshot.bloggerVideos };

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

  return {
    syncedAt: new Date().toISOString(),
    blogTitle: postsFeed.feed?.title?.$t || currentSnapshot.blogTitle,
    posts: resolvedPosts,
    pages: resolvedPages,
    bloggerVideos: mergedBloggerVideos,
  };
}
