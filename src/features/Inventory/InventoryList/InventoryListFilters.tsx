'use client';

import { ArrowDownToLine, ArrowRotateRight, CirclePlus, Funnel, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Chip, Label, ListBox, Select } from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { OrganizationAssignDialog } from '@/features/Organizations/modals/OrganizationAssignDialog';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { inventoryFiltersReset } from '@/redux/inventory/inventorySlice';
import { exportInventoryItems, fetchInventoryList } from '@/redux/inventory/inventoryThunk';
import type { InventoryFilters } from '@/types/features/inventory';

import { InventoryPickerField } from '../components/InventoryPickerField';
import {
  INVENTORY_NO_CATEGORY,
  INVENTORY_OWNERSHIP_CHOICES,
  INVENTORY_OWNERSHIP_PICK_USER,
  INVENTORY_STATUS_CHOICES,
} from '../constants';
import { useInventoryAutoFilter } from '../hooks/useInventoryAutoFilter';
import { formatUserFull } from '../utils';

const EMPTY_FILTERS: InventoryFilters = {
  search: '',
  organizationId: '',
  categoryId: '',
  nomenclatureId: '',
  status: '',
  ownership: '',
  assignedToId: '',
  updId: '',
};

const ADVANCED_KEYS = [
  'organizationId',
  'categoryId',
  'ownership',
  'assignedToId',
  'updId',
] as const;

const STATUS_ALL_KEY = 'all';

const STATUS_TABS = [
  { value: STATUS_ALL_KEY, label: 'Все' },
  ...INVENTORY_STATUS_CHOICES.map((choice) => ({ value: choice.value, label: choice.label })),
] as const;

const FILTER_CLEAR_OPTION = { value: '', label: '— Все —' };

type FilterChip = {
  key: (typeof ADVANCED_KEYS)[number];
  label: string;
};

