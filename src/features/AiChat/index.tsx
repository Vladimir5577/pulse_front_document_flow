'use client';

import {
  ArrowRotateRight,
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
import { Avatar, Button, Label, TextArea, TextField } from '@heroui/react';
import { ChatConversation, Loader, useChatConversation, Widget } from '@heroui-pro/react';
import { type ClipboardEvent, useCallback, useEffect, useRef, useState } from 'react';

import { AttachmentDropzoneOverlay, useAttachmentDropzone } from '@/components/Attachments';
import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { formatFileSize } from '@/lib/utils';

import { ACCEPTED_ATTACHMENTS, readAttachment } from './attachments';
import {
  AI_CHAT_STORAGE_KEY,
  CONTEXT_WARNING_THRESHOLD,
  MAX_CONTEXT_MESSAGES,
  THINKING_WORD_INTERVAL_MS,
  THINKING_WORDS,
} from './constants';
import { FilePreviewModal, ResultFileRow, SourceFileRow, type PreviewRequest, type PreviewSource } from './FileCard';
import { Markdown } from './Markdown';
import { FILE_INSTRUCTION, replayPart, splitReply, type ReplyFile } from './officeReply';
import { AiChatError, type ChatContentPart, type ChatRequestMessage, streamChat } from './streamChat';

type ChatRole = 'user' | 'assistant';

type ChatFile = {
  id: string;
  name: string;
  size: number;
  src?: string;
  /** Оригинал для предпросмотра. В localStorage не пишем. */
  blob?: Blob;
  /** Чтобы отправить файл снова, не скачивая его на диск. */
  part?: ChatContentPart;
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
  /** Файлы из блока aifile. Бинарник собирается при скачивании, в хранилище лежит текст. */
  results?: ReplyFile[];
  /** Незакрытый блок файла: ответ ещё стримится. */
  draftingFile?: boolean;
  awaitingFirstChunk?: boolean;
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

/** Картинки, которые браузер умеет показать в `<img>`. TIFF и похожие остаются строкой файла. */
function previewableImage(file: { name?: string; type?: string }): boolean {
  return (
    /^image\/(png|jpeg|gif|webp|bmp|svg\+xml|avif)$/.test(file.type ?? '') ||
    /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico)$/i.test(file.name ?? '')
  );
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
  return messages.map(({ id, role, text, files, isError, results }) => ({
    id,
    role,
    text,
    isError,
    results,
    files: files?.map(({ id: fileId, name, size }) => ({ id: fileId, name, size })),
  }));
}

function assistantText(message: ChatMessage): string {
  if (!message.results?.length) return message.text;
  const fences = message.results
    .map((file) => `\`\`\`aifile\nname: ${file.name}\n---\n${file.body}\n\`\`\``)
    .join('\n\n');
  return [message.text, fences].filter(Boolean).join('\n\n');
}

/** История для модели: без пузырей с ошибками и без пустых ответов. */
function toRequestMessages(messages: ChatMessage[]): ChatRequestMessage[] {
  return messages
    .filter((message) => !message.isError && (message.content || message.text || message.results?.length))
    .map((message) => ({
      role: message.role,
      content:
        message.role === 'assistant' ? assistantText(message) : (message.content ?? message.text),
    }));
}

/** Просьба вернуть файл — только в запрос, в пузырь пользователя она не попадает. */
function withInstruction(content: string | ChatContentPart[]): string | ChatContentPart[] {
  const note = `\n\n${FILE_INSTRUCTION}`;
  if (typeof content === 'string') return content + note;
  let attached = false;
  const parts = content.map((part) => {
    if (attached || part.type !== 'text') return part;
    attached = true;
    return { ...part, text: part.text + note };
  });
  return attached ? parts : [{ type: 'text', text: FILE_INSTRUCTION.trim() }, ...parts];
}

function pluralMessages(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'сообщение';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'сообщения';
  return 'сообщений';
}

function ChatFileChip({
  file,
  onRemove,
  onOpen,
  onRework,
}: {
  file: ChatFile;
  onRemove?: () => void;
  onOpen?: () => void;
  onRework?: () => void;
}) {
  const isImage = Boolean(file.src);

  return (
    <div
      className={
        isImage
          ? 'relative size-16 shrink-0 overflow-hidden rounded-[calc(var(--radius)*1.5)] border border-border'
          : 'flex h-16 max-w-64 shrink-0 items-center gap-2.5 rounded-[calc(var(--radius)*1.5)] border border-border px-3'
      }
      onClick={onOpen}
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
          onClick={(event) => event.stopPropagation()}
          onPress={onRemove}
        >
          <Xmark className="size-3" />
        </Button>
      ) : null}
      {onRework ? (
        <Button
          isIconOnly
          aria-label="Доработать"
          className="bg-default/80 pointer-events-auto absolute bottom-1.5 left-1.5 size-5 min-h-5 min-w-5"
          size="sm"
          variant="ghost"
          onClick={(event) => event.stopPropagation()}
          onPress={onRework}
        >
          <ArrowRotateRight className="size-3" />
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

  return <Loader aria-label="Ожидание ответа" label={`${phrase}…`} size="sm" />;
}

function ConversationNavigation({ replyId }: { replyId?: string }) {
  const { scrollToBottom } = useChatConversation();
  useEffect(() => {
    if (replyId) scrollToBottom('instant');
  }, [replyId, scrollToBottom]);

  return <ChatConversation.ScrollButton aria-label="К ответу" />;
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
  const [preview, setPreview] = useState<PreviewRequest | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentsRef = useRef<PendingFile[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);

  const [readStored, writeStored, clearStored] = useLocalStorage<ChatMessage[]>(AI_CHAT_STORAGE_KEY);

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
    const stored = readStored();
    if (stored?.length) setMessages(stored);
    setHistoryLoaded(true);
  }, [readStored]);

  // Пока идёт стриминг не сохраняем: иначе запись в localStorage на каждый
  // чанк. Финальное состояние запишется, когда isStreaming станет false.
  useEffect(() => {
    if (!historyLoaded || isStreaming) return;
    writeStored(persistable(messages));
  }, [historyLoaded, messages, isStreaming, writeStored]);

  useEffect(() => {
    return () => {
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
        const part = await readAttachment(file);
        const showImage = part.type === 'image' && previewableImage(file);
        prepared.push({
          id: nextId(),
          name: file.name,
          size: file.size,
          src: showImage ? URL.createObjectURL(file) : undefined,
          blob: file,
          part,
        });
      } catch (error) {
        toast.error('Вложение не добавлено', {
          description: error instanceof Error ? error.message : 'Не удалось прочитать файл',
        });
      }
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
        files: files.length
          ? files.map(({ id, name, size, src, blob, part }) => ({ id, name, size, src, blob, part }))
          : undefined,
        content: buildContent(text, files),
      };

      const assistantId = nextId();
      const history = toRequestMessages([...messages, userMessage]);
      const last = history[history.length - 1];
      if (last?.role === 'user') {
        history[history.length - 1] = { ...last, content: withInstruction(last.content) };
      }

      setMessages((current) => [
        ...current,
        userMessage,
        { id: assistantId, role: 'assistant', text: '', awaitingFirstChunk: true },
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
            const split = splitReply(received);
            replaceAssistant({
              text: split.commentary,
              awaitingFirstChunk: false,
              results: split.files.length ? split.files : undefined,
              draftingFile: split.pending,
            });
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
        replaceAssistant({ draftingFile: false });
      }
    },
    [atLimit, attachments, isStreaming, messages, value],
  );

  const reworkResult = (file: ReplyFile) => {
    setAttachments((current) => [
      ...current,
      {
        id: nextId(),
        name: file.name,
        size: new Blob([file.body]).size,
        part: replayPart(file),
      },
    ]);
    setPreview(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const reworkSource = (file: PreviewSource) => {
    const part = file.part;
    if (!part) {
      toast.error('Файл уже не в этом сеансе', {
        description: 'После обновления страницы прикрепите его заново.',
      });
      return;
    }
    setAttachments((current) => [
      ...current,
      {
        id: nextId(),
        name: file.name,
        size: file.size,
        src:
          file.blob && previewableImage({ type: file.blob.type, name: file.name })
            ? URL.createObjectURL(file.blob)
            : undefined,
        blob: file.blob,
        part,
      },
    ]);
    setPreview(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const saveAnswerAsFile = (message: ChatMessage) => {
    const file: ReplyFile = { name: 'ответ.docx', body: message.text };
    setMessages((current) =>
      current.map((item) => (item.id === message.id ? { ...item, results: [file] } : item)),
    );
  };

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
        {attachments.some((file) => file.src) ? (
          <div className="flex flex-wrap gap-2 px-3 pt-3 pb-1">
            {attachments
              .filter((file) => file.src)
              .map((file) => (
                <ChatFileChip
                  key={file.id}
                  file={file}
                  onOpen={() => setPreview({ kind: 'source', file })}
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
        {attachments.some((file) => !file.src) ? (
          <div className="border-border mx-3 mt-3 rounded-xl border p-1">
            {attachments
              .filter((file) => !file.src)
              .map((file) => (
                <SourceFileRow
                  key={file.id}
                  file={file}
                  onOpen={file.blob ? () => setPreview({ kind: 'source', file }) : undefined}
                  onRemove={() => {
                    setAttachments((current) => current.filter((item) => item.id !== file.id));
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
              atLimit
                ? 'Контекст заполнен — начните новый чат'
                : attachments.length
                  ? 'Что изменить или добавить к файлу...'
                  : 'Напишите сообщение или перетащите файл...'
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
              <ChatConversation aria-label="История чата" initial="instant" resize="instant">
                <ChatConversation.Content className="max-w-[714px] gap-8 px-4 py-8">
                  {messages.map((message, index) =>
                    message.role === 'user' ? (
                      <div key={message.id} className="flex w-full flex-col items-end">
                        {message.files?.some((file) => file.src) ? (
                          <div className="mb-2 flex max-w-[80%] flex-wrap justify-end gap-2">
                            {message.files
                              .filter((file) => file.src)
                              .map((file) => (
                                <ChatFileChip
                                  key={file.id}
                                  file={file}
                                  onOpen={() => setPreview({ kind: 'source', file })}
                                  onRework={file.part ? () => reworkSource(file) : undefined}
                                />
                              ))}
                          </div>
                        ) : null}
                        {message.files?.some((file) => !file.src) ? (
                          <div className="border-border bg-default mb-2 w-full max-w-[80%] rounded-xl border p-1">
                            {message.files
                              .filter((file) => !file.src)
                              .map((file) => (
                                <SourceFileRow
                                  key={file.id}
                                  file={file}
                                  onOpen={file.blob ? () => setPreview({ kind: 'source', file }) : undefined}
                                  onRework={file.part ? () => reworkSource(file) : undefined}
                                />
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
                          ) : (
                            <>
                              {message.text ? <Markdown text={message.text} /> : null}
                              {message.results?.length ? (
                                <div className="border-border bg-default mt-3 rounded-xl border p-1">
                                  {message.results.map((file, fileIndex) => (
                                    <ResultFileRow
                                      key={`${file.name}-${fileIndex}`}
                                      file={file}
                                      onOpen={() => setPreview({ kind: 'result', file })}
                                      onRework={() => reworkResult(file)}
                                    />
                                  ))}
                                </div>
                              ) : null}
                              {message.draftingFile ? (
                                <p className="text-muted mt-2 text-sm">Собираю файл…</p>
                              ) : null}
                              {isStreaming && message.awaitingFirstChunk ? (
                                <ThinkingIndicator />
                              ) : null}
                              {message.text && !message.results?.length && !(isStreaming && index === messages.length - 1) ? (
                                <Button className="mt-2" size="sm" variant="ghost" onPress={() => saveAnswerAsFile(message)}>
                                  Сохранить файлом
                                </Button>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    ),
                  )}
                </ChatConversation.Content>
                <ConversationNavigation replyId={isStreaming ? messages.at(-1)?.id : undefined} />
              </ChatConversation>
              <div className="shrink-0 px-4 pt-3 pb-4">{composer}</div>
            </>
          )}
        </Widget.Content>
      </Widget>
      <FilePreviewModal
        target={preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
        onRework={
          preview?.kind === 'result'
            ? () => reworkResult(preview.file)
            : preview?.kind === 'source' && preview.file.part
              ? () => reworkSource(preview.file)
              : undefined
        }
      />
    </div>
  );
}
