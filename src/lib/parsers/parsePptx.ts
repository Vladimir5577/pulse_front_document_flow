/**
 * Разбор .pptx (OOXML zip + XML) в слайды для быстрого предпросмотра в браузере.
 * Использует уже установленный jszip (зависимость docx-preview).
 */

import { isOleCompound } from './oleCfb';

// ponytail: первые 100 слайдов — если появятся гигантские презентации, перевести на ленивый разбор.
export const MAX_PPTX_PREVIEW_SLIDES = 100;

const DEFAULT_SLIDE_WIDTH_EMU = 12_192_000; // 16:9 (960pt)
const DEFAULT_SLIDE_HEIGHT_EMU = 6_858_000; // 16:9 (540pt)
const EMU_PER_PT = 12_700;

const SAFE_IMAGE_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
};

type ZipArchive = Awaited<ReturnType<typeof openZip>>;

type EmuBox = {
  x: number;
  y: number;
  cx: number;
  cy: number;
};

type GroupTransform = {
  offX: number;
  offY: number;
  chOffX: number;
  chOffY: number;
  scaleX: number;
  scaleY: number;
};

export type PptxBoxPercent = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type PptxTextRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSizePt?: number;
  color?: string;
};

export type PptxParagraph = {
  align?: 'left' | 'center' | 'right' | 'justify';
  bullet?: string;
  level: number;
  runs: PptxTextRun[];
};

export type PptxShapeElement = {
  kind: 'shape';
  box: PptxBoxPercent | null;
  fill?: string;
  stroke?: string;
  paragraphs: PptxParagraph[];
  defaultFontSizePt: number;
  verticalAlign?: 'top' | 'middle' | 'bottom';
};

export type PptxImageElement = {
  kind: 'image';
  box: PptxBoxPercent | null;
  src: string;
  alt: string;
};

export type PptxTableCell = {
  paragraphs: PptxParagraph[];
  fill?: string;
  colSpan: number;
  rowSpan: number;
};

export type PptxTableElement = {
  kind: 'table';
  box: PptxBoxPercent | null;
  rows: PptxTableCell[][];
};

export type PptxSlideElement = PptxShapeElement | PptxImageElement | PptxTableElement;

export type PptxSlidePreview = {
  index: number;
  background?: string;
  backgroundImage?: string;
  elements: PptxSlideElement[];
};

export type PptxPresentationPreview = {
  widthPt: number;
  heightPt: number;
  slides: PptxSlidePreview[];
  totalSlides: number;
  /** Object URLs изображений внутри презентации — нужно освободить через URL.revokeObjectURL. */
  objectUrls: string[];
};

type ThemeColors = Record<string, string>;

type LayoutPlaceholders = {
  byIdx: Map<string, EmuBox>;
  byType: Map<string, EmuBox>;
};

async function openZip(data: Blob, filename?: string) {
  const { default: JSZip } = await import('jszip');
  try {
    return await JSZip.loadAsync(data);
  } catch {
    throw new Error(
      `Не удалось открыть «${filename ?? 'файл'}»: файл повреждён или не является .pptx`,
    );
  }
}

async function readXml(zip: ZipArchive, path: string): Promise<Document | null> {
  const entry = zip.file(path);
  if (!entry) return null;
  const text = await entry.async('string');
  return new DOMParser().parseFromString(text, 'application/xml');
}

function directChildren(parent: Element | Document, localName?: string): Element[] {
  const result: Element[] = [];
  for (let node = parent.firstChild; node; node = node.nextSibling) {
    if (node.nodeType !== 1) continue;
    const el = node as Element;
    if (!localName || el.localName === localName) {
      result.push(el);
    }
  }
  return result;
}

function firstChild(parent: Element | Document, localName: string): Element | null {
  for (let node = parent.firstChild; node; node = node.nextSibling) {
    if (node.nodeType === 1 && (node as Element).localName === localName) {
      return node as Element;
    }
  }
  return null;
}

function findFirstDescendant(parent: Element | Document, localName: string): Element | null {
  const list = parent.getElementsByTagName('*');
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].localName === localName) return list[i];
  }
  return null;
}

