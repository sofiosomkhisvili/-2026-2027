import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { BlogSnapshot, MainSection, NavTab, ParsedBlogEntry } from './types';
import {
  getInitialSnapshot,
  haveSnapshotsChanged,
  syncLiveWithBlogspot,
} from './utils/bloggerSync';
import { parseBlogEntry } from './utils/blogParser';
import { Navbar } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { SectionExplorer } from './components/SectionExplorer';
import { BlogEntryRenderer } from './components/BlogEntryRenderer';
import { Footer } from './components/Footer';
import { LittleRobots } from './components/LittleRobots';
import { FeedbackWidget } from './components/FeedbackWidget';

const RESOURCE_SLUGS = [
  'p/blog-page_833.html',
  'p/blog-page_31.html',
  'p/blog-page_430.html',
  'p/blog-page_27.html',
  'p/blog-page_09.html',
  'p/blog-page_29.html',
  'p/blog-page_676.html',
  'p/blog-page_868.html',
  'p/blog-page_30.html',
  'p/blog-page_187.html',
];

const PROJECTS_SLUG = 'p/blog-page_23.html';
const HOME_EXCLUDED_SLUGS = new Set([
  '2026/10/blog-post.html',
  '2026/11/blog-post_18.html',
]);

interface AppRoute {
  section: MainSection;
  slug: string;
}

