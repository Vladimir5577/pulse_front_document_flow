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
import { parseDocText } from '@/lib/parsers/parseDoc';
import { parseXlsxSheets } from '@/lib/parsers/parseXlsx';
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

/**
 * Старый .doc (OLE). Тот же потолок, что у docx: текст без вёрстки и картинок.
 * Разбор уже есть в превью документооборота — второй парсер не пишем.
 */
export async function readDoc(file: File): Promise<string> {
  return truncate(await parseDocText(file, file.name), file.name);
}

function csvCell(value: string): string {
  return /[",;\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Excel -> CSV по листам.
 *
 * Формулы не считаем: в файле уже лежит последнее вычисленное значение, оно
 * нам и нужно. Длинные листы режем — прайс на десять тысяч строк не влезет
 * в контекст и выйдет в заметные деньги. Сюда же попадает .xls: разборщик
 * xlsx узнаёт OLE и читает старый BIFF8.
 */
export async function readXlsx(file: File): Promise<string> {
  const sheets = await parseXlsxSheets(file, {
    maxRows: MAX_OFFICE_ROWS_PER_SHEET,
    filename: file.name,
  });

  const blocks = sheets.map((sheet) => {
    const lines = sheet.rows.map((cells) => cells.map((cell) => csvCell(cell)).join(','));
    const cut =
      sheet.totalRows > MAX_OFFICE_ROWS_PER_SHEET
        ? ` (строк всего ${sheet.totalRows}, показаны первые ${MAX_OFFICE_ROWS_PER_SHEET})`
        : '';
    return `Лист «${sheet.name}»${cut}:\n${lines.join('\n')}`;
  });

  return truncate(blocks.join('\n\n'), file.name);
}
