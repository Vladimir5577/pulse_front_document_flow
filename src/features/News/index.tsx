'use client';

import { CopyTransparent, Plus, FileText, Check, Clock, Person, Briefcase, Comment } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Label, ListBox, Select, Spinner, Chip } from '@heroui/react';
import { EmptyState, Segment, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';

import { Pagination } from '@/components/Pagination';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { newsListFilterChanged, newsActiveOnlyChanged } from '@/redux/news/newsSlice';
import { fetchNewsList, acknowledgeNews } from '@/redux/news/newsThunk';
import { formatUserRole } from '@/lib/utils';
import { isNewsAcknowledged } from './newsAcknowledgment';
import { getNewsTypeStyle } from './newsTypeStyle';
import { toast } from '@/components/Toast';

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
  const {
    items,
    typeChoices,
    page,
    pageSize,
    total,
    selectedType,
    unacknowledgedOnly,
    activeOnly,
    unacknowledgedCount,
    loading,
    error,
    acknowledgingPostId,
  } = useAppSelector((state) => state.news);
  const user = useAppSelector((state) => state.auth.user);
  const userRoles = user?.roles ?? [];
  const canCreatePost = userRoles.includes('ROLE_MANAGER') || userRoles.includes('ROLE_ADMIN');

  const filterValue = getNewsListFilterValue(selectedType, unacknowledgedOnly);

  const filterOptions = useMemo(() => {
    const types = typeChoices.length > 0 ? typeChoices : [{ value: 'news', label: 'Новость' }];
    const unacknowledgedLabel =
      unacknowledgedCount > 0
        ? `Требуют ознакомления (${unacknowledgedCount})`
        : 'Требуют ознакомления';

    return [
      { value: NEWS_FILTER_ALL, label: 'Все публикации' },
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
          activeOnly: true,
        }),
      );
    },
    [dispatch, filterValue],
  );

  const handleActiveOnlyChange = useCallback(
    (nextActiveOnly: boolean) => {
      if (nextActiveOnly === activeOnly) {
        return;
      }
      dispatch(newsActiveOnlyChanged(nextActiveOnly));
      void dispatch(fetchNewsList({ page: 1, activeOnly: nextActiveOnly }));
    },
    [activeOnly, dispatch],
  );

  const handleQuickAcknowledge = useCallback(async (postId: number) => {
    try {
      await dispatch(acknowledgeNews(postId));
      toast.success('Статус обновлен', { description: 'Публикация отмечена как ознакомленная.' });
    } catch {
      // Ошибка обрабатывается в apiFetch
    }
  }, [dispatch]);

  const unacknowledgedItems = useMemo(() => {
    return items.filter((item) => item.isRequiredAcknowledgment && !isNewsAcknowledged(item));
  }, [items]);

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
        <EmptyState className="rounded-2xl border border-default-200 bg-surface p-6 py-12 shadow-sm">
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <CopyTransparent className="size-8 text-muted" />
            </EmptyState.Media>
            <EmptyState.Title>
              {unacknowledgedOnly
                ? 'Нет публикаций, требующих ознакомления'
                : activeOnly
                  ? 'Публикаций пока нет'
                  : 'Нет неопубликованных'}
            </EmptyState.Title>
            <EmptyState.Description>
              {unacknowledgedOnly
                ? 'Все обязательные публикации уже вами ознакомлены.'
                : activeOnly
                  ? 'По выбранному фильтру не найдено активных публикаций.'
                  : 'Черновиков и скрытых публикаций пока нет.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <div className="flex flex-col gap-4">
        {items.map((item) => (
          <NewsPostCard key={item.id} item={item} />
        ))}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-2 py-4 md:p-6">
      {/* Dynamic Social Network Grid layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        
        {/* LEFT COLUMN: User profile & dynamic filters */}
        <div className="col-span-12 space-y-4 lg:col-span-3">
          {/* User Profile Card */}
          {user && (
            <div
              id="tour-news-profile"
              className="overflow-hidden rounded-2xl border border-default-200 bg-surface shadow-sm"
            >
              <div className="h-16 w-full bg-gradient-to-r from-accent/80 to-accent" />
              <div className="flex flex-col items-center px-4 pb-4">
                <AvatarWithNameLetters
                  name={user.respectname ?? 'Пользователь'}
                  avatarUrl={user.avatarUrl}
                  className="size-16 -mt-8 border-3 border-background bg-surface text-lg font-semibold shadow-md"
                />
                <h3 className="mt-2 text-center text-sm font-semibold text-foreground">
                  {user.respectname}
                </h3>
                <p className="text-center text-xs text-muted-foreground mt-0.5 font-medium">
                  {formatUserRole(user) || 'Сотрудник'}
                </p>
                
                {unacknowledgedCount > 0 ? (
                  <div className="mt-4 flex w-full items-center justify-between rounded-xl bg-warning/10 p-2.5 border border-warning/20">
                    <span className="text-xs font-semibold text-warning-soft-foreground">Обязательно к прочтению:</span>
                    <Chip size="sm" color="warning" className="font-bold text-white">
                      {unacknowledgedCount}
                    </Chip>
                  </div>
                ) : (
                  <div className="mt-4 flex w-full items-center justify-between rounded-xl bg-success/10 p-2.5 border border-success/20">
                    <span className="text-xs font-semibold text-success-soft-foreground">С публикациями ознакомлен(а)!</span>
                    <Check className="size-4 text-success" />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Navigation/Filters Sidebar Card */}
          <div
            id="tour-news-categories"
            className="rounded-2xl border border-default-200 bg-surface p-3 shadow-sm"
          >
            <h4 className="px-3 py-1.5 text-xs font-bold text-muted uppercase tracking-wider">
              Категории
            </h4>
            
            {/* Desktop Vertical Menu */}
            <div className="hidden lg:flex flex-col gap-1 mt-2">
              {filterOptions.map((option) => {
                const isActive = filterValue === option.value;
                const isUnacknowledgedOption = option.value === NEWS_FILTER_UNACKNOWLEDGED;
                
                return (
                  <button
                    key={option.value}
                    onClick={() => handleFilterChange(option.value)}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-all duration-200 text-left ${
                      isActive
                        ? 'bg-accent/10 text-accent font-semibold'
                        : 'text-muted-foreground hover:bg-default-100 hover:text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {isUnacknowledgedOption ? (
                        <Clock className={`size-4 shrink-0 ${isActive ? 'text-accent' : 'text-muted-foreground'}`} />
                      ) : (
                        <FileText className={`size-4 shrink-0 ${isActive ? 'text-accent' : 'text-muted-foreground'}`} />
                      )}
                      <span className="truncate">{option.label.split(' (')[0]}</span>
                    </div>
                    {isUnacknowledgedOption && unacknowledgedCount > 0 && (
                      <Chip
                        size="sm"
                        color={isActive ? 'accent' : 'warning'}
                        variant={isActive ? 'primary' : 'soft'}
                        className="font-bold text-xs shrink-0 scale-90"
                      >
                        {unacknowledgedCount}
                      </Chip>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Mobile Responsive Select fallback */}
            <div className="block lg:hidden mt-2">
              <Select
                className="w-full"
                value={filterValue}
                onChange={handleFilterChange}
                aria-label="Фильтр публикаций"
              >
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
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: Quick Post Widget & Feed */}
        <div className="col-span-12 space-y-4 lg:col-span-6">
          {/* Quick Post Box ("Что нового?") */}
          {canCreatePost && (
            <div className="rounded-2xl border border-default-200 bg-surface p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-3">
                <AvatarWithNameLetters
                  name={user?.respectname ?? 'Пользователь'}
                  avatarUrl={user?.avatarUrl}
                  className="size-10"
                />
                <button
                  onClick={() => router.push('/news/create')}
                  className="flex-1 rounded-full bg-default-100 px-4 py-2.5 text-left text-sm text-muted-foreground hover:bg-default-200 transition-colors duration-200 outline-none"
                >
                  Что у вас нового, {user?.respectname?.split(' ')[1] || 'коллега'}?
                </button>
              </div>
              <div className="flex items-center justify-between border-t border-default-100 pt-2 text-xs">
                <button
                  onClick={() => router.push('/news/create')}
                  className="flex items-center gap-2 rounded-lg px-3 py-1.5 font-semibold text-muted-foreground hover:bg-default-100 hover:text-foreground transition-all duration-200"
                >
                  <Plus className="size-4 text-accent" />
                  Новая запись
                </button>
                <button
                  onClick={() => router.push('/news/create')}
                  className="flex items-center gap-2 rounded-lg px-3 py-1.5 font-semibold text-muted-foreground hover:bg-default-100 hover:text-foreground transition-all duration-200"
                >
                  <FileText className="size-4 text-success" />
                  Приказ/Положение
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-danger/10 border border-danger/20 p-3 text-danger text-sm" role="alert">
              {error}
            </div>
          )}

          {canCreatePost && (
              <Segment
              size="sm"
              className="w-full"
              selectedKey={activeOnly ? 'published' : 'unpublished'}
              aria-label="Фильтр публикации"
              onSelectionChange={(key) => handleActiveOnlyChange(String(key) === 'published')}
            >
              <Segment.Item id="published" className="flex-1 font-semibold">
                Опубликованные
              </Segment.Item>
              <Segment.Item id="unpublished" className="flex-1 font-semibold">
                Неопубликованные
              </Segment.Item>
            </Segment>
          )}

          {/* News Feed list */}
          <div id="tour-news-feed">{renderContent()}</div>

          {/* Pagination bar */}
          {totalPages > 1 && (
            <div className="rounded-2xl border border-default-200 bg-surface p-3 shadow-sm">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                totalItems={total}
                itemsPerPage={pageSize}
                isLoading={loading}
                onPageChange={handlePageChange}
              />
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Mandatory / High-priority notifications widget */}
        <div className="hidden xl:block xl:col-span-3 space-y-4">
          <div
            id="tour-news-mandatory"
            className="rounded-2xl border border-default-200 bg-surface p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between border-b border-default-100 pb-2">
              <h4 className="text-xs font-bold text-muted uppercase tracking-wider">
                К ознакомлению
              </h4>
              {unacknowledgedItems.length > 0 && (
                <Chip size="sm" color="warning" className="font-bold text-white scale-90">
                  {unacknowledgedItems.length}
                </Chip>
              )}
            </div>

            {unacknowledgedItems.length > 0 ? (
              <div className="flex flex-col gap-3 max-h-[350px] overflow-y-auto pr-1">
                {unacknowledgedItems.map((item) => {
                  const typeStyle = getNewsTypeStyle(item.type?.value);
                  const isAcknowledging = acknowledgingPostId === item.id;
                  
                  return (
                    <div
                      key={item.id}
                      className="group rounded-xl border border-default-100 p-2.5 hover:border-warning/30 hover:bg-warning/5 transition-all duration-200"
                    >
                      <span className="text-[10px] font-bold text-muted uppercase">
                        {item.type?.label ?? 'Публикация'}
                      </span>
                      <h5
                        onClick={() => router.push(`/news/${item.id}`)}
                        className="mt-0.5 cursor-pointer text-xs font-semibold leading-snug text-foreground hover:text-accent hover:underline line-clamp-2"
                      >
                        {item.title ?? 'Без заголовка'}
                      </h5>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground truncate max-w-[60%]">
                          {item.author?.name || 'Автор'}
                        </span>
                        <Button
                          size="sm"
                          variant="primary"
                          className="h-6 min-h-6 rounded-lg px-2 text-[10px] font-bold"
                          isDisabled={isAcknowledging}
                          onPress={() => handleQuickAcknowledge(item.id)}
                        >
                          {isAcknowledging ? '...' : 'Прочел'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 text-center space-y-2">
                <Check className="size-8 text-success" />
                <p className="text-xs font-medium text-foreground">Отличная работа!</p>
                <p className="text-[10px] text-muted-foreground max-w-[180px]">
                  Вы ознакомились со всеми обязательными публикациями.
                </p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
