'use client';

import type { Key } from '@heroui/react';
import {
  Button,
  Checkbox,
  Label,
  ListBox,
  Modal,
  SearchField,
  Select,
  Spinner,
} from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { apiFetch } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchDocumentsFlowContext,
  fetchOrganizationUsersForDocument,
  searchDocumentUsers,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';
import type { OrganizationListItem, OrganizationsListResponse } from '@/types/features/organizations';

const SEARCH_DEBOUNCE_MS = 400;
const ORGANIZATIONS_PAGE_SIZE = 100;

type DocumentOrganizationUserModalProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  initialUsers: DocumentUserBriefDto[];
  onConfirm: (users: DocumentUserBriefDto[]) => void;
};

export function DocumentOrganizationUserModal({
  isOpen,
  onOpenChange,
  title,
  initialUsers,
  onConfirm,
}: DocumentOrganizationUserModalProps) {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const isAdminFromRoles = useAppSelector(
    (state) => state.auth.user?.roles.includes('ROLE_ADMIN') ?? false,
  );

  const [selectedMap, setSelectedMap] = useState<Record<number, DocumentUserBriefDto>>({});
  const [orgUsers, setOrgUsers] = useState<DocumentUserBriefDto[]>([]);
  const [searchUsers, setSearchUsers] = useState<DocumentUserBriefDto[]>([]);
  const [searchDraft, setSearchDraft] = useState('');
  const [organizations, setOrganizations] = useState<OrganizationListItem[]>([]);
  const [defaultOrgId, setDefaultOrgId] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedOrgId, setSelectedOrgId] = useState<Key | null>(null);
  const [loadingOrgs, setLoadingOrgs] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const map: Record<number, DocumentUserBriefDto> = {};
    for (const user of initialUsers) {
      map[user.id] = user;
    }
    setSelectedMap(map);
    setSearchDraft('');
    setSearchUsers([]);
    setOrgUsers([]);
    setContextError(null);
    setSelectedOrgId(null);
  }, [isOpen, initialUsers]);

  const loadOrganizations = useCallback(async () => {
    const data = await apiFetch<OrganizationsListResponse>(
      `/spa/api/organizations?page=1&page_size=${ORGANIZATIONS_PAGE_SIZE}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    setOrganizations(data.organizations);
    setSelectedOrgId((prev) => {
      if (prev !== null) return prev;
      return data.organizations.length > 0 ? String(data.organizations[0].id) : null;
    });
  }, [accessToken]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    const loadContext = async () => {
      setLoadingOrgs(true);
      setContextError(null);

      try {
        const context = await dispatch(fetchDocumentsFlowContext());
        if (cancelled) return;

        const admin = context.isAdmin;
        setIsAdmin(admin);
        const orgId = context.organization?.id ?? null;
        setDefaultOrgId(orgId);

        if (!admin && orgId !== null) {
          setSelectedOrgId(String(orgId));
        }

        if (admin) {
          await loadOrganizations();
        }
      } catch (e: unknown) {
        if (cancelled) return;

        if (isAdminFromRoles) {
          setIsAdmin(true);
          try {
            await loadOrganizations();
          } catch (orgError: unknown) {
            const message =
              orgError instanceof Error ? orgError.message : 'Не удалось загрузить организации';
            setContextError(message);
          }
        } else {
          const message = e instanceof Error ? e.message : 'Не удалось загрузить контекст';
          setContextError(message);
        }
      } finally {
        if (!cancelled) {
          setLoadingOrgs(false);
        }
      }
    };

    void loadContext();

    return () => {
      cancelled = true;
    };
  }, [accessToken, dispatch, isAdminFromRoles, isOpen, loadOrganizations]);

  const activeOrgId = useMemo(() => {
    if (selectedOrgId === null) return defaultOrgId;
    const parsed = Number(selectedOrgId);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultOrgId;
  }, [defaultOrgId, selectedOrgId]);

  useEffect(() => {
    if (!isOpen || activeOrgId === null) {
      setOrgUsers([]);
      return;
    }

    let cancelled = false;
    setLoadingUsers(true);

    void dispatch(fetchOrganizationUsersForDocument(activeOrgId))
      .then((data) => {
        if (!cancelled) {
          setOrgUsers(data.users);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOrgUsers([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingUsers(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeOrgId, dispatch, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const trimmed = searchDraft.trim();
    if (trimmed.length < 2) {
      setSearchUsers([]);
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setLoadingSearch(true);
      void dispatch(searchDocumentUsers(trimmed))
        .then((data) => setSearchUsers(data.users))
        .finally(() => setLoadingSearch(false));
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, isOpen, searchDraft]);

  const displayedUsers = searchDraft.trim().length >= 2 ? searchUsers : orgUsers;
  const selectedList = Object.values(selectedMap);

  const toggleUser = useCallback((user: DocumentUserBriefDto, checked: boolean) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (checked) {
        next[user.id] = user;
      } else {
        delete next[user.id];
      }
      return next;
    });
  }, []);

  const handleConfirm = () => {
    onConfirm(selectedList);
    onOpenChange(false);
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-3xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{title}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <p className="text-muted text-sm">
              Выберите организацию и отметьте пользователей. Поиск по фамилии работает по всем
              пользователям (от 2 символов).
            </p>

            {contextError ? (
              <p className="text-danger text-sm" role="alert">
                {contextError}
              </p>
            ) : null}

            <SearchField aria-label="Поиск пользователя" value={searchDraft} onChange={setSearchDraft}>
              <SearchField.Group className="w-full">
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="Поиск по фамилии…" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            {isAdmin ? (
              <Select
                aria-label="Организация"
                className="w-full"
                isDisabled={loadingOrgs}
                placeholder="Организация"
                value={selectedOrgId}
                onChange={setSelectedOrgId}
              >
                <Label className="sr-only">Организация</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {organizations.map((org) => (
                      <ListBox.Item key={org.id} id={String(org.id)} textValue={org.name}>
                        {org.name}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            ) : defaultOrgId !== null ? (
              <p className="text-muted text-sm">
                Подразделение: пользователи вашей организации (ID {defaultOrgId})
              </p>
            ) : !loadingOrgs ? (
              <p className="text-muted text-sm">
                Организация не определена. Используйте поиск по фамилии (от 2 символов).
              </p>
            ) : null}

            <div className="border-border max-h-[220px] overflow-y-auto rounded-xl border p-2">
              {loadingUsers || loadingSearch ? (
                <div className="flex justify-center py-8">
                  <Spinner size="lg" color="accent" />
                </div>
              ) : displayedUsers.length === 0 ? (
                <p className="text-muted px-2 py-4 text-sm">
                  {searchDraft.trim().length >= 2
                    ? 'Пользователи не найдены'
                    : activeOrgId === null
                      ? 'Выберите организацию или введите поиск'
                      : 'В организации нет пользователей — попробуйте поиск'}
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {displayedUsers.map((user) => (
                    <li key={user.id}>
                      <Checkbox
                        isSelected={Boolean(selectedMap[user.id])}
                        onChange={(checked: boolean) => toggleUser(user, checked)}
                      >
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                        <Checkbox.Content>
                          <Label className="font-normal">
                            {user.fullName || `Пользователь #${user.id}`}
                            {user.profession ? (
                              <span className="text-muted"> · {user.profession}</span>
                            ) : null}
                          </Label>
                        </Checkbox.Content>
                      </Checkbox>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label>Выбранные пользователи ({selectedList.length})</Label>
              <div className="border-border flex min-h-[64px] flex-wrap gap-2 rounded-xl border p-2">
                {selectedList.length === 0 ? (
                  <p className="text-muted text-sm">Пока никого не выбрано</p>
                ) : (
                  selectedList.map((user) => (
                    <span
                      key={user.id}
                      className="bg-default text-foreground rounded-md px-2 py-1 text-xs"
                    >
                      {user.fullName || `#${user.id}`}
                    </span>
                  ))
                )}
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline" onPress={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button variant="primary" onPress={handleConfirm}>
              Добавить выбранных
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
