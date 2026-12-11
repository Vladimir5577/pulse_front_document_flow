'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import type { DocumentsFlowPrototypeVariant } from './prototypeTypes';

const VARIANT_ORDER: readonly DocumentsFlowPrototypeVariant[] = ['A', 'B', 'C'];
const VARIANT_SYNC_EVENT = 'documents-flow-prototype-variant';

function normalizeVariant(value: string | null | undefined): DocumentsFlowPrototypeVariant {
  const upper = value?.trim().toUpperCase();
  if (upper === 'B' || upper === 'C') return upper;
  return 'A';
}

/**
 * Клиентский хук синхронизации `?variant=A|B|C`.
 *
 * ВАЖНО: внутри использует `useSearchParams()`, поэтому должен монтироваться только
 * внутри маршрутов, обёрнутых в `<Suspense>` (`/document-in`, `/document-out`,
 * `/acknowledgment`, `/acknowledgment/admin`).
 */
export function useDocumentsFlowPrototypeVariant() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlVariant = normalizeVariant(searchParams?.get('variant'));
  const [variant, setVariantState] = useState<DocumentsFlowPrototypeVariant>(urlVariant);

  useEffect(() => {
    setVariantState(urlVariant);
  }, [urlVariant]);

  useEffect(() => {
    const handleSync = (event: Event) => {
      const custom = event as CustomEvent<DocumentsFlowPrototypeVariant>;
      if (custom.detail) {
        setVariantState(normalizeVariant(custom.detail));
      }
    };
    window.addEventListener(VARIANT_SYNC_EVENT, handleSync);
    return () => window.removeEventListener(VARIANT_SYNC_EVENT, handleSync);
  }, []);

  const setVariant = useCallback(
    (next: DocumentsFlowPrototypeVariant) => {
      const normalized = normalizeVariant(next);
      setVariantState(normalized);

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        params.set('variant', normalized);
        const query = params.toString();
        const nextUrl = query ? `${pathname}?${query}` : pathname;
        window.history.replaceState(null, '', nextUrl);
        window.dispatchEvent(
          new CustomEvent<DocumentsFlowPrototypeVariant>(VARIANT_SYNC_EVENT, {
            detail: normalized,
          }),
        );
      }
    },
    [pathname],
  );

  const cycleVariant = useCallback(
    (direction: -1 | 1) => {
      const currentIndex = VARIANT_ORDER.indexOf(variant);
      const nextIndex =
        (currentIndex + direction + VARIANT_ORDER.length) % VARIANT_ORDER.length;
      setVariant(VARIANT_ORDER[nextIndex]);
    },
    [setVariant, variant],
  );

  return {
    variant,
    setVariant,
    cycleVariant,
  };
}