function resolveZipPath(baseDir: string, target: string): string {
  const cleanTarget = target.replace(/^\/+/, '');
  if (target.startsWith('/')) return cleanTarget;
  const parts = [...baseDir.split('/').filter(Boolean), ...cleanTarget.split('/').filter(Boolean)];
  const resolved: string[] = [];
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') resolved.pop();
    else resolved.push(part);
  }
  return resolved.join('/');
}

function dirOf(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? '' : path.slice(0, idx);
}

function relsPathFor(xmlPath: string): string {
  const dir = dirOf(xmlPath);
  const base = xmlPath.slice(dir ? dir.length + 1 : 0);
  return dir ? `${dir}/_rels/${base}.rels` : `_rels/${base}.rels`;
}

async function readRels(
  zip: ZipArchive,
  xmlPath: string,
): Promise<Map<string, { target: string; type: string }>> {
  const map = new Map<string, { target: string; type: string }>();
  const rels = await readXml(zip, relsPathFor(xmlPath));
  if (!rels) return map;
  const baseDir = dirOf(xmlPath);
  for (const rel of Array.from(rels.getElementsByTagName('*'))) {
    if (rel.localName !== 'Relationship') continue;
    const id = rel.getAttribute('Id');
    const target = rel.getAttribute('Target');
    const targetMode = rel.getAttribute('TargetMode');
    if (!id || !target || targetMode === 'External') continue;
    map.set(id, {
      target: resolveZipPath(baseDir, target),
      type: rel.getAttribute('Type') ?? '',
    });
  }
  return map;
}

function normalizeHex(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(clean) ? `#${clean}` : undefined;
}

async function readThemeColors(zip: ZipArchive): Promise<ThemeColors> {
  const colors: ThemeColors = {
    dk1: '#111827',
    lt1: '#ffffff',
    dk2: '#1f2937',
    lt2: '#f3f4f6',
    accent1: '#2563eb',
    accent2: '#ea580c',
    accent3: '#6b7280',
    accent4: '#eab308',
    accent5: '#0284c7',
    accent6: '#16a34a',
    hlink: '#2563eb',
  };

  const theme = await readXml(zip, 'ppt/theme/theme1.xml');
  if (!theme) return colors;
  const scheme = findFirstDescendant(theme, 'clrScheme');
  if (!scheme) return colors;

  for (const child of directChildren(scheme)) {
    const srgb = findFirstDescendant(child, 'srgbClr');
    const sys = findFirstDescendant(child, 'sysClr');
    const hex = normalizeHex(srgb?.getAttribute('val') ?? sys?.getAttribute('lastClr') ?? null);
    if (hex) {
      colors[child.localName] = hex;
    }
  }

  colors.tx1 = colors.dk1;
  colors.tx2 = colors.dk2;
  colors.bg1 = colors.lt1;
  colors.bg2 = colors.lt2;

  return colors;
}

function parseColorFromContainer(container: Element | null, theme: ThemeColors): string | undefined {
  if (!container) return undefined;
  const srgb = firstChild(container, 'srgbClr');
  if (srgb) return normalizeHex(srgb.getAttribute('val'));
  const scheme = firstChild(container, 'schemeClr');
  if (scheme) {
    const key = scheme.getAttribute('val') ?? '';
    return theme[key];
  }
  return undefined;
}

function parseSolidFill(parent: Element | null, theme: ThemeColors): string | undefined {
  if (!parent) return undefined;
  const fill = firstChild(parent, 'solidFill');
  return parseColorFromContainer(fill, theme);
}

function parseEmuBox(xfrm: Element | null): EmuBox | null {
  if (!xfrm) return null;
  const off = firstChild(xfrm, 'off');
  const ext = firstChild(xfrm, 'ext');
  if (!off || !ext) return null;
  const x = Number(off.getAttribute('x'));
  const y = Number(off.getAttribute('y'));
  const cx = Number(ext.getAttribute('cx'));
  const cy = Number(ext.getAttribute('cy'));
  if (![x, y, cx, cy].every(Number.isFinite) || cx <= 0 || cy <= 0) {
    return null;
  }
  return { x, y, cx, cy };
}

