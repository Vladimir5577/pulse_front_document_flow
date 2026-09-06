'use client';

import {
  ArrowUp,
  Briefcase,
  ChartColumn,
  Comment,
  CopyTransparent,
  Envelope,
  Eye,
  FileArrowRightOut,
  FileText,
  ListCheck,
  Paperclip,
  Pencil,
  Person,
  Persons,
  StopFill,
  TriangleExclamation,
  Xmark,
} from '@gravity-ui/icons';
import { Avatar, Button, Label, ScrollShadow, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { type ClipboardEvent, useCallback, useEffect, useRef, useState } from 'react';

import { AttachmentDropzoneOverlay, useAttachmentDropzone } from '@/components/Attachments';
import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppSelector } from '@/redux/hooks';
import { formatFileSize } from '@/lib/utils';

import { ACCEPTED_ATTACHMENTS, readAttachment } from './attachments';
import {
  getAiChatStorageKey,
  LEGACY_AI_CHAT_STORAGE_KEY,
  CONTEXT_WARNING_THRESHOLD,
  MAX_CONTEXT_MESSAGES,
  THINKING_WORD_INTERVAL_MS,
  THINKING_WORDS,
} from './constants';
import { Markdown } from './Markdown';
import {
  AiChatError,
  AiChatTruncatedError,
  type ChatContentPart,
  type ChatRequestMessage,
  streamChat,
} from './streamChat';

type ChatRole = 'user' | 'assistant';

type ChatFile = {
  id: string;
  name: string;
  size: number;
  src?: string;
};

/** Вложение в композере: превью для UI плюс готовая часть запроса для модели. */
type PendingFile = ChatFile & { part: ChatContentPart };

let idSequence = 0;

/**
 * Ключ сообщения или вложения.
 *
 * Не crypto.randomUUID: он доступен только в защищённом контексте, а прод
 * отдаётся по HTTP, и там метода просто нет. Криптостойкость тут и не нужна —
 * идентификатор живёт в одной вкладке, на сервер не уходит и нужен лишь как
 * ключ списка в React и якорь, в какой пузырь дописывать поток.
 */
function nextId(): string {
  idSequence += 1;
  return `${Date.now().toString(36)}-${idSequence.toString(36)}`;
}

type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  files?: ChatFile[];
  /**
   * Что уходит модели, когда к сообщению приложены файлы: строка для
   * текстовых файлов и массив частей, если среди них есть картинка.
   * В localStorage не уезжает — там был бы base64 на несколько мегабайт.
   */
  content?: string | ChatContentPart[];
  isError?: boolean;
};

/**
 * Собирает содержимое сообщения для модели.
 *
 * Массив частей нужен только картинкам и PDF: содержимое текстовых файлов
 * дописывается в сам текст. Так запрос без вложений остаётся обычной строкой,
 * которую понимают и текстовые модели вроде deepseek.
 */
function buildContent(text: string, files: PendingFile[]): string | ChatContentPart[] | undefined {
  if (!files.length) return undefined;

  const prompt = files
    .reduce(
      (parts, file) => (file.part.type === 'text' ? [...parts, file.part.text] : parts),
      [text],
    )
    .join('\n\n');

  const binary = files.filter((file) => file.part.type !== 'text');
  if (!binary.length) return prompt;

  return [{ type: 'text', text: prompt }, ...binary.map((file) => file.part)];
}

/** id контейнера, на который канбановский хук вешает drag-and-drop. */
const DROPZONE_ID = 'ai-chat-dropzone';

function revokeSrc(src?: string) {
  if (src?.startsWith('blob:')) URL.revokeObjectURL(src);
}

/** Скриншоты из буфера приходят безымянным image.png — даём осмысленное имя. */
function withReadableName(file: File): File {
  if (file.name && file.name !== 'image.png') return file;
  const ext = file.type.split('/')[1] ?? 'png';
  return new File([file], `screenshot-${Date.now()}.${ext}`, { type: file.type });
}

/**
 * Что кладём в localStorage: только текст и метаданные файлов.
 *
 * ponytail: содержимое файлов после перезагрузки страницы в контекст не
 * вернётся — base64 картинок не влезает в квоту 5 МБ. Если понадобится,
 * переносить историю в IndexedDB.
 */
