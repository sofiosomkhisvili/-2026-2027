import { ExternalLink } from 'lucide-react';
import { ParsedBlogEntry } from '../types';
import { BlogEntryRenderer } from './BlogEntryRenderer';

interface SectionExplorerProps {
  title: string;
  entries: ParsedBlogEntry[];
  selectedId: string;
  onSelectId: (id: string) => void;
  onNavigateInternalUrl: (url: string) => void;
  extraExternalLink?: { label: string; href: string };
}

export function SectionExplorer({
  title,
  entries,
  selectedId,
  onSelectId,
  onNavigateInternalUrl,
  extraExternalLink,
}: SectionExplorerProps) {
  const activeEntry = entries.find((e) => e.id === selectedId) ?? entries[0];

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
          {title}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar / Mobile Horizontal Selector */}
        <aside className="lg:col-span-4 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-3 space-y-1">
          {extraExternalLink && (
            <a
              href={extraExternalLink.href}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-between gap-2 px-3.5 py-3 min-h-[44px] rounded-lg text-sm font-medium text-[#334155] hover:bg-[#F8FAFC] hover:text-[#1D4ED8] transition-colors"
            >
              <span>{extraExternalLink.label}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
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
                  className={`text-left px-3.5 py-3 min-h-[44px] rounded-lg border text-sm transition-colors shrink-0 lg:shrink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                    isSelected
                      ? 'bg-[#EFF6FF] border-[#1D4ED8]/30 text-[#1D4ED8] font-semibold'
                      : 'bg-transparent border-transparent hover:bg-[#F8FAFC] text-[#334155] font-medium'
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
              onNavigateInternalUrl={onNavigateInternalUrl}
            />
          ) : (
            <div className="p-8 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl text-sm text-[#64748B]">
              მასალა არ მოიძებნა.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
