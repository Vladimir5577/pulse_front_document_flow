'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Input, Label, Spinner, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseSettings, updatePurchaseSettings } from '@/redux/purchases/purchasesThunk';

import { PURCHASE_NAV_LINK_CLASS, PURCHASE_SETTINGS_ROLES } from '../constants';

/** Порог согласования директором. Меняют директор и админ. */
export default function PurchaseSettings() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = PURCHASE_SETTINGS_ROLES.some((role) => userRoles.includes(role));

  const [minAmount, setMinAmount] = useState('');
  const [isLoading, setLoading] = useState(false);
  const [isSaving, setSaving] = useState(false);

  useEffect(() => {
    if (!canManage) return;
    setLoading(true);
    void dispatch(fetchPurchaseSettings())
      .then((settings) => setMinAmount(String(settings.ceoApproveMinAmount)))
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => setLoading(false));
  }, [canManage, dispatch]);

  const parsed = Number(minAmount.replace(/\s/g, '').replace(',', '.'));
  const canSubmit = minAmount.trim() !== '' && Number.isFinite(parsed) && parsed >= 0;

  const handleSave = useCallback(async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      await dispatch(updatePurchaseSettings({ ceoApproveMinAmount: parsed }));
      toast.success('Настройки сохранены');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [canSubmit, dispatch, parsed]);

  if (!canManage) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для изменения настроек закупок.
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

      <Widget className="w-full max-w-lg">
        <Widget.Header className="py-3">
          <Widget.Title>Настройки закупок</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-4">
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner size="lg" color="accent" />
            </div>
          ) : (
            <>
              <TextField className="w-full">
                <Label>Заявки дешевле этой суммы не идут к директору</Label>
                <Input
                  autoFocus
                  fullWidth
                  inputMode="numeric"
                  placeholder="10000"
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
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="primary"
                  isDisabled={!canSubmit}
                  isPending={isSaving}
                  onPress={() => void handleSave()}
                >
                  Сохранить
                </Button>
              </div>
            </>
          )}
        </Widget.Content>
      </Widget>
    </div>
  );
}
