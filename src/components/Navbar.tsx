import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { MainSection, NavTab } from '../types';
import { SafeImage } from './SafeImage';

export const BLOG_ROBOT_ICON_URL =
  'https://blogger.googleusercontent.com/img/a/AVvXsEgPBvMPRBU4EcFDD8alDshkMkVeXO2-KADMuCgzmewpZNSh_iootYNw8H0ERYY5U7pkvjk67LJxAyDBPLB3xF9ZusW3dqAA-n07dWpdqtEZzrB5OeKl8h2RWjt7NQBZq9vgRLbyUNaVJE5zRbFomtstcLDPIkvMwKwgMLEJliCCYcvF2Jcp7m8b7eSkJ3rd=s200';

interface NavbarProps {
  activeSection: MainSection;
  activeSlug: string;
  navTabs?: NavTab[];
  onSelectSection: (section: MainSection) => void;
  onSelectTab: (tab: NavTab) => void;
}

const DEFAULT_TABS: NavTab[] = [
  {
    label: 'მთავარი 🏠',
    url: 'https://roboticsclub169.blogspot.com/2026/10/blog-post.html',
    slug: '2026/10/blog-post.html',
  },
  {
    label: 'ჩვენი შეხვედრები 🤖',
    url: 'https://roboticsclub169.blogspot.com/p/blog-page_548.html',
    slug: 'p/blog-page_548.html',
  },
  {
    label: 'რესურსები 🎥',
    url: 'https://roboticsclub169.blogspot.com/p/blog-page_833.html',
    slug: 'p/blog-page_833.html',
  },
  {
    label: 'მოსწავლეთა პროექტები 💻',
    url: 'https://roboticsclub169.blogspot.com/p/blog-page_23.html',
    slug: 'p/blog-page_23.html',
  },
];

function isTabActive(tab: NavTab, activeSection: MainSection, activeSlug: string): boolean {
  if (tab.slug === '2026/10/blog-post.html' || tab.slug === '') {
    return activeSection === 'home';
  }
  if (tab.slug === 'p/blog-page_548.html') {
    return activeSection === 'meetings';
  }
  if (tab.slug === 'p/blog-page_833.html') {
    return activeSection === 'resources';
  }
  if (tab.slug === 'p/blog-page_23.html') {
    return activeSection === 'projects';
  }
  return activeSection === 'page' && activeSlug === tab.slug;
}

export function Navbar({
  activeSection,
  activeSlug,
  navTabs,
  onSelectSection,
  onSelectTab,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const tabs = navTabs && navTabs.length > 0 ? navTabs : DEFAULT_TABS;

  const handleHome = () => {
    onSelectSection('home');
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabClick = (tab: NavTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="bg-[#d6eaf8] border-b border-[#b9d8ee]">
      <div className="px-4 sm:px-7 py-3.5 sm:py-4 flex items-center justify-between gap-4">
        {/* Blog Robot Icon + Wordmark */}
        <button
          type="button"
          onClick={handleHome}
          className="inline-flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a] rounded-lg"
        >
          <span className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl overflow-hidden bg-[#FFFFFF] border border-[#b9d8ee] p-0.5 shadow-sm shrink-0">
            <SafeImage
              src={BLOG_ROBOT_ICON_URL}
              alt="რობოტიკის კლუბის რობოტი"
              className="w-full h-full object-contain"
            />
          </span>
          <span className="text-lg sm:text-2xl font-bold tracking-tight text-[#1e7898] drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]">
            რობოტიკის კლუბი
          </span>
        </button>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'მენიუს დახურვა' : 'მენიუს გახსნა'}
          className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#FFFFFF]/80 text-[#180f48] hover:bg-[#FFFFFF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a]"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Desktop Top Navigation Bar synced directly with roboticsclub169.blogspot.com PageList */}
      <nav
        aria-label="მთავარი ნავიგაცია"
        className="hidden md:flex flex-wrap items-center gap-1.5 lg:gap-2 px-4 sm:px-7 py-2.5 bg-[#c9e3f5]/55 border-t border-[#b9d8ee]/80 text-sm font-semibold"
      >
        {tabs.map((tab) => {
          const isActive = isTabActive(tab, activeSection, activeSlug);
          return (
            <button
              key={tab.url}
              type="button"
              onClick={() => handleTabClick(tab)}
              className={`px-3 py-2 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a] ${
                isActive
                  ? 'bg-[#FFFFFF] text-[#2b167a] shadow-sm'
                  : 'text-[#1b4965] hover:text-[#2b167a] hover:bg-[#FFFFFF]/65'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#b9d8ee] bg-[#f0f8ff] px-4 py-3">
          <nav aria-label="მობილური ნავიგაცია" className="flex flex-col space-y-1">
            {tabs.map((tab) => {
              const isActive = isTabActive(tab, activeSection, activeSlug);
              return (
                <button
                  key={tab.url}
                  type="button"
                  onClick={() => handleTabClick(tab)}
                  className={`flex items-center min-h-[44px] px-3.5 rounded-lg text-sm text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#d6eaf8] text-[#2b167a] font-bold'
                      : 'text-[#222222] hover:bg-[#e5f1fb] font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
