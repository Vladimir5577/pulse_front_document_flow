'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Input, Label, Spinner, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseSettings, updatePurchaseSettings } from '@/redux/purchases/purchasesThunk';

import { PurchaseAccessGate } from '../components/PurchaseAccessGate';
import { PURCHASE_NAV_LINK_CLASS } from '../constants';
import { usePurchaseAccess } from '../usePurchaseAccess';

const parseAmount = (raw: string): number => Number(raw.replace(/\s/g, '').replace(',', '.'));
const isValidAmount = (raw: string): boolean => {
  const parsed = parseAmount(raw);
  return raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 0;
};

/**
 * Единственная настройка модуля: до какой суммы доступна короткая форма.
 * Маршрут от суммы не зависит — быстрая идёт в отдел закупок, обычная к директору.
 */
export default function PurchaseSettings() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { can, isLoaded: isAccessLoaded } = usePurchaseAccess();

  /**
   * Потолок быстрой заявки — регламент отдела закупок, он же единственная
   * настройка модуля. Право на него то же, что на справочники: маршрут от суммы
   * не зависит, порога директора нет.
   */
  const canOpen = can('MANAGE_DICTIONARIES');

  const [fastAmount, setFastAmount] = useState('');
  const [isLoading, setLoading] = useState(false);
  const [isSaving, setSaving] = useState(false);

  useEffect(() => {
    if (!canOpen) return;
    setLoading(true);
    void dispatch(fetchPurchaseSettings())
      .then((settings) => {
        setFastAmount(String(settings.fastMaxAmount));
      })
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => setLoading(false));
  }, [canOpen, dispatch]);

  const canSubmit = isValidAmount(fastAmount);

  const handleSave = useCallback(async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      await dispatch(updatePurchaseSettings({ fastMaxAmount: parseAmount(fastAmount) }));
      toast.success('Настройки сохранены');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [canSubmit, dispatch, fastAmount]);

  if (!isAccessLoaded || !canOpen) {
    return (
      <PurchaseAccessGate
        isLoaded={isAccessLoaded}
        message="Недостаточно прав для изменения настроек закупок."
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

      <Widget className="w-full max-w-lg">
        <Widget.Header className="py-3">
          <Widget.Title>Настройки закупок</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-6">
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner size="lg" color="accent" />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <TextField className="w-full">
                  <Label>Потолок быстрой заявки</Label>
                  <Input
                    fullWidth
                    inputMode="numeric"
                    placeholder="10000"
                    value={fastAmount}
                    onChange={(event) => setFastAmount(event.target.value)}
                  />
                </TextField>
                <p className="text-muted text-xs">
                  До этой суммы доступна короткая форма. Быстрая заявка идёт сразу
                  в отдел закупок, обычная — к директору.
                </p>
              </div>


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
