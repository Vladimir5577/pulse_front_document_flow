'use client';

import { Magnifier, Xmark } from '@gravity-ui/icons';
import { Button, Input, Spinner, TextField } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';

import { inventoryUrl } from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import { useAppSelector } from '@/redux/hooks';
import type { InventoryNomenclature, InventoryPagination } from '@/types/features/inventory';

const SEARCH_DEBOUNCE_MS = 400;
const MIN_SEARCH_LENGTH = 2;
const PAGE_SIZE = 20;

interface NomenclatureListResponse {
  nomenclature?: InventoryNomenclature[];
  pagination?: InventoryPagination;
}

type NomenclaturePickerProps = {
  selected: InventoryNomenclature | null;
  /** Расход — только расходники (`is_consumable: true`). */
  consumableOnly?: boolean;
  disabled?: boolean;
  onSelect: (nomenclature: InventoryNomenclature | null) => void;
};

/**
 * Автокомплит номенклатуры через `GET /nomenclature?search=`.
 * Локальный поиск без редакса — выбор живёт только в строке документа.
 */
export function NomenclaturePicker({
  selected,
  consumableOnly = false,
  disabled = false,
  onSelect,
}: NomenclaturePickerProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<InventoryNomenclature[]>([]);
  const [loading, setLoading] = useState(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed.length < MIN_SEARCH_LENGTH) {
      setResults([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const requestId = (requestIdRef.current += 1);
    const timeoutId = window.setTimeout(() => {
      const query = new URLSearchParams({
        page: '1',
        page_size: String(PAGE_SIZE),
        search: trimmed,
      });

      apiFetch<NomenclatureListResponse>(inventoryUrl('/nomenclature', query), {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      })
        .then((response) => {
          if (requestIdRef.current !== requestId) return;
          const items = Array.isArray(response.nomenclature) ? response.nomenclature : [];
          setResults(consumableOnly ? items.filter((item) => item.is_consumable) : items);
          setLoading(false);
        })
        .catch(() => {
          if (requestIdRef.current !== requestId) return;
          // Ошибка уже показана toast-ом в apiFetch.
          setResults([]);
          setLoading(false);
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [accessToken, consumableOnly, search]);

  if (selected) {
    return (
      <div className="border-border flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
        <div className="min-w-0">
          <p className="text-foreground truncate text-sm">{selected.name}</p>
          <p className="text-muted text-xs">
            {selected.unit.label}
            {selected.is_consumable ? ' · расходник' : ''}
          </p>
        </div>
        <Button
          isIconOnly
          aria-label="Очистить номенклатуру"
          isDisabled={disabled}
          size="sm"
          variant="ghost"
          onPress={() => onSelect(null)}
        >
          <Xmark className="size-3" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <TextField className="w-full" name="nomenclature-search">
        <Input
          aria-label="Поиск номенклатуры"
          disabled={disabled}
          placeholder="Номенклатура: введите минимум 2 символа…"
          value={search}
          variant="secondary"
          onChange={(event) => setSearch(event.target.value)}
        />
      </TextField>

      {loading ? (
        <div className="flex items-center gap-2 py-1">
          <Spinner size="sm" color="accent" />
          <span className="text-muted text-xs">Ищем номенклатуру…</span>
        </div>
      ) : null}

      {!loading && search.trim().length >= MIN_SEARCH_LENGTH && results.length === 0 ? (
        <p className="text-muted text-xs">
          {consumableOnly
            ? 'Расходников по запросу не найдено. Для расхода подходит только номенклатура с признаком «расходник».'
            : 'Ничего не найдено. Уточните запрос.'}
        </p>
      ) : null}

      {results.length > 0 ? (
        <ul className="border-border divide-border max-h-56 divide-y overflow-y-auto rounded-xl border">
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="hover:bg-default/20 focus-visible:outline-accent flex w-full items-center justify-between gap-2 px-3 py-2 text-left outline-none focus-visible:outline-2"
                onClick={() => {
                  onSelect(item);
                  setSearch('');
                  setResults([]);
                }}
              >
                <span className="min-w-0">
                  <span className="text-foreground block truncate text-sm">{item.name}</span>
                  <span className="text-muted block text-xs">
                    {item.category?.name ?? 'Без категории'} · {item.unit.label}
                    {item.is_consumable ? ' · расходник' : ''}
                  </span>
                </span>
                <Magnifier className="text-muted size-4 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
