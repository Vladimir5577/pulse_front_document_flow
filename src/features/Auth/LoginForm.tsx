'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAppDispatch } from '@/redux/hooks';
import { login } from '@/redux/auth/authThunk';
import { Person, Lock } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';

export default function LoginForm() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dispatch = useAppDispatch();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await dispatch(login(username, password));
    } catch {
      setError('Неверные логин или пароль');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 w-full max-w-none px-0 sm:max-w-[386px] sm:px-3">
      <div className="text-foreground flex min-h-screen w-full flex-col justify-center bg-white px-6 py-7 shadow-lg backdrop-blur-xl dark:bg-neutral-950/95 dark:shadow-black/40 sm:min-h-0 sm:rounded-[18px] sm:border sm:border-border">
        <div className="mb-5 flex flex-col gap-1 text-center">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight">Корпоративный портал</h1>
          <p className="text-muted-foreground text-[11px] leading-relaxed sm:text-xs">
            Информационные системы и цифровые сервисы
            <br />
            ГУП ДНР «Донснабкомплект»
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/55 dark:bg-red-950/45 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <label
            htmlFor="username"
            className="border-border text-muted-foreground flex h-10 items-center gap-2 rounded-xl border bg-white px-3 shadow-sm transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 dark:bg-neutral-900/80 dark:focus-within:bg-neutral-900"
          >
            <Person className="h-4 w-4 shrink-0 opacity-70" />
            <input
              id="username"
              name="username"
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Имя пользователя"
              autoFocus
              autoComplete="username"
              required
              className="text-foreground placeholder:text-muted-foreground h-full w-full bg-transparent text-sm outline-none"
            />
          </label>

          <label
            htmlFor="password"
            className="border-border text-muted-foreground flex h-10 items-center gap-2 rounded-xl border bg-white px-3 shadow-sm transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 dark:bg-neutral-900/80 dark:focus-within:bg-neutral-900"
          >
            <Lock className="h-4 w-4 shrink-0 opacity-70" />
            <input
              id="password"
              name="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Пароль"
              autoComplete="current-password"
              required
              className="text-foreground placeholder:text-muted-foreground h-full w-full bg-transparent text-sm outline-none"
            />
          </label>

          <div className="pt-0.5 text-center">
            <Link
              href="/forgot-password"
              prefetch={false}
              className="text-muted-foreground text-sm font-medium transition-colors hover:text-foreground"
            >
              Забыли пароль?
            </Link>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 flex h-10 w-full items-center justify-center rounded-xl bg-[#2f5ef4] text-base font-bold text-white shadow transition hover:bg-[#3a66f4] disabled:cursor-not-allowed disabled:opacity-75 dark:shadow-black/25"
          >
            {isSubmitting ? <Spinner color="current" size="sm" /> : 'Войти'}
          </button>
        </form>

        <div className="text-muted-foreground mt-6 text-center text-[11px] sm:text-xs">
          Авторизованный доступ к ресурсам предприятия
        </div>
      </div>
    </div>
  );
}
