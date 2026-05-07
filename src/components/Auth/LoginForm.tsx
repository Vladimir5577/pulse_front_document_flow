'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppDispatch } from '@/redux/hooks';
import { fetchMe, login } from '@/redux/auth/authThunk';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/ui-kit/card';
import { Link } from '@/ui-kit/link';
import { Input } from '@/ui-kit/input';
import { Button } from '@/ui-kit/button';
import { Spinner } from '@/ui-kit/spinner';

import { HugeiconsIcon } from '@hugeicons/react';
import { AlertCircleIcon } from '@hugeicons/core-free-icons';

export default function LoginForm() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [, setAccessToken] = useLocalStorage<string>('accessToken');
  const [, setRefreshToken] = useLocalStorage<string>('refreshToken');
  const dispatch = useAppDispatch();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const response = await dispatch(login(username, password));
      setAccessToken(response.token);
      setRefreshToken(response.refresh_token);
      await dispatch(fetchMe(response.token));
    } catch {
      setError('Неверные логин или пароль');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 w-full max-w-md px-4">
      <Card className="w-full backdrop-blur-md border rounded-xl shadow-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-xl font-bold mb-2">Корпоративный портал</CardTitle>
          <CardDescription className="text-sm leading-relaxed">
                        Информационные системы и цифровые сервисы<br />ГУП ДНР «Донснабкомплект»
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            {error && (
              <div className="bg-red-100 border border-red-300 text-red-700 text-sm py-3 px-4 rounded-lg mb-5 flex items-center">
                <HugeiconsIcon icon={AlertCircleIcon} className="pr-2" />
                {error}
              </div>
            )}

            <div className="mb-3">
              <Input
                type="text"
                name="username"
                id="username"
                placeholder="Имя пользователя"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="bg-gray-50 border-gray-300 focus:border-blue-500"
              />
            </div>
            <div className="mb-3">
              <Input
                type="password"
                name="password"
                id="password"
                placeholder="Пароль"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-gray-50 border-gray-300  focus:border-blue-500"
              />
            </div>

            <div className="text-center mb-6">
              <Link href="/forgot-password" prefetch={false}>
                Забыли пароль?
              </Link>
            </div>

            <Button type="submit" className="w-full font-bold" disabled={isSubmitting}>
              {isSubmitting ? <Spinner className="size-5" /> : 'Войти'}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="text-center text-xs text-gray-500">
                    Авторизованный доступ к ресурсам предприятия
        </CardFooter>
      </Card>
    </div>
  );
}
