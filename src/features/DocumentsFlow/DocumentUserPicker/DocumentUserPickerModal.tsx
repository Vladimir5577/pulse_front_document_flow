'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Checkbox, Label, Modal, SearchField, Spinner } from '@heroui/react';
import { useMemo, useState } from 'react';

import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

import { DocumentOrganizationTree } from './DocumentOrganizationTree';
import type { OrgTreeItem } from './organizationTree';
import { useDocumentUserPicker } from './useDocumentUserPicker';

type DocumentUserPickerModalProps = {
  title: string;
  isOpen: boolean;
  /** Применённый состав; черновик внутри модалки живёт отдельно до «Готово». */
  users: DocumentUserBriefDto[];
  onApply: (users: DocumentUserBriefDto[]) => void;
  onOpenChange: (open: boolean) => void;
  orgTreeItems: OrgTreeItem[];
  defaultOrgId: number | null;
  loadingOrgTree?: boolean;
  orgTreeError?: string | null;
};

/** «Чешев Владимир Александрович» → «Чешев В. А.» */
export function shortUserName(fullName: string): string {
  const [last, ...rest] = fullName.trim().split(/\s+/);
  if (!last) return fullName;
  const initials = rest.map((part) => `${part[0]}.`).join(' ');
  return initials ? `${last} ${initials}` : last;
}

export function DocumentUserPickerModal({
  title,
  isOpen,
  users,
  onApply,
  onOpenChange,
  orgTreeItems,
  defaultOrgId,
  loadingOrgTree = false,
  orgTreeError = null,
}: DocumentUserPickerModalProps) {
  const [draft, setDraft] = useState<DocumentUserBriefDto[]>([]);

  // Сброс черновика при каждом открытии (паттерн prevState вместо эффекта).
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) setDraft(users);
  }

  const picker = useDocumentUserPicker({
    users: draft,
    onChange: setDraft,
    defaultOrgId,
    isActive: isOpen,
    orgTreeItems,
  });

  const draftIds = useMemo(() => new Set(draft.map((user) => user.id)), [draft]);

  const allDisplayedSelected =
    picker.displayedUsers.length > 0 &&
    picker.displayedUsers.every((user) => draftIds.has(user.id));

  const handleToggleAll = () => {
    picker.handleEmployeeSelectionChange(
      allDisplayedSelected
        ? new Set<string>()
        : new Set(picker.displayedUsers.map((user) => String(user.id))),
    );
  };

  const toggleUser = (user: DocumentUserBriefDto) => {
    if (draftIds.has(user.id)) {
      picker.removeUser(user.id);
    } else {
      setDraft([...draft, user]);
    }
  };

  const handleApply = () => {
    onApply(draft);
    onOpenChange(false);
  };

  const listLoading = picker.loadingUsers || picker.loadingSearch;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[88dvh] w-[96vw] max-w-3xl flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:w-screen max-sm:rounded-none">
          <Modal.CloseTrigger />
          <Modal.Header className="shrink-0">
            <Modal.Heading className="pe-8 text-base">{title}</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            <SearchField
              aria-label="Поиск сотрудника по фамилии"
              className="shrink-0"
              value={picker.userSearchDraft}
              onChange={picker.setUserSearchDraft}
            >
              <SearchField.Group className="w-full">
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="Поиск по фамилии — по всем сотрудникам (от 2 символов)" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,2fr)_minmax(0,3fr)] gap-3 overflow-hidden sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:grid-rows-1">
              <div className="flex min-h-0 flex-col overflow-hidden">
                <DocumentOrganizationTree
                  items={orgTreeItems}
                  listClassName="min-h-0 flex-1"
                  loadError={orgTreeError}
                  loading={loadingOrgTree}
                  selectedOrgKey={picker.selectedOrgKey}
                  onSelectedOrgKeyChange={picker.setSelectedOrgKey}
                />
              </div>

              <div className="flex min-h-0 flex-col gap-2 overflow-hidden">
                <div className="flex shrink-0 items-center justify-between gap-2">
                  <Label>
                    {picker.isSearchMode ? 'Поиск по всем сотрудникам' : 'Работники подразделения'}
                  </Label>
                  {picker.displayedUsers.length > 0 ? (
                    <Checkbox
                      aria-label="Выбрать всех из списка"
                      isSelected={allDisplayedSelected}
                      onChange={handleToggleAll}
                    >
                      <Checkbox.Control>
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                      <span className="text-accent text-xs">Выбрать всех</span>
                    </Checkbox>
                  ) : null}
                </div>

                <div className="border-border min-h-0 flex-1 overflow-y-auto rounded-xl border p-1">
                  {listLoading ? (
                    <div className="flex justify-center py-8">
                      <Spinner size="lg" color="accent" />
                    </div>
                  ) : picker.displayedUsers.length === 0 ? (
                    <p className="text-muted px-2 py-4 text-sm">
                      {picker.isSearchMode
                        ? 'Пользователи не найдены'
                        : picker.activeOrgId === null
                          ? 'Выберите подразделение в дереве или введите поиск'
                          : 'В подразделении нет пользователей — попробуйте поиск'}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-0.5">
                      {picker.displayedUsers.map((user) => (
                        <li key={user.id}>
                          <Checkbox
                            className="hover:bg-default/20 flex w-full cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5"
                            isSelected={draftIds.has(user.id)}
                            onChange={() => toggleUser(user)}
                          >
                            <Checkbox.Control className="mt-0.5">
                              <Checkbox.Indicator />
                            </Checkbox.Control>
                            <span className="flex min-w-0 flex-col">
                              <span className="text-foreground text-sm">
                                {user.fullName || `Пользователь #${user.id}`}
                              </span>
                              {user.profession ? (
                                <span className="text-muted text-xs">{user.profession}</span>
                              ) : null}
                            </span>
                          </Checkbox>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </Modal.Body>

          <Modal.Footer className="flex shrink-0 flex-col items-stretch gap-3">
            <div className="flex max-h-24 flex-wrap items-center gap-1.5 overflow-y-auto">
              <span className="text-muted shrink-0 text-xs">Выбрано {draft.length}:</span>
              {draft.length === 0 ? (
                <span className="text-muted text-xs">пока никого</span>
              ) : (
                draft.map((user) => (
                  <span
                    key={user.id}
                    className="bg-accent/15 text-accent inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs"
                    title={user.fullName}
                  >
                    {shortUserName(user.fullName)}
                    <button
                      aria-label={`Убрать ${user.fullName}`}
                      className="hover:text-danger cursor-pointer"
                      type="button"
                      onClick={() => picker.removeUser(user.id)}
                    >
                      <Xmark className="size-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="tertiary" onPress={() => onOpenChange(false)}>
                Отмена
              </Button>
              <Button variant="primary" onPress={handleApply}>
                Готово
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
