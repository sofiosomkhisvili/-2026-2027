import { ArrowLeft, ExternalLink } from 'lucide-react';
import { MainSection, ParsedBlogEntry } from '../types';
import { BlogEntryRenderer } from './BlogEntryRenderer';

interface SectionExplorerProps {
  section: MainSection;
  title: string;
  entries: ParsedBlogEntry[];
  selectedId: string;
  onSelectId: (id: string) => void;
  onNavigateInternalUrl: (url: string) => void;
  onBack: () => void;
  extraExternalLink?: { label: string; href: string };
}

export function SectionExplorer({
  section,
  title,
  entries,
  selectedId,
  onSelectId,
  onNavigateInternalUrl,
  onBack,
  extraExternalLink,
}: SectionExplorerProps) {
  const activeEntry = entries.find((e) => e.id === selectedId) ?? entries[0];

  return (
    <section className="p-4 sm:p-7">
      <div className="mb-5 pb-3 border-b border-[#d6e4f0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg bg-[#FFFFFF] border border-[#dce8f5] text-xs sm:text-sm font-semibold text-[#2b167a] hover:bg-[#d6eaf8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>უკან</span>
          </button>

          <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#1e7898]">
            {title}
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sidebar / Mobile Horizontal Selector */}
        <aside className="lg:col-span-4 bg-[#FFFFFF] border border-[#dce8f5] rounded-xl p-3 space-y-1 shadow-[0_1px_4px_rgba(24,15,72,0.05)]">
          {extraExternalLink && (
            <a
              href={extraExternalLink.href}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-between gap-2 px-3.5 py-3 min-h-[44px] rounded-lg text-sm font-medium text-[#2b167a] hover:bg-[#f0f8ff] hover:underline transition-colors"
            >
              <span>{extraExternalLink.label}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
            </a>
          )}

          <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            {entries.map((entry) => {
              const isSelected = activeEntry?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectId(entry.id)}
                  className={`text-left px-3.5 py-3 min-h-[44px] rounded-lg border text-sm transition-colors shrink-0 lg:shrink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a] ${
                    isSelected
                      ? 'bg-[#d6eaf8]/70 border-[#3399bb]/40 text-[#180f48] font-bold'
                      : 'bg-transparent border-transparent hover:bg-[#f0f8ff] text-[#2b167a] font-medium'
                  }`}
                >
                  <span className="whitespace-nowrap lg:whitespace-normal line-clamp-2">
                    {entry.title}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Verbatim Content View */}
        <div className="lg:col-span-8 min-w-0">
          {activeEntry ? (
            <BlogEntryRenderer
              key={activeEntry.id}
              entry={activeEntry}
              shareSection={section}
              onNavigateInternalUrl={onNavigateInternalUrl}
            />
          ) : (
            <div className="p-8 bg-[#FFFFFF] border border-[#dce8f5] rounded-xl text-sm text-[#595959]">
              მასალა არ მოიძებნა.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
