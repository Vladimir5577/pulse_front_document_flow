'use client';

import { ArrowUp, Comment, FileText, ListCheck, Pencil } from '@gravity-ui/icons';
import { Avatar, Button, Label, ScrollShadow, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useRef, useState } from 'react';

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

const SUGGESTIONS = [
  { Icon: Pencil, label: 'Помоги написать служебное письмо' },
  { Icon: ListCheck, label: 'Разложи задачу на шаги' },
  { Icon: FileText, label: 'Сформулируй краткое резюме' },
  { Icon: Comment, label: 'Подскажи, как вежливо ответить' },
] as const;

export default function AiChat() {
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [value, setValue] = useState('');
  const [pending, setPending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pending]);

  const send = useCallback(
    async (next = value) => {
      const text = next.trim();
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
    },
    [accessToken, messages, pending, value],
  );

  const composer = (
    <div className="mx-auto w-full max-w-[714px]">
      <div
        className="bg-default hover:bg-default-hover focus-within:border-[var(--field-border-focus,var(--border))] relative flex cursor-text flex-col overflow-hidden rounded-[calc(var(--radius)*2)] border border-border transition-colors"
        onClick={() => inputRef.current?.focus()}
      >
        <TextField className="min-w-0 w-full" name="ai-chat-input">
          <Label className="sr-only">Сообщение ИИ-агенту</Label>
          <TextArea
            ref={inputRef}
            aria-label="Сообщение ИИ-агенту"
            className="min-h-14 w-full resize-none border-transparent bg-transparent px-3 pt-3 pb-14 shadow-none outline-none"
            disabled={pending || !accessToken}
            placeholder="Напишите сообщение..."
            rows={2}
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
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-end">
          <Button
            isIconOnly
            aria-label="Отправить"
            className="pointer-events-auto"
            isDisabled={pending || !accessToken || value.trim().length === 0}
            variant="primary"
            onPress={() => void send()}
          >
            {pending ? <Spinner color="current" size="sm" /> : <ArrowUp className="size-4" />}
          </Button>
        </div>
      </div>
      <p className="text-muted mt-1 text-center text-xs">
        ИИ может ошибаться. Проверяйте важную информацию.
      </p>
    </div>
  );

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
          {messages.length === 0 && !pending ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4">
              <div className="flex w-full max-w-[780px] flex-col items-center gap-6">
                <div className="flex flex-col items-center gap-2 text-center">
                  <h1 className="text-2xl font-semibold tracking-tight">Чем помочь?</h1>
                  <p className="text-muted max-w-xl text-sm">Задайте вопрос — ответит ИИ-агент.</p>
                </div>
                {composer}
                <div className="grid w-full max-w-[560px] grid-cols-1 gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map(({ Icon, label }) => (
                    <Button
                      key={label}
                      className="h-auto min-h-0 w-full items-center justify-start rounded-[calc(var(--radius)*2)] border border-border px-4 py-3 text-start text-sm leading-snug"
                      isDisabled={pending || !accessToken}
                      variant="ghost"
                      onPress={() => void send(label)}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <Icon className="size-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <ScrollShadow className="min-h-0 flex-1" orientation="vertical">
                <div className="mx-auto flex w-full max-w-[714px] flex-col gap-8 px-4 pt-8 pb-8">
                  {messages.map((message) =>
                    message.role === 'user' ? (
                      <div key={message.id} className="flex w-full flex-col items-end">
                        <div className="bg-default max-w-[80%] rounded-[calc(var(--radius)*2)] px-4 py-2 text-sm leading-relaxed whitespace-pre-wrap">
                          {message.text}
                        </div>
                      </div>
                    ) : (
                      <div key={message.id} className="flex w-full items-start gap-3 py-2">
                        <Avatar className="size-8 shrink-0 self-start" size="sm">
                          <Avatar.Fallback>ИИ</Avatar.Fallback>
                        </Avatar>
                        <div className="min-w-0 flex-1 pe-12 text-sm leading-relaxed whitespace-pre-wrap">
                          {message.text}
                        </div>
                      </div>
                    ),
                  )}
                  {pending ? (
                    <div className="flex w-full items-start gap-3 py-2">
                      <Avatar className="size-8 shrink-0 self-start" size="sm">
                        <Avatar.Fallback>ИИ</Avatar.Fallback>
                      </Avatar>
                      <div className="text-muted flex items-center gap-2 text-sm">
                        <span>Думаю...</span>
                        <Spinner size="sm" color="accent" />
                      </div>
                    </div>
                  ) : null}
                  <div ref={bottomRef} />
                </div>
              </ScrollShadow>
              <div className="shrink-0 px-4 pt-3 pb-4">{composer}</div>
            </>
          )}
        </Widget.Content>
      </Widget>
    </div>
  );
}
