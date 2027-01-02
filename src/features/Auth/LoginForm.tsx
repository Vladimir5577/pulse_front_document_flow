'use client';

import { Eye, EyeSlash, Lock, Person } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import Link from 'next/link';
import { useState } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { login } from '@/redux/auth/authThunk';
import { i18n } from '@/localization';

const inputClassName =
  'flex h-10 items-center gap-2 rounded-field border border-border bg-field px-3 text-muted shadow-field transition focus-within:border-focus focus-within:border-2';

export default function LoginForm() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dispatch = useAppDispatch();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await dispatch(login(username, password));
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(i18n(message || 'invalid_credentials'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 w-full max-w-[386px] px-4 sm:px-3">
      <div className="flex w-full flex-col justify-center rounded-3xl bg-surface px-6 py-8 text-foreground shadow-overlay">
        <div className="mb-6 flex flex-col gap-1.5 text-center">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight">Корпоративный портал</h1>
          <p className="text-2xs leading-relaxed text-muted sm:text-xs">
            Информационные системы и цифровые сервисы ГУП ДНР «Донснабкомплект»
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {error ? (
            <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
              {error}
            </div>
          ) : null}

          <label htmlFor="username" className={inputClassName}>
            <Person className="h-4 w-4 shrink-0 opacity-70" />
            <input
              id="username"
              name="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Имя пользователя"
              autoFocus
              autoComplete="username"
              required
              className="h-full w-full bg-transparent text-sm text-field-foreground outline-none placeholder:text-field-placeholder"
            />
          </label>

          <label htmlFor="password" className={inputClassName}>
            <Lock className="h-4 w-4 shrink-0 opacity-70" />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Пароль"
              autoComplete="current-password"
              required
              className="h-full w-full bg-transparent text-sm text-field-foreground outline-none placeholder:text-field-placeholder"
            />
            <button
              type="button"
              title="Показать пароль"
              aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
              onClick={() => setShowPassword((visible) => !visible)}
              className="shrink-0 opacity-70 transition hover:opacity-100"
            >
              {showPassword ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </label>

          <div className="pt-0.5 text-center">
            <Link
              href="/forgot-password"
              prefetch={false}
              className="text-sm font-medium text-foreground transition-colors hover:text-foreground/80"
            >
              Забыли пароль?
            </Link>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="mt-1 h-10 w-full text-base font-bold"
            isDisabled={isSubmitting}
          >
            {isSubmitting ? <Spinner color="current" size="sm" /> : 'Войти'}
          </Button>
        </form>

        <div className="mt-7 text-center text-2xs text-muted sm:text-xs">
          Авторизованный доступ к ресурсам предприятия
        </div>
      </div>
    </div>
  );
}
