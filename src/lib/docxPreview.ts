import { renderAsync } from 'docx-preview';

/**
 * Безопасный рендер DOCX (SEC-001).
 *
 * docx-preview 0.4.0 по умолчанию вставляет встроенный HTML документа (altChunk)
 * в <iframe srcdoc> без sandbox — такой HTML исполняется в origin портала и видит
 * токены в localStorage. Внешнюю ссылку из DOCX библиотека кладёт в href как есть,
 * включая javascript:. Поэтому altChunk выключаем, а ссылки после рендера чистим.
 */
const SAFE_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function neutralizeUnsafeLinks(root: ParentNode): void {
  root.querySelectorAll('a[href]').forEach((anchor) => {
    const raw = anchor.getAttribute('href') ?? '';
    if (raw.startsWith('#')) return;
    let protocol = '';
    try {
      protocol = new URL(raw, window.location.href).protocol;
    } catch {
      protocol = '';
    }
    if (!SAFE_LINK_PROTOCOLS.has(protocol)) {
      anchor.removeAttribute('href');
      return;
    }
    anchor.setAttribute('target', '_blank');
    anchor.setAttribute('rel', 'noopener noreferrer');
  });
}

export async function renderDocxSafely(
  data: Blob,
  bodyContainer: HTMLElement,
  styleContainer?: HTMLElement,
): Promise<void> {
  await renderAsync(data, bodyContainer, styleContainer, {
    inWrapper: true,
    breakPages: true,
    ignoreLastRenderedPageBreak: false,
    renderAltChunks: false,
  });
  neutralizeUnsafeLinks(bodyContainer);
}
