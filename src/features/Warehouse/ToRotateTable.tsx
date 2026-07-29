'use client';

import { ShieldCheck, TriangleExclamation } from '@gravity-ui/icons';
import { Chip, Spinner, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useEffect, useMemo, useState } from 'react';

import { OrgUserPicker, type OrgUserPickerValue } from '@/components/OrgUserPicker';
import { TableCommon } from '@/components/TableCommon';
import { WAREHOUSE_CREDENTIAL_KIND_LABELS } from '@/features/Warehouse/constants';
import { formatDateTime } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchWarehouseToRotate } from '@/redux/warehouse/warehouseThunk';
import type { WarehouseCredentialKind, WarehouseToRotateRow } from '@/types/features/warehouse';

const TABLE_COLUMNS = [
  { id: 'employee', name: 'Сотрудник', className: 'min-w-[170px] w-[14%]' },
  { id: 'device', name: 'Устройство', className: 'min-w-[200px] w-[18%]' },
  { id: 'invNumber', name: 'Инв. №', className: 'min-w-[130px] w-[11%]' },
  { id: 'warehouse', name: 'Склад', className: 'min-w-[140px] w-[12%]' },
  { id: 'kind', name: 'Вид доступа', className: 'min-w-[110px] w-[9%]' },
  { id: 'title', name: 'Название', className: 'min-w-[170px] w-[15%]' },
  { id: 'lastSeenAt', name: 'Смотрел', className: 'min-w-[140px] w-[11%]' },
  { id: 'rotatedAt', name: 'Меняли', className: 'min-w-[150px] w-[10%]' },
] as const;

/**
 * Вид доступа словами. `kind` в этом отчёте объявлен как `string`, а не узким
 * объединением, поэтому неизвестный код показываем сырым: он полезнее прочерка.
 */
function kindLabel(kind: string): string {
  return WAREHOUSE_CREDENTIAL_KIND_LABELS[kind as WarehouseCredentialKind] ?? kind;
}

/**
 * Имя сотрудника.
 *
 * ФИО по идентификатору в проекте взять неоткуда: поиск сотрудников работает по
 * строке запроса, а не по id, и отчёт ФИО не отдаёт (`ToRotateResponse` — только
 * `userId`). Выдумывать ради этого запрос не станем. Но когда фильтр выставлен,
 * имя уже назвал сам оператор — тогда показываем его, а не номер.
 */
function employeeName(row: WarehouseToRotateRow, selected: OrgUserPickerValue | null): string {
  if (selected !== null && selected.id === row.userId) {
    return selected.name;
  }

  return `Пользователь #${row.userId}`;
}

/**
 * «Что менять после увольнения»: доступы, которые человек ВИДЕЛ и которые с тех
 * пор не сменили.
 *
 * ⚠ Секрета на этом экране нет и быть не может: отчёт отдаёт только метаданные,
 * а пароль покидает сервер исключительно через `reveal` с записью в журнал
 * просмотров. Кнопки показа пароля здесь нет намеренно — её появление означало бы,
 * что список ротации сам стал источником утечки, ради борьбы с которой заведён.
 */
