'use client';

import { ArrowRotateRight, Funnel, Plus, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, Select } from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { apiFetch } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  tkoVehicleFiltersChanged,
  tkoVehicleFiltersReset,
} from '@/redux/tkoVehicles/tkoVehiclesSlice';
import { fetchTkoVehicleList } from '@/redux/tkoVehicles/tkoVehiclesThunk';
import type { OrganizationListItem, OrganizationsListResponse } from '@/types/features/organizations';
import type { TkoVehicleFilters } from '@/types/features/tkoVehicles';

import { TKO_VEHICLE_STATUS_CHOICES } from '../constants';
import { useTkoVehiclesPageUrl } from '../hooks/useTkoVehiclesPageUrl';

const EMPTY_FILTERS: TkoVehicleFilters = {
  organizationId: '',
  status: '',
};

const STATUS_ALL_KEY = 'all';
const FILTER_CLEAR_OPTION = { value: '', label: '— Все —' };
const ORGANIZATIONS_PAGE_SIZE = 100;

const STATUS_TABS = [
  { value: STATUS_ALL_KEY, label: 'Все' },
  ...TKO_VEHICLE_STATUS_CHOICES.map((choice) => ({
    value: choice.value,
    label: choice.label,
  })),
] as const;

type VehiclesListFiltersProps = {
  onCreate: () => void;
};

export function VehiclesListFilters({ onCreate }: VehiclesListFiltersProps) {
  const dispatch = useAppDispatch();
  const loading = useAppSelector((state) => state.tkoVehicles.loading);
  const filters = useAppSelector((state) => state.tkoVehicles.filters);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const { pageFromUrl, setPageInUrl } = useTkoVehiclesPageUrl();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [organizations, setOrganizations] = useState<OrganizationListItem[]>([]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await apiFetch<OrganizationsListResponse>(
          `/spa/api/organizations?page=1&page_size=${ORGANIZATIONS_PAGE_SIZE}`,
          {
            method: 'GET',
            credentials: 'include',
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );
        if (!cancelled) setOrganizations(data.organizations);
      } catch {
        if (!cancelled) setOrganizations([]);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const orgNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const org of organizations) {
      map.set(String(org.id), org.name);
    }
    return map;
  }, [organizations]);

  const organizationChipLabel = filters.organizationId
    ? orgNameById.get(filters.organizationId) ?? `Филиал #${filters.organizationId}`
    : null;

  const canReset = Boolean(filters.organizationId || filters.status);
  const statusTabKey = filters.status || STATUS_ALL_KEY;

  const reloadFirstPage = useCallback(
    (filtersOverride?: Partial<TkoVehicleFilters>) => {
      if (pageFromUrl <= 1) {
        void dispatch(fetchTkoVehicleList({ page: 1, filters: filtersOverride }));
        return;
      }
      setPageInUrl(1);
    },
    [dispatch, pageFromUrl, setPageInUrl],
  );

  const applyFilterPatch = useCallback(
    (patch: Partial<TkoVehicleFilters>) => {
      dispatch(tkoVehicleFiltersChanged(patch));
      reloadFirstPage(patch);
    },
    [dispatch, reloadFirstPage],
  );

  const handleRefresh = useCallback(() => {
    void dispatch(fetchTkoVehicleList());
  }, [dispatch]);

  const handleStatusChange = useCallback(
    (key: Key) => {
      const next = String(key) === STATUS_ALL_KEY ? '' : String(key);
      if (next !== filters.status) applyFilterPatch({ status: next });
    },
    [applyFilterPatch, filters.status],
  );

  const handleResetAll = useCallback(() => {
    dispatch(tkoVehicleFiltersReset());
    reloadFirstPage(EMPTY_FILTERS);
  }, [dispatch, reloadFirstPage]);

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="relative shrink-0">
          <ButtonIcon
            label="Фильтры"
            size="md"
            variant={filtersOpen ? 'secondary' : 'ghost'}
            onPress={() => setFiltersOpen((open) => !open)}
          >
            <Funnel className="text-accent size-4" />
          </ButtonIcon>
          {filters.organizationId ? (
            <span className="bg-accent text-accent-foreground pointer-events-none absolute -top-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold">
              1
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
        <Button
          className="ms-auto"
          size="md"
          variant="primary"
          onPress={onCreate}
        >
          <Plus className="size-4" />
          Добавить ТС
        </Button>
      </div>

      {filtersOpen || filters.organizationId ? (
        <div className="flex shrink-0 flex-col gap-3">
          {filtersOpen ? (
            <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2">
              <Select
                className="w-full"
                placeholder="Выберите филиал"
                value={filters.organizationId || null}
                onChange={(next: Key | null) =>
                  applyFilterPatch({ organizationId: next ? String(next) : '' })
                }
                aria-label="Филиал"
              >
                <Label>Филиал</Label>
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
                    {organizations.map((org) => (
                      <ListBox.Item
                        key={org.id}
                        id={String(org.id)}
                        textValue={org.name}
                      >
                        {org.name}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            </div>
          ) : null}

          {organizationChipLabel ? (
            <div className="flex flex-wrap items-center gap-2">
              <Chip
                color="accent"
                size="sm"
                variant="soft"
                className="max-w-full pe-1"
              >
                <Chip.Label className="truncate">{organizationChipLabel}</Chip.Label>
                <ButtonIcon
                  label={`Убрать фильтр: ${organizationChipLabel}`}
                  className="text-inherit max-h-4 max-w-4 min-h-4 min-w-4 shrink-0 hover:bg-transparent"
                  size="sm"
                  variant="ghost"
                  onPress={() => applyFilterPatch({ organizationId: '' })}
                >
                  <Xmark className="size-3" />
                </ButtonIcon>
              </Chip>
            </div>
          ) : null}
        </div>
      ) : null}

      <Segment
        aria-label="Фильтр по статусу ТС"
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