function applyGroupTransforms(box: EmuBox, transforms: readonly GroupTransform[]): EmuBox {
  let current = box;
  for (let i = transforms.length - 1; i >= 0; i -= 1) {
    const tr = transforms[i];
    current = {
      x: tr.offX + (current.x - tr.chOffX) * tr.scaleX,
      y: tr.offY + (current.y - tr.chOffY) * tr.scaleY,
      cx: current.cx * tr.scaleX,
      cy: current.cy * tr.scaleY,
    };
  }
  return current;
}

function boxToPercent(
  box: EmuBox | null,
  slideWidthEmu: number,
  slideHeightEmu: number,
): PptxBoxPercent | null {
  if (!box) return null;
  return {
    left: (box.x / slideWidthEmu) * 100,
    top: (box.y / slideHeightEmu) * 100,
    width: (box.cx / slideWidthEmu) * 100,
    height: (box.cy / slideHeightEmu) * 100,
  };
}

function defaultFontSizeForPlaceholder(phType: string | null): number {
  if (phType === 'ctrTitle' || phType === 'title') return 36;
  if (phType === 'subTitle') return 22;
  if (phType === 'body') return 18;
  if (phType === 'ftr' || phType === 'dt' || phType === 'sldNum') return 12;
  return 16;
}

function parsePlaceholderKey(sp: Element): { type: string | null; idx: string | null } {
  const nvSpPr = firstChild(sp, 'nvSpPr');
  const nvPr = nvSpPr ? firstChild(nvSpPr, 'nvPr') : null;
  const ph = nvPr ? firstChild(nvPr, 'ph') : null;
  if (!ph) return { type: null, idx: null };
  return {
    type: ph.getAttribute('type'),
    idx: ph.getAttribute('idx'),
  };
}

async function readLayoutPlaceholders(
  zip: ZipArchive,
  layoutPath: string,
  cache: Map<string, LayoutPlaceholders>,
): Promise<LayoutPlaceholders> {
  const cached = cache.get(layoutPath);
  if (cached) return cached;

  const placeholders: LayoutPlaceholders = {
    byIdx: new Map(),
    byType: new Map(),
  };

  const doc = await readXml(zip, layoutPath);
  if (doc) {
    for (const el of Array.from(doc.getElementsByTagName('*'))) {
      if (el.localName !== 'sp') continue;
      const { type, idx } = parsePlaceholderKey(el);
      if (!type && !idx) continue;
      const spPr = firstChild(el, 'spPr');
      const box = parseEmuBox(spPr ? firstChild(spPr, 'xfrm') : null);
      if (!box) continue;
      if (idx && !placeholders.byIdx.has(idx)) placeholders.byIdx.set(idx, box);
      if (type && !placeholders.byType.has(type)) placeholders.byType.set(type, box);
    }
  }

  cache.set(layoutPath, placeholders);
  return placeholders;
}

function parseAlign(raw: string | null): PptxParagraph['align'] {
  if (raw === 'ctr') return 'center';
  if (raw === 'r') return 'right';
  if (raw === 'just') return 'justify';
  if (raw === 'l') return 'left';
  return undefined;
}

function parseVerticalAlign(raw: string | null): PptxShapeElement['verticalAlign'] {
  if (raw === 'ctr') return 'middle';
  if (raw === 'b') return 'bottom';
  if (raw === 't') return 'top';
  return undefined;
}

function parseParagraphs(txBody: Element | null, theme: ThemeColors): PptxParagraph[] {
  if (!txBody) return [];
  const paragraphs: PptxParagraph[] = [];

  for (const p of directChildren(txBody, 'p')) {
    const pPr = firstChild(p, 'pPr');
    const level = Math.max(0, Number(pPr?.getAttribute('lvl') ?? 0) || 0);
    const align = parseAlign(pPr?.getAttribute('algn') ?? null);
    let bullet: string | undefined;
    if (pPr && !firstChild(pPr, 'buNone')) {
      const buChar = firstChild(pPr, 'buChar');
      const buAutoNum = firstChild(pPr, 'buAutoNum');
      if (buChar) {
        bullet = buChar.getAttribute('char') ?? '•';
      } else if (buAutoNum) {
        bullet = '•';
      }
    }

    const runs: PptxTextRun[] = [];
    for (const child of directChildren(p)) {
      if (child.localName === 'br') {
        runs.push({ text: '\n' });
        continue;
      }
      if (child.localName !== 'r' && child.localName !== 'fld') continue;
      const t = firstChild(child, 't');
      const text = t?.textContent ?? '';
      if (!text) continue;
      const rPr = firstChild(child, 'rPr');
      const szRaw = rPr?.getAttribute('sz');
      const sz = szRaw ? Number(szRaw) / 100 : undefined;
      runs.push({
        text,
        bold: rPr?.getAttribute('b') === '1' || rPr?.getAttribute('b') === 'true' ? true : undefined,
        italic: rPr?.getAttribute('i') === '1' || rPr?.getAttribute('i') === 'true' ? true : undefined,
        underline:
          rPr?.getAttribute('u') && rPr.getAttribute('u') !== 'none' ? true : undefined,
        fontSizePt: sz && Number.isFinite(sz) && sz > 0 ? sz : undefined,
        color: parseSolidFill(rPr, theme),
      });
    }

    if (runs.length > 0) {
      paragraphs.push({ align, bullet, level, runs });
    }
  }

  return paragraphs;
}

