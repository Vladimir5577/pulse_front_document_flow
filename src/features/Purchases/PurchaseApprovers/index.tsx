'use client';

import { ArrowDown, ArrowLeft, ArrowUp, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  addPurchaseApprover,
  fetchPurchaseApprovers,
  removePurchaseApprover,
  reorderPurchaseApprovers,
} from '@/redux/purchases/purchaseApproversThunk';
import type { PurchaseApprover } from '@/types/features/purchases';

import { PURCHASE_APPROVERS_ROLES, PURCHASE_NAV_LINK_CLASS } from '../constants';

/**
 * Справочник согласантов: кого директор увидит в разборе заявки и в каком порядке.
 *
 * Порядок правится стрелками, а не перетаскиванием: список короткий, а drag-n-drop
 * на тач-экране в таблице — отдельная морока без выигрыша.
 */
export default function PurchaseApprovers() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = PURCHASE_APPROVERS_ROLES.some((role) => userRoles.includes(role));

  const [approvers, setApprovers] = useState<PurchaseApprover[]>([]);
  const [isLoading, setLoading] = useState(true);
  const [isSaving, setSaving] = useState(false);
  const [isPickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (!canManage) {
      setLoading(false);
      return;
    }
    void dispatch(fetchPurchaseApprovers())
      .then(setApprovers)
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => setLoading(false));
  }, [canManage, dispatch]);

  const handleAdd = useCallback(
    async (userId: number) => {
      setSaving(true);
      try {
        setApprovers(await dispatch(addPurchaseApprover(userId)));
        toast.success('Согласант добавлен');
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
        title: 'Убрать из списка согласантов?',
        message: `${approver.user.name} больше не будет предлагаться директору. Заявки, где он уже согласант, это не затронет.`,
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

  if (!canManage) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для работы со справочником согласантов.
      </div>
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
          <Widget.Title>Согласанты закупок</Widget.Title>
          <Button size="sm" variant="primary" isPending={isSaving} onPress={() => setPickerOpen(true)}>
            <Plus className="size-4" />
            Добавить
          </Button>
        </Widget.Header>
        <Widget.Content>
          <p className="text-muted mb-4 text-xs">
            Директор видит этот список в разборе новых заявок и отмечает, кому отправить
            заявку на согласование. Порядок здесь — порядок в его модалке.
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
                <li key={approver.id} className="flex items-center gap-2 py-2">
                  <span className="text-muted w-6 text-sm">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{approver.user.name}</span>
                    {approver.user.position ? (
                      <span className="text-muted block truncate text-xs">{approver.user.position}</span>
                    ) : null}
                  </span>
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
        title="Кого добавить в согласанты"
        description="Клик по сотруднику добавляет его в конец списка."
        errorMessage="Не удалось добавить согласанта"
        isOpen={isPickerOpen}
        onAssign={async (user) => {
          await handleAdd(user.id);
        }}
        onOpenChange={setPickerOpen}
      />
    </div>
  );
}
