'use client';

import { Fragment, type ReactNode } from 'react';

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>]+/gi;
const MARKDOWN_LINK_RE = /\[[^\]\n]+\]\([^)\s]+\)/g;
const TOKEN_RE =
  /(\[b\][\s\S]*?\[\/b\]|\[i\][\s\S]*?\[\/i\]|\[[^\]\n]+\]\([^)\s]+\)|\b(?:https?:\/\/|www\.)[^\s<>]+)/gi;

function splitUrlAndTrail(raw: string): { url: string; trail: string } {
  const punct = raw.match(/^(.*?)([.,;:!?]+)$/);
  if (punct) return { url: punct[1], trail: punct[2] };
  if (raw.endsWith(')') && !raw.slice(0, -1).includes('(')) {
    return { url: raw.slice(0, -1), trail: ')' };
  }
  return { url: raw, trail: '' };
}

function toHref(url: string): string | null {
  const href = url.startsWith('www.') ? `https://${url}` : url;
  try {
    const parsed = new URL(href);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return href;
  } catch {
    return null;
  }
}

export function wrapBareUrls(text: string): string {
  const saved: string[] = [];
  const protectedText = text.replace(MARKDOWN_LINK_RE, (match) => {
    saved.push(match);
    return `\uE000${saved.length - 1}\uE001`;
  });

  const wrapped = protectedText.replace(URL_RE, (raw) => {
    const { url, trail } = splitUrlAndTrail(raw);
    const href = toHref(url);
    if (!href) return raw;
    return `[${url}](${href})${trail}`;
  });

  return wrapped.replace(/\uE000(\d+)\uE001/g, (_, index) => saved[Number(index)] ?? '');
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      className="text-accent relative z-20 underline underline-offset-2 break-all"
      href={href}
      rel="noopener noreferrer"
      target="_blank"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {children}
    </a>
  );
}

function renderMarkup(text: string): ReactNode {
  const parts = text.split(new RegExp(TOKEN_RE.source, TOKEN_RE.flags));
  return parts.map((part, index) => {
    if (!part) return null;
    const key = `${index}-${part.slice(0, 12)}`;

    const bold = /^\[b\]([\s\S]*?)\[\/b\]$/i.exec(part);
    if (bold) return <strong key={key}>{renderMarkup(bold[1])}</strong>;

    const italic = /^\[i\]([\s\S]*?)\[\/i\]$/i.exec(part);
    if (italic) return <em key={key}>{renderMarkup(italic[1])}</em>;

    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const href = toHref(link[2]);
      if (!href) return <Fragment key={key}>{link[1]}</Fragment>;
      return (
        <ExternalLink key={key} href={href}>
          {link[1]}
        </ExternalLink>
      );
    }

    const { url, trail } = splitUrlAndTrail(part);
    const href = toHref(url);
    if (href && /^(?:https?:\/\/|www\.)/i.test(url) && (part === url || part === `${url}${trail}`)) {
      return (
        <Fragment key={key}>
          <ExternalLink href={href}>{url}</ExternalLink>
          {trail}
        </Fragment>
      );
    }

    return <Fragment key={key}>{part}</Fragment>;
  });
}

export function WikiText({ text }: { text: string }): ReactNode {
  return renderMarkup(text);
}
