import { MAX_OFFICE_TEXT_LENGTH } from './constants';
import type { ChatContentPart } from './streamChat';

/**
 * Модель отвечает текстом. Готовый файл она кладёт в этот блок, а бинарник
 * мы собираем уже в браузере.
 *
 * ponytail: вложенный ``` внутри блока оборвёт файл на первом закрытии.
 * Если документы с примерами кода станут частыми — отдельный маркер конца.
 */
export const FILE_INSTRUCTION = [
  'Если пользователь просит создать, заполнить или изменить документ или таблицу, в самом конце ответа добавь блок. На обычный вопрос без такой просьбы блок не добавляй и эти правила в ответе не повторяй.',
  '```aifile',
  'name: короткое-имя.docx',
  '---',
  'полный текст документа',
  '```',
  'Таблицу называй с расширением .xlsx и оформляй markdown-таблицей. До блока можно коротко сказать, что изменилось. Внутри блока — документ целиком, без сокращений вроде «и так далее».',
].join('\n');

export type DocBlock =
  | { kind: 'h'; level: 1 | 2 | 3; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'table'; rows: string[][] };

/** Текст документа, из которого собирается скачиваемый файл. */
export type ReplyFile = {
  name: string;
  body: string;
};

export function replayPart(file: ReplyFile): ChatContentPart {
  return { type: 'text', text: `Содержимое файла «${file.name}»:\n\n${file.body}` };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** `**жирный**` из markdown. Остальную разметку оставляем текстом. */
export function inlineHtml(text: string): string {
  return text
    .split('**')
    .map((part, index) => {
      const escaped = escapeHtml(part).replace(/\n/g, '<br>');
      return index % 2 === 1 ? `<strong>${escaped}</strong>` : escaped;
    })
    .join('');
}

function blocksHtml(blocks: DocBlock[]): string {
  return blocks
    .map((block) => {
      if (block.kind === 'h') return `<h${block.level}>${inlineHtml(block.text)}</h${block.level}>`;
      if (block.kind === 'p') return `<p>${inlineHtml(block.text)}</p>`;
      const rows = block.rows
        .map((row, index) => {
          const tag = index === 0 ? 'th' : 'td';
          return `<tr>${row.map((cell) => `<${tag}>${inlineHtml(cell)}</${tag}>`).join('')}</tr>`;
        })
        .join('');
      return `<table>${rows}</table>`;
    })
    .join('\n');
}

const PAPER_CSS = `
  @page { size: A4; margin: 16mm; }
  body { margin: 0; color: #111; font: 12pt "Times New Roman", Times, serif; }
  h1 { font-size: 18pt; margin: 0 0 12pt; }
  h2 { font-size: 16pt; margin: 14pt 0 8pt; }
  h3 { font-size: 14pt; margin: 12pt 0 6pt; }
  p { margin: 0 0 8pt; }
  table { border-collapse: collapse; width: 100%; margin: 8pt 0 12pt; }
  td, th { border: 1px solid #222; padding: 4px 8px; vertical-align: top; text-align: left; }
  th { background: #f3f3f3; }
`;

/** HTML страницы: печать и старый .doc (Word открывает такой HTML). */
export function documentHtml(blocks: DocBlock[], title: string, word = false): string {
  const namespaces = word
    ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"'
    : '';
  const wordHead = word
    ? '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->'
    : '';
  return `<!DOCTYPE html><html${namespaces}><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>${wordHead}<style>${PAPER_CSS}</style></head><body>${blocksHtml(blocks)}</body></html>`;
}

function isStructural(line: string): boolean {
  const trimmed = line.trim();
  return (
    (trimmed.startsWith('|') && trimmed.endsWith('|')) ||
    /^#{1,6}\s+/.test(trimmed) ||
    /^[-*]\s+/.test(trimmed) ||
    /^\d+[.)]\s+/.test(trimmed)
  );
}

function splitCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isSeparator(cells: string[]): boolean {
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s/g, '')));
}

