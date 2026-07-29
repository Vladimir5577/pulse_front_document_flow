'use client';

import { Gear } from '@gravity-ui/icons';
import { Button, Input, Label, Modal, TextField } from '@heroui/react';
import { useCallback, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseSettings, updatePurchaseSettings } from '@/redux/purchases/purchasesThunk';

/** Настройки модуля меняют директор и админ портала; отдел закупок ведёт справочник категорий. */
const SETTINGS_ROLES = ['ROLE_PURCHASE_DIRECTOR', 'ROLE_ADMIN'];

/**
 * Кнопка-шестерёнка с диалогом настроек закупок.
 * Сама решает, показываться ли: вызывающему коду роли проверять не нужно.
 */
export function PurchaseSettingsDialog() {
  const dispatch = useAppDispatch();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = SETTINGS_ROLES.some((role) => userRoles.includes(role));

  const [isOpen, setOpen] = useState(false);
  const [minAmount, setMinAmount] = useState('');
  const [isLoading, setLoading] = useState(false);
  const [isSaving, setSaving] = useState(false);

  const handleOpenChange = useCallback((open: boolean) => {
    setOpen(open);
    if (!open) {
      return;
    }
    // Значение тянем на открытии: настройка редкая, держать её в сторе незачем
    setLoading(true);
    void dispatch(fetchPurchaseSettings())
      .then((settings) => setMinAmount(String(settings.ceoApproveMinAmount)))
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => setLoading(false));
  }, [dispatch]);

  const parsed = Number(minAmount.replace(/\s/g, '').replace(',', '.'));
  const canSubmit = minAmount.trim() !== '' && Number.isFinite(parsed) && parsed >= 0;

  const handleSave = useCallback(async () => {
    if (!canSubmit) {
      return;
    }
    setSaving(true);
    try {
      await dispatch(updatePurchaseSettings({ ceoApproveMinAmount: parsed }));
      toast.success('Настройки сохранены');
      setOpen(false);
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [canSubmit, dispatch, parsed]);

  if (!canManage) {
    return null;
  }

  return (
    <>
      <ButtonIcon
        label="Настройки закупок"
        size="sm"
        variant="secondary"
        onPress={() => handleOpenChange(true)}
      >
        <Gear className="size-4" />
      </ButtonIcon>

      <Modal.Backdrop isOpen={isOpen} onOpenChange={handleOpenChange}>
        <Modal.Container placement="center">
          <Modal.Dialog className="max-w-md">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Настройки закупок</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <div className="flex flex-col gap-4 p-1">
                <TextField className="w-full">
                  <Label>Заявки дешевле этой суммы не идут к директору</Label>
                  <Input
                    autoFocus
                    fullWidth
                    inputMode="numeric"
                    disabled={isLoading}
                    placeholder={isLoading ? 'Загрузка…' : '10000'}
                    value={minAmount}
                    onChange={(event) => setMinAmount(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && canSubmit) {
                        event.preventDefault();
                        void handleSave();
                      }
                    }}
                  />
                </TextField>
                <p className="text-muted text-xs">
                  Такие заявки согласуются автоматически после подтверждения всеми согласантами.
                  0 — все заявки идут к директору.
                </p>
              </div>
            </Modal.Body>
            <div className="flex justify-end gap-2 px-1 py-4">
              <Button type="button" variant="secondary" onPress={() => setOpen(false)}>
                Отмена
              </Button>
              <Button
                type="button"
                variant="primary"
                isDisabled={!canSubmit || isLoading}
                isPending={isSaving}
                onPress={() => void handleSave()}
              >
                Сохранить
              </Button>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