function persistable(messages: ChatMessage[]): ChatMessage[] {
  return messages.map(({ id, role, text, files, isError }) => ({
    id,
    role,
    text,
    isError,
    files: files?.map(({ id: fileId, name, size }) => ({ id: fileId, name, size })),
  }));
}

/** История для модели: без пузырей с ошибками и без пустых ответов. */
function toRequestMessages(messages: ChatMessage[]): ChatRequestMessage[] {
  return messages
    .filter((message) => !message.isError && (message.content || message.text))
    .map(({ role, text, content }) => ({ role, content: content ?? text }));
}

function pluralMessages(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'сообщение';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'сообщения';
  return 'сообщений';
}

function ChatFileChip({ file, onRemove }: { file: ChatFile; onRemove?: () => void }) {
  const isImage = Boolean(file.src);

  return (
    <div
      className={
        isImage
          ? 'relative size-16 shrink-0 overflow-hidden rounded-[calc(var(--radius)*1.5)] border border-border'
          : 'flex h-16 max-w-64 shrink-0 items-center gap-2.5 rounded-[calc(var(--radius)*1.5)] border border-border px-3'
      }
    >
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt={file.name} className="size-full object-cover" src={file.src} />
      ) : (
        <>
          <FileText className="text-muted size-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{file.name}</span>
            <span className="text-muted block text-xs tabular-nums">{formatFileSize(file.size)}</span>
          </div>
        </>
      )}
      {onRemove ? (
        <Button
          isIconOnly
          aria-label="Удалить вложение"
          className={`pointer-events-auto size-5 min-h-5 min-w-5 ${isImage ? 'bg-default/80 absolute top-1.5 right-1.5' : ''}`}
          size="sm"
          variant="ghost"
          onPress={onRemove}
        >
          <Xmark className="size-3" />
        </Button>
      ) : null}
    </div>
  );
}

function randomThinkingPhrase(except?: string): string {
  let phrase: string;
  do {
    phrase = THINKING_WORDS[Math.floor(Math.random() * THINKING_WORDS.length)];
  } while (phrase === except);
  return phrase;
}

/**
 * Индикатор ожидания до первого чанка: генерация начинается не мгновенно,
 * и без него экран выглядит замершим. Слова меняются, чтобы было видно,
 * что процесс идёт, а не завис.
 */
