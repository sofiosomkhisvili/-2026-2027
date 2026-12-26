import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, Gamepad2, Link2 } from 'lucide-react';
import { MainSection, ParsedBlogEntry } from '../types';
import { SafeImage } from './SafeImage';
import { BLOG_ROBOT_ICON_URL } from './Navbar';
import { buildEntryShareUrl, copyTextToClipboard } from '../utils/copyLink';

interface HomeViewProps {
  homePost: ParsedBlogEntry | undefined;
  meetingEntries: ParsedBlogEntry[];
  resourceEntries: ParsedBlogEntry[];
  projectsEntry: ParsedBlogEntry | undefined;
  onSelectSection: (section: MainSection) => void;
  onOpenEntry: (section: MainSection, entryId: string) => void;
  onNavigateInternalUrl: (url: string) => void;
}

// Curated cover images matching roboticsclub169.blogspot.com sidebar/posts
const BLOG_MEETING_COVERS: Record<string, string> = {
  'p/makecode-arcade.html':
    'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgOuuNiUHXVg7tnZG1DfLaFKd9JSuU1JxpGzHVwPtV_6TYn2Bh5HYD-dG1xMQR0Z25bfxTsZxg-kj9zQyIhZUVovhk0a0epsTL4G81M1kGWX57DrxSTtzkTvQLjq6WJXcwyXt4Iv4lEQObOrpCFARKkQ6Ea9GFJ-LiN8XTjhBRWFEKsCGC1x7gFOz_eGtEw/s1600/IMG_20261119_111231.jpg',
  'p/blog-page_769.html':
    'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEg2foVGkjfUtTGKYucAJ7IMKkGD8RwqgfF3FsRMeCBu15aNaWT07lWQQa6GUQneufVup5VP6JDUpKKqU6rUM0Wb2VQ0oRnFrcuum3MGluze3v9JcBy8FOwYRN7psrWaySoKvRiwN3fwJWVRAJnG7VTMdmmKGoO0UYFKSY7f51sN11J2lEo2XtGSzpRFCX8q/s1200/IMG_20261020_174029.jpg',
  'p/blog-page_294.html':
    'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgG25_dF7rpAS1V25HSKBfTzfxXcmpY2JP5cEl9_TCVaR9vEZ2t5cQFEx-yI5AAJt8cydh3g80K5KmoT2mAdVs3pcio3zvg3pVUQ4pz-SGQ5xHvt0PAVm4NuCbTC4IUFe3b4kjnI7O9gWx3TZEeG8wzD5IJA9iMRhy0cGbwHavbV9ui3Q9yYh3V7Wq9-v3m/s1600/Untitled.png',
  'p/blog-page_18.html':
    'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEh5oU_wGvHgUM04SEEUmvebFzgR61oIDxDDrPb2Xsw_XDhT7OzWNFeuo3rRXszrdNnDBT6DT4WsGM-oLNiitbriTAiRCzg4T-qLvDHlk2A295-SJbPvpUZHVD0vd-hbyYUmKiFtwlsJV-wYRZBvPUplQLFNZ9jjgK37Fay77M4QLSuzHLHiyMtBh_8kJ-DS/s1200/IMG_20261023_092425.jpg',
};

