'use client';

import { Button, Checkbox, Modal } from '@heroui/react';
import { useEffect, useState } from 'react';

import type {
  PurchaseApprover,
  PurchaseChoice,
  PurchaseModuleRole,
} from '@/types/features/purchases';

interface PurchaseApproverRolesDialogProps {
  /** null — диалог закрыт. */
  approver: PurchaseApprover | null;
  /** Роли модуля — их набор задан на бэке. */
  roles: PurchaseModuleRole[];
  /** Расшифровка полномочий: что именно даёт галочка. */
  capabilities: PurchaseChoice[];
  isSaving: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (roleCodes: string[]) => void;
}

/**
 * Функции участника в модуле.
 *
 * Отправляем список целиком, а не «добавь одну / убери одну»: галочки правят
 * пачкой, и то же состояние иначе собиралось бы из трёх запросов, каждый из
 * которых может не дойти.
 *
 * Под каждой ролью — что она даёт вне маршрута: админ раздаёт права, и делать
 * это по одному названию значит угадывать.
 */
export function PurchaseApproverRolesDialog({
  approver,
  roles,
  capabilities,
  isSaving,
  onOpenChange,
  onSubmit,
}: PurchaseApproverRolesDialogProps) {
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (approver === null) return;
    setSelected(approver.roles.map((role) => role.code));
  }, [approver]);

  const describe = (role: PurchaseModuleRole): string =>
    // Зам стоит особняком: адресатом задачи эта роль не бывает — она пул для
    // этапа с выбором людей, а кого именно выбрать, решают по каждой заявке.
    role.code === 'PROFILE_DEPUTY'
      ? 'Разбирающий может назначить на заявку — подпишет по готовым документам'
      : role.capabilities.length === 0
        ? 'Только подпись на своём шаге маршрута'
        : role.capabilities
          .map((code) => capabilities.find((item) => item.value === code)?.label ?? code)
          .join(', ');

  return (
    <Modal.Backdrop isOpen={approver !== null} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Функции в модуле</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <div className="flex flex-col gap-3 p-1">
              <p className="text-muted text-xs">
                {approver?.user.name}: на какие шаги маршрута приходят заявки и какие права
                модуля есть вне маршрута.
              </p>

              {roles.map((role) => (
                <Checkbox
                  key={role.code}
                  isSelected={selected.includes(role.code)}
                  isDisabled={isSaving}
                  onChange={(isSelected) =>
                    setSelected((current) =>
                      isSelected
                        ? [...current, role.code]
                        : current.filter((code) => code !== role.code))}
                >
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <span className="flex flex-col">
                      <span>{role.name}</span>
                      <span className="text-muted text-xs">{describe(role)}</span>
                    </span>
                  </Checkbox.Content>
                </Checkbox>
              ))}
            </div>
          </Modal.Body>
          <div className="flex justify-end gap-2 py-4">
            <Button variant="secondary" isDisabled={isSaving} onPress={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              isDisabled={isSaving}
              isPending={isSaving}
              onPress={() => onSubmit(selected)}
            >
              Сохранить
            </Button>
          </div>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
