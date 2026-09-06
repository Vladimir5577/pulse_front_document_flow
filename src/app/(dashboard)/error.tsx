'use client';

import { useEffect } from 'react';

/**
 * Граница ошибок области контента (FE-36): исключение рендера в разделе
 * больше не гасит весь документ — сайдбар и навигация остаются, а пользователь
 * может повторить или уйти в другой раздел.
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold text-foreground">Что-то пошло не так</h1>
      <p className="max-w-md text-sm text-muted">
        Раздел не удалось отобразить. Попробуйте ещё раз; если ошибка повторяется —
        сообщите администратору портала.
      </p>
      {error.digest ? (
        <p className="text-xs text-muted">Код ошибки: {error.digest}</p>
      ) : null}
      <button
        type="button"
        className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent/90"
        onClick={reset}
      >
        Попробовать снова
      </button>
    </div>
  );
}
