'use client';

import type { Selection } from '@heroui/react';
import { Button, Label, Popover, SearchField, Spinner } from '@heroui/react';
import { ListView } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAppSelector } from '@/redux/hooks';

import { searchOrgDepartments, searchOrgUsers } from './orgUserPickerApi';
import type { OrgUserPickerMode, OrgUserPickerOption, OrgUserPickerValue } from './types';

const SEARCH_DEBOUNCE_MS = 400;
/** Сотрудников много — ищем от двух символов. Подразделений мало — показываем сразу. */
const MIN_USER_QUERY_LENGTH = 2;

interface OrgUserPickerProps {
  value: OrgUserPickerValue | null;
  onChange: (value: OrgUserPickerValue | null) => void;
  mode?: OrgUserPickerMode;
  label?: string;
  placeholder?: string;
  isDisabled?: boolean;
  isRequired?: boolean;
  errorMessage?: string | null;
  /** Компактный вид для таблиц: без подписи сверху. */
  isCompact?: boolean;
}

const MODE_TEXTS: Record<OrgUserPickerMode, { label: string; placeholder: string; search: string; empty: string }> = {
  user: {
    label: 'Сотрудник',
    placeholder: 'Выберите сотрудника',
    search: 'Поиск по фамилии…',
    empty: 'Начните вводить фамилию',
  },
  'warehouse-responsible': {
    label: 'Ответственный (МОЛ)',
    placeholder: 'Выберите ответственного',
    search: 'Поиск по фамилии…',
    empty: 'Начните вводить фамилию',
  },
  department: {
    label: 'Подразделение',
    placeholder: 'Выберите подразделение',
    search: 'Поиск подразделения…',
    empty: 'Подразделения не найдены',
  },
};

export function OrgUserPicker({
  value,
  onChange,
  mode = 'user',
  label,
  placeholder,
  isDisabled = false,
  isRequired = false,
  errorMessage = null,
  isCompact = false,
}: OrgUserPickerProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const texts = MODE_TEXTS[mode];
  const isDepartmentMode = mode === 'department';

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<OrgUserPickerOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const shouldSearch = isDepartmentMode || query.trim().length >= MIN_USER_QUERY_LENGTH;

  useEffect(() => {
    if (!isOpen) return;

    if (!shouldSearch) {
      setOptions([]);
      setLoadError(null);
      return;
    }

    const timeoutId = window.setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setLoadError(null);

      const request = isDepartmentMode
        ? searchOrgDepartments(query, accessToken, controller.signal)
        : searchOrgUsers(query, accessToken, controller.signal);

      request
        .then((result) => {
          if (controller.signal.aborted) return;
          setOptions(result);
        })
        .catch((e: unknown) => {
          if (e instanceof DOMException && e.name === 'AbortError') return;
          setOptions([]);
          setLoadError(e instanceof Error ? e.message : 'Не удалось загрузить список');
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [accessToken, isDepartmentMode, isOpen, query, shouldSearch]);

  // Гасим висящий запрос при размонтировании: ответ уже некуда класть.
  useEffect(() => () => abortRef.current?.abort(), []);

  const selectedKeys = useMemo<Selection>(
    () => (value === null ? new Set<string>() : new Set([String(value.id)])),
    [value],
  );

  const handleSelectionChange = useCallback(
    (keys: Selection) => {
      if (keys === 'all') return;

      const first = [...(keys as Set<string>)][0];
      if (first === undefined) {
        onChange(null);
        return;
      }

      const picked = options.find((option) => String(option.id) === first);
      if (picked) {
        onChange({ id: picked.id, name: picked.name });
        setIsOpen(false);
      }
    },
    [onChange, options],
  );

  const handleClear = useCallback(() => {
    onChange(null);
    setQuery('');
    setOptions([]);
  }, [onChange]);

  const emptyMessage = (() => {
    if (loadError) return loadError;
    if (!shouldSearch) return texts.empty;
    return isDepartmentMode ? 'Подразделения не найдены' : 'Сотрудники не найдены';
  })();

  return (
    <div className="flex w-full flex-col gap-1.5">
      {!isCompact ? (
        <Label>
          {label ?? texts.label}
          {isRequired ? <span className="text-danger ml-0.5">*</span> : null}
        </Label>
      ) : null}

      <div className="flex items-center gap-1">
        <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
          <Popover.Trigger>
            <Button
              className="min-w-0 flex-1 justify-start"
              isDisabled={isDisabled}
              size={isCompact ? 'sm' : 'md'}
              variant="secondary"
            >
              <span className={`truncate ${value === null ? 'text-muted' : ''}`}>
                {value?.name ?? placeholder ?? texts.placeholder}
              </span>
            </Button>
          </Popover.Trigger>

          <Popover.Content className="!z-40 min-w-[320px] rounded-xl" placement="bottom start">
            <Popover.Dialog className="p-3">
              <div className="flex min-h-0 flex-col gap-2">
                <SearchField
                  aria-label={texts.search}
                  value={query}
                  variant="secondary"
                  onChange={setQuery}
                >
                  <SearchField.Group className="w-full">
                    <SearchField.SearchIcon />
                    <SearchField.Input placeholder={texts.search} />
                    <SearchField.ClearButton />
                  </SearchField.Group>
                </SearchField>

                <div className="border-border bg-default max-h-[260px] min-h-[140px] overflow-y-auto rounded-xl border p-1">
                  {loading ? (
                    <div className="flex justify-center py-8">
                      <Spinner color="accent" size="lg" />
                    </div>
                  ) : options.length === 0 ? (
                    <p
                      className={`px-2 py-4 text-sm ${loadError ? 'text-danger' : 'text-muted'}`}
                      role={loadError ? 'alert' : undefined}
                    >
                      {emptyMessage}
                    </p>
                  ) : (
                    <ListView
                      aria-label={texts.label}
                      items={options}
                      selectedKeys={selectedKeys}
                      selectionMode="single"
                      variant="secondary"
                      onSelectionChange={handleSelectionChange}
                    >
                      {(option: OrgUserPickerOption) => (
                        <ListView.Item id={String(option.id)} textValue={option.name}>
                          <ListView.ItemContent>
                            <div className="flex min-w-0 flex-col">
                              <ListView.Title>{option.name}</ListView.Title>
                              {option.hint ? (
                                <ListView.Description>{option.hint}</ListView.Description>
                              ) : null}
                            </div>
                          </ListView.ItemContent>
                        </ListView.Item>
                      )}
                    </ListView>
                  )}
                </div>
              </div>
            </Popover.Dialog>
          </Popover.Content>
        </Popover>

        {value !== null && !isDisabled ? (
          <Button
            aria-label="Очистить выбор"
            size={isCompact ? 'sm' : 'md'}
            variant="ghost"
            onPress={handleClear}
          >
            ✕
          </Button>
        ) : null}
      </div>

      {errorMessage ? (
        <p className="text-danger text-xs" role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