function ThinkingIndicator() {
  const [phrase, setPhrase] = useState(() => randomThinkingPhrase());

  useEffect(() => {
    const timer = setInterval(
      () => setPhrase((current) => randomThinkingPhrase(current)),
      THINKING_WORD_INTERVAL_MS,
    );
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="text-muted flex items-center gap-2 text-sm">
      <Spinner color="accent" size="sm" />
      <span>{phrase}…</span>
    </div>
  );
}

const SUGGESTIONS = [
  { Icon: Pencil, label: 'Помоги написать служебное письмо' },
  { Icon: Comment, label: 'Подскажи, как вежливо ответить' },
  { Icon: FileText, label: 'Сформулируй краткое резюме' },
  { Icon: ListCheck, label: 'Разложи задачу на шаги' },
  { Icon: CopyTransparent, label: 'Перепиши официальнее, без воды' },
  { Icon: Person, label: 'Объясни проще, как для коллеги' },
  { Icon: Persons, label: 'Собери протокол совещания по пунктам' },
  { Icon: FileArrowRightOut, label: 'Напиши сопроводительную к документу' },
  { Icon: Briefcase, label: 'Помоги обосновать закупку' },
  { Icon: Envelope, label: 'Набросай ответ на обращение' },
  { Icon: ChartColumn, label: 'Составь статус для руководителя' },
  { Icon: Eye, label: 'Проверь текст перед отправкой: тон и ясность' },
] as const;

export default function AiChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [attachments, setAttachments] = useState<PendingFile[]>([]);
  const [value, setValue] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentsRef = useRef<PendingFile[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  // Именно state, а не ref: с ref флаг вставал в том же коммите, где messages
  // ещё пуст, и следующий эффект записывал в localStorage пустую историю.
  // State-обновление батчится вместе с setMessages, поэтому persist-эффект
  // впервые срабатывает уже с восстановленной историей.
  const [hydrated, setHydrated] = useState(false);
  // Чат могли закрыть, пока читались вложения.
  const isMountedRef = useRef(true);

  // Профиль приходит асинхронно: пока userId нет, к хранилищу не прикасаемся —
  // иначе история уезжала бы в общий «анонимный» ключ.
  const userId = useAppSelector((state) => state.auth.user?.id);
  const [readStored, writeStored, clearStored] = useLocalStorage<ChatMessage[]>(
    getAiChatStorageKey(userId),
  );

  const remaining = MAX_CONTEXT_MESSAGES - messages.length;
  const atLimit = remaining <= 0;
  const showLimitWarning = !atLimit && remaining <= CONTEXT_WARNING_THRESHOLD;
  const canSend = value.trim().length > 0 && !isStreaming && !atLimit;

  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (userId == null) return;
    // Старый общий ключ (до FE-09) не присваиваем текущему пользователю — просто стираем.
    try {
      window.localStorage.removeItem(LEGACY_AI_CHAT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setHydrated(false);
    const stored = readStored();
    setMessages(stored?.length ? stored : []);
    setHydrated(true);
  }, [readStored, userId]);

  // Пока идёт стриминг не сохраняем: иначе запись в localStorage на каждый
  // чанк. Финальное состояние запишется, когда isStreaming станет false.
  useEffect(() => {
    if (userId == null || !hydrated || isStreaming) return;
    writeStored(persistable(messages));
  }, [hydrated, messages, isStreaming, userId, writeStored]);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
      attachmentsRef.current.forEach((file) => revokeSrc(file.src));
      messagesRef.current.forEach((message) => message.files?.forEach((file) => revokeSrc(file.src)));
    };
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    attachments.forEach((file) => revokeSrc(file.src));
    messages.forEach((message) => message.files?.forEach((file) => revokeSrc(file.src)));
    setAttachments([]);
    setMessages([]);
    setValue('');
    clearStored();
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [attachments, clearStored, messages]);

  const pickFiles = useCallback(async (selected: File[]) => {
    const prepared: PendingFile[] = [];

    for (const file of selected) {
      try {
        // Сначала читаем файл и только потом заводим blob URL: созданный до
        // await объект не лежал ни в attachmentsRef, ни в messagesRef, и
        // cleanup при закрытии чата его не отзывал.
        const part = await readAttachment(file);
        prepared.push({
          id: nextId(),
          name: file.name,
          size: file.size,
          src: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
          part,
        });
      } catch (error) {
        toast.error('Вложение не добавлено', {
          description: error instanceof Error ? error.message : 'Не удалось прочитать файл',
        });
      }
    }

    if (!isMountedRef.current) {
      // Чат закрыли, пока читались файлы: cleanup уже отработал, эти URL
      // отзываем сами и в state не пишем.
      prepared.forEach((item) => revokeSrc(item.src));
      return;
    }

    if (prepared.length) setAttachments((current) => [...current, ...prepared]);
  }, []);

  // Тот же приём, что в чате карточки канбана: хук вешает нативные слушатели
  // на контейнер по id и отдаёт размеры для подсветки.
  const dropzoneRect = useAttachmentDropzone(DROPZONE_ID, pickFiles, isStreaming || atLimit);

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    if (isStreaming || atLimit) return;

    const items = Array.from(event.clipboardData?.items ?? []);
    // Обычный текст в буфере означает вставку текста: Word и Excel кладут рядом
    // с ним картинку-превью, и без этой проверки она приезжала бы вложением.
    if (items.some((item) => item.kind === 'string' && item.type === 'text/plain')) return;

    const files = items
      .filter((item) => item.kind === 'file')
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null)
      .map(withReadableName);

    if (!files.length) return;

    event.preventDefault();
    void pickFiles(files);
  };

  const send = useCallback(
    async (draft = value) => {
      const text = draft.trim();
      if (!text || isStreaming || atLimit) return;

      const files = attachments;
      const userMessage: ChatMessage = {
        id: nextId(),
        role: 'user',
        text,
        files: files.length ? files.map(({ id, name, size, src }) => ({ id, name, size, src })) : undefined,
        content: buildContent(text, files),
      };

      const assistantId = nextId();
      const history = toRequestMessages([...messages, userMessage]);

      setMessages((current) => [
        ...current,
        userMessage,
        { id: assistantId, role: 'assistant', text: '' },
      ]);
      setAttachments([]);
      setValue('');
      setIsStreaming(true);
      requestAnimationFrame(() => inputRef.current?.focus());

      const controller = new AbortController();
      abortRef.current = controller;
      let received = '';

      const replaceAssistant = (patch: Partial<ChatMessage>) =>
        setMessages((current) =>
          current.map((message) => (message.id === assistantId ? { ...message, ...patch } : message)),
        );

      try {
        await streamChat({
          messages: history,
          signal: controller.signal,
          onDelta: (chunk) => {
            received += chunk;
            replaceAssistant({ text: received });
          },
        });

        if (!received) {
          replaceAssistant({ text: 'ИИ-помощник вернул пустой ответ', isError: true });
        }
      } catch (error) {
        // Нажали «Стоп»: недописанный ответ оставляем, пустой пузырь убираем.
        if (error instanceof DOMException && error.name === 'AbortError') {
          if (!received) {
            setMessages((current) => current.filter((message) => message.id !== assistantId));
          }
        } else if (error instanceof AiChatTruncatedError && received) {
          // Оборванный поток: то, что успело прийти, — настоящий текст ответа,
          // терять его незачем. Но и выдавать за полный нельзя.
          replaceAssistant({ text: `${received}\n\n— ${error.message}`, isError: true });
        } else {
          replaceAssistant({
            text:
              error instanceof AiChatError
                ? error.message
                : 'Не удалось получить ответ ИИ-помощника',
            isError: true,
          });
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [atLimit, attachments, isStreaming, messages, value],
  );

  const composer = (
    <div className="mx-auto w-full max-w-[714px]">
      {atLimit ? (
        <div className="mb-3 flex flex-col items-center gap-2 rounded-[calc(var(--radius)*1.5)] border border-border p-3 text-center">
          <p className="text-sm">
            Контекст заполнен: {MAX_CONTEXT_MESSAGES} {pluralMessages(MAX_CONTEXT_MESSAGES)}. Чтобы
            продолжить, начните новый чат.
          </p>
          <Button size="sm" variant="primary" onPress={reset}>
            Новый чат
          </Button>
        </div>
      ) : null}

      <div
        className="bg-default hover:bg-default-hover focus-within:border-[var(--field-border-focus,var(--border))] relative flex cursor-text flex-col overflow-hidden rounded-[calc(var(--radius)*2)] border border-border transition-colors"
        onClick={() => inputRef.current?.focus()}
      >
        {attachments.length ? (
          <div className="flex flex-wrap gap-2 px-3 pt-3 pb-1">
            {attachments.map((file) => (
              <ChatFileChip
                key={file.id}
                file={file}
                onRemove={() => {
                  setAttachments((current) => {
                    const removed = current.find((item) => item.id === file.id);
                    if (removed) revokeSrc(removed.src);
                    return current.filter((item) => item.id !== file.id);
                  });
                }}
              />
            ))}
          </div>
        ) : null}
        <TextField className="min-w-0 w-full" name="ai-chat-input">
          <Label className="sr-only">Сообщение ИИ-агенту</Label>
          <TextArea
            ref={inputRef}
            aria-label="Сообщение ИИ-агенту"
            className={`min-h-14 w-full resize-none border-transparent bg-transparent px-3 pb-14 shadow-none outline-none ${attachments.length ? 'pt-1' : 'pt-3'}`}
            disabled={atLimit}
            placeholder={
              atLimit ? 'Контекст заполнен — начните новый чат' : 'Напишите сообщение или перетащите файл...'
            }
            rows={2}
            value={value}
            variant="secondary"
            onChange={(event) => setValue(event.target.value)}
            onPaste={handlePaste}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
          />
        </TextField>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between">
          <input
            ref={fileInputRef}
            multiple
            accept={ACCEPTED_ATTACHMENTS}
            className="hidden"
            type="file"
            onChange={(event) => {
              const selected = Array.from(event.target.files ?? []);
              event.target.value = '';
              if (selected.length) void pickFiles(selected);
            }}
          />
          <ButtonIcon
            className="pointer-events-auto"
            isDisabled={atLimit || isStreaming}
            label="Прикрепить файл"
            size="sm"
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            onPress={() => fileInputRef.current?.click()}
          >
            <Paperclip className="size-4" />
          </ButtonIcon>
          {isStreaming ? (
            <Button
              isIconOnly
              aria-label="Остановить генерацию"
              className="pointer-events-auto"
              variant="secondary"
              onMouseDown={(event) => event.preventDefault()}
              onPress={() => abortRef.current?.abort()}
            >
              <StopFill className="size-4" />
            </Button>
          ) : (
            <Button
              isIconOnly
              aria-label="Отправить"
              className="pointer-events-auto"
              isDisabled={!canSend}
              variant="primary"
              onMouseDown={(event) => event.preventDefault()}
              onPress={() => void send()}
            >
              <ArrowUp className="size-4" />
            </Button>
          )}
        </div>
      </div>
      <p className="text-muted mt-1 text-center text-xs">
        {showLimitWarning
          ? `Осталось ${remaining} ${pluralMessages(remaining)} до конца контекста — потом понадобится новый чат.`
          : 'ИИ может ошибаться. Проверяйте важную информацию.'}
      </p>
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-w-0 flex-col overflow-x-hidden p-2 md:p-6" id={DROPZONE_ID}>
      <AttachmentDropzoneOverlay dropzoneRect={dropzoneRect} />
      <Widget className="flex min-h-0 flex-1 flex-col">
        {messages.length > 0 ? (
          <Widget.Header className="flex h-auto items-center justify-end py-2">
            <Button size="sm" variant="primary" onPress={reset}>
              Новый чат
            </Button>
          </Widget.Header>
        ) : null}

        <Widget.Content className="flex min-h-0 flex-1 flex-col p-0">
          {messages.length === 0 ? (
            <div
              className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-6"
              style={{ justifyContent: 'safe center' }}
            >
              <div className="flex w-full max-w-[780px] flex-col items-center gap-6">
                <div className="flex flex-col items-center gap-2 text-center">
                  <h1 className="text-2xl font-semibold tracking-tight">Чем помочь?</h1>
                  <p className="text-muted max-w-xl text-sm">
                    Задайте вопрос или прикрепите файл — ответит ИИ-агент.
                  </p>
                </div>
                {composer}
                <div className="grid w-full max-w-[714px] grid-cols-1 gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map(({ Icon, label }) => (
                    <Button
                      key={label}
                      className="h-auto min-h-0 w-full items-center justify-start rounded-[calc(var(--radius)*2)] border border-border px-4 py-3 text-start text-sm leading-snug"
                      variant="ghost"
                      onPress={() => {
                        setValue(label);
                        requestAnimationFrame(() => inputRef.current?.focus());
                      }}
                    >
                      <span className="inline-flex min-w-0 items-start gap-2">
                        <Icon className="mt-0.5 size-4 shrink-0" />
                        <span className="text-wrap">{label}</span>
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
                        {message.files?.length ? (
                          <div className="mb-2 flex max-w-[80%] flex-wrap justify-end gap-2">
                            {message.files.map((file) => (
                              <ChatFileChip key={file.id} file={file} />
                            ))}
                          </div>
                        ) : null}
                        {message.text ? (
                          <div className="bg-default max-w-[80%] min-w-0 break-words rounded-[calc(var(--radius)*2)] px-4 py-2 text-sm leading-relaxed whitespace-pre-wrap">
                            {message.text}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div key={message.id} className="flex w-full items-start gap-3 py-2">
                        <Avatar className="size-8 shrink-0 self-start" size="sm">
                          <Avatar.Fallback>ИИ</Avatar.Fallback>
                        </Avatar>
                        <div className="min-w-0 flex-1 pe-2 text-sm leading-relaxed break-words md:pe-12">
                          {message.isError ? (
                            <div className="text-danger flex items-start gap-2">
                              <TriangleExclamation className="mt-0.5 size-4 shrink-0" />
                              <span>{message.text}</span>
                            </div>
                          ) : message.text ? (
                            <Markdown text={message.text} />
                          ) : (
                            <ThinkingIndicator />
                          )}
                        </div>
                      </div>
                    ),
                  )}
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
