'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';

import { CredentialsList } from '@/features/Warehouse/CredentialsList';
import { WAREHOUSE_HOLDER_TYPE_LABELS } from '@/features/Warehouse/constants';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { warehouseDetailClosed } from '@/redux/warehouse/warehouseSlice';
import type { WarehouseHolding } from '@/types/features/warehouse';

const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[46vw] lg:max-w-[46vw]';

/** Значение спецификации может быть объектом — печатаем его как JSON, а не `[object Object]`. */
function formatSpecValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '—';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted text-xs">{label}</span>
      <span className="text-foreground text-sm break-words">{value ?? '—'}</span>
    </div>
  );
}

function holderName(holding: WarehouseHolding): string {
  switch (holding.holderType) {
    case 'person':
      return holding.userFio ?? '—';
    case 'department':
      return holding.departmentName ?? '—';
    case 'warehouse':
      return holding.warehouseName ?? '—';
    default:
      return '—';
  }
}

/** Техкарта позиции: сетевые реквизиты, спецификации и доступы. */
export function HoldingDetailSheet() {
  const dispatch = useAppDispatch();
  const roles = useAppSelector((state) => state.auth.user?.roles ?? []);
  // ROLE_ADMIN проверяется отдельно: в токене он лежит сырым, иерархию
  // Symfony в JWT не разворачивает (сервис делает это у себя).
  const isInventoryAdmin =
    roles.includes('ROLE_INVENTORY_ADMIN') || roles.includes('ROLE_ADMIN');
  const holdingId = useAppSelector((state) => state.warehouse.detail.holdingId);
  const holding = useAppSelector((state) =>
    state.warehouse.holdings.find((row) => row.id === state.warehouse.detail.holdingId) ?? null,
  );

  const specs = holding ? Object.entries(holding.specs) : [];

  return (
    <Sheet
      isOpen={holdingId !== null}
      placement="right"
      onOpenChange={(open) => {
        if (!open) {
          dispatch(warehouseDetailClosed());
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
                  onPress={() => dispatch(warehouseDetailClosed())}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                  {holding ? holding.itemName : 'Техкарта'}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {holding === null ? (
                <p className="text-muted text-sm">
                  Позиция не найдена в текущем списке — обновите страницу.
                </p>
              ) : (
                <div className="flex flex-col gap-6">
                  <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Инвентарный номер" value={holding.invNumber} />
                    <Field label="Серийный номер" value={holding.serialNumber} />
                    <Field label="Hostname" value={holding.hostname} />
                    <Field label="IP-адрес" value={holding.ipAddress} />
                    <Field label="MAC-адрес" value={holding.macAddress} />
                    <Field label="Кабинет" value={holding.room} />
                    <Field
                      label={WAREHOUSE_HOLDER_TYPE_LABELS[holding.holderType]}
                      value={holderName(holding)}
                    />
                  </section>

                  <section className="flex flex-col gap-2">
                    <h2 className="text-foreground text-sm font-semibold">Характеристики</h2>
                    {specs.length === 0 ? (
                      <p className="text-muted text-sm">Характеристики не заполнены.</p>
                    ) : (
                      <dl className="border-border divide-border divide-y rounded-xl border">
                        {specs.map(([key, value]) => (
                          <div key={key} className="flex flex-wrap gap-2 px-3 py-2">
                            <dt className="text-muted min-w-[140px] text-xs">{key}</dt>
                            <dd className="text-foreground text-sm break-words">
                              {formatSpecValue(value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </section>

                  {/*
                    Блок доступов виден только администратору инвентаризации.
                    Ручка GET /credentials закрыта до администратора (решение
                    владельца 29.07.2026): логин и адрес админ-панели — половина
                    доступа, и раньше их получала любая инвентарная роль.
                    Без этой проверки МОЛ, открыв техкарту, получал бы 403
                    и сообщение об ошибке на пустом месте.
                  */}
                  {isInventoryAdmin ? (
                    <section className="flex flex-col gap-2">
                      <h2 className="text-foreground text-sm font-semibold">Доступы</h2>
                      <p className="text-muted text-xs">
                        Пароль показывается по отдельному запросу, каждый показ пишется в журнал.
                      </p>
                      <CredentialsList holdingId={holding.id} />
                    </section>
                  ) : null}
                </div>
              )}
            </Sheet.Body>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
