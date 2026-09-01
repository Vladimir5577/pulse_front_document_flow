import { Fragment, type ReactNode } from 'react';

/**
 * Минимальный markdown для ответов модели: абзацы, заголовки, списки,
 * блоки кода, жирный/курсив, инлайн-код и ссылки.
 *
 * ponytail: своя разметка вместо react-markdown — библиотека тянет за собой
 * дерево remark/unified, а package.json здесь с пинами и локальными
 * file:-пакетами HeroUI, которые лучше не трогать ради одного компонента.
 * Потолок: нет таблиц, вложенных списков и цитат. Если понадобятся —
 * менять на react-markdown + remark-gfm, интерфейс компонента тот же.
 *
 * Вывод собирается из React-элементов, без dangerouslySetInnerHTML,
 * поэтому разметка из ответа модели не может стать HTML.
 */

const INLINE_PATTERN = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)|\*[^*\n]+\*)/g;

/** Ссылки открываем только по http(s): защита от javascript:-схем. */
function safeHref(href: string): string | null {
  return /^https?:\/\//i.test(href) ? href : null;
}

function renderInline(text: string): ReactNode {
  const parts = text.split(INLINE_PATTERN).filter((part) => part !== '');

  return parts.map((part, index) => {
    const key = `${index}-${part.slice(0, 8)}`;

    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={key} className="bg-default rounded px-1 py-0.5 font-mono text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }

    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const href = safeHref(link[2]);
      if (!href) return <Fragment key={key}>{link[1]}</Fragment>;
      return (
        <a key={key} className="underline" href={href} rel="noreferrer noopener" target="_blank">
          {link[1]}
        </a>
      );
    }

    return <Fragment key={key}>{part}</Fragment>;
  });
}

type Block =
  | { kind: 'code'; lines: string[] }
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'paragraph'; lines: string[] };

const BULLET = /^[-*]\s+(.*)$/;
const NUMBERED = /^\d+[.)]\s+(.*)$/;
const HEADING = /^(#{1,4})\s+(.*)$/;

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const lines = text.split('\n');

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (line.trimStart().startsWith('```')) {
      const code: string[] = [];
      i += 1;
      // Незакрытый блок — нормальная ситуация, пока ответ ещё стримится.
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        code.push(lines[i]);
        i += 1;
      }
      blocks.push({ kind: 'code', lines: code });
      continue;
    }

    if (!line.trim()) continue;

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ kind: 'heading', level: heading[1].length, text: heading[2] });
      continue;
    }

    const bullet = BULLET.exec(line.trim());
    const numbered = NUMBERED.exec(line.trim());
    if (bullet || numbered) {
      const ordered = Boolean(numbered);
      const items: string[] = [(bullet ?? numbered)![1]];

      while (i + 1 < lines.length) {
        const next = lines[i + 1].trim();
        const nextItem = ordered ? NUMBERED.exec(next) : BULLET.exec(next);
        if (!nextItem) break;
        items.push(nextItem[1]);
        i += 1;
      }

      blocks.push({ kind: 'list', ordered, items });
      continue;
    }

    const paragraph: string[] = [line];
    while (i + 1 < lines.length) {
      const next = lines[i + 1];
      if (
        !next.trim() ||
        next.trimStart().startsWith('```') ||
        HEADING.test(next) ||
        BULLET.test(next.trim()) ||
        NUMBERED.test(next.trim())
      ) {
        break;
      }
      paragraph.push(next);
      i += 1;
    }
    blocks.push({ kind: 'paragraph', lines: paragraph });
  }

  return blocks;
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 break-words">
      {parseBlocks(text).map((block, index) => {
        const key = `${block.kind}-${index}`;

        if (block.kind === 'code') {
          return (
            <pre
              key={key}
              className="bg-default overflow-x-auto rounded-[calc(var(--radius)*1.5)] p-3 font-mono text-xs"
            >
              <code>{block.lines.join('\n')}</code>
            </pre>
          );
        }

        if (block.kind === 'heading') {
          const size = block.level <= 2 ? 'text-base' : 'text-sm';
          return (
            <p key={key} className={`${size} font-semibold`}>
              {renderInline(block.text)}
            </p>
          );
        }

        if (block.kind === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={key}
              className={`ms-5 flex flex-col gap-1 ${block.ordered ? 'list-decimal' : 'list-disc'}`}
            >
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-${itemIndex}`}>{renderInline(item)}</li>
              ))}
            </ListTag>
          );
        }

        return <p key={key}>{renderInline(block.lines.join('\n'))}</p>;
      })}
    </div>
  );
}
