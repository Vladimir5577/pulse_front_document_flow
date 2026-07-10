'use client';

import { CopyTransparent } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Label, ListBox, Select, Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { newsListFilterChanged } from '@/redux/news/newsSlice';
import { fetchNewsList } from '@/redux/news/newsThunk';

import {
  getNewsListFilterValue,
  NEWS_FILTER_ALL,
  NEWS_FILTER_UNACKNOWLEDGED,
  parseNewsListFilterValue,
} from './newsListFilter';
import { NewsPostCard } from './NewsPostCard';

export default function News() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { items, typeChoices, page, pageSize, total, selectedType, unacknowledgedOnly, unacknowledgedCount, loading, error } =
    useAppSelector((state) => state.news);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canCreatePost = userRoles.includes('ROLE_MANAGER') || userRoles.includes('ROLE_ADMIN');

  const filterValue = getNewsListFilterValue(selectedType, unacknowledgedOnly);

  const filterOptions = useMemo(() => {
    const types = typeChoices.length > 0 ? typeChoices : [{ value: 'news', label: 'Новость' }];
    const unacknowledgedLabel =
      unacknowledgedCount > 0
        ? `Требуют ознакомления (${unacknowledgedCount})`
        : 'Требуют ознакомления';

    return [
      { value: NEWS_FILTER_ALL, label: 'Все типы' },
      { value: NEWS_FILTER_UNACKNOWLEDGED, label: unacknowledgedLabel },
      ...types,
    ];
  }, [typeChoices, unacknowledgedCount]);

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

  const handleFilterChange = useCallback(
    (value: Key | null) => {
      if (value === null) {
        return;
      }

      const nextFilter = String(value);
      if (nextFilter === filterValue) {
        return;
      }

      const parsed = parseNewsListFilterValue(nextFilter);
      dispatch(newsListFilterChanged(parsed));
      void dispatch(
        fetchNewsList({
          page: 1,
          type: parsed.selectedType,
          unacknowledgedOnly: parsed.unacknowledgedOnly,
        }),
      );
    },
    [dispatch, filterValue],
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
            <EmptyState.Title>
              {unacknowledgedOnly ? 'Нет публикаций, требующих ознакомления' : 'Публикаций пока нет'}
            </EmptyState.Title>
            <EmptyState.Description>
              {unacknowledgedOnly
                ? 'Все обязательные публикации уже ознакомлены.'
                : 'По выбранному фильтру не найдено активных публикаций.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <div className="flex flex-col gap-3 p-3">
        {items.map((item) => (
          <NewsPostCard key={item.id} item={item} />
        ))}
      </div>
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Widget.Description className="shrink-0">
              {unacknowledgedOnly ? `Требуют ознакомления: ${total}` : `Всего публикаций: ${total}`}
            </Widget.Description>
            {canCreatePost ? (
              <Button variant="primary" size="sm" onPress={() => router.push('/news/create')}>
                Новая публикация
              </Button>
            ) : null}
          </div>

          <Select
            className="w-full sm:w-64"
            value={filterValue}
            onChange={handleFilterChange}
            aria-label="Фильтр публикаций"
          >
            <Label>Тип публикации</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {filterOptions.map((option) => (
                  <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                    {option.label}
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
