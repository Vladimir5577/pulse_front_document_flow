'use client';

import { Clock, FileText } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Chip, ListBox, Select } from '@heroui/react';
import { useCallback, useMemo } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { newsListFilterChanged } from '@/redux/news/newsSlice';
import { fetchNewsList } from '@/redux/news/newsThunk';
import {
  getNewsListFilterValue,
  NEWS_FILTER_ALL,
  NEWS_FILTER_UNACKNOWLEDGED,
  parseNewsListFilterValue,
} from '../newsListFilter';

export function CategoriesBlock() {
  const dispatch = useAppDispatch();
  const { typeChoices, selectedType, unacknowledgedOnly, unacknowledgedCount } = useAppSelector(
    (state) => state.news,
  );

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

  return (
    <div
      id="tour-news-categories"
      className="rounded-2xl border border-default-200 bg-surface p-3 shadow-sm"
    >
      <h4 className="px-3 py-1.5 text-xs font-bold text-muted uppercase tracking-wider">
        Категории
      </h4>

      <div className="hidden lg:flex flex-col gap-1 mt-2">
        {filterOptions.map((option) => {
          const isActive = filterValue === option.value;
          const isUnacknowledgedOption = option.value === NEWS_FILTER_UNACKNOWLEDGED;

          return (
            <button
              key={option.value}
              onClick={() => handleFilterChange(option.value)}
              className={`cursor-pointer flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-all duration-200 text-left ${
                isActive
                  ? 'bg-accent/10 text-accent font-semibold'
                  : 'text-muted-foreground hover:bg-default-100 hover:text-foreground'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                {isUnacknowledgedOption ? (
                  <Clock
                    className={`size-4 shrink-0 ${isActive ? 'text-accent' : 'text-muted-foreground'}`}
                  />
                ) : (
                  <FileText
                    className={`size-4 shrink-0 ${isActive ? 'text-accent' : 'text-muted-foreground'}`}
                  />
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
  );
}
