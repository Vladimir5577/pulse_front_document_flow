import Link from 'next/link';

/** 404 вне оболочки портала: неизвестные адреса до входа и мусорные пути. */
export default function RootNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold text-foreground">Страница не найдена</h1>
      <p className="max-w-md text-sm text-muted">Проверьте адрес или перейдите на главную страницу портала.</p>
      <Link
        href="/"
        className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent/90"
      >
        На главную
      </Link>
    </div>
  );
}
