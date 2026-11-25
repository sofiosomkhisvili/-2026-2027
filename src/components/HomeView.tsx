import { ArrowRight, ExternalLink } from 'lucide-react';
import { MainSection, ParsedBlogEntry } from '../types';
import { SafeImage } from './SafeImage';

interface HomeViewProps {
  homePost: ParsedBlogEntry | undefined;
  meetingEntries: ParsedBlogEntry[];
  resourceEntries: ParsedBlogEntry[];
  inventorEntries: ParsedBlogEntry[];
  onSelectSection: (section: MainSection) => void;
  onOpenEntry: (section: MainSection, entryId: string) => void;
}

export function HomeView({
  homePost,
  meetingEntries,
  resourceEntries,
  inventorEntries,
  onSelectSection,
  onOpenEntry,
}: HomeViewProps) {
  // Collect real photos directly from the blog's meetings (no generated/fake photos)
  const realPhotos = meetingEntries
    .flatMap((m) =>
      m.images.slice(0, 2).map((src) => ({
        src,
        alt: m.title,
        entryId: m.id,
      }))
    )
    .slice(0, 4);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (href.includes('roboticsclub169.blogspot.com')) {
      e.preventDefault();
      onSelectSection('meetings');
    }
  };

  return (
    <div className="space-y-12 sm:space-y-16 pb-14">
      {/* Main Verbatim Post + Real Club Photos */}
      <section className="bg-[#FFFFFF] border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Verbatim Club Post */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              {homePost ? (
                <>
                  <div className="text-xs font-medium text-[#64748B] mb-3">
                    {homePost.publishedFormatted}
                  </div>
                  <h1 className="text-[clamp(1.85rem,3.4vw,2.75rem)] font-bold tracking-tight leading-[1.18] text-[#0F172A] mb-5">
                    {homePost.title}
                  </h1>
                  <div className="space-y-4 text-[15px] sm:text-base leading-[1.75] text-[#334155] mb-7">
                    {homePost.paragraphs.map((runs, pIdx) => (
                      <p key={pIdx}>
                        {runs.map((run, rIdx) =>
                          run.href ? (
                            <a
                              key={rIdx}
                              href={run.href}
                              onClick={(e) => handleLinkClick(e, run.href!)}
                              className="text-[#1D4ED8] font-medium underline underline-offset-4"
                            >
                              {run.text}
                            </a>
                          ) : run.bold ? (
                            <strong key={rIdx} className="font-semibold text-[#0F172A]">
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
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>ჩვენი შეხვედრები</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectSection('resources')}
                  className="inline-flex items-center justify-center px-4 py-3 min-h-[44px] text-sm font-semibold text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#94A3B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  რესურსები
                </button>
              </div>
            </div>

            {/* Real Photos from the Blog */}
            <div className="lg:col-span-6 grid grid-cols-2 gap-3">
              {realPhotos.map((photo, idx) => (
                <button
                  key={`${photo.src}-${idx}`}
                  type="button"
                  onClick={() => onOpenEntry('meetings', photo.entryId)}
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#F1F5F9] cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                >
                  <SafeImage
                    src={photo.src}
                    alt={photo.alt}
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Structure Mirroring the Blog Sections */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] mb-6">
          ბლოგის მთავარი სტრუქტურა
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* 1. ჩვენი შეხვედრები */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#F1F5F9]">
                <h3 className="text-base font-bold text-[#0F172A]">
                  ჩვენი შეხვედრები
                </h3>
                <span className="font-mono tabular-nums text-xs text-[#64748B]">
                  {meetingEntries.length}
                </span>
              </div>

              <ul className="space-y-2">
                {meetingEntries.slice(0, 6).map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => onOpenEntry('meetings', m.id)}
                      className="w-full text-left py-1.5 text-sm text-[#334155] hover:text-[#1D4ED8] transition-colors line-clamp-1 cursor-pointer"
                    >
                      {m.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onSelectSection('meetings')}
              className="mt-5 pt-3 border-t border-[#F1F5F9] inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
            >
              <span>ყველა შეხვედრა</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* 2. რესურსები */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#F1F5F9]">
                <h3 className="text-base font-bold text-[#0F172A]">რესურსები</h3>
                <span className="font-mono tabular-nums text-xs text-[#64748B]">
                  {resourceEntries.length}
                </span>
              </div>

              <ul className="space-y-2">
                {resourceEntries.slice(0, 6).map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => onOpenEntry('resources', r.id)}
                      className="w-full text-left py-1.5 text-sm text-[#334155] hover:text-[#1D4ED8] transition-colors line-clamp-1 cursor-pointer"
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
              className="mt-5 pt-3 border-t border-[#F1F5F9] inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
            >
              <span>ყველა რესურსი</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* 3. გამომგონებლები */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#F1F5F9]">
                <h3 className="text-base font-bold text-[#0F172A]">
                  გამომგონებლები
                </h3>
                <span className="font-mono tabular-nums text-xs text-[#64748B]">
                  {inventorEntries.length + 1}
                </span>
              </div>

              <ul className="space-y-2">
                <li>
                  <a
                    href="http://www.nplg.gov.ge/emigrants/ka/00000030/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 py-1.5 text-sm text-[#334155] hover:text-[#1D4ED8] transition-colors"
                  >
                    <span>ალექსანდრე ქართველი</span>
                    <ExternalLink className="w-3 h-3 text-[#94A3B8]" aria-hidden="true" />
                  </a>
                </li>
                {inventorEntries.map((inv) => (
                  <li key={inv.id}>
                    <button
                      type="button"
                      onClick={() => onOpenEntry('inventors', inv.id)}
                      className="w-full text-left py-1.5 text-sm text-[#334155] hover:text-[#1D4ED8] transition-colors line-clamp-1 cursor-pointer"
                    >
                      {inv.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onSelectSection('inventors')}
              className="mt-5 pt-3 border-t border-[#F1F5F9] inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
            >
              <span>გამომგონებლების ნახვა</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
