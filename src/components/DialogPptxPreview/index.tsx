'use client';

import { Button, Modal, Spinner } from '@heroui/react';
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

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
            <Fragment key={rIndex}>
              <span style={style}>{run.text}</span>
            </Fragment>
          );
        })}
      </p>
    );
  });
}

function renderSlideElement(element: PptxSlideElement, index: number, widthPt: number) {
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
                    style={{ backgroundColor: cell.fill }}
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

  return (
    <div
      key={index}
      className={
        element.box
          ? 'flex flex-col overflow-hidden px-[0.8cqw] py-[0.5cqw] text-[#111827]'
          : 'my-1.5 flex flex-col px-[2cqw] py-[0.5cqw] text-[#111827]'
      }
      style={{
        ...positionedStyle,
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

  return (
    <div
      className="border-border relative w-full overflow-hidden rounded-xl border shadow-sm"
      style={{
        aspectRatio: `${widthPt} / ${heightPt}`,
        backgroundColor: slide.background ?? '#ffffff',
        containerType: 'inline-size',
      }}
    >
      {slide.backgroundImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- фон слайда из .pptx
        <img
          src={slide.backgroundImage}
          alt=""
          className="pointer-events-none absolute inset-0 size-full object-cover"
        />
      ) : null}

      {positioned.map((element, index) => renderSlideElement(element, index, widthPt))}

      {unpositioned.length > 0 ? (
        <div className="relative flex size-full flex-col justify-center gap-1 p-[4cqw]">
          {unpositioned.map((element, index) =>
            renderSlideElement(element, positioned.length + index, widthPt),
          )}
        </div>
      ) : null}

      {isEmpty ? (
        <div className="text-muted flex size-full items-center justify-center text-sm">
          Пустой слайд
        </div>
      ) : null}
    </div>
  );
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

    if (!blob && (!url || !accessToken)) {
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
      .then((data) => parsePptxPresentation(data, { filename }))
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
  }, [accessToken, blob, filename, isOpen, url]);

  const jumpToSlide = (index: number) => {
    setActiveSlide(index);
    slideRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePrint = () => {
    const deck = deckRef.current;
    if (!deck) return;

    const win = window.open('', '_blank');
    if (!win) return;

    win.document.title = filename;
    win.document.head.innerHTML =
      '<style>@page{margin:10mm}body{margin:0;font-family:sans-serif;background:#fff}[data-pptx-slide]{break-inside:avoid;page-break-after:always;margin-bottom:12px}[data-pptx-slide]:last-child{page-break-after:auto}</style>';
    win.document.body.innerHTML = deck.outerHTML;
    win.focus();
    win.print();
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
              <p className="text-muted text-sm">{errorMessage}</p>
            ) : null}

            {slides.length > 1 ? (
              <div className="flex flex-wrap items-center gap-1">
                {slides.map((slide, index) => (
                  <Button
                    key={slide.index}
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
              <p className="text-muted text-xs">
                Показаны первые {MAX_PPTX_PREVIEW_SLIDES} слайдов из {presentation.totalSlides}
              </p>
            ) : null}

            {presentation && slides.length === 0 ? (
              <p className="text-muted text-sm">В презентации нет слайдов</p>
            ) : null}

            {presentation && slides.length > 0 ? (
              <div className="bg-surface-secondary/40 min-h-0 flex-1 overflow-y-auto rounded-xl p-3 sm:p-5">
                <div ref={deckRef} className="mx-auto flex max-w-[960px] flex-col gap-5">
                  {slides.map((slide, index) => (
                    <section
                      key={slide.index}
                      ref={(node) => {
                        slideRefs.current[index] = node;
                      }}
                      data-pptx-slide={slide.index}
                      className="flex flex-col gap-1.5"
                    >
                      <span className="text-muted text-xs font-medium">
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
