'use client';

import type { Selection } from '@heroui/react';
import { Label, SearchField, Spinner } from '@heroui/react';
import { ListView } from '@heroui-pro/react';

import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

type DocumentOrganizationEmployeesProps = {
  users: DocumentUserBriefDto[];
  selectedKeys: Selection;
  disabledKeys?: Set<string>;
  loading?: boolean;
  isSearchMode?: boolean;
  activeOrgId: number | null;
  userSearch: string;
  onUserSearchChange: (value: string) => void;
  onSelectionChange: (keys: Selection) => void;
};

function formatUserLabel(user: DocumentUserBriefDto): string {
  const name = user.fullName || `Пользователь #${user.id}`;
  return user.profession ? `${name} — ${user.profession}` : name;
}

export function DocumentOrganizationEmployees({
  users,
  selectedKeys,
  disabledKeys,
  loading = false,
  isSearchMode = false,
  activeOrgId,
  userSearch,
  onUserSearchChange,
  onSelectionChange,
}: DocumentOrganizationEmployeesProps) {
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <Label>Работники подразделения</Label>
      <SearchField
        aria-label="Поиск пользователя"
        value={userSearch}
        variant="secondary"
        onChange={onUserSearchChange}
      >
        <SearchField.Group className="w-full">
          <SearchField.SearchIcon />
          <SearchField.Input placeholder="Поиск по фамилии…" />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      <div className="border-border bg-default flex max-h-[220px] min-h-[160px] flex-col overflow-y-auto rounded-xl border p-1">
        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner size="lg" color="accent" />
          </div>
        ) : users.length === 0 ? (
          <p className="text-muted px-2 py-4 text-sm">
            {isSearchMode
              ? 'Пользователи не найдены'
              : activeOrgId === null
                ? 'Выберите подразделение в дереве или введите поиск'
                : 'В подразделении нет пользователей — попробуйте поиск'}
          </p>
        ) : (
          <ListView
            aria-label="Работники подразделения"
            disabledKeys={disabledKeys}
            items={users}
            selectedKeys={selectedKeys}
            selectionMode="multiple"
            variant="secondary"
            onSelectionChange={onSelectionChange}
          >
            {(user) => (
              <ListView.Item id={String(user.id)} textValue={formatUserLabel(user)}>
                <ListView.ItemContent>
                  <div className="flex min-w-0 flex-col">
                    <ListView.Title>{user.fullName || `Пользователь #${user.id}`}</ListView.Title>
                    {user.profession ? (
                      <ListView.Description>{user.profession}</ListView.Description>
                    ) : null}
                  </div>
                </ListView.ItemContent>
              </ListView.Item>
            )}
          </ListView>
        )}
      </div>
    </div>
  );
}
