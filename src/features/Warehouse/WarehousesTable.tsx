'use client';

import { House, Pencil, Plus, TriangleExclamation, Xmark } from '@gravity-ui/icons';
import {
  Button,
  Checkbox,
  Chip,
  Input,
  Label,
  Spinner,
  Table,
  TextArea,
  TextField,
} from '@heroui/react';
import { EmptyState, Sheet } from '@heroui-pro/react';
import { useEffect, useState } from 'react';

import { OrgUserPicker, type OrgUserPickerValue } from '@/components/OrgUserPicker';
import { TableCommon } from '@/components/TableCommon';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createWarehouseStorage,
  fetchWarehouseStorages,
  patchWarehouseStorage,
} from '@/redux/warehouse/warehouseThunk';
import type {
  WarehouseStorage,
  WarehouseStorageInput,
  WarehouseStoragePatch,
} from '@/types/features/warehouse';

const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[34vw] lg:max-w-[34vw]';

const TABLE_COLUMNS = [
  { id: 'name', name: 'Название', className: 'min-w-[200px] w-[22%]' },
  { id: 'department', name: 'Подразделение', className: 'min-w-[170px] w-[17%]' },
  { id: 'responsible', name: 'МОЛ', className: 'min-w-[180px] w-[19%]' },
  { id: 'location', name: 'Расположение', className: 'min-w-[140px] w-[15%]' },
  { id: 'status', name: 'Статус', className: 'min-w-[150px] w-[11%]' },
  { id: 'note', name: 'Примечание', className: 'min-w-[150px] w-[12%]' },
  { id: 'actions', name: '', className: 'min-w-[110px] w-[4%]' },
] as const;

interface StorageDraft {
  name: string;
  department: OrgUserPickerValue | null;
  responsible: OrgUserPickerValue | null;
  location: string;
  isActive: boolean;
  note: string;
}

/** Новый склад заводится действующим: закрытый склад заводить незачем. */
const EMPTY_DRAFT: StorageDraft = {
  name: '',
  department: null,
  responsible: null,
  location: '',
  isActive: true,
  note: '',
};

/**
 * Черновик из строки справочника.
 *
 * Пикеру нужна пара «id + подпись», а с бэкенда подпись может не приехать:
 * `departmentName` и `responsibleUserFio` подтягиваются из реплики справочников,
 * и пока очередь синхронизации отстаёт, они пустые при заполненном id.
 * Подставляем номер — иначе кнопка пикера выглядела бы как «ничего не выбрано»,
 * и оператор снял бы МОЛа, думая, что его и не было.
 */
function draftFromStorage(storage: WarehouseStorage): StorageDraft {
  return {
    name: storage.name,
    department:
      storage.departmentId === null
        ? null
        : {
          id: storage.departmentId,
          name: storage.departmentName ?? `Подразделение #${storage.departmentId}`,
        },
    responsible:
      storage.responsibleUserId === null
        ? null
        : {
          id: storage.responsibleUserId,
          name: storage.responsibleUserFio ?? `Сотрудник #${storage.responsibleUserId}`,
        },
    location: storage.location ?? '',
    isActive: storage.isActive,
    note: storage.note ?? '',
  };
}

/**
 * Патч правки: только то, что оператор действительно изменил.
 *
 * ⚠ `location` и `note` отправляем и пустыми — на бэкенде `nullIfEmpty` превращает
 * пустую строку в SQL NULL, то есть очистка возможна только так, а `null` означал бы
 * «не трогать» (см. `WarehouseStoragePatch`).
 * ⚠ `departmentId` и `responsibleUserId` бэкенд умеет только ЗАМЕНИТЬ: ветка входит
 * по `!= nil`, обнулить поле нечем. Поэтому они попадают в патч лишь при выборе нового
 * значения, а попытка снять их отсекается проверкой в форме — молча проглотить её
 * значило бы показать оператору успех там, где ничего не изменилось.
 */
