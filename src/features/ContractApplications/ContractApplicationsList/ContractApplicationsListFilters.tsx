'use client';

import { ArrowRotateRight, Funnel, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Chip, Label, ListBox, Select } from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { contractApplicationFiltersReset } from '@/redux/contractApplications/contractApplicationsSlice';
import { fetchContractApplicationList } from '@/redux/contractApplications/contractApplicationsThunk';
import type { ContractApplicationFilters } from '@/types/features/contractApplications';

import {
  CONTRACT_APPLICATION_CONSUMER_TYPE_CHOICES,
  CONTRACT_APPLICATION_STATUS_CHOICES,
} from '../constants';
import { useContractApplicationsAutoFilter } from '../hooks/useContractApplicationsAutoFilter';
import { getContractApplicationConsumerTypeLabel } from '../utils';

const EMPTY_FILTERS: ContractApplicationFilters = {
  search: '',
  status: '',
  consumerType: '',
  dateFrom: '',
  dateTo: '',
};

const ADVANCED_EMPTY: Pick<
  ContractApplicationFilters,
  'consumerType' | 'dateFrom' | 'dateTo'
> = {
  consumerType: '',
  dateFrom: '',
  dateTo: '',
};

const STATUS_ALL_KEY = 'all';

const STATUS_TABS = [
  { value: STATUS_ALL_KEY, label: 'Все' },
  ...CONTRACT_APPLICATION_STATUS_CHOICES.map((choice) => ({
    value: choice.value,
    label: choice.label,
  })),
] as const;

const FILTER_CLEAR_OPTION = { value: '', label: '— Все —' };

type FilterChip = {
  key: keyof typeof ADVANCED_EMPTY;
  label: string;
};

function buildFilterChips(filters: ContractApplicationFilters): FilterChip[] {
  const chips: FilterChip[] = [];

  if (filters.consumerType) {
    chips.push({
      key: 'consumerType',
      label: getContractApplicationConsumerTypeLabel(filters.consumerType),
    });
  }
  if (filters.dateFrom) {
    chips.push({
      key: 'dateFrom',
      label: `Дата от: ${formatDate(filters.dateFrom)}`,
    });
  }
  if (filters.dateTo) {
    chips.push({
      key: 'dateTo',
      label: `Дата до: ${formatDate(filters.dateTo)}`,
    });
  }

  return chips;
}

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
          <ListBox.Item id={FILTER_CLEAR_OPTION.value} textValue={FILTER_CLEAR_OPTION.label}>
            {FILTER_CLEAR_OPTION.label}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {choices.map((choice) => (
            <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
              {choice.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export function ContractApplicationsListFilters() {
  const dispatch = useAppDispatch();
  const loading = useAppSelector((state) => state.contractApplications.loading);
  const { searchDraft, setSearchDraft, filters, applyFilterPatch } =
    useContractApplicationsAutoFilter();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filterChips = useMemo(() => buildFilterChips(filters), [filters]);
  const advancedCount = filterChips.length;
  const hasSearch = searchDraft.trim() !== '' || filters.search.trim() !== '';
  const canReset =
    advancedCount > 0 || hasSearch || Boolean(filters.status);
  const statusTabKey = filters.status || STATUS_ALL_KEY;

  const handleRefresh = useCallback(() => {
    void dispatch(fetchContractApplicationList());
  }, [dispatch]);

  const handleStatusChange = useCallback(
    (key: Key) => {
      const next = String(key) === STATUS_ALL_KEY ? '' : String(key);
      if (next !== filters.status) applyFilterPatch({ status: next });
    },
    [applyFilterPatch, filters.status],
  );

  const handleResetAll = useCallback(() => {
    setSearchDraft('');
    dispatch(contractApplicationFiltersReset());
    void dispatch(
      fetchContractApplicationList({ page: 1, filters: EMPTY_FILTERS }),
    );
  }, [dispatch, setSearchDraft]);

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="w-full min-w-0 sm:w-72">
          <DocumentsFlowTextFilter
            aria-label="Поиск по заявкам"
            placeholder="Имя, email или телефон"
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

      {filtersOpen || advancedCount > 0 ? (
        <div className="flex shrink-0 flex-col gap-3">
          {filtersOpen ? (
            <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 xl:grid-cols-3">
              <FilterSelect
                label="Тип потребителя"
                value={filters.consumerType}
                choices={CONTRACT_APPLICATION_CONSUMER_TYPE_CHOICES}
                onChange={(consumerType) => applyFilterPatch({ consumerType })}
              />
              <div className="flex flex-col gap-1.5">
                <Label>Дата от</Label>
                <DocumentsFlowDateFilter
                  aria-label="Дата от"
                  value={filters.dateFrom}
                  onChange={(dateFrom) => applyFilterPatch({ dateFrom })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Дата до</Label>
                <DocumentsFlowDateFilter
                  aria-label="Дата до"
                  value={filters.dateTo}
                  onChange={(dateTo) => applyFilterPatch({ dateTo })}
                />
              </div>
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
        aria-label="Фильтр по статусу заявки"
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
