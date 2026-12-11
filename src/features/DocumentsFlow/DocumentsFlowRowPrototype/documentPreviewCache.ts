import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import { apiFetch } from '@/lib/api';
import {
  prepareOutgoingDetailResponse,
  type OutgoingDocumentDetailRaw,
} from '@/redux/documentsFlow/normalizeOutgoingDetail';
import type { AckDocument } from '@/types/features/acknowledgment';
import type { OutgoingDocumentDetailResponse } from '@/types/features/documentsFlow';

const MAX_CACHE_ENTRIES = 50;
const CACHE_TTL_MS = 60_000;

type PreviewCacheEntry<T> = {
  value: T;
  expiresAt: number;
};

const outgoingCache = new Map<number, PreviewCacheEntry<OutgoingDocumentDetailResponse>>();
const ackCache = new Map<number, PreviewCacheEntry<AckDocument>>();
const inFlightOutgoing = new Map<number, Promise<OutgoingDocumentDetailResponse | null>>();
const inFlightAck = new Map<number, Promise<AckDocument | null>>();

function createAbortError(): DOMException {
  return new DOMException('The operation was aborted.', 'AbortError');
}

function awaitWithAbortSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }
  if (!signal) {
    return promise;
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(createAbortError());
    };

    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

function readFromCache<T>(cache: Map<number, PreviewCacheEntry<T>>, id: number): T | null {
  const entry = cache.get(id);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(id);
    return null;
  }
  // LRU: переносим в конец при чтении
  cache.delete(id);
  cache.set(id, entry);
  return entry.value;
}

function writeToCache<T>(cache: Map<number, PreviewCacheEntry<T>>, id: number, value: T): void {
  if (cache.has(id)) {
    cache.delete(id);
  }
  while (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) break;
    cache.delete(oldestKey);
  }
  cache.set(id, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function authHeaders(accessToken: string | null): HeadersInit | undefined {
  if (!accessToken) return undefined;
  return { Authorization: `Bearer ${accessToken}` };
}

export function getCachedOutgoingPreview(id: number): OutgoingDocumentDetailResponse | null {
  return readFromCache(outgoingCache, id);
}

export function getCachedAckPreview(id: number): AckDocument | null {
  return readFromCache(ackCache, id);
}

export function invalidateDocumentPreviewCache(kind?: 'outgoing' | 'ack', id?: number): void {
  if (!kind) {
    outgoingCache.clear();
    ackCache.clear();
    inFlightOutgoing.clear();
    inFlightAck.clear();
    return;
  }
  const target = kind === 'outgoing' ? outgoingCache : ackCache;
  const inFlight = kind === 'outgoing' ? inFlightOutgoing : inFlightAck;
  if (id != null) {
    target.delete(id);
    inFlight.delete(id);
  } else {
    target.clear();
    inFlight.clear();
  }
}

/**
 * Безопасная read-only подгрузка деталей исходящего документа для hover/quick-view.
 * Изолирована от однослотового Redux-стора `documentsFlow.outgoingDetail`.
 * ВАЖНО: аналогичного запроса для `incoming` здесь НЕТ и не должно быть (чтобы не менять NEW -> VIEWED).
 */
export async function fetchOutgoingPreviewSummary(
  id: number,
  accessToken: string | null,
  signal?: AbortSignal,
): Promise<OutgoingDocumentDetailResponse | null> {
  if (signal?.aborted) {
    throw createAbortError();
  }

  const cached = readFromCache(outgoingCache, id);
  if (cached) return cached;

  let sharedRequest = inFlightOutgoing.get(id);
  if (!sharedRequest) {
    sharedRequest = (async () => {
      try {
        const raw = await apiFetch<OutgoingDocumentDetailRaw>(
          documentsFlowUrl(`/outgoing/${id}`),
          {
            method: 'GET',
            credentials: 'include',
            headers: authHeaders(accessToken),
            isCustomErrorHandler: true,
          },
        );
        const normalized = prepareOutgoingDetailResponse(raw, null);
        if (inFlightOutgoing.get(id) === sharedRequest) {
          writeToCache(outgoingCache, id, normalized);
        }
        return normalized;
      } catch {
        return null;
      } finally {
        if (inFlightOutgoing.get(id) === sharedRequest) {
          inFlightOutgoing.delete(id);
        }
      }
    })();
    inFlightOutgoing.set(id, sharedRequest);
  }

  return awaitWithAbortSignal(sharedRequest, signal);
}

/**
 * Безопасная read-only подгрузка деталей документа ознакомления для hover/quick-view.
 * Изолирована от однослотовых Redux-сторов `acknowledgment.document` и `acknowledgment.adminDocument`.
 */
export async function fetchAckPreviewSummary(
  id: number,
  accessToken: string | null,
  signal?: AbortSignal,
): Promise<AckDocument | null> {
  if (signal?.aborted) {
    throw createAbortError();
  }

  const cached = readFromCache(ackCache, id);
  if (cached) return cached;

  let sharedRequest = inFlightAck.get(id);
  if (!sharedRequest) {
    sharedRequest = (async () => {
      try {
        const data = await apiFetch<AckDocument>(`/spa/api/acknowledgment/documents/${id}`, {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
          isCustomErrorHandler: true,
        });
        if (inFlightAck.get(id) === sharedRequest) {
          writeToCache(ackCache, id, data);
        }
        return data;
      } catch {
        return null;
      } finally {
        if (inFlightAck.get(id) === sharedRequest) {
          inFlightAck.delete(id);
        }
      }
    })();
    inFlightAck.set(id, sharedRequest);
  }

  return awaitWithAbortSignal(sharedRequest, signal);
}
