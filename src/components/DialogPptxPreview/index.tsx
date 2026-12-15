'use client';

import { Button, Modal, Spinner } from '@heroui/react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { PreviewHeaderActions } from '@/components/PreviewHeaderActions';
import { fetchAuthedBlob } from '@/lib/download';
import {
  MAX_PPTX_PREVIEW_SLIDES,
  parsePptxPresentation,
  type PptxParagraph,
  type PptxPresentationPreview,
  type PptxSlideElement,
  type PptxSlidePreview,
} from '@/lib/parsers/parsePptx';
import { useAppSelector } from '@/redux/hooks';

type DialogPptxPreviewProps = {
  filename: string;
  /** JWT-защищённый URL для просмотра (inline). Не нужен, если передан `blob`. */
  url?: string;
  /** Уже скачанный файл. Чат AI держит вложение в памяти, без URL. */
  blob?: Blob;
  /** JWT-защищённый URL для скачивания; по умолчанию = `url`. */
  downloadUrl?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  heading?: ReactNode;
  actions?: ReactNode;
  onSaveToPersonal?: () => void | Promise<unknown>;
};

const PRINT_STYLES = [
  '@page{margin:10mm}',
  '*{box-sizing:border-box}',
  'body{margin:0;font-family:sans-serif;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
  '[data-pptx-deck]{display:flex;flex-direction:column;gap:12px}',
  '[data-pptx-slide]{break-inside:avoid;page-break-after:always;margin-bottom:12px;display:flex;flex-direction:column;gap:4px}',
  '[data-pptx-slide]:last-child{page-break-after:auto}',
  '[data-pptx-label]{font-size:11px;color:#71717a}',
  '[data-pptx-canvas]{position:relative;width:100%;overflow:hidden;border:1px solid #d4d4d8;border-radius:8px}',
  '[data-pptx-bg]{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}',
  '[data-pptx-el="shape"]{display:flex;flex-direction:column;overflow:hidden;padding:0.5cqw 0.8cqw}',
  '[data-pptx-el="image"]{overflow:hidden}',
  '[data-pptx-el="image"] img{width:100%;height:100%;object-fit:contain;display:block}',
  '[data-pptx-el="table"]{overflow:hidden}',
  '[data-pptx-el="table"] table{width:100%;height:100%;border-collapse:collapse}',
  '[data-pptx-el="table"] td{border:1px solid rgba(0,0,0,0.15);padding:0.4cqw 0.6cqw;vertical-align:top}',
  '[data-pptx-canvas] p,[data-pptx-overflow] p{margin:0;line-height:1.25;white-space:pre-wrap;word-break:break-word}',
  '[data-pptx-unpositioned]{position:relative;display:flex;flex-direction:column;justify-content:center;gap:4px;width:100%;height:100%;padding:4cqw}',
  '[data-pptx-overflow]{display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid #e4e4e7;border-radius:8px}',
].join('');

