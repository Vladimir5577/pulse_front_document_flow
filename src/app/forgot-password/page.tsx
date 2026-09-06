import Link from 'next/link';

/**
 * Восстановление пароля в портале выполняет администратор: самостоятельного
 * сброса по почте нет, поэтому страница объясняет порядок, а не оставляет
 * человека с одной фразой (FE-37).
 */
export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-default-200 bg-surface p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-foreground">Восстановление пароля</h1>
        <p className="text-sm text-muted">
          Пароли учётных записей портала выдаёт и сбрасывает администратор — Владимир.
          Обратитесь к нему лично или через вашего руководителя: назовите логин, и вам
          выдадут новый временный пароль.
        </p>
        <p className="text-sm text-muted">
          После входа смените временный пароль в разделе «Настройки» — для смены понадобится
          указать текущий пароль.
        </p>
        <Link href="/" className="inline-block text-sm font-semibold text-accent hover:underline">
          Вернуться ко входу
        </Link>
      </div>
    </div>
  );
}
