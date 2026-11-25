import { useState } from 'react';
import { Menu, RefreshCw, X } from 'lucide-react';
import { MainSection } from '../types';

interface NavbarProps {
  activeSection: MainSection;
  onSelectSection: (section: MainSection) => void;
  onSync: () => void;
  isSyncing: boolean;
}

const NAV_ITEMS: Array<{ id: MainSection; label: string }> = [
  { id: 'home', label: 'სახლი' },
  { id: 'meetings', label: 'ჩვენი შეხვედრები' },
  { id: 'resources', label: 'რესურსები' },
  { id: 'inventors', label: 'გამომგონებლები' },
];

export function Navbar({
  activeSection,
  onSelectSection,
  onSync,
  isSyncing,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id: MainSection) => {
    onSelectSection(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E2E8F0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-left text-base sm:text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-sm"
        >
          რობოტიკის კლუბი
        </button>

        {/* Zone 2: Exact main blog navigation links */}
        <nav
          aria-label="მთავარი ნავიგაცია"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-sm ${
                  isActive
                    ? 'text-[#1D4ED8] font-semibold underline underline-offset-8 decoration-2 decoration-[#1D4ED8]'
                    : 'text-[#475569] hover:text-[#0F172A] hover:underline underline-offset-8 decoration-[#CBD5E1]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary sync button + mobile menu toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            className="hidden sm:inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isSyncing ? 'სინქრონიზდება...' : 'სინქრონიზაცია'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'მენიუს დახურვა' : 'მენიუს გახსნა'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 space-y-1">
          <nav aria-label="მობილური ნავიგაცია" className="flex flex-col space-y-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex items-center min-h-[44px] px-3 rounded-lg text-sm text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                      : 'text-[#334155] hover:bg-[#F1F5F9] font-medium'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onSync();
              }}
              disabled={isSyncing}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {isSyncing ? 'სინქრონიზდება...' : 'ბლოგთან სინქრონიზაცია'}
              </span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
