'use client';

import { Button, Checkbox, Input, Label, ListBox, Select, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchNewsList, createNewsPost } from '@/redux/news/newsThunk';

export function NewsCreate() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { typeChoices, selectedType, createLoading } = useAppSelector((state) => state.news);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canCreatePost = userRoles.includes('ROLE_MANAGER') || userRoles.includes('ROLE_ADMIN');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState(selectedType || 'news');
  const [isActive, setIsActive] = useState(true);
  const [isRequiredAcknowledgment, setIsRequiredAcknowledgment] = useState(false);
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [files, setFiles] = useState<File[]>([]);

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

  const onCoverChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setCoverImage(file);
  }, []);

  const onFilesChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setFiles(event.target.files ? Array.from(event.target.files) : []);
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
      // Ошибка уже показывается apiFetch
    }
  }, [canSubmit, content, coverImage, dispatch, files, isActive, isRequiredAcknowledgment, router, title, type]);

  if (!canCreatePost) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для создания публикаций.
      </div>
    );
  }

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full max-w-3xl">
        <Widget.Header>
          <h1 className="text-xl font-semibold">Новая публикация</h1>
        </Widget.Header>
        <Widget.Content className="space-y-4">
          <TextField isRequired name="news-title">
            <Label>Заголовок</Label>
            <Input
              value={title}
              maxLength={255}
              placeholder="Введите заголовок"
              variant="secondary"
              onChange={(event) => setTitle(event.target.value)}
            />
          </TextField>

          <Select value={type} aria-label="Тип публикации" onChange={(value) => setType(value ? String(value) : '')}>
            <Label>Тип публикации</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {(typeChoices.length > 0 ? typeChoices : [{ value: 'news', label: 'Новость' }]).map((option) => (
                  <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                    {option.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>

          <TextField name="news-content">
            <Label>Текст публикации</Label>
            <TextArea
              value={content}
              rows={8}
              placeholder="Введите текст публикации"
              variant="secondary"
              onChange={(event) => setContent(event.target.value)}
            />
          </TextField>

          <div className="flex flex-wrap gap-4">
            <Checkbox isSelected={isActive} onChange={(value) => setIsActive(Boolean(value))}>
              Активна
            </Checkbox>
            <Checkbox
              isSelected={isRequiredAcknowledgment}
              onChange={(value) => setIsRequiredAcknowledgment(Boolean(value))}
            >
              Требует ознакомления
            </Checkbox>
          </div>

          <div className="space-y-1">
            <Label>Обложка</Label>
            <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={onCoverChange} />
            {coverImage ? <p className="text-muted text-xs">{coverImage.name}</p> : null}
          </div>

          <div className="space-y-1">
            <Label>Вложения</Label>
            <Input type="file" multiple onChange={onFilesChange} />
            {files.length > 0 ? (
              <p className="text-muted text-xs">
                Выбрано файлов: {files.length}
              </p>
            ) : null}
          </div>

          <div className="flex gap-2">
            <Button variant="secondary" onPress={() => router.push('/news')}>
              Отмена
            </Button>
            <Button variant="primary" isDisabled={!canSubmit} onPress={handleSubmit}>
              {createLoading ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size="sm" color="current" />
                  <span>Создание...</span>
                </span>
              ) : (
                'Создать'
              )}
            </Button>
          </div>
        </Widget.Content>
      </Widget>
    </div>
  );
}
