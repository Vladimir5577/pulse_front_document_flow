/**
 * «Только последний запрос»: каждый новый вызов отменяет предыдущий через
 * AbortController, а ответ старого — даже если успел прийти — не применяется.
 *
 * Фабрика, а не один контроллер на модуль: список может рендериться в двух
 * местах, и общий контроллер ловил бы чужие отмены (FE-31).
 */
export interface LatestRequest {
  /** Отменяет предыдущий запрос и выдаёт signal для нового. */
  next(): AbortSignal;
  /** Этот signal всё ещё последний — ответ можно применять. */
  isCurrent(signal: AbortSignal): boolean;
}

export function createLatestRequest(): LatestRequest {
  let controller: AbortController | null = null;

  return {
    next() {
      controller?.abort();
      controller = new AbortController();
      return controller.signal;
    },
    isCurrent(signal) {
      return controller?.signal === signal;
    },
  };
}

/** fetch, отменённый через AbortController — не ошибка, а устаревший запрос. */
export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException || error instanceof Error) && error.name === 'AbortError'
  );
}
