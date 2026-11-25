import { useEffect, useMemo, useState } from 'react';
import { BlogSnapshot, MainSection, ParsedBlogEntry } from './types';
import { getInitialSnapshot, syncLiveWithBlogspot } from './utils/bloggerSync';
import { parseBlogEntry } from './utils/blogParser';
import { Navbar } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { SectionExplorer } from './components/SectionExplorer';
import { Footer } from './components/Footer';

const INVENTOR_SLUGS = [
  'p/blog-page_224.html',
  'p/blog-page_63.html',
  'p/blog-page_526.html',
  'p/blog-page_05.html',
  'p/blog-page.html',
];

const RESOURCE_SLUGS = [
  'p/blog-page_833.html',
  'p/blog-page_23.html',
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

export default function App() {
  const [snapshot, setSnapshot] = useState<BlogSnapshot>(() => getInitialSnapshot());
  const [activeSection, setActiveSection] = useState<MainSection>('home');
  const [selectedMeetingId, setSelectedMeetingId] = useState<string>('');
  const [selectedResourceId, setSelectedResourceId] = useState<string>('');
  const [selectedInventorId, setSelectedInventorId] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const handleSync = async (silent = false) => {
    setIsSyncing(true);
    if (!silent) setSyncMessage(null);
    try {
      const fresh = await syncLiveWithBlogspot(snapshot);
      setSnapshot(fresh);
      if (!silent) {
        setSyncMessage('მასალები წარმატებით დასინქრონიზდა ბლოგიდან.');
        window.setTimeout(() => setSyncMessage(null), 3500);
      }
    } catch {
      if (!silent) {
        setSyncMessage('ბლოგთან კავშირი ვერ მოხერხდა, ნაჩვენებია ბოლო შენახული ვერსია.');
        window.setTimeout(() => setSyncMessage(null), 4000);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Auto-sync silently with Blogger on initial load
  useEffect(() => {
    void handleSync(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const meetingEntries = useMemo(() => {
    const preferredOrder = [
      'p/blog-page_548.html',
      'p/makecode-arcade.html',
      'p/blog-page_25.html',
      'p/blog-page_21.html',
      'p/blog-page_769.html',
      'p/blog-page_294.html',
      'p/blog-page_18.html',
    ];

    const isMeeting = (e: ParsedBlogEntry) =>
      !INVENTOR_SLUGS.includes(e.slug) &&
      !RESOURCE_SLUGS.includes(e.slug) &&
      e.slug !== '2026/10/blog-post.html' &&
      e.slug !== '2026/11/blog-post_18.html' &&
      (e.title.includes('შეხვედრა') || e.slug === 'p/blog-page_548.html');

    return parsedAll.filter(isMeeting).sort((a, b) => {
      const ia = preferredOrder.indexOf(a.slug);
      const ib = preferredOrder.indexOf(b.slug);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b.published.localeCompare(a.published);
    });
  }, [parsedAll]);

  const resourceEntries = useMemo(() => {
    const matched = RESOURCE_SLUGS.map((slug) =>
      parsedAll.find((e) => e.slug === slug)
    ).filter((e): e is ParsedBlogEntry => Boolean(e));

    // Include any newly added non-meeting, non-inventor pages synced from Blogger
    const extra = parsedAll.filter(
      (e) =>
        e.kind === 'page' &&
        !RESOURCE_SLUGS.includes(e.slug) &&
        !INVENTOR_SLUGS.includes(e.slug) &&
        !meetingEntries.some((m) => m.id === e.id)
    );

    return [...matched, ...extra];
  }, [parsedAll, meetingEntries]);

  const inventorEntries = useMemo(() => {
    return INVENTOR_SLUGS.map((slug) =>
      parsedAll.find((e) => e.slug === slug)
    ).filter((e): e is ParsedBlogEntry => Boolean(e));
  }, [parsedAll]);

  const handleOpenEntry = (section: MainSection, entryId: string) => {
    setActiveSection(section);
    if (section === 'meetings') setSelectedMeetingId(entryId);
    if (section === 'resources') setSelectedResourceId(entryId);
    if (section === 'inventors') setSelectedInventorId(entryId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateInternalUrl = (url: string) => {
    const cleanSlug = (() => {
      try {
        return new URL(url).pathname.replace(/^\/+|\/+$/g, '');
      } catch {
        return url;
      }
    })();

    const matchMeeting = meetingEntries.find((e) => e.slug === cleanSlug);
    if (matchMeeting) {
      handleOpenEntry('meetings', matchMeeting.id);
      return;
    }

    const matchResource = resourceEntries.find((e) => e.slug === cleanSlug);
    if (matchResource) {
      handleOpenEntry('resources', matchResource.id);
      return;
    }

    const matchInventor = inventorEntries.find((e) => e.slug === cleanSlug);
    if (matchInventor) {
      handleOpenEntry('inventors', matchInventor.id);
      return;
    }

    if (cleanSlug === '2026/10/blog-post.html' || cleanSlug === '') {
      setActiveSection('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onSync={() => void handleSync(false)}
        isSyncing={isSyncing}
      />

      {syncMessage && (
        <div
          role="status"
          className="bg-[#EFF6FF] border-b border-[#BFDBFE] px-4 py-2.5 text-center text-xs font-medium text-[#1E40AF]"
        >
          {syncMessage}
        </div>
      )}

      <main className="flex-1">
        {activeSection === 'home' && (
          <HomeView
            homePost={homePost}
            meetingEntries={meetingEntries}
            resourceEntries={resourceEntries}
            inventorEntries={inventorEntries}
            onSelectSection={setActiveSection}
            onOpenEntry={handleOpenEntry}
          />
        )}

        {activeSection === 'meetings' && (
          <SectionExplorer
            title="ჩვენი შეხვედრები"
            entries={meetingEntries}
            selectedId={selectedMeetingId || (meetingEntries[0]?.id ?? '')}
            onSelectId={setSelectedMeetingId}
            onNavigateInternalUrl={handleNavigateInternalUrl}
          />
        )}

        {activeSection === 'resources' && (
          <SectionExplorer
            title="რესურსები"
            entries={resourceEntries}
            selectedId={selectedResourceId || (resourceEntries[0]?.id ?? '')}
            onSelectId={setSelectedResourceId}
            onNavigateInternalUrl={handleNavigateInternalUrl}
          />
        )}

        {activeSection === 'inventors' && (
          <SectionExplorer
            title="გამომგონებლები"
            entries={inventorEntries}
            selectedId={selectedInventorId || (inventorEntries[0]?.id ?? '')}
            onSelectId={setSelectedInventorId}
            onNavigateInternalUrl={handleNavigateInternalUrl}
            extraExternalLink={{
              label: 'ალექსანდრე ქართველი',
              href: 'http://www.nplg.gov.ge/emigrants/ka/00000030/',
            }}
          />
        )}
      </main>

      <Footer
        syncedAt={snapshot.syncedAt}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
