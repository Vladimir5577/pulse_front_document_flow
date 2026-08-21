'use client';

import { ArrowUp, Comment } from '@gravity-ui/icons';
import { Avatar, Button, Label, ScrollShadow, Spinner, TextArea, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { apiFetch } from '@/lib/api';
import { useAppSelector } from '@/redux/hooks';

type ChatRole = 'user' | 'assistant';

type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
};

type ChatReply = {
  text: string;
};

const MAX_HISTORY = 20;

export default function AiChat() {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const user = useAppSelector((state) => state.auth.user);
  const userName = user?.respectname || 'Вы';

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [value, setValue] = useState('');
  const [pending, setPending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pending]);

  const send = useCallback(async () => {
    const text = value.trim();
    if (!text || pending || !accessToken) return;

    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: 'user', text };
    const history = [...messages, userMessage].slice(-MAX_HISTORY);

    setMessages(history);
    setValue('');
    setPending(true);

    try {
      const reply = await apiFetch<ChatReply>('/api/ai-chat', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: history.map(({ role, text: body }) => ({ role, text: body })),
        }),
      });

      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: 'assistant', text: reply.text },
      ]);
    } catch {
      setMessages((current) => current.filter((message) => message.id !== userMessage.id));
      setValue(text);
    } finally {
      setPending(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [accessToken, messages, pending, value]);

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col p-2 md:p-6">
      <Widget className="flex min-h-0 flex-1 flex-col">
        {messages.length > 0 ? (
          <Widget.Header className="flex h-auto items-center justify-end py-2">
            <Button
              size="sm"
              variant="tertiary"
              isDisabled={pending}
              onPress={() => {
                setMessages([]);
                setValue('');
              }}
            >
              Новый чат
            </Button>
          </Widget.Header>
        ) : null}

        <Widget.Content className="flex min-h-0 flex-1 flex-col p-0">
          <ScrollShadow className="min-h-0 flex-1 px-4 py-4" orientation="vertical">
            {messages.length === 0 && !pending ? (
              <div className="flex h-full min-h-[240px] items-center justify-center">
                <EmptyState>
                  <EmptyState.Header>
                    <EmptyState.Media variant="icon">
                      <Comment className="size-6" />
                    </EmptyState.Media>
                    <EmptyState.Title>Чем помочь?</EmptyState.Title>
                    <EmptyState.Description>
                      Задайте вопрос — ответит ИИ-агент.
                    </EmptyState.Description>
                  </EmptyState.Header>
                </EmptyState>
              </div>
            ) : (
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                {messages.map((message) =>
                  message.role === 'user' ? (
                    <div key={message.id} className="flex items-end justify-end gap-2">
                      <div className="bg-accent-soft max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap">
                        {message.text}
                      </div>
                      <AvatarWithNameLetters
                        name={userName}
                        avatarUrl={user?.avatarUrl}
                        className="size-8 shrink-0 ring-0"
                      />
                    </div>
                  ) : (
                    <div key={message.id} className="flex items-start gap-2">
                      <Avatar className="size-8 shrink-0" size="sm">
                        <Avatar.Fallback>ИИ</Avatar.Fallback>
                      </Avatar>
                      <div className="bg-surface border-default-200 max-w-[80%] rounded-2xl border px-3 py-2 text-sm whitespace-pre-wrap">
                        {message.text}
                      </div>
                    </div>
                  ),
                )}
                {pending ? (
                  <div className="flex items-center gap-2">
                    <Avatar className="size-8 shrink-0" size="sm">
                      <Avatar.Fallback>ИИ</Avatar.Fallback>
                    </Avatar>
                    <Spinner size="sm" color="accent" />
                  </div>
                ) : null}
                <div ref={bottomRef} />
              </div>
            )}
          </ScrollShadow>

          <div className="border-default-200 shrink-0 border-t px-4 py-3">
            <div className="mx-auto flex max-w-3xl items-end gap-2">
              <TextField className="min-w-0 flex-1" name="ai-chat-input">
                <Label className="sr-only">Сообщение ИИ-агенту</Label>
                <TextArea
                  ref={inputRef}
                  className="min-h-[88px] w-full rounded-lg"
                  disabled={pending}
                  placeholder="Напишите сообщение..."
                  rows={3}
                  value={value}
                  variant="secondary"
                  onChange={(event) => setValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      void send();
                    }
                  }}
                />
              </TextField>
              <Button
                isIconOnly
                aria-label="Отправить"
                isDisabled={pending || value.trim().length === 0}
                variant="primary"
                onPress={() => void send()}
              >
                {pending ? <Spinner color="current" size="sm" /> : <ArrowUp className="size-4" />}
              </Button>
            </div>
            <p className="text-muted mx-auto mt-2 max-w-3xl text-xs">
              ИИ может ошибаться. Проверяйте важную информацию.
            </p>
          </div>
        </Widget.Content>
      </Widget>
    </div>
  );
}
