import { ExternalLink } from 'lucide-react';
import { MainSection } from '../types';

interface FooterProps {
  syncedAt: string;
  onSelectSection: (section: MainSection) => void;
}

export function Footer({ syncedAt, onSelectSection }: FooterProps) {
  const formattedSync = syncedAt
    ? new Date(syncedAt).toLocaleString('ka-GE', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <footer className="bg-[#FFFFFF] border-t border-[#E2E8F0] py-8 sm:py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-[#0F172A]">
            169-ე საჯარო სკოლის რობოტიკის კლუბი
          </div>
          {formattedSync && (
            <p className="mt-1 text-xs text-[#64748B]">
              ბოლო სინქრონიზაცია ბლოგთან: {formattedSync}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#475569]">
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className="hover:text-[#0F172A] cursor-pointer"
          >
            სახლი
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('meetings')}
            className="hover:text-[#0F172A] cursor-pointer"
          >
            ჩვენი შეხვედრები
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('resources')}
            className="hover:text-[#0F172A] cursor-pointer"
          >
            რესურსები
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('inventors')}
            className="hover:text-[#0F172A] cursor-pointer"
          >
            გამომგონებლები
          </button>
          <a
            href="https://roboticsclub169.blogspot.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#1D4ED8] hover:text-[#1E40AF]"
          >
            <span>roboticsclub169.blogspot.com</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
