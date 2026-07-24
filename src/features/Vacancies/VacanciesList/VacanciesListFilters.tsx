'use client';

import { ArrowRotateRight, Funnel, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, Select } from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { vacancyFiltersReset } from '@/redux/vacancies/vacancySlice';
import { fetchVacancyList } from '@/redux/vacancies/vacancyThunk';
import type { VacancyFilters } from '@/types/features/vacancies';

import {
  VACANCY_CITY_CHOICES,
  VACANCY_EMPLOYMENT_TYPE_CHOICES,
  VACANCY_EXPERIENCE_CHOICES,
  VACANCY_PUBLISHED_TAB_CHOICES,
} from '../constants';
import { useVacanciesAutoFilter } from '../hooks/useVacanciesAutoFilter';
import {
  getVacancyCityLabel,
  getVacancyEmploymentTypeLabel,
  getVacancyExperienceLabel,
} from '../utils';

const EMPTY_FILTERS: VacancyFilters = {
  search: '',
  city: '',
  employmentType: '',
  experience: '',
  isPublished: '',
};

const ADVANCED_EMPTY: Pick<
  VacancyFilters,
  'city' | 'employmentType' | 'experience'
> = {
  city: '',
  employmentType: '',
  experience: '',
};

const STATUS_ALL_KEY = 'all';

const STATUS_TABS = [
  { value: STATUS_ALL_KEY, label: 'Все' },
  ...VACANCY_PUBLISHED_TAB_CHOICES.map((choice) => ({
    value: choice.value,
    label: choice.label,
  })),
] as const;

type FilterChip = {
  key: keyof typeof ADVANCED_EMPTY;
  label: string;
};

const FILTER_CLEAR_OPTION = { value: '', label: '— Все —' };

function FilterSelect({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: string;
  choices: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select
      className="w-full"
      placeholder="Выберите элемент"
      value={value || null}
      onChange={(next: Key | null) => onChange(next ? String(next) : '')}
      aria-label={label}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item
            id={FILTER_CLEAR_OPTION.value}
            textValue={FILTER_CLEAR_OPTION.label}
          >
            {FILTER_CLEAR_OPTION.label}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {choices.map((choice) => (
            <ListBox.Item
              key={choice.value}
              id={choice.value}
              textValue={choice.label}
            >
              {choice.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

function buildFilterChips(filters: VacancyFilters): FilterChip[] {
  const chips: FilterChip[] = [];

  if (filters.city) {
    chips.push({
      key: 'city',
      label: `Город: ${getVacancyCityLabel(filters.city)}`,
    });
  }
  if (filters.employmentType) {
    chips.push({
      key: 'employmentType',
      label: `Занятость: ${getVacancyEmploymentTypeLabel(filters.employmentType)}`,
    });
  }
  if (filters.experience) {
    chips.push({
      key: 'experience',
      label: `Опыт: ${getVacancyExperienceLabel(filters.experience)}`,
    });
  }

  return chips;
}

export function VacanciesListFilters() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const loading = useAppSelector((state) => state.vacancies.loading);
  const { searchDraft, setSearchDraft, filters, applyFilterPatch } =
    useVacanciesAutoFilter();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filterChips = useMemo(() => buildFilterChips(filters), [filters]);
  const advancedCount = filterChips.length;
  const hasSearch = searchDraft.trim() !== '' || filters.search.trim() !== '';
  const canReset = advancedCount > 0 || hasSearch || Boolean(filters.isPublished);
  const statusTabKey = filters.isPublished || STATUS_ALL_KEY;

  const handleRefresh = useCallback(() => {
    void dispatch(fetchVacancyList());
  }, [dispatch]);

  const handleStatusChange = useCallback(
    (key: Key) => {
      const next = String(key) === STATUS_ALL_KEY ? '' : String(key);
      if (next !== filters.isPublished) applyFilterPatch({ isPublished: next });
    },
    [applyFilterPatch, filters.isPublished],
  );

  const handleResetAll = useCallback(() => {
    setSearchDraft('');
    dispatch(vacancyFiltersReset());
    void dispatch(fetchVacancyList({ page: 1, filters: EMPTY_FILTERS }));
  }, [dispatch, setSearchDraft]);

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="w-full min-w-0 sm:w-64">
            <DocumentsFlowTextFilter
              aria-label="Поиск по вакансиям"
              placeholder="Название или описание"
              value={searchDraft}
              onChange={setSearchDraft}
            />
          </div>
          <div className="relative shrink-0">
            <ButtonIcon
              label="Фильтры"
              size="md"
              variant={filtersOpen ? 'secondary' : 'ghost'}
              onPress={() => setFiltersOpen((open) => !open)}
            >
              <Funnel className="text-accent size-4" />
            </ButtonIcon>
            {advancedCount > 0 ? (
              <span className="bg-accent text-accent-foreground pointer-events-none absolute -top-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold">
                {advancedCount}
              </span>
            ) : null}
          </div>
          <ButtonIcon
            label="Сбросить все фильтры"
            size="md"
            variant="secondary"
            isPending={loading}
            onPress={canReset ? handleResetAll : handleRefresh}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
        </div>
        <Button
          className="shrink-0"
          variant="primary"
          size="sm"
          onPress={() => router.push('/vacancies/new')}
        >
          Добавить вакансию
        </Button>
      </div>

      {filtersOpen || advancedCount > 0 ? (
        <div className="flex shrink-0 flex-col gap-3">
          {filtersOpen ? (
            <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 xl:grid-cols-3">
              <FilterSelect
                label="Город"
                value={filters.city}
                choices={VACANCY_CITY_CHOICES}
                onChange={(city) => applyFilterPatch({ city })}
              />
              <FilterSelect
                label="Занятость"
                value={filters.employmentType}
                choices={VACANCY_EMPLOYMENT_TYPE_CHOICES}
                onChange={(employmentType) => applyFilterPatch({ employmentType })}
              />
              <FilterSelect
                label="Опыт"
                value={filters.experience}
                choices={VACANCY_EXPERIENCE_CHOICES}
                onChange={(experience) => applyFilterPatch({ experience })}
              />
            </div>
          ) : null}

          {advancedCount > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {filterChips.map((chip) => (
                <Chip
                  key={chip.key}
                  color="accent"
                  size="sm"
                  variant="soft"
                  className="max-w-full pe-1"
                >
                  <Chip.Label className="truncate">{chip.label}</Chip.Label>
                  <ButtonIcon
                    label={`Убрать фильтр: ${chip.label}`}
                    className="text-inherit max-h-4 max-w-4 min-h-4 min-w-4 shrink-0 hover:bg-transparent"
                    size="sm"
                    variant="ghost"
                    onPress={() => applyFilterPatch({ [chip.key]: '' })}
                  >
                    <Xmark className="size-3" />
                  </ButtonIcon>
                </Chip>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <Segment
        aria-label="Фильтр по статусу публикации"
        className="w-full shrink-0"
        selectedKey={statusTabKey}
        size="sm"
        onSelectionChange={handleStatusChange}
      >
        {STATUS_TABS.map((tab) => (
          <Segment.Item
            key={tab.value}
            className="min-w-fit flex-1"
            id={tab.value}
          >
            {tab.label}
          </Segment.Item>
        ))}
      </Segment>
    </>
  );
}
