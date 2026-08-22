import {
  MAX_ATTACHMENT_SIZE,
  MAX_OFFICE_ATTACHMENT_SIZE,
  MAX_PDF_ATTACHMENT_SIZE,
  MAX_TEXT_ATTACHMENT_SIZE,
} from './constants';
import { readDocx, readXlsx } from './office';
import type { ChatContentPart } from './streamChat';

/**
 * Что принимает скрепка.
 *
 * Картинки и PDF уходят в модель как есть, остальное превращается в текст
 * здесь же, в браузере: блок `document` у Anthropic понимает только PDF.
 */
export const ACCEPTED_ATTACHMENTS =
  'image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,text/csv,text/markdown,.pdf,.txt,.csv,.md,.doc,.docx,.xls,.xlsx,.xlsm';

const TEXT_EXTENSIONS = ['.txt', '.csv', '.md'];
/** Старые бинарные форматы Office: не zip, распаковщиком их не взять. */
const LEGACY_WORD_EXTENSIONS = ['.doc'];
const LEGACY_EXCEL_EXTENSIONS = ['.xls'];

function isImage(file: File): boolean {
  return file.type.startsWith('image/');
}

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function isText(file: File): boolean {
  const name = file.name.toLowerCase();
  return file.type.startsWith('text/') || TEXT_EXTENSIONS.some((ext) => name.endsWith(ext));
}

function hasExtension(file: File, extensions: string[]): boolean {
  const name = file.name.toLowerCase();
  return extensions.some((ext) => name.endsWith(ext));
}

function isDocx(file: File): boolean {
  return hasExtension(file, ['.docx']);
}

function isXlsx(file: File): boolean {
  return hasExtension(file, ['.xlsx', '.xlsm']);
}

/**
 * `.doc` и `.xls` — формат до 2007 года, внутри бинарный OLE, а не zip.
 * Разбирать его ради редких файлов не стоит: Word и Excel пересохраняют
 * такое в пару кликов.
 */
function legacyOfficeHint(file: File): string | null {
  if (hasExtension(file, LEGACY_WORD_EXTENSIONS)) {
    return `«${file.name}»: это старый формат Word. Пересохраните в .docx или в PDF (Файл → Сохранить как) и приложите снова.`;
  }

  if (hasExtension(file, LEGACY_EXCEL_EXTENSIONS)) {
    return `«${file.name}»: это старый формат Excel. Пересохраните в .xlsx (Файл → Сохранить как) и приложите снова.`;
  }

  return null;
}

function formatMb(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} МБ`;
}

/** Отдаёт содержимое файла в base64 без префикса `data:...;base64,`. */
function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error(`Не удалось прочитать файл «${file.name}»`));
    reader.readAsDataURL(file);
  });
}

/**
 * Превращает файл в часть сообщения для модели.
 *
 * Картинки и PDF уходят в base64 (их модель разбирает сама), остальное —
 * текстом в промпт. Разбор целиком на фронте, поэтому прокси остаётся
 * тонким и ничего не знает про файлы.
 */
export async function readAttachment(file: File): Promise<ChatContentPart> {
  if (isImage(file)) {
    if (file.size > MAX_ATTACHMENT_SIZE) {
      throw new Error(`Картинка «${file.name}» больше ${formatMb(MAX_ATTACHMENT_SIZE)}`);
    }
    return {
      type: 'image',
      source: { type: 'base64', media_type: file.type, data: await readAsBase64(file) },
    };
  }

  // PDF модель разбирает сама: текст, таблицы и вёрстку страниц.
  // Разбирать его на фронте не нужно, файл уходит как есть.
  if (isPdf(file)) {
    if (file.size > MAX_PDF_ATTACHMENT_SIZE) {
      throw new Error(`Документ «${file.name}» больше ${formatMb(MAX_PDF_ATTACHMENT_SIZE)}`);
    }
    return {
      type: 'document',
      source: { type: 'base64', media_type: 'application/pdf', data: await readAsBase64(file) },
    };
  }

  if (isText(file)) {
    if (file.size > MAX_TEXT_ATTACHMENT_SIZE) {
      throw new Error(
        `Файл «${file.name}» слишком большой: текст целиком уходит в запрос, предел — ${Math.round(MAX_TEXT_ATTACHMENT_SIZE / 1024)} КБ`,
      );
    }
    return { type: 'text', text: `Содержимое файла «${file.name}»:\n\n${await file.text()}` };
  }

  // Word и Excel распаковываем и отдаём текстом: моделям такие файлы
  // напрямую не скормить, они видят в них бинарный мусор.
  if (isDocx(file) || isXlsx(file)) {
    if (file.size > MAX_OFFICE_ATTACHMENT_SIZE) {
      throw new Error(`Документ «${file.name}» больше ${formatMb(MAX_OFFICE_ATTACHMENT_SIZE)}`);
    }
    const text = isDocx(file) ? await readDocx(file) : await readXlsx(file);
    return { type: 'text', text: `Содержимое файла «${file.name}»:\n\n${text}` };
  }

  const hint = legacyOfficeHint(file);
  if (hint) throw new Error(hint);

  throw new Error(
    `Файл «${file.name}» не поддерживается: можно картинки, PDF, Word, Excel, txt, csv и md`,
  );
}
