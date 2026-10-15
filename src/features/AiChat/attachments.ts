import {
  MAX_ATTACHMENT_SIZE,
  MAX_OFFICE_ATTACHMENT_SIZE,
  MAX_PDF_ATTACHMENT_SIZE,
  MAX_TEXT_ATTACHMENT_SIZE,
} from './constants';
import { readDoc, readDocx, readXlsx } from './office';
import type { ChatContentPart } from './streamChat';

/**
 * Что принимает скрепка.
 *
 * Картинки и PDF уходят в модель как есть, остальное превращается в текст
 * здесь же, в браузере: блок `document` у Anthropic понимает только PDF.
 * JPEG/PNG/GIF/WEBP модель берёт напрямую, остальные картинки пережимаем в PNG.
 */
export const ACCEPTED_ATTACHMENTS =
  'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,image/svg+xml,.jpg,.jpeg,.png,.webp,.gif,.bmp,.tif,.tiff,.avif,.svg,.pdf,.txt,.csv,.md,.doc,.docx,.xls,.xlsx,.xlsm';

const TEXT_EXTENSIONS = ['.txt', '.csv', '.md'];
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tif', '.tiff', '.avif', '.svg', '.ico'];
/** Эти типы Claude принимает как image. Остальное рисуем в PNG через canvas. */
const DIRECT_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

function isImage(file: File): boolean {
  return file.type.startsWith('image/') || hasExtension(file, IMAGE_EXTENSIONS);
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

/** `.docx` тоже кончается на `.doc`, поэтому расширение проверяем после OOXML. */
function isDoc(file: File): boolean {
  return hasExtension(file, ['.doc']) && !isDocx(file);
}

function isXls(file: File): boolean {
  return hasExtension(file, ['.xls']) && !isXlsx(file);
}

function formatMb(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} МБ`;
}

function imageMediaType(file: File): string {
  if (file.type === 'image/jpg') return 'image/jpeg';
  return file.type;
}

/** Картинку, которую модель не ест напрямую, рисуем в PNG. */
async function rasterPng(file: File): Promise<File> {
  if (typeof createImageBitmap !== 'function') {
    throw new Error(`Картинку «${file.name}» здесь не прочитать. Подойдут JPEG, PNG, WEBP и GIF`);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`Картинку «${file.name}» не удалось открыть. Подойдут JPEG, PNG, WEBP, GIF и BMP`);
  }

  try {
    if (!bitmap.width || !bitmap.height) {
      throw new Error(`Картинка «${file.name}» пустая`);
    }
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(`Не удалось прочитать картинку «${file.name}»`);
    ctx.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error(`Не удалось прочитать картинку «${file.name}»`);
    const base = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([blob], `${base}.png`, { type: 'image/png' });
  } finally {
    bitmap.close();
  }
}

/** Отдаёт содержимое файла в base64 без префикса `data:...;base64,`. */
function readAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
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
    const direct = DIRECT_IMAGE_TYPES.has(imageMediaType(file));
    const image = direct ? file : await rasterPng(file);
    if (image.size > MAX_ATTACHMENT_SIZE) {
      throw new Error(`Картинка «${file.name}» больше ${formatMb(MAX_ATTACHMENT_SIZE)}`);
    }
    return {
      type: 'image',
      source: { type: 'base64', media_type: imageMediaType(image), data: await readAsBase64(image) },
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
  // .xls — тот же разбор, что у xlsx: parseXlsxSheets сам узнаёт OLE.
  if (isDocx(file) || isDoc(file) || isXlsx(file) || isXls(file)) {
    if (file.size > MAX_OFFICE_ATTACHMENT_SIZE) {
      throw new Error(`Документ «${file.name}» больше ${formatMb(MAX_OFFICE_ATTACHMENT_SIZE)}`);
    }
    const text = isDocx(file) ? await readDocx(file) : isDoc(file) ? await readDoc(file) : await readXlsx(file);
    return { type: 'text', text: `Содержимое файла «${file.name}»:\n\n${text}` };
  }

  throw new Error(
    `Файл «${file.name}» не поддерживается: можно картинки, PDF, Word, Excel, txt, csv и md`,
  );
}
