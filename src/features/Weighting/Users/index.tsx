'use client';

import { Magnifier } from '@gravity-ui/icons';
import { Button, Card, Chip, Input, Label, Spinner, Table, TextField } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type { WeighingUser, WeighingWeightRoom } from '@/types/features/weighing';

import { WeightingSectionNav } from '../WeightingSectionNav';
import { fetchWeighingPermissions } from '../permissionsApi';
import { fetchUsers, fetchWeightRooms, setUserWeightRoom } from './api';

export default function Users() {
  const [users, setUsers] = useState<WeighingUser[]>([]);
  const [rooms, setRooms] = useState<WeighingWeightRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [canEdit, setCanEdit] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([fetchUsers({ search, pageSize: 100 }), fetchWeightRooms()])
      .then(([response, weightRooms]) => {
        setUsers(response.items);
        setRooms(weightRooms);
      })
      .catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : 'Не удалось загрузить пользователей');
      })
      .finally(() => setLoading(false));
  }, [search]);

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

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Пользователи весовой</h1>
          <Chip size="sm" variant="secondary">
            {users.length} записей
          </Chip>
          {!canEdit && !loading ? (
            <Chip size="sm" variant="secondary">
              Только просмотр
            </Chip>
          ) : null}
        </div>
        <p className="text-muted max-w-3xl text-sm">
          Пользователи портала, привязанные к весовой. Новые пользователи создаются автоматически
          при первом входе; здесь меняется привязка к посту.
        </p>
      </header>

      <Card className="border border-separator">
        <Card.Content className="flex flex-wrap items-end gap-2">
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

      <Card className="border border-separator">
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
                      { id: 'group', name: 'Группа', className: 'w-[160px]' },
                      { id: 'room', name: 'Весовая', className: 'min-w-[220px]' },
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
                        <Table.Cell>{user.groupName || '—'}</Table.Cell>
                        <Table.Cell>
                          <select
                            className="border-separator bg-background h-9 w-full rounded-lg border px-2 text-sm"
                            disabled={!canEdit || savingId === user.id}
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
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}
        </Card.Content>
      </Card>
    </main>
  );
}