async function extractMediaObjectUrl(
  zip: ZipArchive,
  mediaPath: string,
  mediaCache: Map<string, string | null>,
  objectUrls: string[],
): Promise<string | null> {
  if (mediaCache.has(mediaPath)) {
    return mediaCache.get(mediaPath) ?? null;
  }

  const ext = mediaPath.split('.').pop()?.toLowerCase() ?? '';
  const mime = SAFE_IMAGE_MIME[ext];
  if (!mime) {
    mediaCache.set(mediaPath, null);
    return null;
  }

  const entry = zip.file(mediaPath);
  if (!entry) {
    mediaCache.set(mediaPath, null);
    return null;
  }

  const bytes = await entry.async('uint8array');
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const url = URL.createObjectURL(new Blob([copy], { type: mime }));
  objectUrls.push(url);
  mediaCache.set(mediaPath, url);
  return url;
}

function parseTable(tbl: Element, theme: ThemeColors): PptxTableCell[][] {
  const rows: PptxTableCell[][] = [];
  for (const tr of directChildren(tbl, 'tr')) {
    const cells: PptxTableCell[] = [];
    for (const tc of directChildren(tr, 'tc')) {
      if (tc.getAttribute('hMerge') === '1' || tc.getAttribute('vMerge') === '1') {
        continue;
      }
      const colSpan = Math.max(1, Number(tc.getAttribute('gridSpan') ?? 1) || 1);
      const rowSpan = Math.max(1, Number(tc.getAttribute('rowSpan') ?? 1) || 1);
      const tcPr = firstChild(tc, 'tcPr');
      const txBody = firstChild(tc, 'txBody');
      cells.push({
        paragraphs: parseParagraphs(txBody, theme),
        fill: parseSolidFill(tcPr, theme),
        colSpan,
        rowSpan,
      });
    }
    if (cells.length > 0) rows.push(cells);
  }
  return rows;
}

