import { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  ExternalLink,
  Link2,
  Maximize2,
  Play,
  Share2,
  X,
} from 'lucide-react';
import { MainSection, ParsedBlogEntry } from '../types';
import { SafeImage } from './SafeImage';

interface BlogEntryRendererProps {
  entry: ParsedBlogEntry;
  shareSection?: MainSection;
  onNavigateInternalUrl: (url: string) => void;
}

export function BlogEntryRenderer({
  entry,
  shareSection = 'meetings',
  onNavigateInternalUrl,
}: BlogEntryRendererProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [activeArcadeIndex, setActiveArcadeIndex] = useState(0);
  const [arcadeMode, setArcadeMode] = useState<'run' | 'code'>('run');
  const [arcadeModesById, setArcadeModesById] = useState<
    Record<string, 'run' | 'code'>
  >({});
  const [isFullscreenSim, setIsFullscreenSim] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const getShareUrl = () => {
    const params = new URLSearchParams();
    params.set('section', shareSection);
    if (entry.slug) {
      params.set('slug', entry.slug);
    }
    return `${window.location.origin}/?${params.toString()}`;
  };

  const handleCopyShareLink = async () => {
    const url = getShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedShare(true);
        window.setTimeout(() => setCopiedShare(false), 2500);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleNativeShare = async () => {
    const url = getShareUrl();
    const summaryText = entry.paragraphs[0]
      ?.map((r) => r.text)
      .join('')
      .trim()
      .slice(0, 140);

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: entry.title,
          text: summaryText || entry.title,
          url,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    await handleCopyShareLink();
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

  const activeArcadeId = entry.makecodeIds[activeArcadeIndex];
  const isTinkercadMeeting11 = entry.slug === 'p/tinkercad-3d-design.html';
  const isMeeting10Projects = entry.slug === 'p/blog-page_20.html';
  const useExactFlowOrder =
    (entry.slug === 'p/blog-page_02.html' ||
      isTinkercadMeeting11 ||
      isMeeting10Projects) &&
    Boolean(entry.flowBlocks && entry.flowBlocks.length > 0);

  const renderInlineRuns = (runs: ParsedBlogEntry['paragraphs'][number]) =>
    runs.map((run, rIdx) => {
      if (run.href) {
        const isInternal = run.href.includes('roboticsclub169.blogspot.com');
        return (
          <a
            key={rIdx}
            href={run.href}
            target={isInternal ? undefined : '_blank'}
            rel={isInternal ? undefined : 'noopener noreferrer'}
            onClick={(e) => handleLinkClick(e, run.href!)}
            className="text-[#2b167a] hover:text-[#6188dc] font-medium underline underline-offset-4 decoration-[#b9d8ee] hover:decoration-[#6188dc] transition-colors"
          >
            {run.text}
          </a>
        );
      }
      if (run.bold) {
        return (
          <strong key={rIdx} className="font-bold text-[#180f48]">
            {run.text}
          </strong>
        );
      }
      return <span key={rIdx}>{run.text}</span>;
    });

  const renderParagraph = (runs: ParsedBlogEntry['paragraphs'][number], key: string | number) => (
    <p key={key} className="break-words text-[15px] sm:text-base leading-[1.7] text-[#222222]">
      {renderInlineRuns(runs)}
    </p>
  );

  const renderGroupedParagraphs = (
    items: Array<{ runs: ParsedBlogEntry['paragraphs'][number]; listKind?: 'ul' | 'ol' | null }>,
    keyPrefix: string
  ) => {
    const nodes: React.ReactNode[] = [];
    let i = 0;
    while (i < items.length) {
      const kind = items[i].listKind;
      if (kind === 'ul' || kind === 'ol') {
        const startIdx = i;
        const group: typeof items = [];
        while (i < items.length && items[i].listKind === kind) {
          group.push(items[i]);
          i += 1;
        }
        const ListTag = kind === 'ol' ? 'ol' : 'ul';
        nodes.push(
          <ListTag
            key={`${keyPrefix}-list-${startIdx}`}
            className={`${
              kind === 'ol' ? 'list-decimal' : 'list-disc'
            } pl-6 space-y-2 text-[16px] sm:text-[17px] leading-[1.7] text-[#222222]`}
          >
            {group.map((item, gIdx) => (
              <li key={`${keyPrefix}-li-${startIdx + gIdx}`} className="break-words">
                {renderInlineRuns(item.runs)}
              </li>
            ))}
          </ListTag>
        );
      } else {
        nodes.push(renderParagraph(items[i].runs, `${keyPrefix}-p-${i}`));
        i += 1;
      }
    }
    return nodes;
  };

  const renderMakeCodePanel = (
    mcId: string,
    showTabs: boolean,
    independentMode = false
  ) => {
    const currentMode: 'run' | 'code' = independentMode
      ? (arcadeModesById[mcId] ?? 'run')
      : arcadeMode;
    const setMode = (mode: 'run' | 'code') => {
      if (independentMode) {
        setArcadeModesById((prev) => ({ ...prev, [mcId]: mode }));
      } else {
        setArcadeMode(mode);
      }
    };

    return (
      <div className="pt-2 space-y-4">
        {showTabs && (
          <div className="flex flex-wrap items-center gap-1.5">
            {entry.makecodeIds.map((id, idx) => {
              const selected = idx === activeArcadeIndex;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveArcadeIndex(idx);
                    setArcadeMode('run');
                  }}
                  className={`px-3.5 py-2 min-h-[44px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer font-mono tabular-nums ${
                    selected
                      ? 'bg-[#2b167a] border-[#2b167a] text-white'
                      : 'bg-[#f0f8ff] border-[#b9d8ee] text-[#2b167a] hover:bg-[#d6eaf8]'
                  }`}
                >
                  {idx === 0 && entry.makecodeIds.length > 1 ? 'საწყისი' : `პროექტი ${idx + 1}`}
                </button>
              );
            })}
          </div>
        )}

        <div className="bg-[#f0f8ff] border border-[#dce8f5] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono text-[#475569]">
              MakeCode Arcade · {mcId}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMode('run')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border cursor-pointer ${
                  currentMode === 'run'
                    ? 'bg-[#2b167a] border-[#2b167a] text-white'
                    : 'bg-[#FFFFFF] border-[#dce8f5] text-[#222222]'
                }`}
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>სიმულატორი</span>
              </button>

              <button
                type="button"
                onClick={() => setMode('code')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border cursor-pointer ${
                  currentMode === 'code'
                    ? 'bg-[#2b167a] border-[#2b167a] text-white'
                    : 'bg-[#FFFFFF] border-[#dce8f5] text-[#222222]'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>კოდი</span>
              </button>

              <a
                href={`https://arcade.makecode.com/#pub:${mcId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border bg-[#FFFFFF] border-[#dce8f5] text-[#2b167a] hover:text-[#6188dc]"
              >
                <span>რედაქტირება</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="aspect-[4/3] sm:aspect-[16/10] w-full rounded-lg overflow-hidden border border-[#dce8f5] bg-[#180f48]">
            <iframe
              key={`${mcId}-${currentMode}`}
              src={
                currentMode === 'code'
                  ? `https://arcade.makecode.com/---codeembed#pub:${mcId}`
                  : `https://arcade.makecode.com/---run?id=${mcId}`
              }
              title={`MakeCode Arcade ${mcId}`}
              className="w-full h-full border-0"
              loading="lazy"
              allowFullScreen
              sandbox="allow-popups allow-forms allow-scripts allow-same-origin"
            />
          </div>
        </div>
      </div>
    );
  };

  const renderImageCard = (
    item: ParsedBlogEntry['imageItems'][number],
    idx: number,
    fit: 'cover' | 'contain' = 'cover'
  ) => {
    const imgClass =
      fit === 'contain'
        ? 'w-full h-auto max-h-[420px] object-contain mx-auto transition-transform duration-200 group-hover:scale-[1.01]'
        : 'w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]';

    if (item.href) {
      const isInternal = item.href.includes('roboticsclub169.blogspot.com');
      return (
        <a
          key={`${item.src}-${idx}`}
          href={item.href}
          target={isInternal ? undefined : '_blank'}
          rel={isInternal ? undefined : 'noreferrer'}
          onClick={(e) => handleLinkClick(e, item.href!)}
          className="group rounded-xl overflow-hidden bg-[#FFFFFF] border border-[#dce8f5] shadow-[1px_1px_5px_rgba(0,0,0,0.08)] hover:border-[#3399bb] hover:shadow-md transition-all flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a]"
        >
          <div className="aspect-[4/3] w-full overflow-hidden bg-[#f0f8ff] p-1.5 pb-0">
            <div className="w-full h-full overflow-hidden rounded-lg">
              <SafeImage
                src={item.src}
                alt={item.caption ?? `${entry.title} — პროექტი ${idx + 1}`}
                className={imgClass}
              />
            </div>
          </div>
          <div className="px-3 py-2.5 flex items-center justify-between gap-2 bg-[#FFFFFF]">
            <span className="text-sm font-bold text-[#180f48] group-hover:text-[#2b167a] leading-snug">
              {item.caption ?? `პროექტი ${idx + 1}`}
            </span>
            <ExternalLink
              className="w-3.5 h-3.5 shrink-0 text-[#1e7898]"
              aria-hidden="true"
            />
          </div>
        </a>
      );
    }

    return (
      <button
        key={`${item.src}-${idx}`}
        type="button"
        onClick={() => setLightboxIndex(idx)}
        className={`group rounded-lg overflow-hidden bg-[#FFFFFF] p-1.5 border border-[#e2e8e8] shadow-[1px_1px_5px_rgba(0,0,0,0.08)] cursor-pointer flex flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a] ${
          fit === 'contain' ? 'w-full' : ''
        }`}
      >
        <div
          className={
            fit === 'contain'
              ? 'w-full overflow-hidden rounded bg-[#f8fbff]'
              : 'aspect-[4/3] w-full overflow-hidden rounded'
          }
        >
          <SafeImage
            src={item.src}
            alt={item.caption ?? `${entry.title} — ფოტო ${idx + 1}`}
            className={imgClass}
          />
        </div>
        {item.caption && (
          <span className="mt-1.5 px-1 text-xs sm:text-sm font-semibold text-[#180f48] leading-snug">
            {item.caption}
          </span>
        )}
      </button>
    );
  };

  const renderFlowBlocks = (blocks: NonNullable<ParsedBlogEntry['flowBlocks']>) => {
    const nodes: React.ReactNode[] = [];
    let i = 0;

    while (i < blocks.length) {
      const block = blocks[i];

      // Student project section in Meeting #10 Projects: student name followed by their MakeCode Arcade project(s)
      if (isMeeting10Projects && block.type === 'paragraph') {
        const startIdx = i;
        const studentRuns = block.runs;
        i += 1;

        const studentProjects: string[] = [];
        while (i < blocks.length && blocks[i].type === 'makecode') {
          studentProjects.push((blocks[i] as { type: 'makecode'; id: string }).id);
          i += 1;
        }

        nodes.push(
          <div
            key={`flow-m10-student-${startIdx}`}
            className="bg-[#f8fbff] border border-[#dce8f5] rounded-xl p-4 sm:p-5 space-y-3"
          >
            <h3 className="break-words text-base sm:text-lg font-bold text-[#180f48] leading-snug">
              {renderInlineRuns(studentRuns)}
            </h3>

            {studentProjects.length > 0 && (
              <div className="space-y-3">
                {studentProjects.map((mcId) => (
                  <div key={`m10-mc-${mcId}`}>
                    {renderMakeCodePanel(mcId, false, true)}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
        continue;
      }

      // Student project section in Meeting #11: student name + link followed by their screenshot(s)
      if (
        isTinkercadMeeting11 &&
        block.type === 'paragraph' &&
        block.runs.some((r) => Boolean(r.href && !r.href.includes('roboticsclub169.blogspot.com')))
      ) {
        const startIdx = i;
        const studentRuns = block.runs;
        i += 1;

        const studentImages: number[] = [];
        while (i < blocks.length && blocks[i].type === 'image') {
          const imgBlock = blocks[i] as { type: 'image'; index: number };
          studentImages.push(imgBlock.index);
          i += 1;
        }

        const extraNotes: ParsedBlogEntry['paragraphs'][number][] = [];
        while (
          i < blocks.length &&
          blocks[i].type === 'paragraph' &&
          !(blocks[i] as { type: 'paragraph'; runs: ParsedBlogEntry['paragraphs'][number] }).runs.some(
            (r) => Boolean(r.href)
          )
        ) {
          const noteBlock = blocks[i] as {
            type: 'paragraph';
            runs: ParsedBlogEntry['paragraphs'][number];
          };
          extraNotes.push(noteBlock.runs);
          i += 1;
        }

        nodes.push(
          <div
            key={`flow-student-${startIdx}`}
            className="bg-[#f8fbff] border border-[#dce8f5] rounded-xl p-4 sm:p-5 space-y-3"
          >
            <p className="break-words text-[15px] sm:text-base leading-[1.7] font-semibold text-[#180f48] flex flex-wrap items-center gap-x-1.5 gap-y-1">
              {renderInlineRuns(studentRuns)}
            </p>

            {extraNotes.map((noteRuns, nIdx) => (
              <p
                key={`flow-student-note-${startIdx}-${nIdx}`}
                className="text-sm italic text-[#595959]"
              >
                {renderInlineRuns(noteRuns)}
              </p>
            ))}

            {studentImages.length === 1 && entry.imageItems[studentImages[0]] && (
              <div className="max-w-xl">
                {renderImageCard(entry.imageItems[studentImages[0]], studentImages[0], 'contain')}
              </div>
            )}

            {studentImages.length > 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {studentImages.map((imgIdx) =>
                  entry.imageItems[imgIdx]
                    ? renderImageCard(entry.imageItems[imgIdx], imgIdx, 'contain')
                    : null
                )}
              </div>
            )}
          </div>
        );
        continue;
      }

      if (block.type === 'paragraph') {
        if (block.listKind === 'ul' || block.listKind === 'ol') {
          const startIdx = i;
          const kind = block.listKind;
          const group: ParsedBlogEntry['paragraphs'][number][] = [];
          while (i < blocks.length) {
            const cur = blocks[i];
            if (cur.type === 'paragraph' && cur.listKind === kind) {
              group.push(cur.runs);
              i += 1;
            } else {
              break;
            }
          }
          const ListTag = kind === 'ol' ? 'ol' : 'ul';
          nodes.push(
            <ListTag
              key={`flow-list-${startIdx}`}
              className={`${
                kind === 'ol' ? 'list-decimal' : 'list-disc'
              } pl-6 space-y-2 text-[16px] sm:text-[17px] leading-[1.7] text-[#222222]`}
            >
              {group.map((runs, gIdx) => (
                <li key={`flow-li-${startIdx + gIdx}`} className="break-words">
                  {renderInlineRuns(runs)}
                </li>
              ))}
            </ListTag>
          );
          continue;
        }

        if (isTinkercadMeeting11 && i === 0) {
          nodes.push(
            <h3
              key={`flow-h-${i}`}
              className="text-lg sm:text-xl font-bold text-[#180f48] leading-snug"
            >
              {renderInlineRuns(block.runs)}
            </h3>
          );
          i += 1;
          continue;
        }

        nodes.push(renderParagraph(block.runs, `flow-p-${i}`));
        i += 1;
        continue;
      }

      if (block.type === 'youtube') {
        nodes.push(
          <div
            key={`flow-yt-${i}`}
            className="aspect-video w-full rounded-xl overflow-hidden border border-[#dce8f5] bg-[#180f48]"
          >
            <iframe
              src={block.src}
              title={`${entry.title} ვიდეო`}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        );
        i += 1;
        continue;
      }

      if (block.type === 'bloggerVideo') {
        nodes.push(
          <div
            key={`flow-bv-${i}`}
            className="aspect-video w-full rounded-xl overflow-hidden border border-[#dce8f5] bg-[#180f48]"
          >
            <iframe
              src={block.src}
              title={`${entry.title} კლუბის ვიდეო`}
              className="w-full h-full border-0"
              allowFullScreen
            />
          </div>
        );
        i += 1;
        continue;
      }

      if (block.type === 'image') {
        const startIdx = i;
        const imageIndices: number[] = [];
        while (i < blocks.length && blocks[i].type === 'image') {
          imageIndices.push((blocks[i] as { type: 'image'; index: number }).index);
          i += 1;
        }

        if (imageIndices.length === 1) {
          const item = entry.imageItems[imageIndices[0]];
          if (item) {
            nodes.push(
              <div key={`flow-img-${startIdx}`} className="max-w-xl mx-auto">
                {renderImageCard(item, imageIndices[0])}
              </div>
            );
          }
        } else if (imageIndices.length === 2) {
          nodes.push(
            <div
              key={`flow-img-pair-${startIdx}`}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4"
            >
              {imageIndices.map((idx) =>
                entry.imageItems[idx] ? renderImageCard(entry.imageItems[idx], idx) : null
              )}
            </div>
          );
        } else {
          nodes.push(
            <div
              key={`flow-img-gallery-${startIdx}`}
              className="pt-5 border-t border-[#e8f0f8]"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                {imageIndices.map((idx) =>
                  entry.imageItems[idx] ? renderImageCard(entry.imageItems[idx], idx) : null
                )}
              </div>
            </div>
          );
        }
        continue;
      }

      if (block.type === 'makecode') {
        nodes.push(
          <div key={`flow-mc-${i}`}>
            {renderMakeCodePanel(block.id, false, isMeeting10Projects)}
          </div>
        );
        i += 1;
        continue;
      }

      i += 1;
    }

    return nodes;
  };

  return (
    <article className="bg-[#FFFFFF] border border-[#dce8f5] rounded-xl overflow-hidden shadow-[0_1px_6px_rgba(24,15,72,0.06)]">
      {/* Header */}
      <div className="px-5 py-5 sm:px-7 sm:py-6 border-b border-[#e8f0f8]">
        {entry.publishedFormatted && (
          <div className="text-xs font-bold text-[#595959] mb-1">
            {entry.publishedFormatted}
          </div>
        )}
        <h2 className="text-xl sm:text-2xl font-bold text-[#1e7898] leading-snug">
          {entry.title}
        </h2>
      </div>

      {/* Standalone Interactive HTML Page (e.g., Aerolab / Airplane Instruction) */}
      {entry.standaloneHtml ? (
        <div className="p-4 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#595959]">
              ინტერაქტიული გვერდი ბლოგიდან
            </span>
            <button
              type="button"
              onClick={() => setIsFullscreenSim(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-[#2b167a] bg-[#f0f8ff] border border-[#b9d8ee] hover:bg-[#d6eaf8] rounded-lg transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>მთელ ეკრანზე</span>
            </button>
          </div>
          <div className="w-full rounded-xl overflow-hidden border border-[#dce8f5] bg-[#FFFFFF]">
            <iframe
              srcDoc={entry.standaloneHtml}
              title={entry.title}
              className="w-full min-h-[680px] border-0"
              sandbox="allow-scripts allow-forms allow-same-origin"
            />
          </div>
        </div>
      ) : useExactFlowOrder && entry.flowBlocks ? (
        <div className="p-5 sm:p-7 space-y-5">
          {renderFlowBlocks(entry.flowBlocks)}
        </div>
      ) : (
        <div className="p-5 sm:p-7 space-y-6">
          {/* 1. YouTube & Blogger Videos (right below title, matching the blog) */}
          {(entry.youtubeEmbeds.length > 0 || entry.bloggerVideoEmbeds.length > 0) && (
            <div className="space-y-4">
              {entry.youtubeEmbeds.map((src, idx) => (
                <div
                  key={`yt-${idx}`}
                  className="aspect-video w-full rounded-xl overflow-hidden border border-[#dce8f5] bg-[#180f48]"
                >
                  <iframe
                    src={src}
                    title={`${entry.title} ვიდეო ${idx + 1}`}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ))}

              {entry.bloggerVideoEmbeds.map((src, idx) => (
                <div
                  key={`bv-${idx}`}
                  className="aspect-video w-full rounded-xl overflow-hidden border border-[#dce8f5] bg-[#180f48]"
                >
                  <iframe
                    src={src}
                    title={`${entry.title} კლუბის ვიდეო ${idx + 1}`}
                    className="w-full h-full border-0"
                    allowFullScreen
                  />
                </div>
              ))}
            </div>
          )}

          {/* 2. Verbatim Article Paragraphs & Lists */}
          {entry.paragraphs.length > 0 && (
            <div className="space-y-4">
              {renderGroupedParagraphs(
                entry.paragraphs.map((runs, idx) => ({
                  runs,
                  listKind: entry.paragraphListKinds?.[idx] ?? null,
                })),
                'body'
              )}
            </div>
          )}

          {/* MakeCode Arcade Projects (if page contains MakeCode embeds) */}
          {entry.makecodeIds.length > 0 &&
            activeArcadeId &&
            renderMakeCodePanel(activeArcadeId, entry.makecodeIds.length > 1)}

          {/* 3. Real Club Photos / Captioned Student Projects from Blog (at the bottom) */}
          {entry.imageItems.length > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                {entry.imageItems.map((item, idx) => renderImageCard(item, idx))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Share Bar */}
      <div className="px-5 py-4 sm:px-7 border-t border-[#e8f0f8] bg-[#f8fbff] flex flex-wrap items-center justify-end gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-white bg-[#2b167a] hover:bg-[#1e0f58] rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a]"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            <span>გაზიარება</span>
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-[#2b167a] bg-[#FFFFFF] border border-[#b9d8ee] hover:bg-[#d6eaf8] rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b167a]"
          >
            {copiedShare ? (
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

      {/* Photo Lightbox */}
      {lightboxIndex !== null && entry.imageItems[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/90 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="დახურვა"
            className="absolute top-4 right-4 w-11 h-11 inline-flex items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {entry.imageItems.length > 1 && (
            <>
              <button
                type="button"
                aria-label="წინა ფოტო"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex(
                    (lightboxIndex - 1 + entry.imageItems.length) %
                      entry.imageItems.length
                  );
                }}
                className="absolute left-3 sm:left-6 w-11 h-11 inline-flex items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              <button
                type="button"
                aria-label="შემდეგი ფოტო"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % entry.imageItems.length);
                }}
                className="absolute right-3 sm:right-6 w-11 h-11 inline-flex items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div
            className="max-w-4xl max-h-[85vh] overflow-hidden rounded-xl flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={entry.imageItems[lightboxIndex].src}
              alt={
                entry.imageItems[lightboxIndex].caption ??
                `${entry.title} — ფოტო ${lightboxIndex + 1}`
              }
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[80vh] object-contain rounded-xl"
            />
            {entry.imageItems[lightboxIndex].caption && (
              <div className="text-sm font-semibold text-white text-center px-3 py-1.5 rounded-lg bg-black/50">
                {entry.imageItems[lightboxIndex].caption}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Simulator Modal */}
      {isFullscreenSim && entry.standaloneHtml && (
        <div
          className="fixed inset-0 z-50 bg-[#FFFFFF] flex flex-col"
          role="dialog"
          aria-modal="true"
        >
          <div className="h-14 px-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <span className="text-sm font-bold text-[#0F172A] truncate">
              {entry.title}
            </span>
            <button
              type="button"
              onClick={() => setIsFullscreenSim(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>დახურვა</span>
            </button>
          </div>
          <iframe
            srcDoc={entry.standaloneHtml}
            title={entry.title}
            className="flex-1 w-full border-0"
            sandbox="allow-scripts allow-forms allow-same-origin"
          />
        </div>
      )}
    </article>
  );
}
