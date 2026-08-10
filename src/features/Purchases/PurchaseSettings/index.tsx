'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Input, Label, Spinner, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseSettings, updatePurchaseSettings } from '@/redux/purchases/purchasesThunk';

import {
  PURCHASE_CEO_THRESHOLD_ROLES,
  PURCHASE_FAST_LIMIT_ROLES,
  PURCHASE_NAV_LINK_CLASS,
  PURCHASE_SETTINGS_ROLES,
} from '../constants';
import { formatPurchaseAmount } from '../utils';

const parseAmount = (raw: string): number => Number(raw.replace(/\s/g, '').replace(',', '.'));
const isValidAmount = (raw: string): boolean => {
  const parsed = parseAmount(raw);
  return raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 0;
};

/**
 * Два независимых числа с разными владельцами.
 *
 * Они друг друга НЕ ограничивают: потолок быстрых 20 000 при пороге директора
 * 5 000 — штатная ситуация, быстрая заявка на 8 000 просто получит в маршруте
 * шаг директора. «Быстрая» — это форма, а не длина маршрута.
 */
export default function PurchaseSettings() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);

  const canOpen = PURCHASE_SETTINGS_ROLES.some((role) => userRoles.includes(role));
  const canEditThreshold = PURCHASE_CEO_THRESHOLD_ROLES.some((role) => userRoles.includes(role));
  const canEditFastLimit = PURCHASE_FAST_LIMIT_ROLES.some((role) => userRoles.includes(role));

  const [ceoAmount, setCeoAmount] = useState('');
  const [fastAmount, setFastAmount] = useState('');
  const [isLoading, setLoading] = useState(false);
  const [isSaving, setSaving] = useState(false);

  useEffect(() => {
    if (!canOpen) return;
    setLoading(true);
    void dispatch(fetchPurchaseSettings())
      .then((settings) => {
        setCeoAmount(String(settings.ceoApproveMinAmount));
        setFastAmount(String(settings.fastMaxAmount));
      })
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => setLoading(false));
  }, [canOpen, dispatch]);

  const canSubmit =
    (canEditThreshold ? isValidAmount(ceoAmount) : true)
    && (canEditFastLimit ? isValidAmount(fastAmount) : true);

  const handleSave = useCallback(async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      // Шлём только то, что этому человеку разрешено менять: сервер на чужой
      // ключ ответит 403, и сохранение упало бы целиком
      await dispatch(
        updatePurchaseSettings({
          ...(canEditThreshold ? { ceoApproveMinAmount: parseAmount(ceoAmount) } : {}),
          ...(canEditFastLimit ? { fastMaxAmount: parseAmount(fastAmount) } : {}),
        }),
      );
      toast.success('Настройки сохранены');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [canEditFastLimit, canEditThreshold, canSubmit, ceoAmount, dispatch, fastAmount]);

  if (!canOpen) {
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
        <Widget.Content className="space-y-6">
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner size="lg" color="accent" />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <TextField className="w-full" isDisabled={!canEditThreshold}>
                  <Label>Порог согласования директором</Label>
                  <Input
                    fullWidth
                    inputMode="numeric"
                    placeholder="10000"
                    value={ceoAmount}
                    onChange={(event) => setCeoAmount(event.target.value)}
                  />
                </TextField>
                <p className="text-muted text-xs">
                  От этой суммы шаг директора появляется в маршруте и удалить его нельзя.
                  0 — директор согласует всё. Меняет директор.
                </p>
              </div>

              <div className="space-y-2">
                <TextField className="w-full" isDisabled={!canEditFastLimit}>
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
                  До этой суммы доступна короткая форма. Меняет отдел закупок.
                </p>
              </div>

              {isValidAmount(ceoAmount) && isValidAmount(fastAmount)
                && parseAmount(fastAmount) > parseAmount(ceoAmount) ? (
                  <p className="text-muted text-xs">
                    Быстрые заявки дороже {formatPurchaseAmount(parseAmount(ceoAmount))} тоже
                    пойдут к директору — короткая форма на длину маршрута не влияет. Это
                    нормально, а не ошибка настройки.
                  </p>
                ) : null}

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