async function collectTreeElements(params: {
  container: Element;
  zip: ZipArchive;
  slideRels: Map<string, { target: string; type: string }>;
  theme: ThemeColors;
  placeholders: LayoutPlaceholders | null;
  slideWidthEmu: number;
  slideHeightEmu: number;
  transforms: readonly GroupTransform[];
  mediaCache: Map<string, string | null>;
  objectUrls: string[];
  out: PptxSlideElement[];
}): Promise<void> {
  const {
    container,
    zip,
    slideRels,
    theme,
    placeholders,
    slideWidthEmu,
    slideHeightEmu,
    transforms,
    mediaCache,
    objectUrls,
    out,
  } = params;

  for (const child of directChildren(container)) {
    if (child.localName === 'sp') {
      const spPr = firstChild(child, 'spPr');
      const { type: phType, idx: phIdx } = parsePlaceholderKey(child);
      let rawBox = parseEmuBox(spPr ? firstChild(spPr, 'xfrm') : null);
      if (!rawBox && placeholders) {
        rawBox =
          (phIdx ? placeholders.byIdx.get(phIdx) : undefined) ??
          (phType ? placeholders.byType.get(phType) : undefined) ??
          null;
      }
      const box = rawBox
        ? boxToPercent(applyGroupTransforms(rawBox, transforms), slideWidthEmu, slideHeightEmu)
        : null;

      const txBody = firstChild(child, 'txBody');
      const bodyPr = txBody ? firstChild(txBody, 'bodyPr') : null;
      const paragraphs = parseParagraphs(txBody, theme);
      const fill = parseSolidFill(spPr, theme);
      const ln = spPr ? firstChild(spPr, 'ln') : null;
      const stroke = parseSolidFill(ln, theme);

      if (paragraphs.length === 0 && !fill && !stroke) continue;

      out.push({
        kind: 'shape',
        box,
        fill,
        stroke,
        paragraphs,
        defaultFontSizePt: defaultFontSizeForPlaceholder(phType),
        verticalAlign: parseVerticalAlign(bodyPr?.getAttribute('anchor') ?? null),
      });
      continue;
    }

    if (child.localName === 'pic') {
      const blipFill = firstChild(child, 'blipFill');
      const blip = blipFill ? findFirstDescendant(blipFill, 'blip') : null;
      const embedId =
        blip?.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'embed',
        ) ?? blip?.getAttribute('r:embed');
      if (!embedId) continue;
      const rel = slideRels.get(embedId);
      if (!rel) continue;
      const src = await extractMediaObjectUrl(zip, rel.target, mediaCache, objectUrls);
      if (!src) continue;

      const spPr = firstChild(child, 'spPr');
      const rawBox = parseEmuBox(spPr ? firstChild(spPr, 'xfrm') : null);
      const box = rawBox
        ? boxToPercent(applyGroupTransforms(rawBox, transforms), slideWidthEmu, slideHeightEmu)
        : null;
      const cNvPr = findFirstDescendant(child, 'cNvPr');
      const alt = cNvPr?.getAttribute('descr') || cNvPr?.getAttribute('name') || '';

      out.push({
        kind: 'image',
        box,
        src,
        alt,
      });
      continue;
    }

    if (child.localName === 'graphicFrame') {
      const tbl = findFirstDescendant(child, 'tbl');
      if (!tbl) continue;
      const rows = parseTable(tbl, theme);
      if (rows.length === 0) continue;

      const rawBox = parseEmuBox(firstChild(child, 'xfrm'));
      const box = rawBox
        ? boxToPercent(applyGroupTransforms(rawBox, transforms), slideWidthEmu, slideHeightEmu)
        : null;

      out.push({
        kind: 'table',
        box,
        rows,
      });
      continue;
    }

    if (child.localName === 'grpSp') {
      const grpSpPr = firstChild(child, 'grpSpPr');
      const xfrm = grpSpPr ? firstChild(grpSpPr, 'xfrm') : null;
      const outer = parseEmuBox(xfrm);
      const chOff = xfrm ? firstChild(xfrm, 'chOff') : null;
      const chExt = xfrm ? firstChild(xfrm, 'chExt') : null;
      const chOffX = Number(chOff?.getAttribute('x') ?? 0);
      const chOffY = Number(chOff?.getAttribute('y') ?? 0);
      const chExtCx = Number(chExt?.getAttribute('cx') ?? 0);
      const chExtCy = Number(chExt?.getAttribute('cy') ?? 0);

      const nextTransforms =
        outer && chExtCx > 0 && chExtCy > 0
          ? [
            ...transforms,
            {
              offX: outer.x,
              offY: outer.y,
              chOffX: Number.isFinite(chOffX) ? chOffX : 0,
              chOffY: Number.isFinite(chOffY) ? chOffY : 0,
              scaleX: outer.cx / chExtCx,
              scaleY: outer.cy / chExtCy,
            },
          ]
          : transforms;

      await collectTreeElements({
        ...params,
        container: child,
        transforms: nextTransforms,
      });
    }
  }
}