function FilterSelect({
  label,
  value,
  choices,
  onChange,
  onOpenChange,
}: {
  label: string;
  value: string;
  choices: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Select
      className="w-full"
      placeholder="Выберите элемент"
      value={value || null}
      onChange={(next: Key | null) => onChange(next ? String(next) : '')}
      onOpenChange={onOpenChange}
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

type InventoryListFiltersProps = {
  onCreate: () => void;
};

export function InventoryListFilters({ onCreate }: InventoryListFiltersProps) {
  const dispatch = useAppDispatch();
  const { loading, total, categories } = useAppSelector((state) => state.inventory);
  const { searchDraft, setSearchDraft, filters, applyFilterPatch, reloadFirstPage } =
    useInventoryAutoFilter();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isOrgPickerOpen, setOrgPickerOpen] = useState(false);
  const [organizationLabel, setOrganizationLabel] = useState<string | null>(null);
  const [isUserPickerOpen, setUserPickerOpen] = useState(false);
  const [assignedToLabel, setAssignedToLabel] = useState<string | null>(null);
  // Пока селект открыт — сбрасываем value с «user», иначе повторный клик
  // по уже выбранному пункту не вызывает onChange.
  const [ownershipSelectOpen, setOwnershipSelectOpen] = useState(false);

  const categoryChoices = useMemo(
    () => [
      { value: INVENTORY_NO_CATEGORY, label: 'Без категории' },
      ...categories.map((category) => ({ value: String(category.id), label: category.name })),
    ],
    [categories],
  );

  const ownershipSelectValue =
    filters.assignedToId && !ownershipSelectOpen
      ? INVENTORY_OWNERSHIP_PICK_USER
      : filters.ownership;

  const filterChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = [];

    if (filters.organizationId) {
      chips.push({ key: 'organizationId', label: organizationLabel ?? 'Организация' });
    }
    if (filters.categoryId) {
      const found = categoryChoices.find((choice) => choice.value === filters.categoryId);
      chips.push({ key: 'categoryId', label: found?.label ?? 'Категория' });
    }
    if (filters.assignedToId) {
      chips.push({ key: 'assignedToId', label: assignedToLabel ?? 'Владелец' });
    } else if (filters.ownership) {
      const found = INVENTORY_OWNERSHIP_CHOICES.find(
        (choice) => choice.value === filters.ownership,
      );
      chips.push({ key: 'ownership', label: found?.label ?? 'Владелец' });
    }
    // Ставится с карточки УПД, своего контрола в панели у него нет — но снимаемая
    // фишка обязательна, иначе список молча залипнет на позициях одного документа.
    if (filters.updId) {
      chips.push({ key: 'updId', label: 'Позиции одного документа' });
    }

    return chips;
  }, [assignedToLabel, categoryChoices, filters, organizationLabel]);

  const advancedCount = filterChips.length;
  const hasSearch = searchDraft.trim() !== '' || filters.search.trim() !== '';
  const canReset = advancedCount > 0 || hasSearch || Boolean(filters.status);
  const statusTabKey = filters.status || STATUS_ALL_KEY;

  const handleRefresh = useCallback(() => {
    void dispatch(fetchInventoryList());
  }, [dispatch]);

  const handleStatusChange = useCallback(
    (key: Key) => {
      const next = String(key) === STATUS_ALL_KEY ? '' : String(key);
      if (next !== filters.status) applyFilterPatch({ status: next });
    },
    [applyFilterPatch, filters.status],
  );

  const handleOwnershipChange = useCallback(
    (next: string) => {
      if (next === INVENTORY_OWNERSHIP_PICK_USER) {
        setUserPickerOpen(true);
        return;
      }
      setAssignedToLabel(null);
      applyFilterPatch({ ownership: next, assignedToId: '' });
    },
    [applyFilterPatch],
  );

  const handleResetAll = useCallback(() => {
    setSearchDraft('');
    setOrganizationLabel(null);
    setAssignedToLabel(null);
    dispatch(inventoryFiltersReset());
    reloadFirstPage(EMPTY_FILTERS);
  }, [dispatch, reloadFirstPage, setSearchDraft]);

  const handleExport = useCallback(async () => {
    setIsExporting(true);
    try {
      await dispatch(exportInventoryItems());
    } catch {
      // apiFetch уже показал тост с причиной отказа
    } finally {
      setIsExporting(false);
    }
  }, [dispatch]);

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="w-full min-w-0 sm:w-72">
          <DocumentsFlowTextFilter
            aria-label="Поиск по имуществу"
            placeholder="Наименование, инв. или серийный номер"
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
          label={canReset ? 'Сбросить все фильтры' : 'Обновить список'}
          size="md"
          variant="secondary"
          isPending={loading}
          onPress={canReset ? handleResetAll : handleRefresh}
        >
          <ArrowRotateRight className="size-4" />
        </ButtonIcon>

        <div className="ms-auto flex shrink-0 items-center gap-2">
          <ButtonIcon
            label="Выгрузить в Excel"
            size="md"
            variant="ghost"
            isDisabled={total === 0}
            isPending={isExporting}
            onPress={() => void handleExport()}
          >
            <ArrowDownToLine className="size-4" />
          </ButtonIcon>
          <ButtonIcon label="Добавить позицию" size="md" variant="secondary" onPress={onCreate}>
            <CirclePlus className="text-accent size-4" />
          </ButtonIcon>
        </div>
      </div>

      {filtersOpen || advancedCount > 0 ? (
        <div className="flex shrink-0 flex-col gap-3">
          {filtersOpen ? (
            <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 xl:grid-cols-3">
              <InventoryPickerField
                label="Организация"
                value={filters.organizationId ? organizationLabel : null}
                placeholder="Все организации"
                actionLabel="Выбрать"
                onOpen={() => setOrgPickerOpen(true)}
              />
              <FilterSelect
                label="Категория"
                value={filters.categoryId}
                choices={categoryChoices}
                onChange={(categoryId) => applyFilterPatch({ categoryId })}
              />
              <FilterSelect
                label="Владелец"
                value={ownershipSelectValue}
                choices={INVENTORY_OWNERSHIP_CHOICES}
                onChange={handleOwnershipChange}
                onOpenChange={setOwnershipSelectOpen}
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
                    onPress={() => {
                      if (chip.key === 'organizationId') setOrganizationLabel(null);
                      if (chip.key === 'assignedToId') setAssignedToLabel(null);
                      applyFilterPatch({ [chip.key]: '' });
                    }}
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
        aria-label="Фильтр по статусу имущества"
        className="w-full shrink-0"
        selectedKey={statusTabKey}
        size="sm"
        onSelectionChange={handleStatusChange}
      >
        {STATUS_TABS.map((tab) => (
          <Segment.Item key={tab.value} className="min-w-fit flex-1" id={tab.value}>
            {tab.label}
          </Segment.Item>
        ))}
      </Segment>

      <OrganizationAssignDialog
        title="Фильтр по организации"
        allowEmpty
        isOpen={isOrgPickerOpen}
        onAssign={(org) => {
          setOrganizationLabel(org?.path ?? null);
          applyFilterPatch({ organizationId: org ? String(org.id) : '' });
        }}
        onOpenChange={setOrgPickerOpen}
      />

      <UserAssignDialog
        title="Фильтр по владельцу"
        description="Показать позиции, закреплённые за выбранным сотрудником."
        isOpen={isUserPickerOpen}
        onAssign={async (user) => {
          setAssignedToLabel(formatUserFull(user));
          applyFilterPatch({ ownership: '', assignedToId: String(user.id) });
        }}
        onOpenChange={setUserPickerOpen}
      />
    </>
  );
}