function parseHashRoute(hashStr: string): AppRoute {
  const clean = hashStr.replace(/^#\/?/, '');
  if (!clean) return { section: 'home', slug: '' };

  const slashIdx = clean.indexOf('/');
  const sec = slashIdx === -1 ? clean : clean.slice(0, slashIdx);
  const rest = slashIdx === -1 ? '' : decodeURIComponent(clean.slice(slashIdx + 1));

  if (sec === 'meetings' || sec === 'resources' || sec === 'page') {
    return { section: sec, slug: rest };
  }
  if (sec === 'projects') {
    return { section: 'projects', slug: '' };
  }
  return { section: 'home', slug: '' };
}

function parseRouteFromLocation(): AppRoute {
  const params = new URLSearchParams(window.location.search);
  const qSection = params.get('section');
  const qSlug = params.get('slug') ?? '';

  if (qSection === 'meetings' || qSection === 'resources' || qSection === 'page') {
    return { section: qSection, slug: qSlug };
  }
  if (qSection === 'projects') {
    return { section: 'projects', slug: '' };
  }
  if (qSection === 'home') {
    return { section: 'home', slug: '' };
  }
  if (qSlug) {
    return { section: 'meetings', slug: qSlug };
  }

  return parseHashRoute(window.location.hash);
}

function buildRouteUrl(route: AppRoute): string {
  if (route.section === 'home') return './';
  const params = new URLSearchParams();
  params.set('section', route.section);
  if (
    route.slug &&
    (route.section === 'meetings' || route.section === 'resources' || route.section === 'page')
  ) {
    params.set('slug', route.slug);
  }
  return `./?${params.toString()}`;
}

export default function App() {
  const [snapshot, setSnapshot] = useState<BlogSnapshot>(() => getInitialSnapshot());
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromLocation());
  const historyIdxRef = useRef<number>(0);
  const snapshotRef = useRef<BlogSnapshot>(snapshot);
  const lastSyncAttemptRef = useRef<number>(0);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  // Initialize browser history state & listen for mobile/browser Back & Forward navigation
  useEffect(() => {
    const initialRoute = parseRouteFromLocation();
    const existingIdx =
      typeof window.history.state?.idx === 'number' ? window.history.state.idx : 0;
    historyIdxRef.current = existingIdx;

    window.history.replaceState(
      { ...initialRoute, idx: existingIdx },
      '',
      buildRouteUrl(initialRoute)
    );

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as (AppRoute & { idx?: number }) | null;
      const nextRoute =
        state && state.section
          ? { section: state.section, slug: state.slug ?? '' }
          : parseRouteFromLocation();

      historyIdxRef.current = typeof state?.idx === 'number' ? state.idx : 0;
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleHashChange = () => {
      if (!window.location.hash) return;
      const nextRoute = parseHashRoute(window.location.hash);
      setRoute(nextRoute);
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  const navigateTo = useCallback((next: AppRoute) => {
    setRoute((prev) => {
      if (prev.section === next.section && prev.slug === next.slug) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return prev;
      }
      const nextIdx = historyIdxRef.current + 1;
      historyIdxRef.current = nextIdx;
      window.history.pushState(
        { ...next, idx: nextIdx },
        '',
        buildRouteUrl(next)
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return next;
    });
  }, []);

  const handleBack = useCallback(() => {
    if (historyIdxRef.current > 0) {
      window.history.back();
    } else {
      navigateTo({ section: 'home', slug: '' });
    }
  }, [navigateTo]);

  // Auto-sync silently with Blogger via server proxy, with retries, tab-return & periodic refresh
  useEffect(() => {
    let active = true;
    let retryTimer: number | undefined;
    let retryCount = 0;
    const RETRY_DELAYS_MS = [4000, 12000];
    const MIN_REFRESH_GAP_MS = 60 * 1000;
    const PERIODIC_REFRESH_MS = 5 * 60 * 1000;

    const runSync = (options?: { force?: boolean; fresh?: boolean }) => {
      const now = Date.now();
      if (!options?.force && now - lastSyncAttemptRef.current < MIN_REFRESH_GAP_MS) {
        return;
      }
      lastSyncAttemptRef.current = now;

      syncLiveWithBlogspot(snapshotRef.current, { fresh: options?.fresh })
        .then((fresh) => {
          retryCount = 0;
          if (!active) return;
          setSnapshot((prev) => (haveSnapshotsChanged(prev, fresh) ? fresh : prev));
        })
        .catch(() => {
          if (!active || retryCount >= RETRY_DELAYS_MS.length) return;
          const delay = RETRY_DELAYS_MS[retryCount];
          retryCount += 1;
          retryTimer = window.setTimeout(() => runSync({ force: true }), delay);
        });
    };

    runSync({ force: true });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        runSync();
      }
    }, PERIODIC_REFRESH_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runSync();
      }
    };

    const handleOnline = () => {
      retryCount = 0;
      runSync({ force: true, fresh: true });
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const parsedAll = useMemo<ParsedBlogEntry[]>(() => {
    return [...snapshot.posts, ...snapshot.pages].map((raw) =>
      parseBlogEntry(raw, snapshot.bloggerVideos)
    );
  }, [snapshot]);

  const homePost = useMemo(() => {
    return (
      parsedAll.find((e) => e.slug.includes('2026/10/blog-post')) ??
      parsedAll.find((e) => e.kind === 'post' && e.title.includes('169'))
    );
  }, [parsedAll]);

  const projectsEntry = useMemo(() => {
    return parsedAll.find((e) => e.slug === PROJECTS_SLUG);
  }, [parsedAll]);

  const meetingEntries = useMemo(() => {
    const extractMeetingNumber = (title: string): number => {
      const ordinalMap: Record<string, number> = {
        პირველი: 1,
        მეორე: 2,
        მესამე: 3,
        მეოთხე: 4,
        მეხუთე: 5,
        მეექვსე: 6,
        მეშვიდე: 7,
        მერვე: 8,
        მეცხრე: 9,
        მეათე: 10,
        მეთერთმეტე: 11,
        მეთორმეტე: 12,
        მეცამეტე: 13,
        მეთოთხმეტე: 14,
        მეთხუთმეტე: 15,
        მეთექვსმეტე: 16,
        მეჩვიდმეტე: 17,
        მეთვრამეტე: 18,
        მეცხრამეტე: 19,
        მეოცე: 20,
      };
      const ordMatch = title.match(
        /(პირველი|მეორე|მესამე|მეოთხე|მეხუთე|მეექვსე|მეშვიდე|მერვე|მეცხრე|მეათე|მეთერთმეტე|მეთორმეტე|მეცამეტე|მეთოთხმეტე|მეთხუთმეტე|მეთექვსმეტე|მეჩვიდმეტე|მეთვრამეტე|მეცხრამეტე|მეოცე)\s*შეხვედრ(?:ა|ის)/
      );
      if (ordMatch && ordinalMap[ordMatch[1]]) {
        return ordinalMap[ordMatch[1]];
      }
      const numMatch = title.match(
        /(?:მე[-\s]*)?(\d+)\s*(?:-?ე)?\s*შეხვედრ(?:ა|ის)|შეხვედრა\s*#?\s*(\d+)|#\s*(\d+)/
      );
      if (numMatch) {
        return Number(numMatch[1] || numMatch[2] || numMatch[3]);
      }
      return 0;
    };

    const getPublishedMs = (e: ParsedBlogEntry): number => {
      const ms = Date.parse(e.published);
      return Number.isFinite(ms) ? ms : 0;
    };

    const isMeeting = (e: ParsedBlogEntry) =>
      !RESOURCE_SLUGS.includes(e.slug) &&
      e.slug !== PROJECTS_SLUG &&
      !HOME_EXCLUDED_SLUGS.has(e.slug) &&
      (e.title.includes('შეხვედრა') || e.slug === 'p/blog-page_548.html');

    return parsedAll.filter(isMeeting).sort((a, b) => {
      // Keep the overview link-list page first in the Meetings tab
      if (a.slug === 'p/blog-page_548.html') return -1;
      if (b.slug === 'p/blog-page_548.html') return 1;

      const na = extractMeetingNumber(a.title);
      const nb = extractMeetingNumber(b.title);
      if (na !== nb) return nb - na;

      return getPublishedMs(b) - getPublishedMs(a);
    });
  }, [parsedAll]);

  const resourceEntries = useMemo(() => {
    const matched = RESOURCE_SLUGS.map((slug) =>
      parsedAll.find((e) => e.slug === slug)
    ).filter((e): e is ParsedBlogEntry => Boolean(e));

    // Include any newly added non-meeting, non-projects pages synced from Blogger
    const extra = parsedAll.filter(
      (e) =>
        e.kind === 'page' &&
        !RESOURCE_SLUGS.includes(e.slug) &&
        e.slug !== PROJECTS_SLUG &&
        !meetingEntries.some((m) => m.id === e.id)
    );

    return [...matched, ...extra];
  }, [parsedAll, meetingEntries]);

  const selectedMeetingId = useMemo(() => {
    if (route.section === 'meetings' && route.slug) {
      const found = meetingEntries.find((e) => e.slug === route.slug);
      if (found) return found.id;
    }
    return meetingEntries[0]?.id ?? '';
  }, [route, meetingEntries]);

  const selectedResourceId = useMemo(() => {
    if (route.section === 'resources' && route.slug) {
      const found = resourceEntries.find((e) => e.slug === route.slug);
      if (found) return found.id;
    }
    return resourceEntries[0]?.id ?? '';
  }, [route, resourceEntries]);

  const handleOpenEntry = (section: MainSection, entryId: string) => {
    const list = section === 'meetings' ? meetingEntries : resourceEntries;
    const found = list.find((e) => e.id === entryId);
    navigateTo({ section, slug: found?.slug ?? '' });
  };

  const selectedTabPage = useMemo(() => {
    if (route.section !== 'page' || !route.slug) return undefined;
    return parsedAll.find((e) => e.slug === route.slug);
  }, [route, parsedAll]);

  const handleSelectSection = (section: MainSection) => {
    navigateTo({ section, slug: '' });
  };

  const handleSelectTab = (tab: NavTab) => {
    if (tab.slug === '2026/10/blog-post.html' || tab.slug === '') {
      navigateTo({ section: 'home', slug: '' });
      return;
    }
    if (tab.slug === 'p/blog-page_548.html') {
      navigateTo({ section: 'meetings', slug: '' });
      return;
    }
    if (tab.slug === 'p/blog-page_833.html') {
      navigateTo({ section: 'resources', slug: '' });
      return;
    }
    if (tab.slug === PROJECTS_SLUG) {
      navigateTo({ section: 'projects', slug: '' });
      return;
    }
    navigateTo({ section: 'page', slug: tab.slug });
  };

  const handleNavigateInternalUrl = (url: string) => {
    const cleanSlug = (() => {
      try {
        return new URL(url).pathname.replace(/^\/+|\/+$/g, '');
      } catch {
        return url;
      }
    })();

    if (cleanSlug === PROJECTS_SLUG) {
      navigateTo({ section: 'projects', slug: '' });
      return;
    }

    const matchMeeting = meetingEntries.find((e) => e.slug === cleanSlug);
    if (matchMeeting) {
      navigateTo({ section: 'meetings', slug: matchMeeting.slug });
      return;
    }

    const matchResource = resourceEntries.find((e) => e.slug === cleanSlug);
    if (matchResource) {
      navigateTo({ section: 'resources', slug: matchResource.slug });
      return;
    }

    if (cleanSlug === '2026/10/blog-post.html' || cleanSlug === '') {
      navigateTo({ section: 'home', slug: '' });
      return;
    }

    const matchAny = parsedAll.find((e) => e.slug === cleanSlug);
    if (matchAny) {
      navigateTo({ section: 'page', slug: matchAny.slug });
    }
  };

  return (
    <div className="min-h-screen py-2 px-2 sm:py-6 sm:px-6 lg:py-8 lg:px-8">
      <div className="max-w-6xl mx-auto min-h-[calc(100vh-1rem)] sm:min-h-[calc(100vh-3rem)] flex flex-col bg-[#f0f8ff] text-[#222222] rounded-xl sm:rounded-2xl overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.35)] border border-[#ffffff]/15">
        <Navbar
          activeSection={route.section}
          activeSlug={route.slug}
          navTabs={snapshot.navTabs}
          onSelectSection={handleSelectSection}
          onSelectTab={handleSelectTab}
        />

        <main className="flex-1">
          {route.section === 'home' && (
            <HomeView
              homePost={homePost}
              meetingEntries={meetingEntries}
              resourceEntries={resourceEntries}
              projectsEntry={projectsEntry}
              onSelectSection={handleSelectSection}
              onOpenEntry={handleOpenEntry}
              onNavigateInternalUrl={handleNavigateInternalUrl}
            />
          )}

          {route.section === 'meetings' && (
            <SectionExplorer
              section="meetings"
              title="ჩვენი შეხვედრები 🤖"
              entries={meetingEntries}
              selectedId={selectedMeetingId}
              onSelectId={(id) => handleOpenEntry('meetings', id)}
              onNavigateInternalUrl={handleNavigateInternalUrl}
              onBack={handleBack}
            />
          )}

          {route.section === 'resources' && (
            <SectionExplorer
              section="resources"
              title="რესურსები 🎥"
              entries={resourceEntries}
              selectedId={selectedResourceId}
              onSelectId={(id) => handleOpenEntry('resources', id)}
              onNavigateInternalUrl={handleNavigateInternalUrl}
              onBack={handleBack}
            />
          )}

          {route.section === 'projects' && (
            <section className="p-4 sm:p-7">
              <div className="mb-5 pb-3 border-b border-[#d6e4f0] flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg bg-[#FFFFFF] border border-[#dce8f5] text-xs sm:text-sm font-semibold text-[#2b167a] hover:bg-[#d6eaf8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a]"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>უკან</span>
                </button>

                <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#1e7898]">
                  მოსწავლეთა პროექტები 💻
                </h1>
              </div>

              {projectsEntry ? (
                <BlogEntryRenderer
                  key={projectsEntry.id}
                  entry={projectsEntry}
                  shareSection="projects"
                  onNavigateInternalUrl={handleNavigateInternalUrl}
                />
              ) : (
                <div className="p-8 bg-[#FFFFFF] border border-[#dce8f5] rounded-xl text-sm text-[#595959]">
                  პროექტები ვერ მოიძებნა.
                </div>
              )}
            </section>
          )}
          {route.section === 'page' && (
            <section className="p-4 sm:p-7">
              <div className="mb-5 pb-3 border-b border-[#d6e4f0] flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg bg-[#FFFFFF] border border-[#dce8f5] text-xs sm:text-sm font-semibold text-[#2b167a] hover:bg-[#d6eaf8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a]"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>უკან</span>
                </button>

                <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#1e7898]">
                  {selectedTabPage?.title ??
                    snapshot.navTabs?.find((t) => t.slug === route.slug)?.label ??
                    'გვერდი'}
                </h1>
              </div>

              {selectedTabPage ? (
                <BlogEntryRenderer
                  key={selectedTabPage.id}
                  entry={selectedTabPage}
                  shareSection="page"
                  onNavigateInternalUrl={handleNavigateInternalUrl}
                />
              ) : (
                <div className="p-8 bg-[#FFFFFF] border border-[#dce8f5] rounded-xl text-sm text-[#595959]">
                  გვერდი ვერ მოიძებნა.
                </div>
              )}
            </section>
          )}
        </main>

        <Footer onSelectSection={handleSelectSection} />
      </div>

      <LittleRobots />
      <FeedbackWidget />
    </div>
  );
}