function buildStoragePatch(storage: WarehouseStorage, draft: StorageDraft): WarehouseStoragePatch {
  const patch: WarehouseStoragePatch = {};

  const name = draft.name.trim();
  if (name !== storage.name) {
    patch.name = name;
  }

  const location = draft.location.trim();
  if (location !== (storage.location ?? '')) {
    patch.location = location;
  }

  const note = draft.note.trim();
  if (note !== (storage.note ?? '')) {
    patch.note = note;
  }

  if (draft.isActive !== storage.isActive) {
    patch.isActive = draft.isActive;
  }

  // Подпись подразделения уходит вместе с id: иначе в таблице осталось бы
  // старое название при новом id, и склад выглядел бы приписанным не туда.
  if (draft.department !== null && draft.department.id !== storage.departmentId) {
    patch.departmentId = draft.department.id;
    patch.departmentName = draft.department.name;
  }

  if (draft.responsible !== null && draft.responsible.id !== storage.responsibleUserId) {
    patch.responsibleUserId = draft.responsible.id;
  }

  return patch;
}

/**
 * Панель создания и правки склада.
 *
 * `storage === null` — заводим новый, иначе правим существующий; открытость
 * отдельным флагом, потому что `null` здесь — рабочее состояние, а не «закрыто».
 */
