'use client';

import { CopyTransparent } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, Select, Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { newsTypeChanged } from '@/redux/news/newsSlice';
import { fetchNewsList } from '@/redux/news/newsThunk';

export default function News() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { items, typeChoices, page, pageSize, total, selectedType, loading, error } =
    useAppSelector((state) => state.news);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canCreatePost = userRoles.includes('ROLE_MANAGER') || userRoles.includes('ROLE_ADMIN');

  useEffect(() => {
    void dispatch(fetchNewsList());
  }, [dispatch]);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchNewsList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleTypeChange = useCallback(
    (value: Key | null) => {
      if (value === null) {
        return;
      }

      const nextType = String(value);
      if (selectedType === nextType) {
        return;
      }

      dispatch(newsTypeChanged(nextType));
      void dispatch(fetchNewsList({ page: 1, type: nextType }));
    },
    [dispatch, selectedType],
  );

  const renderContent = () => {
    if (loading && items.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && items.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <CopyTransparent className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Новостей пока нет</EmptyState.Title>
            <EmptyState.Description>
              По текущему фильтру не найдено активных публикаций.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <div className="divide-divider divide-y">
        {items.map((item) => (
          <article key={item.id} className="space-y-2 px-4 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {item.type ? (
                  <Chip size="sm" variant="secondary">
                    {item.type.label}
                  </Chip>
                ) : null}
                {item.isRequiredAcknowledgment ? (
                  <Chip size="sm" color="warning" variant="soft">
                    Требует ознакомления
                  </Chip>
                ) : null}
              </div>
              <span className="text-muted text-xs">
                {item.createdAt ? formatDateTimeHumanized(item.createdAt) : 'Дата не указана'}
              </span>
            </div>
            <h3 className="text-sm font-semibold md:text-base">
              <Link href={`/news/${item.id}`} className="hover:underline">
                {item.title ?? 'Без заголовка'}
              </Link>
            </h3>
            {item.content ? <p className="text-muted text-sm">{item.content}</p> : null}
            {item.coverThumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.coverThumbnailUrl}
                alt={item.title ?? 'Обложка публикации'}
                className="h-40 w-full rounded-lg object-cover"
              />
            ) : null}
            <div className="text-muted flex flex-wrap items-center gap-2 text-xs">
              <span>{item.author?.name ?? 'Автор не указан'}</span>
              <span>•</span>
              <span>Комментарии: {item.commentCount}</span>
              {item.userStatus ? (
                <>
                  <span>•</span>
                  <span>{item.userStatus.label}</span>
                </>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Widget.Description className="shrink-0">Всего новостей: {total}</Widget.Description>
            {canCreatePost ? (
              <Button variant="primary" size="sm" onPress={() => router.push('/news/create')}>
                Новая публикация
              </Button>
            ) : null}
          </div>

          <Select
            className="w-full sm:w-64"
            value={selectedType}
            onChange={handleTypeChange}
            aria-label="Фильтр по типу публикаций"
          >
            <Label>Тип публикации</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {(typeChoices.length > 0 ? typeChoices : [{ value: 'news', label: 'Новость' }]).map((typeChoice) => (
                  <ListBox.Item key={typeChoice.value} id={typeChoice.value} textValue={typeChoice.label}>
                    {typeChoice.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </Widget.Header>

        {error ? (
          <div className="text-danger px-4 pb-2 text-sm" role="alert">
            {error}
          </div>
        ) : null}

        <Widget.Content className="p-0">
          {renderContent()}
        </Widget.Content>

        {totalPages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={total}
              itemsPerPage={pageSize}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          </Widget.Footer>
        ) : null}
      </Widget>
    </div>
  );
}
