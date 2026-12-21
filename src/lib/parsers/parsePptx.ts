/**
 * Разбор .pptx (OOXML zip + XML) в слайды для быстрого предпросмотра в браузере.
 * Использует уже установленный jszip (зависимость docx-preview).
 */

import { isOleCompound } from './oleCfb';

// ponytail: первые 100 слайдов — если появятся гигантские презентации, перевести на ленивый разбор.
export const MAX_PPTX_PREVIEW_SLIDES = 100;

const MAX_PPTX_UNZIPPED_BYTES = 80 * 1024 * 1024; // 80 МБ защита от zip-bomb / OOM
const DEFAULT_SLIDE_WIDTH_EMU = 12_192_000; // 16:9 (960pt)
const DEFAULT_SLIDE_HEIGHT_EMU = 6_858_000; // 16:9 (540pt)
const EMU_PER_PT = 12_700;
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const SAFE_IMAGE_MIME: ReadonlyMap<string, string> = new Map([
  ['png', 'image/png'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['gif', 'image/gif'],
  ['webp', 'image/webp'],
  ['bmp', 'image/bmp'],
]);

const PRESET_COLORS: ReadonlyMap<string, string> = new Map([
  ['black', '#000000'],
  ['white', '#ffffff'],
  ['red', '#ff0000'],
  ['green', '#008000'],
  ['lime', '#00ff00'],
  ['blue', '#0000ff'],
  ['yellow', '#ffff00'],
  ['cyan', '#00ffff'],
  ['aqua', '#00ffff'],
  ['magenta', '#ff00ff'],
  ['fuchsia', '#ff00ff'],
  ['gray', '#808080'],
  ['grey', '#808080'],
  ['dkgray', '#a9a9a9'],
  ['darkgray', '#a9a9a9'],
  ['ltgray', '#d3d3d3'],
  ['lightgray', '#d3d3d3'],
  ['silver', '#c0c0c0'],
  ['orange', '#ffa500'],
  ['purple', '#800080'],
  ['navy', '#000080'],
  ['maroon', '#800000'],
  ['teal', '#008080'],
  ['olive', '#808000'],
]);

type ZipArchive = Awaited<ReturnType<typeof openZip>>;

type ZipContext = {
  zip: ZipArchive;
  lowerPaths: Map<string, string>;
  usedBytes: number;
};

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

type ThemeColors = Map<string, string>;

type LayoutPlaceholders = {
  byIdx: Map<string, EmuBox>;
  byType: Map<string, EmuBox>;
};

type SlideMasterInfo = {
  theme: ThemeColors;
  placeholders: LayoutPlaceholders;
  background?: string;
  backgroundImage?: string;
};

type SlideLayoutInfo = {
  master: SlideMasterInfo | null;
  placeholders: LayoutPlaceholders;
  background?: string;
  backgroundImage?: string;
};

function isXmlTrue(value: string | null): boolean {
  return value === '1' || value === 'true';
}

function parsePositiveInt(raw: string | null, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback;
}

function parseNonNegativeInt(raw: string | null): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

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

function createZipContext(zip: ZipArchive): ZipContext {
  const lowerPaths = new Map<string, string>();
  for (const path of Object.keys(zip.files)) {
    lowerPaths.set(path.toLowerCase(), path);
  }
  return { zip, lowerPaths, usedBytes: 0 };
}

function findZipEntry(ctx: ZipContext, path: string) {
  const direct = ctx.zip.file(path);
  if (direct) return direct;
  const matched = ctx.lowerPaths.get(path.toLowerCase());
  return matched ? ctx.zip.file(matched) : null;
}

function consumeBudget(ctx: ZipContext, bytes: number): void {
  ctx.usedBytes += bytes;
  if (ctx.usedBytes > MAX_PPTX_UNZIPPED_BYTES) {
    throw new Error('Презентация слишком большая для предпросмотра — скачайте файл');
  }
}

async function readXml(ctx: ZipContext, path: string): Promise<Document | null> {
  const entry = findZipEntry(ctx, path);
  if (!entry) return null;
  const text = await entry.async('string');
  consumeBudget(ctx, text.length * 2);
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (
    doc.documentElement?.localName === 'parsererror' ||
    doc.getElementsByTagName('parsererror').length > 0
  ) {
    return null;
  }
  return doc;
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

function safeDecodeUri(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function resolveZipPath(baseDir: string, target: string): string {
  const normalized = safeDecodeUri(target).replace(/\\/g, '/');
  const isAbsolute = normalized.startsWith('/');
  const parts = isAbsolute
    ? normalized.split('/').filter(Boolean)
    : [...baseDir.split('/').filter(Boolean), ...normalized.split('/').filter(Boolean)];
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
  ctx: ZipContext,
  xmlPath: string,
): Promise<Map<string, { target: string; type: string }>> {
  const map = new Map<string, { target: string; type: string }>();
  const rels = await readXml(ctx, relsPathFor(xmlPath));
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

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = l * 255;
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return [hue2rgb(h + 1 / 3) * 255, hue2rgb(h) * 255, hue2rgb(h - 1 / 3) * 255];
}

function readPercentModifier(colorEl: Element, localName: string): number | null {
  const mod = firstChild(colorEl, localName);
  if (!mod) return null;
  const val = Number(mod.getAttribute('val'));
  return Number.isFinite(val) ? val / 100_000 : null;
}

function applyColorModifiers(baseHex: string, colorEl: Element): string | undefined {
  const alpha = readPercentModifier(colorEl, 'alpha');
  if (alpha !== null && alpha <= 0) return undefined;

  let [r, g, b] = hexToRgb(baseHex);

  const tint = readPercentModifier(colorEl, 'tint');
  if (tint !== null) {
    const t = clamp01(tint);
    r = r * t + 255 * (1 - t);
    g = g * t + 255 * (1 - t);
    b = b * t + 255 * (1 - t);
  }

  const shade = readPercentModifier(colorEl, 'shade');
  if (shade !== null) {
    const s = clamp01(shade);
    r *= s;
    g *= s;
    b *= s;
  }

  const lumMod = readPercentModifier(colorEl, 'lumMod');
  const lumOff = readPercentModifier(colorEl, 'lumOff');
  if (lumMod !== null || lumOff !== null) {
    const [h, s, l] = rgbToHsl(r, g, b);
    const nextL = clamp01(l * (lumMod ?? 1) + (lumOff ?? 0));
    [r, g, b] = hslToRgb(h, s, nextL);
  }

  if (alpha !== null && alpha < 1) {
    const a = Number(clamp01(alpha).toFixed(3));
    return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
  }
  return rgbToHex(r, g, b);
}

function defaultThemeColors(): ThemeColors {
  return new Map<string, string>([
    ['dk1', '#111827'],
    ['lt1', '#ffffff'],
    ['dk2', '#1f2937'],
    ['lt2', '#f3f4f6'],
    ['accent1', '#2563eb'],
    ['accent2', '#ea580c'],
    ['accent3', '#6b7280'],
    ['accent4', '#eab308'],
    ['accent5', '#0284c7'],
    ['accent6', '#16a34a'],
    ['hlink', '#2563eb'],
    ['folHlink', '#7c3aed'],
  ]);
}

function applyThemeAliases(base: ThemeColors, clrMapEl?: Element | null): ThemeColors {
  const colors = new Map(base);
  const mapKey = (alias: string, fallback: string) => {
    const target = clrMapEl?.getAttribute(alias) ?? fallback;
    const resolved = base.get(target) ?? base.get(fallback);
    if (resolved) colors.set(alias, resolved);
  };
  mapKey('tx1', 'dk1');
  mapKey('tx2', 'dk2');
  mapKey('bg1', 'lt1');
  mapKey('bg2', 'lt2');
  mapKey('accent1', 'accent1');
  mapKey('accent2', 'accent2');
  mapKey('accent3', 'accent3');
  mapKey('accent4', 'accent4');
  mapKey('accent5', 'accent5');
  mapKey('accent6', 'accent6');
  mapKey('hlink', 'hlink');
  mapKey('folHlink', 'folHlink');
  return colors;
}

async function readThemeColors(
  ctx: ZipContext,
  themePath: string,
  themeCache: Map<string, ThemeColors>,
  clrMapEl?: Element | null,
): Promise<ThemeColors> {
  let base = themeCache.get(themePath);
  if (!base) {
    base = defaultThemeColors();
    const theme = await readXml(ctx, themePath);
    const scheme = theme ? findFirstDescendant(theme, 'clrScheme') : null;
    if (scheme) {
      for (const child of directChildren(scheme)) {
        const srgb = findFirstDescendant(child, 'srgbClr');
        const sys = findFirstDescendant(child, 'sysClr');
        const hex = normalizeHex(srgb?.getAttribute('val') ?? sys?.getAttribute('lastClr') ?? null);
        if (hex) {
          base.set(child.localName, hex);
        }
      }
    }
    themeCache.set(themePath, base);
  }
  return applyThemeAliases(base, clrMapEl);
}

function parseColorFromContainer(container: Element | null, theme: ThemeColors): string | undefined {
  if (!container) return undefined;
  const srgb = firstChild(container, 'srgbClr');
  if (srgb) {
    const hex = normalizeHex(srgb.getAttribute('val'));
    return hex ? applyColorModifiers(hex, srgb) : undefined;
  }
  const scheme = firstChild(container, 'schemeClr');
  if (scheme) {
    const key = scheme.getAttribute('val') ?? '';
    const hex = theme.get(key);
    return hex ? applyColorModifiers(hex, scheme) : undefined;
  }
  const prst = firstChild(container, 'prstClr');
  if (prst) {
    const key = (prst.getAttribute('val') ?? '').toLowerCase();
    const hex = PRESET_COLORS.get(key);
    return hex ? applyColorModifiers(hex, prst) : undefined;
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

function isZeroDimensionXfrm(xfrm: Element | null): boolean {
  if (!xfrm) return false;
  const ext = firstChild(xfrm, 'ext');
  if (!ext) return false;
  const cx = Number(ext.getAttribute('cx'));
  const cy = Number(ext.getAttribute('cy'));
  return Number.isFinite(cx) && Number.isFinite(cy) && (cx <= 0 || cy <= 0);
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

function parsePlaceholderKey(el: Element): { type: string | null; idx: string | null } {
  const nvPrContainer = firstChild(el, 'nvSpPr') ?? firstChild(el, 'nvPicPr') ?? firstChild(el, 'nvGraphicFramePr');
  const nvPr = nvPrContainer ? firstChild(nvPrContainer, 'nvPr') : null;
  const ph = nvPr ? firstChild(nvPr, 'ph') : null;
  if (!ph) return { type: null, idx: null };
  const rawType = ph.getAttribute('type');
  const rawIdx = ph.getAttribute('idx');
  return {
    // По спецификации OOXML пустой <p:ph/> без type/idx означает плейсхолдер body.
    type: rawType ?? (rawIdx === null ? 'body' : null),
    idx: rawIdx,
  };
}

function extractPlaceholdersFromDoc(doc: Document): LayoutPlaceholders {
  const placeholders: LayoutPlaceholders = {
    byIdx: new Map(),
    byType: new Map(),
  };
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
  return placeholders;
}

function lookupPlaceholderBox(
  phIdx: string | null,
  phType: string | null,
  layout: SlideLayoutInfo | null,
): EmuBox | null {
  if (!layout) return null;
  const sources = layout.master
    ? [layout.placeholders, layout.master.placeholders]
    : [layout.placeholders];
  for (const source of sources) {
    const byIdx = phIdx ? source.byIdx.get(phIdx) : undefined;
    if (byIdx) return byIdx;
    const byType = phType ? source.byType.get(phType) : undefined;
    if (byType) return byType;
  }
  return null;
}

async function readBackgroundFromDoc(params: {
  ctx: ZipContext;
  doc: Document;
  rels: Map<string, { target: string; type: string }>;
  theme: ThemeColors;
  mediaCache: Map<string, string | null>;
  objectUrls: string[];
}): Promise<{ background?: string; backgroundImage?: string }> {
  const { ctx, doc, rels, theme, mediaCache, objectUrls } = params;
  const cSld = findFirstDescendant(doc, 'cSld');
  const bg = cSld ? firstChild(cSld, 'bg') : null;
  const bgPr = bg ? firstChild(bg, 'bgPr') : null;
  const bgRef = bg ? firstChild(bg, 'bgRef') : null;
  const background = parseSolidFill(bgPr, theme) ?? parseColorFromContainer(bgRef, theme);

  let backgroundImage: string | undefined;
  const bgBlip = bgPr ? findFirstDescendant(bgPr, 'blip') : null;
  const bgEmbed = bgBlip?.getAttributeNS(REL_NS, 'embed') ?? bgBlip?.getAttribute('r:embed');
  if (bgEmbed) {
    const rel = rels.get(bgEmbed);
    if (rel) {
      const url = await extractMediaObjectUrl(ctx, rel.target, mediaCache, objectUrls);
      if (url) backgroundImage = url;
    }
  }
  return { background, backgroundImage };
}

async function readSlideMasterInfo(params: {
  ctx: ZipContext;
  masterPath: string;
  defaultThemePath: string;
  masterCache: Map<string, SlideMasterInfo>;
  themeCache: Map<string, ThemeColors>;
  mediaCache: Map<string, string | null>;
  objectUrls: string[];
}): Promise<SlideMasterInfo | null> {
  const { ctx, masterPath, defaultThemePath, masterCache, themeCache, mediaCache, objectUrls } =
    params;
  const cached = masterCache.get(masterPath);
  if (cached) return cached;

  const doc = await readXml(ctx, masterPath);
  if (!doc) return null;

  const masterRels = await readRels(ctx, masterPath);
  let themePath = defaultThemePath;
  for (const rel of masterRels.values()) {
    if (rel.type.endsWith('/theme')) {
      themePath = rel.target;
      break;
    }
  }
  const clrMap = findFirstDescendant(doc, 'clrMap');
  const theme = await readThemeColors(ctx, themePath, themeCache, clrMap);
  const placeholders = extractPlaceholdersFromDoc(doc);
  const { background, backgroundImage } = await readBackgroundFromDoc({
    ctx,
    doc,
    rels: masterRels,
    theme,
    mediaCache,
    objectUrls,
  });

  const info: SlideMasterInfo = {
    theme,
    placeholders,
    background,
    backgroundImage,
  };
  masterCache.set(masterPath, info);
  return info;
}

async function readSlideLayoutInfo(params: {
  ctx: ZipContext;
  layoutPath: string;
  defaultTheme: ThemeColors;
  defaultThemePath: string;
  layoutCache: Map<string, SlideLayoutInfo>;
  masterCache: Map<string, SlideMasterInfo>;
  themeCache: Map<string, ThemeColors>;
  mediaCache: Map<string, string | null>;
  objectUrls: string[];
}): Promise<SlideLayoutInfo | null> {
  const {
    ctx,
    layoutPath,
    defaultTheme,
    defaultThemePath,
    layoutCache,
    masterCache,
    themeCache,
    mediaCache,
    objectUrls,
  } = params;
  const cached = layoutCache.get(layoutPath);
  if (cached) return cached;

  const doc = await readXml(ctx, layoutPath);
  if (!doc) return null;

  const layoutRels = await readRels(ctx, layoutPath);
  let master: SlideMasterInfo | null = null;
  for (const rel of layoutRels.values()) {
    if (rel.type.endsWith('/slideMaster')) {
      master = await readSlideMasterInfo({
        ctx,
        masterPath: rel.target,
        defaultThemePath,
        masterCache,
        themeCache,
        mediaCache,
        objectUrls,
      });
      break;
    }
  }

  const theme = master?.theme ?? defaultTheme;
  const placeholders = extractPlaceholdersFromDoc(doc);
  const { background, backgroundImage } = await readBackgroundFromDoc({
    ctx,
    doc,
    rels: layoutRels,
    theme,
    mediaCache,
    objectUrls,
  });

  const info: SlideLayoutInfo = {
    master,
    placeholders,
    background,
    backgroundImage,
  };
  layoutCache.set(layoutPath, info);
  return info;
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
    const level = parseNonNegativeInt(pPr?.getAttribute('lvl') ?? null);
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
        bold: isXmlTrue(rPr?.getAttribute('b') ?? null) ? true : undefined,
        italic: isXmlTrue(rPr?.getAttribute('i') ?? null) ? true : undefined,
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
  ctx: ZipContext,
  mediaPath: string,
  mediaCache: Map<string, string | null>,
  objectUrls: string[],
): Promise<string | null> {
  if (mediaCache.has(mediaPath)) {
    return mediaCache.get(mediaPath) ?? null;
  }

  const ext = mediaPath.split('.').pop()?.toLowerCase() ?? '';
  const mime = SAFE_IMAGE_MIME.get(ext);
  if (!mime) {
    mediaCache.set(mediaPath, null);
    return null;
  }

  const entry = findZipEntry(ctx, mediaPath);
  if (!entry) {
    mediaCache.set(mediaPath, null);
    return null;
  }

  const bytes = await entry.async('uint8array');
  consumeBudget(ctx, bytes.byteLength);
  const blobPart =
    bytes.buffer instanceof ArrayBuffer &&
    bytes.byteOffset === 0 &&
    bytes.byteLength === bytes.buffer.byteLength
      ? bytes.buffer
      : bytes.slice();
  const url = URL.createObjectURL(new Blob([blobPart], { type: mime }));
  objectUrls.push(url);
  mediaCache.set(mediaPath, url);
  return url;
}

function parseTable(tbl: Element, theme: ThemeColors): PptxTableCell[][] {
  const rows: PptxTableCell[][] = [];
  for (const tr of directChildren(tbl, 'tr')) {
    const cells: PptxTableCell[] = [];
    for (const tc of directChildren(tr, 'tc')) {
      if (isXmlTrue(tc.getAttribute('hMerge')) || isXmlTrue(tc.getAttribute('vMerge'))) {
        continue;
      }
      const colSpan = parsePositiveInt(tc.getAttribute('gridSpan'), 1);
      const rowSpan = parsePositiveInt(tc.getAttribute('rowSpan'), 1);
      const tcPr = firstChild(tc, 'tcPr');
      const txBody = firstChild(tc, 'txBody');
      cells.push({
        paragraphs: parseParagraphs(txBody, theme),
        fill: parseSolidFill(tcPr, theme),
        colSpan,
        rowSpan,
      });
    }
    rows.push(cells);
  }
  return rows.some((row) => row.length > 0) ? rows : [];
}

async function collectTreeElements(params: {
  container: Element;
  ctx: ZipContext;
  slideRels: Map<string, { target: string; type: string }>;
  theme: ThemeColors;
  layout: SlideLayoutInfo | null;
  slideWidthEmu: number;
  slideHeightEmu: number;
  transforms: readonly GroupTransform[];
  mediaCache: Map<string, string | null>;
  objectUrls: string[];
  out: PptxSlideElement[];
}): Promise<void> {
  const {
    container,
    ctx,
    slideRels,
    theme,
    layout,
    slideWidthEmu,
    slideHeightEmu,
    transforms,
    mediaCache,
    objectUrls,
    out,
  } = params;

  for (const child of directChildren(container)) {
    if (child.localName === 'AlternateContent') {
      const branch = firstChild(child, 'Fallback') ?? firstChild(child, 'Choice');
      if (branch) {
        await collectTreeElements({ ...params, container: branch });
      }
      continue;
    }

    if (child.localName === 'sp') {
      const spPr = firstChild(child, 'spPr');
      const xfrm = spPr ? firstChild(spPr, 'xfrm') : null;
      const { type: phType, idx: phIdx } = parsePlaceholderKey(child);
      let rawBox = parseEmuBox(xfrm);
      if (!rawBox && !isZeroDimensionXfrm(xfrm)) {
        rawBox = lookupPlaceholderBox(phIdx, phType, layout);
      }

      const txBody = firstChild(child, 'txBody');
      const bodyPr = txBody ? firstChild(txBody, 'bodyPr') : null;
      const paragraphs = parseParagraphs(txBody, theme);

      // Пропускаем прямые линии-фигуры (cx=0 или cy=0) без текста, чтобы не попадали в unpositioned.
      if (!rawBox && isZeroDimensionXfrm(xfrm) && paragraphs.length === 0) {
        continue;
      }

      const box = rawBox
        ? boxToPercent(applyGroupTransforms(rawBox, transforms), slideWidthEmu, slideHeightEmu)
        : null;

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
      const embedId = blip?.getAttributeNS(REL_NS, 'embed') ?? blip?.getAttribute('r:embed');
      if (!embedId) continue;
      const rel = slideRels.get(embedId);
      if (!rel) continue;
      const src = await extractMediaObjectUrl(ctx, rel.target, mediaCache, objectUrls);
      if (!src) continue;

      const spPr = firstChild(child, 'spPr');
      const { type: phType, idx: phIdx } = parsePlaceholderKey(child);
      const rawBox =
        parseEmuBox(spPr ? firstChild(spPr, 'xfrm') : null) ??
        lookupPlaceholderBox(phIdx, phType, layout);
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
        outer &&
        Number.isFinite(chExtCx) &&
        Number.isFinite(chExtCy) &&
        chExtCx > 0 &&
        chExtCy > 0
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
  const ctx = createZipContext(zip);
  const maxSlides = options?.maxSlides ?? MAX_PPTX_PREVIEW_SLIDES;

  const presentation = await readXml(ctx, 'ppt/presentation.xml');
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

  const presRels = await readRels(ctx, 'ppt/presentation.xml');
  let defaultThemePath = 'ppt/theme/theme1.xml';
  for (const rel of presRels.values()) {
    if (rel.type.endsWith('/theme')) {
      defaultThemePath = rel.target;
      break;
    }
  }

  const slidePaths: string[] = [];
  const sldIdLst = findFirstDescendant(presentation, 'sldIdLst');
  if (sldIdLst) {
    for (const sldId of directChildren(sldIdLst, 'sldId')) {
      const rId = sldId.getAttributeNS(REL_NS, 'id') ?? sldId.getAttribute('r:id');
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

  const themeCache = new Map<string, ThemeColors>();
  const masterCache = new Map<string, SlideMasterInfo>();
  const layoutCache = new Map<string, SlideLayoutInfo>();
  const mediaCache = new Map<string, string | null>();
  const objectUrls: string[] = [];

  const defaultTheme = await readThemeColors(ctx, defaultThemePath, themeCache);

  const totalSlides = slidePaths.length;
  const limitedPaths = slidePaths.slice(0, maxSlides);
  const slides: PptxSlidePreview[] = [];

  try {
    for (let i = 0; i < limitedPaths.length; i += 1) {
      const slidePath = limitedPaths[i];
      const slideDoc = await readXml(ctx, slidePath);
      if (!slideDoc) continue;

      const slideRels = await readRels(ctx, slidePath);
      let layout: SlideLayoutInfo | null = null;
      for (const rel of slideRels.values()) {
        if (rel.type.endsWith('/slideLayout')) {
          layout = await readSlideLayoutInfo({
            ctx,
            layoutPath: rel.target,
            defaultTheme,
            defaultThemePath,
            layoutCache,
            masterCache,
            themeCache,
            mediaCache,
            objectUrls,
          });
          break;
        }
      }

      const slideTheme = layout?.master?.theme ?? defaultTheme;
      const slideBg = await readBackgroundFromDoc({
        ctx,
        doc: slideDoc,
        rels: slideRels,
        theme: slideTheme,
        mediaCache,
        objectUrls,
      });

      const background =
        slideBg.background ??
        layout?.background ??
        layout?.master?.background ??
        slideTheme.get('bg1') ??
        '#ffffff';
      const backgroundImage =
        slideBg.backgroundImage ?? layout?.backgroundImage ?? layout?.master?.backgroundImage;

      const cSld = findFirstDescendant(slideDoc, 'cSld');
      const spTree = cSld ? firstChild(cSld, 'spTree') : null;
      const elements: PptxSlideElement[] = [];
      if (spTree) {
        await collectTreeElements({
          container: spTree,
          ctx,
          slideRels,
          theme: slideTheme,
          layout,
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
