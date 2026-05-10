'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAppDispatch } from '@/redux/hooks';
import { login } from '@/redux/auth/authThunk';
import { Alert, Button, Form, Input, Label, Spinner, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react/widget';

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
    <div className="relative z-10 w-full max-w-md px-4">
      <Widget className="w-full backdrop-blur-md">
        <Widget.Header className="flex flex-col gap-1 text-center">
          <Widget.Title className="text-xl font-bold">Корпоративный портал</Widget.Title>
          <Widget.Description className="text-sm leading-relaxed text-muted-foreground">
            Информационные системы и цифровые сервисы
            <br />
            ГУП ДНР «Донснабкомплект»
          </Widget.Description>
        </Widget.Header>

        <Widget.Content>
          <Form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {error ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Description>{error}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            <TextField
              name="username"
              value={username}
              onChange={setUsername}
              isRequired
              fullWidth
            >
              <Label>Имя пользователя</Label>
              <Input
                type="text"
                id="username"
                placeholder="Введите имя пользователя"
                autoFocus
                autoComplete="username"
              />
            </TextField>

            <TextField name="password" value={password} onChange={setPassword} isRequired fullWidth>
              <Label>Пароль</Label>
              <Input
                type="password"
                id="password"
                placeholder="Введите пароль"
                autoComplete="current-password"
              />
            </TextField>

            <div className="text-center">
              <Link
                href="/forgot-password"
                prefetch={false}
                className="text-primary text-sm underline-offset-2 hover:underline"
              >
                Забыли пароль?
              </Link>
            </div>

            <Button type="submit" variant="primary" fullWidth isDisabled={isSubmitting}>
              {isSubmitting ? <Spinner color="current" size="sm" /> : 'Войти'}
            </Button>
          </Form>
        </Widget.Content>

        <Widget.Footer className="justify-center text-center text-xs text-muted-foreground">
          Авторизованный доступ к ресурсам предприятия
        </Widget.Footer>
      </Widget>
    </div>
  );
}
