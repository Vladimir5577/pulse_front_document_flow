'use client';

import { Magnifier, Persons } from '@gravity-ui/icons';
import { Button, Card, Chip, Input, Label, Spinner, Table, TextField } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type { WeighingUser, WeighingWeightRoom } from '@/types/features/weighing';

import { WeightingPage } from '../WeightingPage';
import { WeightingSubNav } from '../WeightingSubNav';
import { WEIGHING_SETTINGS_TABS } from '../constants';
import { fetchWeighingPermissions } from '../permissionsApi';
import { fetchRBAC } from '../Permissions/api';
import { fetchUsers, fetchWeightRooms, setUserWeightRoom, updateUser } from './api';

const PAGE_SIZE = 25;

export default function Users() {
  const [users, setUsers] = useState<WeighingUser[]>([]);
  const [rooms, setRooms] = useState<WeighingWeightRoom[]>([]);
  const [groups, setGroups] = useState<Array<{ id: number; name: string }>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [groupFilter, setGroupFilter] = useState('0');
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [canEdit, setCanEdit] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetchUsers({ search, groupId: groupFilter, page, pageSize: PAGE_SIZE }),
      fetchWeightRooms(),
    ])
      .then(([response, weightRooms]) => {
        setUsers(response.items);
        setTotal(response.total);
        setRooms(weightRooms);
      })
      .catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : 'Не удалось загрузить пользователей');
      })
      .finally(() => setLoading(false));
  }, [groupFilter, page, search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    fetchWeighingPermissions()
      .then((permissions) => {
        if (!cancelled) {
          setCanEdit(permissions.isRoot || permissions.permissions.includes('W009'));
        }
      })
      .catch(() => {
        // Без прав будет режим просмотра.
      });

    fetchRBAC()
      .then((rbac) => {
        if (!cancelled) {
          setGroups(rbac.groups.map((group) => ({ id: group.id, name: group.name })));
        }
      })
      .catch(() => {
        // Группы можно не показывать.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChangeRoom = async (user: WeighingUser, weightRoomId: number) => {
    setSavingId(user.id);
    try {
      await setUserWeightRoom(user.id, weightRoomId);
      setUsers((previous) =>
        previous.map((item) =>
          item.id === user.id
            ? {
              ...item,
              weightRoomId,
              weightRoomName: rooms.find((room) => room.id === weightRoomId)?.name ?? '',
            }
            : item,
        ),
      );
      toast.success('Привязка сохранена');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить привязку');
    } finally {
      setSavingId(null);
    }
  };

  const handleChangeGroup = async (user: WeighingUser, groupId: number) => {
    setSavingId(user.id);
    try {
      await updateUser(user.id, { groupId });
      setUsers((previous) =>
        previous.map((item) =>
          item.id === user.id
            ? {
              ...item,
              groupName: groups.find((group) => group.id === groupId)?.name ?? '',
            }
            : item,
        ),
      );
      toast.success('Группа обновлена');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось изменить группу');
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleActive = async (user: WeighingUser) => {
    setSavingId(user.id);
    try {
      await updateUser(user.id, { deleted: !user.deleted });
      setUsers((previous) =>
        previous.map((item) =>
          item.id === user.id ? { ...item, deleted: !item.deleted } : item,
        ),
      );
      toast.success(user.deleted ? 'Пользователь восстановлен' : 'Пользователь отключён');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось изменить пользователя');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <WeightingPage
      description="Пользователи портала, привязанные к весовой. Новые пользователи создаются автоматически при первом входе; здесь меняется группа, активность и пост."
      eyebrow="Настройки"
      icon={<Persons className="size-5" />}
      subnav={<WeightingSubNav ariaLabel="Настройки весовой" items={WEIGHING_SETTINGS_TABS} />}
      title="Пользователи весовой"
      actions={
        <>
          <Chip size="sm" variant="secondary">
            {total} записей
          </Chip>
          {!canEdit && !loading ? (
            <Chip size="sm" variant="secondary">
              Только просмотр
            </Chip>
          ) : null}
        </>
      }
    >
      <Card className="border-separator/60 bg-surface rounded-xl border">
        <Card.Content className="flex flex-row flex-wrap items-end gap-2">
          <TextField className="w-[280px]">
            <Label>Поиск</Label>
            <Input
              fullWidth
              placeholder="Имя или логин"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  setSearch(searchInput.trim());
                }
              }}
            />
          </TextField>
          <Button variant="secondary" onPress={() => setSearch(searchInput.trim())}>
            <Magnifier className="size-4" />
            Найти
          </Button>
          <label className="text-muted flex items-center gap-1 text-xs">
            Группа:
            <select
              className="border-separator bg-background h-8 rounded-lg border px-2 text-sm"
              value={groupFilter}
              onChange={(event) => {
                setGroupFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="0">Все</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="tertiary"
            onPress={() => {
              setSearchInput('');
              setSearch('');
            }}
          >
            Сбросить
          </Button>
        </Card.Content>
      </Card>

      <Card className="border-separator/60 bg-surface rounded-xl border">
        <Card.Content>
          {loading ? (
            <div className="flex justify-center py-12">
              <Spinner color="accent" size="lg" />
            </div>
          ) : users.length === 0 ? (
            <p className="text-muted py-6 text-sm">Пользователей не найдено.</p>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Пользователи весовой" className="min-w-[720px]">
                  <Table.Header
                    columns={[
                      { id: 'name', name: 'Пользователь', className: 'min-w-[220px]' },
                      { id: 'portal', name: 'Логин портала', className: 'min-w-[160px]' },
                      { id: 'group', name: 'Группа', className: 'min-w-[180px]' },
                      { id: 'room', name: 'Весовая', className: 'min-w-[200px]' },
                      { id: 'active', name: 'Активен', className: 'w-[120px]' },
                    ]}
                  >
                    {(column) => (
                      <Table.Column isRowHeader={column.id === 'name'}>
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body>
                    {users.map((user) => (
                      <Table.Row key={user.id} id={String(user.id)}>
                        <Table.Cell>{user.name}</Table.Cell>
                        <Table.Cell>{user.portalUsername || '—'}</Table.Cell>
                        <Table.Cell>
                          <select
                            className="border-separator bg-background h-9 w-full rounded-lg border px-2 text-sm"
                            disabled={!canEdit || user.id === 1 || savingId === user.id}
                            value={groups.find((group) => group.name === user.groupName)?.id ?? 0}
                            onChange={(event) =>
                              void handleChangeGroup(user, Number(event.target.value))
                            }
                          >
                            <option value={0}>{user.groupName || '—'}</option>
                            {groups.map((group) => (
                              <option key={group.id} value={group.id}>
                                {group.name}
                              </option>
                            ))}
                          </select>
                        </Table.Cell>
                        <Table.Cell>
                          <select
                            className="border-separator bg-background h-9 w-full rounded-lg border px-2 text-sm"
                            disabled={!canEdit || user.id === 1 || savingId === user.id}
                            value={user.weightRoomId || 0}
                            onChange={(event) =>
                              void handleChangeRoom(user, Number(event.target.value))
                            }
                          >
                            <option value={0}>Не привязан</option>
                            {rooms.map((room) => (
                              <option key={room.id} value={room.id}>
                                {room.name}
                              </option>
                            ))}
                          </select>
                        </Table.Cell>
                        <Table.Cell>
                          <Button
                            isDisabled={!canEdit || user.id === 1 || savingId === user.id}
                            size="sm"
                            variant={user.deleted ? 'secondary' : 'tertiary'}
                            onPress={() => void handleToggleActive(user)}
                          >
                            {user.deleted ? 'Включить' : 'Отключить'}
                          </Button>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}
        </Card.Content>
      </Card>

      {Math.ceil(total / PAGE_SIZE) > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted text-xs">
            Страница {page} из {Math.max(1, Math.ceil(total / PAGE_SIZE))}
          </span>
          <div className="flex gap-2">
            <Button
              isDisabled={page === 1 || loading}
              size="sm"
              variant="secondary"
              onPress={() => setPage((previous) => Math.max(1, previous - 1))}
            >
              Назад
            </Button>
            <Button
              isDisabled={page >= Math.ceil(total / PAGE_SIZE) || loading}
              size="sm"
              variant="secondary"
              onPress={() => setPage((previous) => previous + 1)}
            >
              Вперёд
            </Button>
          </div>
        </div>
      ) : null}
    </WeightingPage>
  );
}
