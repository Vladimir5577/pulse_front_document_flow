'use client';

import type { Key, Selection } from '@heroui/react';
import { Label, SearchField } from '@heroui/react';
import { Folder, Globe, Persons } from '@gravity-ui/icons';
import { FileTree, useFileTree } from '@heroui-pro/react';
import { Collection } from 'react-aria-components/Collection';
import { useEffect, useMemo, useState } from 'react';

import { collectExpandableOrgKeys, type OrgTreeItem } from './organizationTree';

type DocumentOrganizationTreeProps = {
  items: OrgTreeItem[];
  selectedOrgKey: Key | null;
  onSelectedOrgKeyChange: (key: Key | null) => void;
  loading?: boolean;
  loadError?: string | null;
  /** Классы контейнера списка; по умолчанию — компактное окно с внутренним скроллом. */
  listClassName?: string;
};

function orgIcon(node: OrgTreeItem) {
  if (node.type === 'department') {
    return <Persons className="size-4 shrink-0" />;
  }
  if (node.type === 'filial') {
    return <Folder className="size-4 shrink-0" />;
  }
  return <Globe className="size-4 shrink-0" />;
}

export function DocumentOrganizationTree({
  items,
  selectedOrgKey,
  onSelectedOrgKeyChange,
  loading = false,
  loadError = null,
  listClassName = 'max-h-[220px] min-h-[160px]',
}: DocumentOrganizationTreeProps) {
  const [orgSearch, setOrgSearch] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Selection>(() => new Set());
  const { filterTree } = useFileTree({ items });

  const filteredItems = useMemo(() => {
    const query = orgSearch.trim().toLowerCase();
    if (!query) return items;

    return filterTree((node) => node.name.toLowerCase().includes(query));
  }, [filterTree, items, orgSearch]);

  const isFiltered = orgSearch.trim().length > 0;

  useEffect(() => {
    const nextKeys = isFiltered
      ? new Set(collectExpandableOrgKeys(filteredItems))
      : new Set<string>();

    setExpandedKeys((prev) => {
      if (prev === 'all') return prev;
      if (prev.size !== nextKeys.size) return nextKeys;
      for (const key of nextKeys) {
        if (!prev.has(key)) return nextKeys;
      }
      return prev;
    });
  }, [filteredItems, isFiltered]);

  const emptyMessage = (() => {
    if (loadError) return loadError;
    if (isFiltered) return 'Ничего не найдено по фильтру';
    return 'Нет доступных подразделений';
  })();

  const selectedKeys = useMemo<Selection>(
    () => (selectedOrgKey === null ? new Set<string>() : new Set([String(selectedOrgKey)])),
    [selectedOrgKey],
  );

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <Label>Организации</Label>
      <SearchField aria-label="Поиск организации" value={orgSearch} onChange={setOrgSearch}>
        <SearchField.Group className="w-full">
          <SearchField.SearchIcon />
          <SearchField.Input placeholder="Фильтр подразделений…" />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>

      <div className={`border-border overflow-y-auto rounded-xl border p-1 ${listClassName}`}>
        {loading ? (
          <p className="text-muted px-2 py-4 text-sm">Загрузка организаций…</p>
        ) : filteredItems.length === 0 ? (
          <p className={`px-2 py-4 text-sm ${loadError ? 'text-danger' : 'text-muted'}`} role={loadError ? 'alert' : undefined}>
            {emptyMessage}
          </p>
        ) : (
          <FileTree
            aria-label="Организации"
            className="w-full"
            expandedKeys={expandedKeys}
            items={filteredItems}
            selectedKeys={selectedKeys}
            selectionMode="single"
            showGuideLines="hover"
            size="sm"
            onExpandedChange={setExpandedKeys}
            onSelectionChange={(keys) => {
              if (keys === 'all' || (keys as Set<string>).size === 0) {
                onSelectedOrgKeyChange(null);
                return;
              }
              const first = [...(keys as Set<string>)][0];
              onSelectedOrgKeyChange(first ?? null);
            }}
          >
            {function renderItem(node: OrgTreeItem) {
              return (
                <FileTree.Item
                  icon={orgIcon(node)}
                  id={node.id}
                  textValue={node.name}
                  title={node.name}
                >
                  {node.children ? (
                    <Collection items={node.children}>{renderItem}</Collection>
                  ) : null}
                </FileTree.Item>
              );
            }}
          </FileTree>
        )}
      </div>
    </div>
  );
}
