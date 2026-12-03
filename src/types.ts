export type MainSection = 'home' | 'meetings' | 'resources' | 'projects';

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

export interface ParsedBlogEntry {
  id: string;
  kind: 'post' | 'page';
  title: string;
  published: string;
  publishedFormatted: string;
  url: string;
  slug: string;
  paragraphs: InlineRun[][];
  images: string[];
  imageItems: ParsedImageItem[];
  youtubeEmbeds: string[];
  bloggerVideoEmbeds: string[];
  makecodeIds: string[];
  links: ParsedLink[];
  standaloneHtml?: string;
}