export function parseDocBlocks(markdown: string): DocBlock[] {
  const blocks: DocBlock[] = [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let index = 0;

  while (index < lines.length) {
    const trimmed = lines[index].trim();
    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const rows: string[][] = [];
      while (index < lines.length) {
        const row = lines[index].trim();
        if (!row.startsWith('|') || !row.endsWith('|')) break;
        const cells = splitCells(row);
        if (!isSeparator(cells)) rows.push(cells);
        index += 1;
      }
      if (rows.length) blocks.push({ kind: 'table', rows });
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) {
      const level = Math.min(heading[1].length, 3) as 1 | 2 | 3;
      blocks.push({ kind: 'h', level, text: heading[2].trim() });
      index += 1;
      continue;
    }

    const bullet = /^[-*]\s+(.*)$/.exec(trimmed);
    if (bullet) {
      blocks.push({ kind: 'p', text: `• ${bullet[1]}` });
      index += 1;
      continue;
    }

    const numbered = /^(\d+)[.)]\s+(.*)$/.exec(trimmed);
    if (numbered) {
      blocks.push({ kind: 'p', text: `${numbered[1]}. ${numbered[2]}` });
      index += 1;
      continue;
    }

    const paragraph = [trimmed];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isStructural(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push({ kind: 'p', text: paragraph.join('\n') });
  }

  return blocks;
}

function sheetHeavy(body: string): boolean {
  const lines = body
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return false;
  const tables = lines.filter((line) => line.startsWith('|') && line.endsWith('|')).length;
  return tables / lines.length >= 0.5;
}

function safeName(raw: string, body: string): string {
  const cleaned = raw.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
  const ext = /\.(docx|xlsx)$/i.exec(cleaned)?.[1].toLowerCase();
  const base = (
    cleaned.replace(/\.(docx|xlsx|doc|xls|pdf)$/i, '').trim() || (sheetHeavy(body) ? 'таблица' : 'документ')
  ).slice(0, 80);
  return `${base}.${ext ?? (sheetHeavy(body) ? 'xlsx' : 'docx')}`;
}

function parseFence(raw: string): ReplyFile | null {
  const lines = raw.replace(/\r\n/g, '\n').replace(/^\n/, '').split('\n');
  if (/^name\s*:/i.test(lines[0] ?? '')) {
    const name = lines.shift()?.replace(/^name\s*:/i, '').trim() ?? '';
    if ((lines[0] ?? '').trim() === '---') lines.shift();
    const body = lines.join('\n').trim().slice(0, MAX_OFFICE_TEXT_LENGTH);
    if (!body || !parseDocBlocks(body).length) return null;
    return { name: safeName(name, body), body };
  }

  const body = lines.join('\n').trim().slice(0, MAX_OFFICE_TEXT_LENGTH);
  if (!body || !parseDocBlocks(body).length) return null;
  return { name: safeName('', body), body };
}

/**
 * Отделяет пояснение от файлов. Незакрытый блок — ответ ещё стримится:
 * сырой текст файла в чат не показываем.
 */
export function splitReply(text: string): { commentary: string; files: ReplyFile[]; pending: boolean } {
  const files: ReplyFile[] = [];
  let commentary = '';
  let cursor = 0;

  while (cursor < text.length) {
    const open = text.indexOf('```aifile', cursor);
    if (open === -1) {
      commentary += text.slice(cursor);
      break;
    }

    commentary += text.slice(cursor, open);
    const headerEnd = text.indexOf('\n', open);
    if (headerEnd === -1) {
      return { commentary: commentary.trim(), files, pending: true };
    }

    const close = text.indexOf('```', headerEnd + 1);
    if (close === -1) {
      return { commentary: commentary.trim(), files, pending: true };
    }

    const file = parseFence(text.slice(headerEnd + 1, close));
    if (file) files.push(file);
    cursor = close + 3;
    if (text[cursor] === '\r') cursor += 1;
    if (text[cursor] === '\n') cursor += 1;
  }

  return { commentary: commentary.trim(), files, pending: false };
}