export function ToRotateTable() {
  const dispatch = useAppDispatch();
  const { rows, loading, error } = useAppSelector((state) => state.warehouse.toRotate);

  /**
   * Фильтр живёт локально, а не в срезе: у `toRotate` нет поля фильтров, и
   * заводить его ради одного значения нечего. Отсюда же идёт и запрос — общий
   * перезапрос из `index.tsx` про выбранного сотрудника попросту не знает.
   */
  const [selectedUser, setSelectedUser] = useState<OrgUserPickerValue | null>(null);
  const userId = selectedUser?.id;

  useEffect(() => {
    void dispatch(fetchWarehouseToRotate({ userId })).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch; текст лежит в state.error.
    });
  }, [dispatch, userId]);

  /**
   * Непроротированные — наверх.
   *
   * Бэкенд сортирует по `last_seen_at DESC`, и при такой сортировке пароль,
   * который не меняли ни разу, тонет между теми, что уже меняли. Сортировка
   * стабильна (ES2019), поэтому внутри каждой группы порядок сервера сохраняется:
   * свежие просмотры остаются первыми.
   */
  const sortedRows = useMemo(
    () => [...rows].sort((a, b) => Number(a.rotatedAt !== null) - Number(b.rotatedAt !== null)),
    [rows],
  );

  const neverRotatedCount = rows.filter((row) => row.rotatedAt === null).length;

  const renderBody = () => {
    if (loading && rows.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    // Провалившийся запрос не подменяем прошлым списком: отчёт о том, что пора
    // менять, прочитанный как актуальный, — худший исход, чем честная ошибка.
    if (error !== null) {
      return (
        <p className="text-danger text-sm" role="alert">
          Не удалось загрузить отчёт: {error}
        </p>
      );
    }

    if (rows.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <ShieldCheck className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Менять нечего</EmptyState.Title>
            <EmptyState.Description>
              {selectedUser !== null
                ? `${selectedUser.name} не открывал ни одного пароля, который с тех пор не сменили. Либо не смотрел, либо всё уже сменили после просмотра.`
                : 'Строка появляется здесь, когда человек открыл пароль, и уходит, когда пароль сменили. Пусто — значит, открытых и не смененных паролей не осталось.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Что менять после увольнения" contentClassName="min-w-[1180px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'employee'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {sortedRows.map((row, index) => {
            /**
             * Ключ составной: представление группирует по паре
             * (`user_id`, `credential_id`), поэтому один доступ, который смотрели
             * двое, приезжает двумя строками с одинаковым `credentialId`.
             */
            const rowKey = `${row.userId}-${row.credentialId}`;
            const neverRotated = row.rotatedAt === null;

            return (
              <Table.Row
                key={rowKey}
                id={rowKey}
                className={[
                  neverRotated ? 'bg-danger/10' : '',
                  index === sortedRows.length - 1 ? '[&_td]:border-b-0' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <Table.Cell className="align-top">
                  <span className="text-sm font-medium">{employeeName(row, selectedUser)}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="text-sm">{row.deviceName}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="font-mono text-sm">{row.invNumber ?? '—'}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="text-muted text-sm">{row.warehouse ?? '—'}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <Chip size="sm" variant="soft">
                    {kindLabel(row.kind)}
                  </Chip>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="text-sm">{row.title}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  <span className="text-sm">{formatDateTime(row.lastSeenAt)}</span>
                </Table.Cell>
                <Table.Cell className="align-top">
                  {neverRotated ? (
                    // Пустая ячейка прочиталась бы как «нет данных», хотя это
                    // самая опасная строка отчёта: пароль в неизменном виде
                    // у человека с тех самых пор, как он его открыл.
                    <Chip color="danger" size="sm" variant="soft">
                      Не меняли ни разу
                    </Chip>
                  ) : (
                    <>
                      <span className="text-sm">{formatDateTime(row.rotatedAt)}</span>
                      {/*
                        Отчёт отбирает просмотры ПОЗЖЕ последней смены, поэтому
                        дата здесь не значит «уже разобрались»: после этой смены
                        человек открыл пароль снова, и менять его надо опять.
                      */}
                      <span className="text-muted block text-xs">смотрел уже после смены</span>
                    </>
                  )}
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex w-full flex-col gap-1 sm:w-[320px]">
          <OrgUserPicker
            label="Сотрудник"
            mode="user"
            placeholder="Все сотрудники"
            value={selectedUser}
            onChange={setSelectedUser}
          />
          <p className="text-muted text-xs">
            Без выбора отчёт показывает всех, кто смотрел пароли.
          </p>
        </div>

        {/* При провалившемся запросе счётчик молчит: считать было бы нечего, кроме устаревших строк. */}
        {error === null && neverRotatedCount > 0 ? (
          <span className="text-danger flex items-center gap-1.5 text-sm font-medium sm:pb-1">
            <TriangleExclamation className="size-4" />
            Не меняли ни разу: {neverRotatedCount} из {rows.length}
          </span>
        ) : null}
      </div>

      {renderBody()}
    </div>
  );
}
