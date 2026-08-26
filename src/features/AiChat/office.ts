/**
 * Разбор Word и Excel в текст прямо в браузере.
 *
 * Модель принимает только текст и картинки, файлов она не открывает: docx и
 * xlsx — это zip-архивы с XML внутри, и до модели они доезжают бинарным мусором.
 * Поэтому распаковываем и вытаскиваем содержимое здесь, а прокси остаётся
 * тонким и про форматы ничего не знает.
 *
 * Берём jszip: он уже стоит в проекте как зависимость docx-preview, так что
 * ничего нового в сборку не приезжает. Загружаем его динамически — парсер
 * нужен только тем, кто реально приложил офисный файл.
 */
import { MAX_OFFICE_ROWS_PER_SHEET, MAX_OFFICE_TEXT_LENGTH } from './constants';

type ZipArchive = Awaited<ReturnType<typeof openZip>>;

async function openZip(file: File) {
  const { default: JSZip } = await import('jszip');
  try {
    // jszip читает File сам через FileReader, промежуточный буфер не нужен.
    return await JSZip.loadAsync(file);
  } catch {
    throw new Error(
      `Не удалось открыть «${file.name}»: файл повреждён или это старый формат Office`,
    );
  }
}

async function readXml(zip: ZipArchive, path: string): Promise<Document | null> {
  const entry = zip.file(path);
  if (!entry) return null;
  return new DOMParser().parseFromString(await entry.async('string'), 'application/xml');
}

/** Текст элемента: собираем `w:t`/`t`, разрывы строк превращаем в переносы. */
function collectText(node: Element): string {
  let text = '';
  for (const child of Array.from(node.getElementsByTagName('*'))) {
    const tag = child.localName;
    if (tag === 't') text += child.textContent ?? '';
    else if (tag === 'tab') text += '\t';
    else if (tag === 'br' || tag === 'cr') text += '\n';
  }
  return text;
}

function truncate(text: string, name: string): string {
  if (text.length <= MAX_OFFICE_TEXT_LENGTH) return text;
  return (
    `${text.slice(0, MAX_OFFICE_TEXT_LENGTH)}\n\n[Файл «${name}» обрезан: в запрос ушли ` +
    `первые ${Math.round(MAX_OFFICE_TEXT_LENGTH / 1024)} тысяч символов из ${Math.round(text.length / 1024)}]`
  );
}

/**
 * Word -> текст.
 *
 * Идём по телу документа сверху вниз, чтобы порядок абзацев и таблиц совпадал
 * с оригиналом. Таблицы отдаём строками через `|`: так модель видит структуру,
 * а не слипшиеся в кашу ячейки. Картинки, печати и подписи теряются — для
 * документов с ними по-прежнему лучше PDF.
 */
export async function readDocx(file: File): Promise<string> {
  const zip = await openZip(file);
  const document = await readXml(zip, 'word/document.xml');
  const body = document?.getElementsByTagName('w:body')[0];
  if (!body) throw new Error(`В «${file.name}» не нашлось содержимого Word`);

  const lines: string[] = [];

  for (const node of Array.from(body.children)) {
    if (node.localName === 'p') {
      const text = collectText(node).trim();
      if (text) lines.push(text);
      continue;
    }

    if (node.localName !== 'tbl') continue;

    for (const row of Array.from(node.getElementsByTagName('w:tr'))) {
      const cells = Array.from(row.getElementsByTagName('w:tc')).map((cell) =>
        collectText(cell).replace(/\s+/g, ' ').trim(),
      );
      if (cells.some(Boolean)) lines.push(`| ${cells.join(' | ')} |`);
    }
    lines.push('');
  }

  const text = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!text) throw new Error(`«${file.name}» пустой или содержит только картинки`);

  return truncate(text, file.name);
}

/** `BC12` -> 54: номер колонки, чтобы разложить ячейки по местам с учётом дырок. */
function columnIndex(ref: string): number {
  const letters = ref.replace(/\d+/g, '');
  return Array.from(letters).reduce((index, letter) => index * 26 + (letter.charCodeAt(0) - 64), 0) - 1;
}

/** Встроенные в Excel форматы дат — по ним отличаем дату от обычного числа. */
const DATE_FORMAT_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

/**
 * Какие стили ячеек означают дату.
 *
 * Без этого даты уезжают в модель как `46082`: Excel хранит их числом дней от
 * 1900 года, а «датой» их делает только формат отображения.
 */
