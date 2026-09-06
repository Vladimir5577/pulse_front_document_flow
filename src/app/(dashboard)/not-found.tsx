import Link from 'next/link';

/** 404 внутри оболочки портала (FE-36): сайдбар и шапка остаются на месте. */
export default function DashboardNotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold text-foreground">Страница не найдена</h1>
      <p className="max-w-md text-sm text-muted">
        Такого раздела нет или у вас нет к нему доступа. Проверьте адрес или вернитесь на главную.
      </p>
      <Link
        href="/"
        className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent/90"
      >
        На главную
      </Link>
    </div>
  );
}