function WarehouseStorageSheet({
  storage,
  isOpen,
  onClose,
}: {
  storage: WarehouseStorage | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();

  const [draft, setDraft] = useState<StorageDraft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Панель переиспользуется для всех складов, поэтому поля подтягиваются заново
  // на каждое открытие: иначе название предыдущего склада осталось бы в форме
  // и уехало бы не в ту строку.
  useEffect(() => {
    setDraft(storage === null ? EMPTY_DRAFT : draftFromStorage(storage));
    setError(null);
  }, [isOpen, storage]);

  const handleSubmit = () => {
    const name = draft.name.trim();
    if (name === '') {
      setError('Укажите название склада.');
      return;
    }

    if (storage !== null) {
      if (storage.responsibleUserId !== null && draft.responsible === null) {
        setError(
          'Снять МОЛа нельзя — правка склада умеет только заменить его. Выберите нового ответственного.',
        );
        return;
      }
      if (storage.departmentId !== null && draft.department === null) {
        setError('Снять подразделение нельзя — правка склада умеет только заменить его.');
        return;
      }
    }

    setError(null);
    setSaving(true);

    const input: WarehouseStorageInput = {
      name,
      departmentId: draft.department?.id ?? null,
      departmentName: draft.department?.name ?? null,
      responsibleUserId: draft.responsible?.id ?? null,
      location: draft.location.trim() || null,
      isActive: draft.isActive,
      note: draft.note.trim() || null,
    };

    // Тип промиса выравниваем руками: у создания и правки разные возвращаемые
    // значения, и ветвление без этого дало бы объединение двух промисов.
    const request: Promise<unknown> =
      storage === null
        ? dispatch(createWarehouseStorage(input))
        : dispatch(patchWarehouseStorage(storage.id, buildStoragePatch(storage, draft)));

    void request
      .then(() => {
        // Список обновляет сам thunk (`warehouseStorageSaved`), перезапрос не нужен:
        // справочник маленький, а лишний GET увёл бы новый склад из поля зрения.
        onClose();
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch. Панель не закрываем: введённое
        // остаётся на месте, иначе имя-дубликат пришлось бы набирать заново.
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return (
    <Sheet
      isOpen={isOpen}
      placement="right"
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="border-separator shrink-0 border-b px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  variant="ghost"
                  onPress={onClose}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                  {storage === null ? 'Новый склад' : storage.name}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="flex flex-col gap-6">
                <TextField className="w-full" isDisabled={saving} name="warehouse-name">
                  <Label>Название</Label>
                  <Input
                    placeholder="Например: Склад хозотдела"
                    value={draft.name}
                    variant="secondary"
                    onChange={(event) => {
                      setDraft((prev) => ({ ...prev, name: event.target.value }));
                      setError(null);
                    }}
                  />
                  <p className="text-muted mt-1 text-xs">
                    Имя уникально: склад с таким названием уже может быть заведён импортом.
                  </p>
                </TextField>

                {/*
                  МОЛ вынесен в отдельный блок и подсвечивается, пока не выбран.
                  Это не украшение: именно на него адресуется недостача, и склад
                  без ответственного превращает строку ведомости потерь в бумагу,
                  по которой не с кого спросить.
                */}
                <section
                  className={`flex flex-col gap-2 rounded-xl border p-3 ${
                    draft.responsible === null ? 'border-warning' : 'border-border'
                  }`}
                >
                  <OrgUserPicker
                    isDisabled={saving}
                    mode="warehouse-responsible"
                    value={draft.responsible}
                    onChange={(responsible) => {
                      setDraft((prev) => ({ ...prev, responsible }));
                      setError(null);
                    }}
                  />
                  <p className="text-muted text-xs">
                    Кому адресуется недостача по этому складу.
                    {draft.responsible === null
                      ? ' Пока не выбран, потери по складу уйдут в ведомость безадресными.'
                      : ''}
                  </p>
                  {storage !== null && storage.responsibleUserId !== null ? (
                    <p className="text-muted text-xs">
                      Снять ответственного нельзя — только заменить: обнулить это поле правка
                      склада не умеет.
                    </p>
                  ) : null}
                </section>

                <OrgUserPicker
                  isDisabled={saving}
                  label="Подразделение"
                  mode="department"
                  value={draft.department}
                  onChange={(department) => {
                    setDraft((prev) => ({ ...prev, department }));
                    setError(null);
                  }}
                />

                <TextField className="w-full" isDisabled={saving} name="warehouse-location">
                  <Label>Расположение</Label>
                  <Input
                    placeholder="Например: корпус 2, кабинет 14"
                    value={draft.location}
                    variant="secondary"
                    onChange={(event) =>
                      setDraft((prev) => ({ ...prev, location: event.target.value }))
                    }
                  />
                  <p className="text-muted mt-1 text-xs">
                    Где физически искать. Пустое поле очищает значение.
                  </p>
                </TextField>

                <div className="flex flex-col gap-2">
                  <Checkbox
                    className="text-foreground flex cursor-pointer items-center gap-2.5 text-sm"
                    isDisabled={saving}
                    isSelected={draft.isActive}
                    onChange={(value) =>
                      setDraft((prev) => ({ ...prev, isActive: Boolean(value) }))
                    }
                  >
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <Checkbox.Content className="flex items-center select-none">
                      Склад действует
                    </Checkbox.Content>
                  </Checkbox>
                  <p className="text-muted text-xs">
                    Снятый флаг только помечает склад выведенным из оборота: закреплённые за
                    ним позиции и строки отчётов остаются на месте.
                  </p>
                </div>

                <TextField className="w-full" isDisabled={saving} name="warehouse-note">
                  <Label>Примечание</Label>
                  <TextArea
                    placeholder="Что важно знать про этот склад"
                    rows={3}
                    value={draft.note}
                    variant="secondary"
                    onChange={(event) => setDraft((prev) => ({ ...prev, note: event.target.value }))}
                  />
                </TextField>

                {error !== null ? (
                  <p className="text-danger text-sm" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
            </Sheet.Body>

            <Sheet.Footer className="border-separator shrink-0 border-t px-4 py-3 sm:px-6">
              <div className="flex w-full justify-end gap-2">
                <Button isDisabled={saving} variant="secondary" onPress={onClose}>
                  Отмена
                </Button>
                <Button isDisabled={saving} variant="primary" onPress={handleSubmit}>
                  {saving ? <Spinner size="sm" color="accent" /> : null}
                  {storage === null ? 'Создать склад' : 'Сохранить'}
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}

/** Действует склад или выведен из оборота — словами, а не оттенком строки. */
function StatusChip({ isActive }: { isActive: boolean }) {
  if (isActive) {
    return (
      <Chip color="success" size="sm" variant="soft">
        Действует
      </Chip>
    );
  }

  return (
    <Chip size="sm" variant="soft">
      Выведен из оборота
    </Chip>
  );
}

/** Справочник складов: где лежит нераспределённое и кто за это отвечает. */
export function WarehousesTable() {
  const dispatch = useAppDispatch();
  const { rows, loading, error } = useAppSelector((state) => state.warehouse.warehouses);
  const roles = useAppSelector((state) => state.auth.user?.roles ?? []);

  // Локальное состояние, а не redux: панель открывается только отсюда и живёт
  // ровно столько, сколько оператор её держит.
  const [editing, setEditing] = useState<WarehouseStorage | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  /**
   * Заводить и править склады вправе ТОЛЬКО администратор инвентаризации:
   * на бэкенде `WarehouseService.Create/Update` закрыты `requireAdmin`, а не
   * `requireWrite` — то есть МОЛ, в отличие от пересчёта, склад не заведёт.
   * ROLE_ADMIN проверяется отдельно: в токене он лежит сырым, иерархию
   * Symfony в JWT не разворачивает.
   */
  const isInventoryAdmin =
    roles.includes('ROLE_INVENTORY_ADMIN') || roles.includes('ROLE_ADMIN');

  // Фильтров и пагинации у ручки нет, поэтому справочник грузится здесь, а не
  // в `index.tsx`: перезапрашивать его на смену фильтров обхода незачем.
  useEffect(() => {
    void dispatch(fetchWarehouseStorages()).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch; причина продублирована текстом ниже.
    });
  }, [dispatch]);

  const handleReload = () => {
    void dispatch(fetchWarehouseStorages()).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch.
    });
  };

  const openSheet = (storage: WarehouseStorage | null) => {
    setEditing(storage);
    setIsSheetOpen(true);
  };

  // Закрытые склады считать незачем: недостачу по выведенному из оборота складу
  // никто не оформляет, и требовать для него МОЛа — пустой шум.
  const withoutResponsible = rows.filter(
    (row) => row.isActive && row.responsibleUserId === null,
  ).length;

  const renderBody = () => {
    if (loading && rows.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (error !== null && rows.length === 0) {
      return (
        <div className="flex flex-col items-start gap-3 py-8">
          <p className="text-danger text-sm" role="alert">
            Не удалось загрузить склады: {error}
          </p>
          <Button isDisabled={loading} variant="secondary" onPress={handleReload}>
            Повторить
          </Button>
        </div>
      );
    }

    if (rows.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <House className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Складов нет</EmptyState.Title>
            <EmptyState.Description>
              {isInventoryAdmin
                ? 'Склады появляются двумя путями: их заводят здесь или они создаются сами при импорте счёта 10 — там склад заводится по первому упоминанию в выгрузке. Пока не сделано ни того, ни другого.'
                : 'Склады заводит администратор инвентаризации, либо они создаются при импорте счёта 10. Пока не сделано ни того, ни другого.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Склады" contentClassName="min-w-[1040px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'name'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {rows.map((storage, index) => (
            <Table.Row
              key={storage.id}
              id={String(storage.id)}
              // Выведенный из оборота склад приглушаем, чтобы его не путали с рабочим
              // при беглом просмотре: одной подписи в колонке статуса для этого мало.
              className={[
                storage.isActive ? '' : 'opacity-60',
                index === rows.length - 1 ? '[&_td]:border-b-0' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">{storage.name}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{storage.departmentName ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {storage.responsibleUserFio !== null ? (
                  <span className="text-sm">{storage.responsibleUserFio}</span>
                ) : storage.responsibleUserId !== null ? (
                  // Ответственный есть, а ФИО не приехало — отстаёт реплика справочника
                  // пользователей. «Не назначен» здесь было бы неправдой.
                  <span className="text-muted text-sm">Сотрудник #{storage.responsibleUserId}</span>
                ) : (
                  <Chip color="warning" size="sm" variant="soft">
                    Не назначен
                  </Chip>
                )}
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{storage.location ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <StatusChip isActive={storage.isActive} />
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm break-words">{storage.note ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {isInventoryAdmin ? (
                  <Button
                    className="whitespace-nowrap"
                    size="sm"
                    variant="secondary"
                    onPress={() => openSheet(storage)}
                  >
                    <Pencil className="size-4" />
                    Изменить
                  </Button>
                ) : null}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="flex w-full flex-col gap-3">
      {isInventoryAdmin ? (
        <div className="flex justify-end">
          <Button variant="secondary" onPress={() => openSheet(null)}>
            <Plus className="size-4" />
            Добавить склад
          </Button>
        </div>
      ) : null}

      {withoutResponsible > 0 ? (
        <p className="text-warning flex items-start gap-1.5 text-sm">
          <TriangleExclamation className="mt-0.5 size-4 shrink-0" />
          Действующих складов без МОЛа: {withoutResponsible}. Недостача по такому складу
          попадёт в ведомость потерь без адресата — спросить будет не с кого.
        </p>
      ) : null}

      {renderBody()}

      <WarehouseStorageSheet
        isOpen={isSheetOpen}
        storage={editing}
        onClose={() => setIsSheetOpen(false)}
      />
    </div>
  );
}