async function readDateStyles(zip: ZipArchive): Promise<Set<number>> {
  const styles = await readXml(zip, 'xl/styles.xml');
  const dateStyles = new Set<number>();
  if (!styles) return dateStyles;

  const customDateFormats = new Set<number>();
  for (const format of Array.from(styles.getElementsByTagName('numFmt'))) {
    const code = format.getAttribute('formatCode') ?? '';
    // Убираем экранированные куски, иначе `"май"` в тексте формата сойдёт за дату.
    const meaningful = code.replace(/\[[^\]]*\]|"[^"]*"|\\./g, '');
    if (/[ymdhs]/i.test(meaningful)) {
      customDateFormats.add(Number(format.getAttribute('numFmtId')));
    }
  }

  const cellFormats = styles.getElementsByTagName('cellXfs')[0];
  Array.from(cellFormats?.getElementsByTagName('xf') ?? []).forEach((format, index) => {
    const id = Number(format.getAttribute('numFmtId') ?? 0);
    if (DATE_FORMAT_IDS.has(id) || customDateFormats.has(id)) dateStyles.add(index);
  });

  return dateStyles;
}

/** Серийный номер Excel -> `ДД.ММ.ГГГГ`. Точка отсчёта — 30.12.1899. */
function excelDate(serial: number): string {
  const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
  if (Number.isNaN(date.getTime())) return String(serial);
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getUTCFullYear()}`;
}

function csvCell(value: string): string {
  return /[",;\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

async function readSharedStrings(zip: ZipArchive): Promise<string[]> {
  const shared = await readXml(zip, 'xl/sharedStrings.xml');
  return Array.from(shared?.getElementsByTagName('si') ?? []).map((item) =>
    Array.from(item.getElementsByTagName('t'))
      .map((node) => node.textContent ?? '')
      .join(''),
  );
}

/** Имена листов в порядке книги вместе с путями к их XML. */
async function readSheetList(zip: ZipArchive): Promise<{ name: string; path: string }[]> {
  const workbook = await readXml(zip, 'xl/workbook.xml');
  const rels = await readXml(zip, 'xl/_rels/workbook.xml.rels');

  const targetById = new Map<string, string>();
  for (const rel of Array.from(rels?.getElementsByTagName('Relationship') ?? [])) {
    targetById.set(rel.getAttribute('Id') ?? '', rel.getAttribute('Target') ?? '');
  }

  const sheets = Array.from(workbook?.getElementsByTagName('sheet') ?? []).map((sheet, index) => {
    const target = targetById.get(sheet.getAttribute('r:id') ?? '') ?? `worksheets/sheet${index + 1}.xml`;
    return {
      name: sheet.getAttribute('name') ?? `Лист ${index + 1}`,
      path: target.startsWith('/') ? target.slice(1) : `xl/${target}`,
    };
  });

  // Книга без workbook.xml — редкость, но пусть лучше отдаст хоть что-то.
  if (sheets.length) return sheets;
  return Object.keys(zip.files)
    .filter((path) => path.startsWith('xl/worksheets/') && path.endsWith('.xml'))
    .sort()
    .map((path, index) => ({ name: `Лист ${index + 1}`, path }));
}

/**
 * Excel -> CSV по листам.
 *
 * Формулы не считаем: в файле уже лежит последнее вычисленное значение, оно
 * нам и нужно. Длинные листы режем — прайс на десять тысяч строк не влезет
 * в контекст и выйдет в заметные деньги.
 */
export async function readXlsx(file: File): Promise<string> {
  const zip = await openZip(file);
  const [strings, dateStyles, sheets] = await Promise.all([
    readSharedStrings(zip),
    readDateStyles(zip),
    readSheetList(zip),
  ]);

  const blocks: string[] = [];

  for (const sheet of sheets) {
    const document = await readXml(zip, sheet.path);
    if (!document) continue;

    const rows = Array.from(document.getElementsByTagName('row'));
    const lines: string[] = [];

    for (const row of rows.slice(0, MAX_OFFICE_ROWS_PER_SHEET)) {
      const cells: string[] = [];

      for (const cell of Array.from(row.getElementsByTagName('c'))) {
        const type = cell.getAttribute('t');
        const raw = cell.getElementsByTagName('v')[0]?.textContent ?? '';
        let value: string;

        if (type === 's') value = strings[Number(raw)] ?? '';
        else if (type === 'inlineStr') value = collectText(cell);
        else if (type === 'b') value = raw === '1' ? 'да' : 'нет';
        else if (raw && dateStyles.has(Number(cell.getAttribute('s') ?? -1))) value = excelDate(Number(raw));
        else value = raw;

        const at = columnIndex(cell.getAttribute('r') ?? '');
        if (at >= 0) cells[at] = value.replace(/\s+/g, ' ').trim();
      }

      while (cells.length && !cells[cells.length - 1]) cells.pop();
      if (cells.some(Boolean)) {
        lines.push(Array.from(cells, (cell) => csvCell(cell ?? '')).join(','));
      }
    }

    if (!lines.length) continue;

    const cut =
      rows.length > MAX_OFFICE_ROWS_PER_SHEET
        ? ` (строк всего ${rows.length}, показаны первые ${MAX_OFFICE_ROWS_PER_SHEET})`
        : '';
    blocks.push(`Лист «${sheet.name}»${cut}:\n${lines.join('\n')}`);
  }

  if (!blocks.length) throw new Error(`В «${file.name}» не нашлось заполненных ячеек`);

  return truncate(blocks.join('\n\n'), file.name);
}
