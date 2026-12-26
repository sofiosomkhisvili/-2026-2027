export type MainSection = 'home' | 'meetings' | 'resources' | 'projects' | 'page';

export interface NavTab {
  label: string;
  url: string;
  slug: string;
}

export interface RawBlogEntry {
  id: string;
  kind: 'post' | 'page';
  title: string;
  published: string;
  updated: string;
  url: string;
  rawHtml: string;
}

export interface BlogSnapshot {
  syncedAt: string;
  blogTitle: string;
  posts: RawBlogEntry[];
  pages: RawBlogEntry[];
  bloggerVideos: Record<string, string[]>;
  navTabs?: NavTab[];
}

export interface InlineRun {
  text: string;
  bold?: boolean;
  href?: string;
}

export interface ParsedLink {
  label: string;
  href: string;
  isInternalBlog: boolean;
}

export interface ParsedImageItem {
  src: string;
  caption?: string;
  href?: string;
}

export type ParsedFlowBlock =
  | { type: 'paragraph'; runs: InlineRun[]; listKind?: 'ul' | 'ol' }
  | { type: 'image'; index: number }
  | { type: 'youtube'; src: string }
  | { type: 'bloggerVideo'; src: string }
  | { type: 'makecode'; id: string };

export interface ParsedBlogEntry {
  id: string;
  kind: 'post' | 'page';
  title: string;
  published: string;
  publishedFormatted: string;
  url: string;
  slug: string;
  paragraphs: InlineRun[][];
  paragraphListKinds?: Array<'ul' | 'ol' | null>;
  images: string[];
  imageItems: ParsedImageItem[];
  youtubeEmbeds: string[];
  bloggerVideoEmbeds: string[];
  makecodeIds: string[];
  links: ParsedLink[];
  flowBlocks?: ParsedFlowBlock[];
  standaloneHtml?: string;
}
