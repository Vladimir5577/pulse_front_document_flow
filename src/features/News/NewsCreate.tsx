'use client';

import { Button, Checkbox, Input, Label, ListBox, Select, Spinner, TextArea, TextField, Card } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, File, Paperclip, Check, TrashBin, Plus, CopyTransparent } from '@gravity-ui/icons';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchNewsList, createNewsPost } from '@/redux/news/newsThunk';

/** Лимит обложки и каждого вложения — PostCreateService::MAX_FILE_SIZE_BYTES на бэкенде (5 МБ). */
const MAX_NEWS_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const NEWS_FILE_SIZE_HINT = 'до 5 МБ';

const isNewsCoverImage = (file: File): boolean => file.type.startsWith('image/');

export function NewsCreate() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { typeChoices, selectedType, createLoading } = useAppSelector((state) => state.news);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canCreatePost = userRoles.includes('ROLE_MANAGER') || userRoles.includes('ROLE_ADMIN');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState(selectedType);
  const [isActive, setIsActive] = useState(true);
  const [isRequiredAcknowledgment, setIsRequiredAcknowledgment] = useState(false);
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  // Для эффекта перетаскивания (Drag and Drop)
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    if (!coverImage) {
      setCoverPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(coverImage);
    setCoverPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [coverImage]);

  useEffect(() => {
    if (typeChoices.length === 0) {
      void dispatch(fetchNewsList({ page: 1 }));
    }
  }, [dispatch, typeChoices.length]);

  useEffect(() => {
    if (typeChoices.length > 0 && !typeChoices.some((option) => option.value === type)) {
      setType(typeChoices[0].value);
    }
  }, [type, typeChoices]);

  const canSubmit = useMemo(() => title.trim().length > 0 && type.length > 0 && !createLoading, [createLoading, title, type]);

  /**
   * Обложку проверяем здесь, а не на сервере после отправки всей формы: иначе
   * пользователь узнавал о лишних мегабайтах уже потеряв заполненный текст.
   */
  const acceptCover = useCallback((file: File | null) => {
    if (!file) {
      setCoverImage(null);
      return;
    }
    if (!isNewsCoverImage(file)) {
      toast.error('Ошибка формата', { description: 'Пожалуйста, выберите файл изображения (JPG, PNG, WebP).' });
      return;
    }
    if (file.size > MAX_NEWS_FILE_SIZE_BYTES) {
      toast.error('Обложка слишком большая', { description: `«${file.name}» больше 5 МБ.` });
      return;
    }
    setCoverImage(file);
  }, []);

  const onCoverChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    acceptCover(event.target.files?.[0] ?? null);
    // Сброс, чтобы тот же файл можно было выбрать снова после отказа.
    event.target.value = '';
  }, [acceptCover]);

  const onFilesChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      const selectedFiles = Array.from(event.target.files);
      const oversized = selectedFiles.filter((file) => file.size > MAX_NEWS_FILE_SIZE_BYTES);
      if (oversized.length > 0) {
        const names = oversized.map((file) => `«${file.name}»`).join(', ');
        toast.error('Файл слишком большой', { description: `${names} больше 5 МБ. Такие файлы не добавлены.` });
      }
      const accepted = selectedFiles.filter((file) => file.size <= MAX_NEWS_FILE_SIZE_BYTES);
      if (accepted.length > 0) {
        setFiles((prev) => [...prev, ...accepted]);
      }
    }
    event.target.value = '';
  }, []);

  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    
    acceptCover(event.dataTransfer.files?.[0] ?? null);
  }, [acceptCover]);

  const clearCover = useCallback(() => {
    setCoverImage(null);
    if (coverInputRef.current) {
      coverInputRef.current.value = '';
    }
  }, []);

  const removeAttachedFile = useCallback((indexToRemove: number) => {
    setFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) {
      return;
    }

    try {
      const created = await dispatch(createNewsPost({
        title,
        type,
        content,
        isActive,
        isRequiredAcknowledgment,
        coverImage,
        files,
      }));
      toast.success('Публикация создана');
      router.push(`/news/${created.id}`);
    } catch {
      // Ошибка показывается в apiFetch
    }
  }, [canSubmit, content, coverImage, dispatch, files, isActive, isRequiredAcknowledgment, router, title, type]);

  if (!canCreatePost) {
    return (
      <div className="mx-auto max-w-2xl px-2 py-8 text-center space-y-4">
        <CopyTransparent className="size-16 text-danger mx-auto" />
        <h2 className="text-xl font-bold text-foreground">Доступ ограничен</h2>
        <p className="text-sm text-muted-foreground">Недостаточно прав для создания публикаций в ленте новостей.</p>
        <Button size="sm" variant="secondary" onPress={() => router.push('/')}>
          Вернуться назад
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-2 py-4 md:p-6 space-y-6">
      
      {/* Back button */}
      <div className="flex items-center">
        <Button
          size="sm"
          variant="ghost"
          className="rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2"
          onPress={() => router.push('/')}
        >
          <ArrowLeft className="size-4" />
          <span>К списку публикаций</span>
        </Button>
      </div>

      <Card className="overflow-hidden rounded-3xl border border-default-200 bg-surface shadow-sm">
        <div className="p-6 md:p-8 border-b border-default-100">
          <h1 className="text-xl md:text-2xl font-extrabold text-foreground">Создание новой публикации</h1>
          <p className="text-xs text-muted-foreground mt-1">Опубликуйте важную новость, приказ или распоряжение в ленте компании</p>
        </div>

        <div className="p-6 md:p-8 space-y-6">
          {/* Title input */}
          <div id="tour-news-create-title">
            <TextField isRequired name="news-title" className="w-full">
              <Label className="text-xs font-bold text-muted uppercase tracking-wider mb-1.5 block">Заголовок публикации</Label>
              <Input
                id="tour-news-create-title-input"
                value={title}
                maxLength={255}
                placeholder="Пример: Обновление регламента отпусков на 2026 год"
                variant="secondary"
                className="w-full rounded-xl h-11"
                onChange={(event) => setTitle(event.target.value)}
              />
            </TextField>
          </div>

          {/* Grid for Category and acknowledgement settings */}
          <div id="tour-news-create-settings" className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Publication Type */}
            <Select
              value={type}
              aria-label="Тип публикации"
              onChange={(value) => setType(value ? String(value) : '')}
              className="w-full"
            >
              <Label className="text-xs font-bold text-muted uppercase tracking-wider mb-1.5 block">Тип публикации</Label>
              <Select.Trigger className="rounded-xl h-11">
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {typeChoices.map((option) => (
                    <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                      {option.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            {/* Quick settings switches (Status & Acknowledge) */}
            <div className="flex flex-col justify-end space-y-3.5 pb-2.5">
              <Label className="text-xs font-bold text-muted uppercase tracking-wider block">Параметры</Label>
              <div className="flex flex-wrap gap-4 items-center">
                <Checkbox
                  isSelected={isActive}
                  onChange={(value) => setIsActive(Boolean(value))}
                  className="flex items-center gap-2.5 text-sm font-semibold text-foreground/90 cursor-pointer"
                >
                  <Checkbox.Content className="flex items-center select-none">
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    Активна сразу после создания
                  </Checkbox.Content>
                </Checkbox>
                <Checkbox
                  isSelected={isRequiredAcknowledgment}
                  onChange={(value) => setIsRequiredAcknowledgment(Boolean(value))}
                  className="flex items-center gap-2.5 text-sm font-semibold text-foreground/90 cursor-pointer"
                >
                  <Checkbox.Content className="flex items-center select-none">
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    Требует обязательного ознакомления
                  </Checkbox.Content>
                </Checkbox>
              </div>
            </div>
          </div>

          {/* Rich Content body */}
          <div id="tour-news-create-content">
            <TextField name="news-content" className="w-full">
              <Label className="text-xs font-bold text-muted uppercase tracking-wider mb-1.5 block">Текст публикации</Label>
              <TextArea
                value={content}
                rows={8}
                placeholder="Подробно опишите новость для ваших коллег..."
                variant="secondary"
                className="w-full rounded-2xl"
                onChange={(event) => setContent(event.target.value)}
              />
            </TextField>
          </div>

          {/* Elegant Drag and Drop Cover Select */}
          <div id="tour-news-create-cover" className="space-y-2">
            <Label htmlFor="news-cover-input" className="text-xs font-bold text-muted uppercase tracking-wider block">Обложка публикации</Label>
            <input
              ref={coverInputRef}
              id="news-cover-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={onCoverChange}
            />
            
            <div
              role="button"
              tabIndex={0}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => coverInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  coverInputRef.current?.click();
                }
              }}
              className={`flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2.5 overflow-hidden rounded-2xl border-2 border-dashed px-4 py-4 text-center text-sm transition-all duration-200 ${
                isDragOver 
                  ? 'border-accent bg-accent/5 scale-[0.99]' 
                  : coverPreviewUrl 
                    ? 'border-default-200 bg-surface' 
                    : 'border-default-200 hover:bg-default-100 hover:border-accent/40'
              }`}
            >
              {coverPreviewUrl ? (
                <div className="relative w-full group overflow-hidden rounded-xl border border-default-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverPreviewUrl}
                    alt="Превью обложки"
                    className="aspect-[21/9] w-full rounded-xl object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200">
                    <span className="text-white text-xs font-bold bg-danger/80 px-3 py-1.5 rounded-lg flex items-center gap-1.5" onClick={(e) => {
                      e.stopPropagation();
                      clearCover();
                    }}>
                      <TrashBin className="size-4" />
                      Удалить обложку
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center py-2">
                  <Paperclip className="size-8 text-accent mb-2" />
                  <p className="font-bold text-foreground">Загрузите или перетащите изображение обложки</p>
                  <p className="text-xs text-muted-foreground mt-1 font-medium">
                    Рекомендуемый размер: 1200x500px (JPG, PNG, WebP), {NEWS_FILE_SIZE_HINT}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Files attachment section */}
          <div id="tour-news-create-files" className="space-y-3">
            <Label htmlFor="news-files-input" className="text-xs font-bold text-muted uppercase tracking-wider block">Вложения к публикации</Label>
            <input
              ref={filesInputRef}
              id="news-files-input"
              type="file"
              multiple
              className="sr-only"
              onChange={onFilesChange}
            />
            
            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                className="font-bold rounded-xl h-9 px-4"
                onPress={() => filesInputRef.current?.click()}
              >
                <Plus className="size-4" />
                Выбрать файлы
              </Button>
              {files.length > 0 && (
                <span className="text-xs text-muted-foreground font-semibold">
                  Выбрано файлов: {files.length}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground font-medium">Каждый файл {NEWS_FILE_SIZE_HINT}.</p>

            {/* Render selected files listing */}
            {files.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                {files.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="flex items-center gap-3 rounded-xl border border-default-100 bg-default-50/40 p-2.5"
                  >
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-default-200 text-default-600">
                      <File className="size-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-foreground truncate" title={file.name}>
                        {file.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5 font-medium">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 min-w-7 p-0 rounded-lg text-danger hover:bg-danger/10"
                      onPress={() => removeAttachedFile(index)}
                    >
                      <TrashBin className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Form Actions footer */}
          <div id="tour-news-create-submit" className="flex gap-3 justify-end border-t border-default-100 pt-5">
            <Button
              variant="secondary"
              className="font-semibold rounded-xl h-10 px-5"
              onPress={() => router.push('/')}
            >
              Отмена
            </Button>
            <Button
              variant="primary"
              className="font-bold rounded-xl h-10 px-5"
              isDisabled={!canSubmit}
              onPress={handleSubmit}
            >
              {createLoading ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size="sm" color="current" />
                  <span>Создание публикации...</span>
                </span>
              ) : (
                'Опубликовать'
              )}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
