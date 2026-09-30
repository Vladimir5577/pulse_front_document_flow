'use client';

import { ArrowDown, ArrowLeft, ArrowUp, Plus, Shield, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppDispatch } from '@/redux/hooks';
import {
  addPurchaseApprover,
  fetchPurchaseApprovers,
  removePurchaseApprover,
  reorderPurchaseApprovers,
  setPurchaseApproverRoles,
} from '@/redux/purchases/purchaseApproversThunk';
import { fetchPurchaseRoles } from '@/redux/purchases/purchaseRolesThunk';
import type {
  PurchaseApprover,
  PurchaseChoice,
  PurchaseModuleRole,
} from '@/types/features/purchases';

import { PurchaseAccessGate } from '../../components/PurchaseAccessGate';
import { PURCHASE_NAV_LINK_CLASS } from '../../constants';
import { usePurchaseAccess } from '../../hooks/usePurchaseAccess';

import { PurchaseApproverRolesDialog } from './PurchaseApproverRolesDialog';

/**
 * Участники модуля: кого директор увидит в разборе заявки и какие функции модуля
 * у каждого.
 *
 * Ведёт админ, а не отдел закупок: вместе с человеком здесь выдаются полномочия,
 * и отдел закупок мог бы дописать их себе.
 *
 * Порядок правится стрелками, а не перетаскиванием: список короткий, а drag-n-drop
 * на тач-экране в таблице — отдельная морока без выигрыша.
 */
