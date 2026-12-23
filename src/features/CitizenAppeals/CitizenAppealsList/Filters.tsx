'use client';

import { ArrowRotateRight, ChartColumn, Funnel, FunnelXmark, Handset, Xmark } from '@gravity-ui/icons';
import { Button, Chip, Label } from '@heroui/react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { formatDate } from '@/lib/utils';
import type { CitizenAppealFilters } from '@/types/features/citizenAppeals';

import { CitizenAppealFilterSelect } from '../components/CitizenAppealFilterSelect';
import {
  CITIZEN_APPEAL_CITY_CHOICES,
  CITIZEN_APPEAL_TYPE_CHOICES,
} from '../constants';
import { getCitizenAppealCityLabel } from '../utils';

const ADVANCED_EMPTY: Pick<
  CitizenAppealFilters,
  'appealType' | 'city' | 'dateFrom' | 'dateTo'
> = {
  appealType: '',
  city: '',
  dateFrom: '',
  dateTo: '',
};

type FilterChip = {
  key: keyof typeof ADVANCED_EMPTY;
  label: string;
};

function buildFilterChips(filters: CitizenAppealFilters): FilterChip[] {
  const chips: FilterChip[] = [];

  if (filters.appealType) {
    const typeLabel =
      CITIZEN_APPEAL_TYPE_CHOICES.find((c) => c.value === filters.appealType)
        ?.label ?? filters.appealType;
    chips.push({ key: 'appealType', label: `Тип: ${typeLabel}` });
  }
  if (filters.city) {
    chips.push({
      key: 'city',
      label: `Город: ${getCitizenAppealCityLabel(filters.city)}`,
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

type FiltersProps = {
  searchDraft: string;
  onSearchDraftChange: (value: string) => void;
  filters: CitizenAppealFilters;
  onFilterPatch: (patch: Partial<CitizenAppealFilters>) => void;
  loading: boolean;
  onRefresh: () => void;
  onOpenCallsStats: () => void;
  onOpenCallRecordings?: () => void;
};

export function Filters({
  searchDraft,
  onSearchDraftChange,
  filters,
  onFilterPatch,
  loading,
  onRefresh,
  onOpenCallsStats,
  onOpenCallRecordings,
}: FiltersProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterChips = useMemo(() => buildFilterChips(filters), [filters]);
  const advancedCount = filterChips.length;
  const panelOpen = filtersOpen || advancedCount > 0;

  const handleToggleFilters = useCallback(() => {
    if (!panelOpen) {
      setFiltersOpen(true);
      return;
    }

    setFiltersOpen(false);
    if (advancedCount === 0) return;
    onFilterPatch(ADVANCED_EMPTY);
  }, [advancedCount, onFilterPatch, panelOpen]);

  return (
    <>
      <div
        id="tour-citizen-appeals-filters"
        className="flex shrink-0 flex-wrap items-center gap-2"
      >
        <div className="w-full min-w-0 sm:w-64">
          <DocumentsFlowTextFilter
            aria-label="Поиск по обращениям"
            placeholder="ФИО или адрес"
            value={searchDraft}
            onChange={onSearchDraftChange}
          />
        </div>
        <div className="relative shrink-0">
          <ButtonIcon
            label={panelOpen ? 'Сбросить фильтры' : 'Фильтры'}
            size="md"
            variant="secondary"
            onPress={handleToggleFilters}
          >
            {panelOpen ? (
              <FunnelXmark className="size-4" />
            ) : (
              <Funnel className="size-4" />
            )}
          </ButtonIcon>
          {advancedCount > 0 ? (
            <span className="bg-accent text-accent-foreground pointer-events-none absolute -top-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold">
              {advancedCount}
            </span>
          ) : null}
        </div>
        <ButtonIcon
          label="Обновить список"
          size="md"
          variant="secondary"
          isPending={loading}
          onPress={onRefresh}
        >
          <ArrowRotateRight className="size-4" />
        </ButtonIcon>
        <div className="ms-auto flex shrink-0 flex-wrap items-center gap-2">
          {onOpenCallRecordings ? (
            <Button
              size="md"
              variant="secondary"
              onPress={onOpenCallRecordings}
            >
              <Handset className="size-4" />
              Записи звонков
            </Button>
          ) : null}
          <Button
            size="md"
            variant="secondary"
            onPress={onOpenCallsStats}
          >
            <ChartColumn className="size-4" />
            Статистика звонков
          </Button>
        </div>
      </div>

      {panelOpen ? (
        <div className="flex shrink-0 flex-col gap-3">
          <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 xl:grid-cols-4">
            <CitizenAppealFilterSelect
              label="Тип"
              value={filters.appealType}
              choices={CITIZEN_APPEAL_TYPE_CHOICES}
              onChange={(appealType) => onFilterPatch({ appealType })}
            />
            <CitizenAppealFilterSelect
              label="Город"
              value={filters.city}
              choices={CITIZEN_APPEAL_CITY_CHOICES}
              onChange={(city) => onFilterPatch({ city })}
            />
            <div className="flex flex-col gap-1.5">
              <Label>Дата от</Label>
              <DocumentsFlowDateFilter
                aria-label="Дата от"
                value={filters.dateFrom}
                onChange={(dateFrom) => onFilterPatch({ dateFrom })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Дата до</Label>
              <DocumentsFlowDateFilter
                aria-label="Дата до"
                value={filters.dateTo}
                onChange={(dateTo) => onFilterPatch({ dateTo })}
              />
            </div>
          </div>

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
                    onPress={() => onFilterPatch({ [chip.key]: '' })}
                  >
                    <Xmark className="size-3" />
                  </ButtonIcon>
                </Chip>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
