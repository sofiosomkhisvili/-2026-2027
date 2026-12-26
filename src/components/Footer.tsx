import { useState } from 'react';
import { Check, ExternalLink, Link2 } from 'lucide-react';
import { MainSection } from '../types';
import { copyTextToClipboard } from '../utils/copyLink';

interface FooterProps {
  onSelectSection: (section: MainSection) => void;
}

export function Footer({ onSelectSection }: FooterProps) {
  const [copied, setCopied] = useState(false);

  const handleCopySite = async () => {
    const ok = await copyTextToClipboard(`${window.location.origin}/`);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <footer className="bg-[#f4f4f4] border-t border-[#e0e8f0] px-4 sm:px-7 py-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="text-sm font-bold text-[#180f48]">
          169-ე საჯარო სკოლის რობოტიკის კლუბი
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#2b167a]">
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className="hover:text-[#6188dc] hover:underline cursor-pointer"
          >
            მთავარი 🏠
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('meetings')}
            className="hover:text-[#6188dc] hover:underline cursor-pointer"
          >
            ჩვენი შეხვედრები 🤖
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('resources')}
            className="hover:text-[#6188dc] hover:underline cursor-pointer"
          >
            რესურსები 🎥
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('projects')}
            className="hover:text-[#6188dc] hover:underline cursor-pointer"
          >
            მოსწავლეთა პროექტები 💻
          </button>
          <button
            type="button"
            onClick={handleCopySite}
            className="inline-flex items-center gap-1 font-semibold text-[#2b167a] hover:text-[#6188dc] hover:underline cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#1e7898]" aria-hidden="true" />
                <span>დაკოპირდა!</span>
              </>
            ) : (
              <>
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ბმულის კოპირება</span>
              </>
            )}
          </button>
          <a
            href="https://roboticsclub169.blogspot.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#1e7898] hover:text-[#2b167a] hover:underline"
          >
            <span>roboticsclub169.blogspot.com</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