export function HomeView({
  homePost,
  meetingEntries,
  resourceEntries,
  projectsEntry,
  onSelectSection,
  onOpenEntry,
  onNavigateInternalUrl,
}: HomeViewProps) {
  const [expandedMeetingIds, setExpandedMeetingIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Individual meeting pages (excluding the index link-list page blog-page_548.html)
  const meetingCards = meetingEntries.filter(
    (m) => m.slug !== 'p/blog-page_548.html'
  );

  const toggleExpand = (id: string) => {
    setExpandedMeetingIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (id: string, url: string) => {
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2500);
    }
  };

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (href.includes('roboticsclub169.blogspot.com')) {
      e.preventDefault();
      onNavigateInternalUrl(href);
    }
  };

  return (
    <div className="p-4 sm:p-7 space-y-8 sm:space-y-10">
      {/* Main Verbatim Club Post Card with the Blog's Robot Emblem */}
      <section className="bg-[#FFFFFF] border border-[#dce8f5] rounded-xl p-5 sm:p-7 shadow-[0_1px_6px_rgba(24,15,72,0.06)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-8">
            {homePost ? (
              <>
                <div className="text-xs font-bold text-[#595959] mb-2">
                  {homePost.publishedFormatted}
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-[#1e7898] mb-5">
                  {homePost.title}
                </h1>
                <div className="space-y-4 text-[15px] sm:text-base leading-[1.7] text-[#222222] mb-6">
                  {homePost.paragraphs.map((runs, pIdx) => (
                    <p key={pIdx}>
                      {runs.map((run, rIdx) =>
                        run.href ? (
                          <a
                            key={rIdx}
                            href={run.href}
                            onClick={(e) => handleLinkClick(e, run.href!)}
                            className="text-[#2b167a] hover:text-[#6188dc] font-medium underline underline-offset-4"
                          >
                            {run.text}
                          </a>
                        ) : run.bold ? (
                          <strong key={rIdx} className="font-bold text-[#180f48]">
                            {run.text}
                          </strong>
                        ) : (
                          <span key={rIdx}>{run.text}</span>
                        )
                      )}
                    </p>
                  ))}
                </div>
              </>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectSection('meetings')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#2b167a] hover:bg-[#1e0f58] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>ჩვენი შეხვედრები</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onSelectSection('resources')}
                className="inline-flex items-center justify-center px-4 py-3 min-h-[44px] text-sm font-semibold text-[#2b167a] bg-[#f0f8ff] border border-[#b9d8ee] hover:bg-[#d6eaf8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                რესურსები
              </button>

              <button
                type="button"
                onClick={() => onSelectSection('projects')}
                className="inline-flex items-center justify-center px-4 py-3 min-h-[44px] text-sm font-semibold text-[#2b167a] bg-[#f0f8ff] border border-[#b9d8ee] hover:bg-[#d6eaf8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                მოსწავლეთა პროექტები
              </button>

              <button
                type="button"
                onClick={() => handleCopy('site-home', buildEntryShareUrl('home'))}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 min-h-[44px] text-sm font-semibold text-[#2b167a] bg-[#FFFFFF] border border-[#b9d8ee] hover:bg-[#d6eaf8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedId === 'site-home' ? (
                  <>
                    <Check className="w-4 h-4 text-[#1e7898]" aria-hidden="true" />
                    <span>დაკოპირდა!</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4" aria-hidden="true" />
                    <span>ბმულის კოპირება</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Original Robot Illustration from Blog Sidebar */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center">
            <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-2xl bg-[#f0f8ff] border border-[#dce8f5] p-3 shadow-sm flex items-center justify-center">
              <SafeImage
                src={BLOG_ROBOT_ICON_URL}
                alt="169-ე სკოლის რობოტიკის კლუბის რობოტი"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Every Meeting Preview Card with Expandable Text & Real Photos right on the First Page */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d6e4f0] pb-3">
          <h2 className="text-xl sm:text-2xl font-bold text-[#1e7898]">
            ჩვენი შეხვედრები
          </h2>
          <button
            type="button"
            onClick={() => onSelectSection('meetings')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#2b167a] hover:text-[#6188dc] cursor-pointer"
          >
            <span>ყველა შეხვედრის გვერდი</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {meetingCards.map((meeting) => {
            const ytMatch = meeting.youtubeEmbeds[0]?.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]+)/);
            const ytThumb = ytMatch ? `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg` : '';
            const coverImg =
              BLOG_MEETING_COVERS[meeting.slug] ?? meeting.images[0] ?? ytThumb;
            const isExpanded = Boolean(expandedMeetingIds[meeting.id]);
            const previewParagraphs = isExpanded
              ? meeting.paragraphs
              : meeting.paragraphs.slice(0, 1);
            const hasVideo =
              meeting.youtubeEmbeds.length > 0 || meeting.bloggerVideoEmbeds.length > 0;

            return (
              <article
                key={meeting.id}
                className="bg-[#FFFFFF] border border-[#dce8f5] rounded-xl overflow-hidden shadow-[0_1px_6px_rgba(24,15,72,0.06)] flex flex-col"
              >
                {/* Meeting Cover Photo / Video Preview from Blog */}
                {coverImg && (
                  <button
                    type="button"
                    onClick={() => onOpenEntry('meetings', meeting.id)}
                    className="group relative aspect-[16/10] w-full bg-[#f0f8ff] border-b border-[#e8f0f8] overflow-hidden cursor-pointer text-left"
                  >
                    <SafeImage
                      src={coverImg}
                      alt={meeting.title}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </button>
                )}

                {/* Verbatim Title + Expandable Text + Photo Thumbnails */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    {meeting.publishedFormatted && (
                      <div className="text-xs font-bold text-[#595959] mb-1">
                        {meeting.publishedFormatted}
                      </div>
                    )}

                    <h3 className="text-lg font-bold text-[#1e7898] leading-snug mb-3">
                      <button
                        type="button"
                        onClick={() => onOpenEntry('meetings', meeting.id)}
                        className="text-left hover:text-[#2b167a] transition-colors cursor-pointer"
                      >
                        {meeting.title}
                      </button>
                    </h3>

                    {previewParagraphs.length > 0 ? (
                      <div
                        className={`space-y-2.5 text-sm leading-relaxed text-[#222222] ${
                          !isExpanded ? 'line-clamp-3' : ''
                        }`}
                      >
                        {previewParagraphs.map((runs, pIdx) => (
                          <p key={pIdx}>
                            {runs.map((run, rIdx) =>
                              run.bold ? (
                                <strong key={rIdx} className="font-bold text-[#180f48]">
                                  {run.text}
                                </strong>
                              ) : (
                                <span key={rIdx}>{run.text}</span>
                              )
                            )}
                          </p>
                        ))}
                      </div>
                    ) : hasVideo ? (
                      <p className="text-sm text-[#595959]">
                        შეხვედრის ვიდეომასალა.
                      </p>
                    ) : null}

                    {/* Mini photo strip when multiple photos exist */}
                    {meeting.images.length > 1 && (
                      <div className="mt-3 grid grid-cols-4 gap-2">
                        {meeting.images.slice(0, 4).map((imgUrl, idx) => (
                          <button
                            key={imgUrl}
                            type="button"
                            onClick={() => onOpenEntry('meetings', meeting.id)}
                            className="aspect-square rounded-md overflow-hidden bg-[#FFFFFF] p-0.5 border border-[#e2e8e8] cursor-pointer"
                          >
                            <SafeImage
                              src={imgUrl}
                              alt={`${meeting.title} — ფოტო ${idx + 1}`}
                              className="w-full h-full object-cover rounded-sm"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Expand / Collapse + Open Full Meeting Buttons */}
                  <div className="pt-3 border-t border-[#e8f0f8] flex flex-wrap items-center justify-between gap-3">
                    {meeting.paragraphs.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => toggleExpand(meeting.id)}
                        className="inline-flex items-center gap-1 min-h-[40px] text-xs font-semibold text-[#1e7898] hover:text-[#2b167a] cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-4 h-4" aria-hidden="true" />
                            <span>ჩაკეცვა</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            <span>ტექსტის გაშლა</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <span />
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            meeting.id,
                            buildEntryShareUrl('meetings', meeting.slug)
                          )
                        }
                        title="ბმულის კოპირება"
                        aria-label="ბმულის კოპირება"
                        className="inline-flex items-center justify-center w-10 h-10 min-h-[40px] text-[#2b167a] bg-[#f0f8ff] border border-[#b9d8ee] hover:bg-[#d6eaf8] rounded-lg transition-colors cursor-pointer"
                      >
                        {copiedId === meeting.id ? (
                          <Check className="w-4 h-4 text-[#1e7898]" aria-hidden="true" />
                        ) : (
                          <Link2 className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenEntry('meetings', meeting.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-[#2b167a] hover:bg-[#1e0f58] rounded-lg transition-colors cursor-pointer"
                      >
                        <span>სრულად გახსნა</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Main Structure Directory matching the Updated Blog Sections */}
      <section>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* რესურსები */}
          <div className="bg-[#FFFFFF] border border-[#dce8f5] rounded-xl p-5 flex flex-col justify-between shadow-[0_1px_4px_rgba(24,15,72,0.05)]">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-[#e8f0f8]">
                <h2 className="text-base font-bold text-[#180f48]">რესურსები 🎥</h2>
                <span className="font-mono tabular-nums text-xs text-[#595959]">
                  {resourceEntries.length}
                </span>
              </div>

              <ul className="space-y-1.5">
                {resourceEntries.slice(0, 6).map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => onOpenEntry('resources', r.id)}
                      className="w-full text-left py-1.5 text-sm text-[#2b167a] hover:text-[#6188dc] hover:underline transition-colors line-clamp-1 cursor-pointer"
                    >
                      {r.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onSelectSection('resources')}
              className="mt-4 pt-3 border-t border-[#f0f4f8] inline-flex items-center gap-1.5 text-xs font-semibold text-[#1e7898] hover:text-[#2b167a] cursor-pointer"
            >
              <span>ყველა რესურსი</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* მოსწავლეთა პროექტები */}
          <div className="bg-[#FFFFFF] border border-[#dce8f5] rounded-xl p-5 flex flex-col justify-between shadow-[0_1px_4px_rgba(24,15,72,0.05)]">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-[#e8f0f8]">
                <h2 className="text-base font-bold text-[#180f48]">
                  მოსწავლეთა პროექტები 💻
                </h2>
                <span className="font-mono tabular-nums text-xs text-[#595959]">
                  {projectsEntry?.makecodeIds.length ?? 0}
                </span>
              </div>

              <p className="text-sm text-[#222222] leading-relaxed mb-4">
                მოსწავლეების მიერ შექმნილი თამაშები და სიმულაციები MakeCode Arcade-ში.
              </p>

              {projectsEntry && projectsEntry.makecodeIds.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {projectsEntry.makecodeIds.slice(0, 6).map((mcId, idx) => (
                    <button
                      key={mcId}
                      type="button"
                      onClick={() => onSelectSection('projects')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f0f8ff] border border-[#b9d8ee] text-xs font-semibold text-[#2b167a] hover:bg-[#d6eaf8] transition-colors cursor-pointer"
                    >
                      <Gamepad2 className="w-3.5 h-3.5 text-[#1e7898]" aria-hidden="true" />
                      <span>{idx === 0 ? 'საწყისი' : `პროექტი ${idx + 1}`}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelectSection('projects')}
              className="mt-4 pt-3 border-t border-[#f0f4f8] inline-flex items-center gap-1.5 text-xs font-semibold text-[#1e7898] hover:text-[#2b167a] cursor-pointer"
            >
              <span>ყველა პროექტის ნახვა</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