function isDarkColor(color?: string): boolean {
  if (!color) return false;
  let r: number;
  let g: number;
  let b: number;
  if (/^#[0-9a-fA-F]{6}$/.test(color)) {
    r = Number.parseInt(color.slice(1, 3), 16);
    g = Number.parseInt(color.slice(3, 5), 16);
    b = Number.parseInt(color.slice(5, 7), 16);
  } else {
    const match = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (!match) return false;
    r = Number(match[1]);
    g = Number(match[2]);
    b = Number(match[3]);
  }
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

function renderParagraphs(
  paragraphs: PptxParagraph[],
  widthPt: number,
  defaultFontSizePt: number,
) {
  return paragraphs.map((paragraph, pIndex) => {
    const paddingLeft = paragraph.level > 0 ? `${paragraph.level * 1.4}em` : undefined;
    return (
      <p
        key={pIndex}
        className="m-0 leading-[1.25] whitespace-pre-wrap break-words"
        style={{
          textAlign: paragraph.align,
          paddingLeft,
          fontSize: `calc(${defaultFontSizePt} / ${widthPt} * 100cqw)`,
        }}
      >
        {paragraph.bullet ? <span className="mr-[0.35em]">{paragraph.bullet}</span> : null}
        {paragraph.runs.map((run, rIndex) => {
          if (run.text === '\n') return <br key={rIndex} />;
          const style: CSSProperties = {
            fontWeight: run.bold ? 700 : undefined,
            fontStyle: run.italic ? 'italic' : undefined,
            textDecoration: run.underline ? 'underline' : undefined,
            color: run.color,
            fontSize: run.fontSizePt
              ? `calc(${run.fontSizePt} / ${widthPt} * 100cqw)`
              : undefined,
          };
          return (
            <span key={rIndex} style={style}>
              {run.text}
            </span>
          );
        })}
      </p>
    );
  });
}

function renderSlideElement(
  element: PptxSlideElement,
  index: number,
  widthPt: number,
  slideIsDark: boolean,
) {
  const positionedStyle: CSSProperties | undefined = element.box
    ? {
      position: 'absolute',
      left: `${element.box.left}%`,
      top: `${element.box.top}%`,
      width: `${element.box.width}%`,
      height: `${element.box.height}%`,
    }
    : undefined;

  if (element.kind === 'image') {
    return (
      <div
        key={index}
        data-pptx-el="image"
        className={element.box ? 'overflow-hidden' : 'my-2 flex justify-center'}
        style={positionedStyle}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- локальный blob URL из .pptx */}
        <img
          src={element.src}
          alt={element.alt}
          className={element.box ? 'size-full object-contain' : 'max-h-[40cqw] max-w-full object-contain'}
        />
      </div>
    );
  }

  if (element.kind === 'table') {
    return (
      <div
        key={index}
        data-pptx-el="table"
        className={element.box ? 'overflow-hidden' : 'my-2 overflow-x-auto'}
        style={positionedStyle}
      >
        <table className="size-full border-collapse text-[#111827]">
          <tbody>
            {element.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    colSpan={cell.colSpan > 1 ? cell.colSpan : undefined}
                    rowSpan={cell.rowSpan > 1 ? cell.rowSpan : undefined}
                    className="border border-black/15 px-[0.6cqw] py-[0.4cqw] align-top"
                    style={{
                      backgroundColor: cell.fill,
                      color: isDarkColor(cell.fill) ? '#f9fafb' : '#111827',
                    }}
                  >
                    {renderParagraphs(cell.paragraphs, widthPt, 12)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const justifyContent =
    element.verticalAlign === 'middle'
      ? 'center'
      : element.verticalAlign === 'bottom'
        ? 'flex-end'
        : 'flex-start';

  const shapeIsDark = element.fill ? isDarkColor(element.fill) : slideIsDark;
  const defaultTextColor = shapeIsDark ? '#f9fafb' : '#111827';

  return (
    <div
      key={index}
      data-pptx-el="shape"
      className={
        element.box
          ? 'flex flex-col overflow-hidden px-[0.8cqw] py-[0.5cqw]'
          : 'my-1.5 flex flex-col px-[2cqw] py-[0.5cqw]'
      }
      style={{
        ...positionedStyle,
        color: defaultTextColor,
        backgroundColor: element.fill,
        border: element.stroke ? `1px solid ${element.stroke}` : undefined,
        justifyContent,
      }}
    >
      {renderParagraphs(element.paragraphs, widthPt, element.defaultFontSizePt)}
    </div>
  );
}

function SlideCanvas({
  slide,
  widthPt,
  heightPt,
}: {
  slide: PptxSlidePreview;
  widthPt: number;
  heightPt: number;
}) {
  const positioned = slide.elements.filter((el) => el.box !== null);
  const unpositioned = slide.elements.filter((el) => el.box === null);
  const isEmpty = slide.elements.length === 0 && !slide.backgroundImage;
  const slideBg = slide.background ?? '#ffffff';
  const slideIsDark = isDarkColor(slideBg);

  return (
    <>
      <div
        data-pptx-canvas=""
        className="border-border relative w-full overflow-hidden rounded-xl border shadow-sm"
        style={{
          aspectRatio: `${widthPt} / ${heightPt}`,
          backgroundColor: slideBg,
          containerType: 'inline-size',
        }}
      >
        {slide.backgroundImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- фон слайда из .pptx
          <img
            src={slide.backgroundImage}
            alt=""
            data-pptx-bg=""
            className="pointer-events-none absolute inset-0 size-full object-cover"
          />
        ) : null}

        {positioned.map((element, index) =>
          renderSlideElement(element, index, widthPt, slideIsDark),
        )}

        {positioned.length === 0 && unpositioned.length > 0 ? (
          <div
            data-pptx-unpositioned=""
            className="relative flex size-full flex-col justify-center gap-1 p-[4cqw]"
          >
            {unpositioned.map((element, index) =>
              renderSlideElement(element, index, widthPt, slideIsDark),
            )}
          </div>
        ) : null}

        {isEmpty ? (
          <div className="text-muted flex size-full items-center justify-center text-sm">
            Пустой слайд
          </div>
        ) : null}
      </div>

      {positioned.length > 0 && unpositioned.length > 0 ? (
        <div
          data-pptx-overflow=""
          className="border-border bg-surface/80 flex flex-col gap-1 rounded-xl border p-2"
          style={{ containerType: 'inline-size' }}
        >
          {unpositioned.map((element, index) =>
            renderSlideElement(element, positioned.length + index, widthPt, false),
          )}
        </div>
      ) : null}
    </>
  );
}

function waitForImages(doc: Document, timeoutMs = 2000): Promise<void> {
  const images = Array.from(doc.images);
  if (images.length === 0) return Promise.resolve();
  const pending = images.map((img) => {
    if (img.complete) return Promise.resolve();
    return new Promise<void>((resolve) => {
      img.addEventListener('load', () => resolve(), { once: true });
      img.addEventListener('error', () => resolve(), { once: true });
    });
  });
  return Promise.race([
    Promise.all(pending).then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

export function DialogPptxPreview({
  filename,
  url,
  blob,
  downloadUrl = url,
  isOpen,
  onOpenChange,
  heading,
  actions,
  onSaveToPersonal,
}: DialogPptxPreviewProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const effectiveToken = blob ? null : accessToken;
  const filenameRef = useRef(filename);
  useLayoutEffect(() => {
    filenameRef.current = filename;
  }, [filename]);

  const [presentation, setPresentation] = useState<PptxPresentationPreview | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const deckRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    if (!isOpen) {
      setPresentation(null);
      setErrorMessage(null);
      setLoading(false);
      setActiveSlide(0);
      return;
    }

    if (!blob && (!url || !effectiveToken)) {
      setPresentation(null);
      setErrorMessage('Не удалось загрузить презентацию');
      setLoading(false);
      return;
    }

    let cancelled = false;
    let urlsToRevoke: string[] = [];

    setPresentation(null);
    setErrorMessage(null);
    setLoading(true);
    setActiveSlide(0);

    const source = blob ? Promise.resolve(blob) : fetchAuthedBlob(url as string);

    void source
      .then((data) => parsePptxPresentation(data, { filename: filenameRef.current }))
      .then((parsed) => {
        urlsToRevoke = parsed.objectUrls;
        if (cancelled) {
          for (const objUrl of urlsToRevoke) URL.revokeObjectURL(objUrl);
          return;
        }
        setPresentation(parsed);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error && error.message
              ? error.message
              : 'Не удалось загрузить презентацию',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      for (const objUrl of urlsToRevoke) URL.revokeObjectURL(objUrl);
    };
  }, [blob, effectiveToken, isOpen, url]);

  const jumpToSlide = (index: number) => {
    setActiveSlide(index);
    slideRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePrint = () => {
    const deck = deckRef.current;
    if (!deck) return;

    const win = window.open('', '_blank');
    if (!win) return;

    win.document.head.innerHTML = `<style>${PRINT_STYLES}</style>`;
    win.document.title = filename;
    win.document.body.innerHTML = deck.outerHTML;
    void waitForImages(win.document).then(() => {
      if (win.closed) return;
      win.focus();
      win.print();
    });
  };

  const slides = presentation?.slides ?? [];
  const truncated = presentation != null && presentation.totalSlides > MAX_PPTX_PREVIEW_SLIDES;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[85dvh] max-h-full flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:shadow-none sm:max-w-[min(96vw,1200px)]">
          <Modal.CloseTrigger />
          <Modal.Header className="gap-2 pe-10">
            <Modal.Heading className={heading ? 'min-w-0 flex-1' : 'min-w-0 flex-1 truncate'}>
              {heading ?? filename}
            </Modal.Heading>
            <PreviewHeaderActions
              actions={actions}
              blob={blob}
              downloadUrl={downloadUrl}
              filename={filename}
              isPrintDisabled={slides.length === 0}
              onPrint={handlePrint}
              onSaveToPersonal={onSaveToPersonal}
            />
          </Modal.Header>
          <Modal.Body className="relative flex min-h-0 flex-1 flex-col items-stretch gap-2 !overflow-hidden">
            {loading ? (
              <div className="absolute inset-0 z-10 flex items-center justify-center">
                <Spinner color="accent" size="lg" />
              </div>
            ) : null}

            {errorMessage ? (
              <div className="flex flex-1 items-center justify-center p-4">
                <p className="text-muted text-sm">{errorMessage}</p>
              </div>
            ) : null}

            {slides.length > 1 ? (
              <div className="flex shrink-0 flex-nowrap items-center gap-1 overflow-x-auto pb-1">
                {slides.map((slide, index) => (
                  <Button
                    key={slide.index}
                    className="shrink-0"
                    size="sm"
                    variant={index === activeSlide ? 'primary' : 'ghost'}
                    onPress={() => jumpToSlide(index)}
                  >
                    {slide.index}
                  </Button>
                ))}
              </div>
            ) : null}

            {truncated ? (
              <p className="text-muted shrink-0 text-xs">
                Показаны первые {MAX_PPTX_PREVIEW_SLIDES} слайдов из {presentation.totalSlides}
              </p>
            ) : null}

            {presentation && slides.length === 0 ? (
              <div className="flex flex-1 items-center justify-center p-4">
                <p className="text-muted text-sm">В презентации нет слайдов</p>
              </div>
            ) : null}

            {presentation && slides.length > 0 ? (
              <div className="bg-surface-secondary/40 min-h-0 flex-1 overflow-y-auto rounded-xl p-3 sm:p-5">
                <div
                  ref={deckRef}
                  data-pptx-deck=""
                  className="mx-auto flex max-w-[960px] flex-col gap-5"
                >
                  {slides.map((slide, index) => (
                    <section
                      key={slide.index}
                      ref={(node) => {
                        slideRefs.current[index] = node;
                      }}
                      data-pptx-slide={slide.index}
                      className="flex flex-col gap-1.5"
                    >
                      <span data-pptx-label="" className="text-muted text-xs font-medium">
                        Слайд {slide.index} из {presentation.totalSlides}
                      </span>
                      <SlideCanvas
                        heightPt={presentation.heightPt}
                        slide={slide}
                        widthPt={presentation.widthPt}
                      />
                    </section>
                  ))}
                </div>
              </div>
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