export async function parsePptxPresentation(
  data: Blob,
  options?: { filename?: string; maxSlides?: number },
): Promise<PptxPresentationPreview> {
  const header = new Uint8Array(await data.slice(0, 8).arrayBuffer());
  if (isOleCompound(header)) {
    throw new Error('Старый формат .ppt не поддерживается для предпросмотра — скачайте файл');
  }

  const zip = await openZip(data, options?.filename);
  const maxSlides = options?.maxSlides ?? MAX_PPTX_PREVIEW_SLIDES;

  const presentation = await readXml(zip, 'ppt/presentation.xml');
  if (!presentation) {
    throw new Error('Не удалось прочитать структуру презентации');
  }

  const sldSz = findFirstDescendant(presentation, 'sldSz');
  const rawWidth = Number(sldSz?.getAttribute('cx') ?? DEFAULT_SLIDE_WIDTH_EMU);
  const rawHeight = Number(sldSz?.getAttribute('cy') ?? DEFAULT_SLIDE_HEIGHT_EMU);
  const slideWidthEmu =
    Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : DEFAULT_SLIDE_WIDTH_EMU;
  const slideHeightEmu =
    Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : DEFAULT_SLIDE_HEIGHT_EMU;

  const presRels = await readRels(zip, 'ppt/presentation.xml');
  const slidePaths: string[] = [];
  const sldIdLst = findFirstDescendant(presentation, 'sldIdLst');
  if (sldIdLst) {
    for (const sldId of directChildren(sldIdLst, 'sldId')) {
      const rId =
        sldId.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'id',
        ) ?? sldId.getAttribute('r:id');
      if (!rId) continue;
      const rel = presRels.get(rId);
      if (rel) slidePaths.push(rel.target);
    }
  }

  if (slidePaths.length === 0) {
    const fallback = Object.keys(zip.files)
      .filter((path) => /^ppt\/slides\/slide\d+\.xml$/i.test(path))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)\.xml$/i)?.[1] ?? 0);
        const nb = Number(b.match(/slide(\d+)\.xml$/i)?.[1] ?? 0);
        return na - nb;
      });
    slidePaths.push(...fallback);
  }

  const theme = await readThemeColors(zip);
  const layoutCache = new Map<string, LayoutPlaceholders>();
  const mediaCache = new Map<string, string | null>();
  const objectUrls: string[] = [];

  const totalSlides = slidePaths.length;
  const limitedPaths = slidePaths.slice(0, maxSlides);
  const slides: PptxSlidePreview[] = [];

  try {
    for (let i = 0; i < limitedPaths.length; i += 1) {
      const slidePath = limitedPaths[i];
      const slideDoc = await readXml(zip, slidePath);
      if (!slideDoc) continue;

      const slideRels = await readRels(zip, slidePath);
      let placeholders: LayoutPlaceholders | null = null;
      for (const rel of slideRels.values()) {
        if (rel.type.endsWith('/slideLayout')) {
          placeholders = await readLayoutPlaceholders(zip, rel.target, layoutCache);
          break;
        }
      }

      const cSld = findFirstDescendant(slideDoc, 'cSld');
      const bg = cSld ? firstChild(cSld, 'bg') : null;
      const bgPr = bg ? firstChild(bg, 'bgPr') : null;
      const bgRef = bg ? firstChild(bg, 'bgRef') : null;
      const background =
        parseSolidFill(bgPr, theme) ?? parseColorFromContainer(bgRef, theme) ?? '#ffffff';

      let backgroundImage: string | undefined;
      const bgBlip = bgPr ? findFirstDescendant(bgPr, 'blip') : null;
      const bgEmbed =
        bgBlip?.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'embed',
        ) ?? bgBlip?.getAttribute('r:embed');
      if (bgEmbed) {
        const rel = slideRels.get(bgEmbed);
        if (rel) {
          const url = await extractMediaObjectUrl(zip, rel.target, mediaCache, objectUrls);
          if (url) backgroundImage = url;
        }
      }

      const spTree = cSld ? firstChild(cSld, 'spTree') : null;
      const elements: PptxSlideElement[] = [];
      if (spTree) {
        await collectTreeElements({
          container: spTree,
          zip,
          slideRels,
          theme,
          placeholders,
          slideWidthEmu,
          slideHeightEmu,
          transforms: [],
          mediaCache,
          objectUrls,
          out: elements,
        });
      }

      slides.push({
        index: i + 1,
        background,
        backgroundImage,
        elements,
      });
    }
  } catch (error) {
    for (const url of objectUrls) URL.revokeObjectURL(url);
    throw error;
  }

  return {
    widthPt: slideWidthEmu / EMU_PER_PT,
    heightPt: slideHeightEmu / EMU_PER_PT,
    slides,
    totalSlides,
    objectUrls,
  };
}
