'use client';

/**
 * Последний рубеж (FE-36): заменяет корневой layout целиком, поэтому сам
 * рисует html/body и не зависит от провайдеров и стора — их в этот момент нет.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ru">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0 }}>
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
            padding: 24,
            textAlign: 'center',
          }}
        >
          <h1 style={{ fontSize: 20, margin: 0 }}>Портал временно недоступен</h1>
          <p style={{ maxWidth: 480, margin: 0, color: '#666', fontSize: 14 }}>
            Произошла ошибка при загрузке приложения. Обновите страницу; если не помогает —
            сообщите администратору портала.
          </p>
          {error.digest ? (
            <p style={{ margin: 0, color: '#999', fontSize: 12 }}>Код ошибки: {error.digest}</p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              border: 0,
              borderRadius: 12,
              padding: '8px 16px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Обновить
          </button>
        </div>
      </body>
    </html>
  );
}