export default function PurchaseApprovers() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const { isAdmin, isLoaded: isAccessLoaded } = usePurchaseAccess();

  const [approvers, setApprovers] = useState<PurchaseApprover[]>([]);
  const [roles, setRoles] = useState<PurchaseModuleRole[]>([]);
  const [capabilities, setCapabilities] = useState<PurchaseChoice[]>([]);
  const [isLoading, setLoading] = useState(true);
  const [isSaving, setSaving] = useState(false);
  const [isPickerOpen, setPickerOpen] = useState(false);
  /** Кому правим функции; null — диалог закрыт. */
  const [rolesFor, setRolesFor] = useState<PurchaseApprover | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    void Promise.all([dispatch(fetchPurchaseApprovers()), dispatch(fetchPurchaseRoles())])
      .then(([items, rolesData]) => {
        setApprovers(items);
        setRoles(rolesData.items);
        setCapabilities(rolesData.capabilities);
      })
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => setLoading(false));
  }, [dispatch, isAdmin]);

  const handleSetRoles = useCallback(
    async (approver: PurchaseApprover, roleCodes: string[]) => {
      setSaving(true);
      try {
        setApprovers(await dispatch(setPurchaseApproverRoles(approver.id, roleCodes)));
        setRolesFor(null);
        toast.success('Функции обновлены');
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch],
  );

  const handleAdd = useCallback(
    async (userId: number) => {
      setSaving(true);
      try {
        setApprovers(await dispatch(addPurchaseApprover(userId)));
        toast.success('Участник добавлен');
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch],
  );

  const handleRemove = useCallback(
    async (approver: PurchaseApprover) => {
      const ok = await confirmDialog({
        title: 'Убрать из участников модуля?',
        message: `${approver.user.name} потеряет все функции модуля и больше не будет предлагаться директору. Заявки, где он уже согласант, это не затронет.`,
        confirmLabel: 'Убрать',
        danger: true,
      });
      if (!ok) {
        return;
      }

      setSaving(true);
      try {
        setApprovers(await dispatch(removePurchaseApprover(approver.id)));
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [confirmDialog, dispatch],
  );

  /** Сдвиг на одну позицию. Наверх у первого и вниз у последнего кнопок нет. */
  const handleMove = useCallback(
    async (index: number, direction: -1 | 1) => {
      const next = [...approvers];
      const target = index + direction;
      [next[index], next[target]] = [next[target], next[index]];

      // Показываем новый порядок сразу, ответ сервера потом его подтвердит:
      // ждать круга на каждое нажатие стрелки — раздражает.
      setApprovers(next);
      setSaving(true);
      try {
        setApprovers(await dispatch(reorderPurchaseApprovers(next.map((item) => item.id))));
      } catch {
        setApprovers(approvers);
      } finally {
        setSaving(false);
      }
    },
    [approvers, dispatch],
  );

  if (!isAccessLoaded || !isAdmin) {
    return (
      <PurchaseAccessGate
        isLoaded={isAccessLoaded}
        message="Состав участников модуля закупок ведёт администратор."
      />
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      <Button
        size="sm"
        variant="ghost"
        className={`mb-3 w-fit shrink-0 ${PURCHASE_NAV_LINK_CLASS}`}
        onPress={() => router.push('/purchases')}
      >
        <ArrowLeft className="size-4" />
        <span>Закупки</span>
      </Button>

      <Widget className="w-full max-w-2xl">
        <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
          <Widget.Title>Участники закупок</Widget.Title>
          <Button size="sm" variant="primary" isPending={isSaving} onPress={() => setPickerOpen(true)}>
            <Plus className="size-4" />
            Добавить
          </Button>
        </Widget.Header>
        <Widget.Content>
          <p className="text-muted mb-4 text-xs">
            Разбирающий видит этот список в разборе новых заявок и отмечает, кому
            отправить заявку на согласование. Порядок здесь — порядок в его модалке.
            Функции — это роли модуля: по ним заявка приходит на шаги маршрута, где стоит
            роль, и из них же директор выбирает согласантов на шагах с выбором людей.
            Отсюда берутся и права на справочники с конвейером.
          </p>

          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner size="lg" color="accent" />
            </div>
          ) : approvers.length === 0 ? (
            <p className="text-muted py-6 text-center text-sm">
              Список пуст — директор сможет только отправить заявку сразу в отдел закупок.
            </p>
          ) : (
            <ol className="divide-default-200 divide-y">
              {approvers.map((approver, index) => (
                <li key={approver.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="text-muted w-6 text-sm">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{approver.user.name}</span>
                    {approver.user.position ? (
                      <span className="text-muted block truncate text-xs">{approver.user.position}</span>
                    ) : null}
                    <span className="mt-1 flex flex-wrap gap-1">
                      {approver.roles.length === 0 ? (
                        <span className="text-muted text-xs">
                          Без функций — подпишет только там, где директор назовёт лично
                        </span>
                      ) : (
                        approver.roles.map((role) => (
                          <Chip key={role.code} size="sm" color="accent" variant="primary" className="text-white">
                            {role.name}
                          </Chip>
                        ))
                      )}
                    </span>
                  </span>
                  <ButtonIcon
                    label="Функции в модуле"
                    size="sm"
                    variant="ghost"
                    isDisabled={isSaving}
                    onPress={() => setRolesFor(approver)}
                  >
                    <Shield className="size-4" />
                  </ButtonIcon>
                  <ButtonIcon
                    label="Выше"
                    size="sm"
                    variant="ghost"
                    isDisabled={index === 0 || isSaving}
                    onPress={() => void handleMove(index, -1)}
                  >
                    <ArrowUp className="size-4" />
                  </ButtonIcon>
                  <ButtonIcon
                    label="Ниже"
                    size="sm"
                    variant="ghost"
                    isDisabled={index === approvers.length - 1 || isSaving}
                    onPress={() => void handleMove(index, 1)}
                  >
                    <ArrowDown className="size-4" />
                  </ButtonIcon>
                  <ButtonIcon
                    label="Убрать из списка"
                    size="sm"
                    variant="ghost"
                    isDisabled={isSaving}
                    onPress={() => void handleRemove(approver)}
                  >
                    <TrashBin className="size-4 text-danger" />
                  </ButtonIcon>
                </li>
              ))}
            </ol>
          )}
        </Widget.Content>
      </Widget>

      <UserAssignDialog
        title="Кого добавить в участники"
        description="Клик по сотруднику добавляет его в конец списка. Функции задаются отдельно."
        errorMessage="Не удалось добавить участника"
        isOpen={isPickerOpen}
        onAssign={async (user) => {
          await handleAdd(user.id);
        }}
        onOpenChange={setPickerOpen}
      />

      <PurchaseApproverRolesDialog
        approver={rolesFor}
        roles={roles}
        capabilities={capabilities}
        isSaving={isSaving}
        onOpenChange={(open) => {
          if (!open) setRolesFor(null);
        }}
        onSubmit={(roleCodes) => {
          if (rolesFor !== null) void handleSetRoles(rolesFor, roleCodes);
        }}
      />
    </div>
  );
}
