'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Spinner, Tabs } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseRoutes, savePurchaseRoute } from '@/redux/purchases/purchaseRoutesThunk';
import type {
  PurchaseChoice,
  PurchaseRequestKind,
  PurchaseRoute,
  PurchaseRouteStepPayload,
} from '@/types/features/purchases';

import { PurchaseAccessGate } from '../components/PurchaseAccessGate';
import { PURCHASE_NAV_LINK_CLASS } from '../constants';
import { usePurchaseAccess } from '../usePurchaseAccess';

import { PurchaseRouteEditor } from './PurchaseRouteEditor';

/**
 * Маршруты согласования: из каких шагов пойдут новые заявки.
 *
 * Ведёт админ, а не отдел закупок: тот, кто меняет маршрут, решает, кого в
 * закупках вообще спрашивают, — это сильнее любой настройки модуля.
 *
 * Вид заявки остаётся кнопкой создания — быстрая или обычная. Здесь задаётся
 * только состав шагов каждого из двух маршрутов, выбора маршрута при подаче нет.
 */
export default function PurchaseRoutes() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { isAdmin, isLoaded: isAccessLoaded } = usePurchaseAccess();

  const [routes, setRoutes] = useState<PurchaseRoute[]>([]);
  const [roles, setRoles] = useState<PurchaseChoice[]>([]);
  const [purposes, setPurposes] = useState<PurchaseChoice[]>([]);
  const [fileTypes, setFileTypes] = useState<PurchaseChoice[]>([]);
  const [isLoading, setLoading] = useState(true);
  const [isSaving, setSaving] = useState(false);

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    void dispatch(fetchPurchaseRoutes())
      .then((data) => {
        setRoutes(data.items);
        setRoles(data.roles);
        setPurposes(data.purposes);
        setFileTypes(data.fileTypes);
      })
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => setLoading(false));
  }, [dispatch, isAdmin]);

  /** Ответ приходит одним маршрутом — подменяем в списке только его. */
  const replace = useCallback((saved: PurchaseRoute) => {
    setRoutes((current) => current.map((route) => (route.kind === saved.kind ? saved : route)));
  }, []);

  const handleSave = useCallback(
    async (kind: PurchaseRequestKind, steps: PurchaseRouteStepPayload[]) => {
      setSaving(true);
      try {
        replace(await dispatch(savePurchaseRoute(kind, steps)));
        toast.success('Маршрут сохранён — по нему пойдут новые заявки');
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch, replace],
  );

  if (!isAccessLoaded || !isAdmin) {
    return (
      <PurchaseAccessGate
        isLoaded={isAccessLoaded}
        message="Маршруты согласования ведёт администратор."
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

      <Widget className="w-full max-w-3xl">
        <Widget.Header className="py-3">
          <Widget.Title>Маршруты согласования</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          <p className="text-muted mb-4 text-xs">
            Маршрут определяет кнопка создания: быстрая заявка идёт по одному, обычная по
            другому. Здесь задаётся, из каких шагов каждый состоит. Шаг адресуется роли
            модуля, а «что на шаге делают» — то, что спрашивает логика: на ресёрче правят
            поставщика и цены, с разбора директор назначает замов. Пока маршрут не собран,
            заявки этого вида подать нельзя — типового маршрута в коде модуль не держит.
          </p>

          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner size="lg" color="accent" />
            </div>
          ) : (
            <Tabs>
              <Tabs.ListContainer>
                <Tabs.List aria-label="Виды заявок">
                  {routes.map((route) => (
                    <Tabs.Tab key={route.kind} id={route.kind}>
                      {route.name}
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  ))}
                </Tabs.List>
              </Tabs.ListContainer>

              {routes.map((route) => (
                <Tabs.Panel key={route.kind} id={route.kind} className="pt-4">
                  <PurchaseRouteEditor
                    route={route}
                    roles={roles}
                    purposes={purposes}
                    fileTypes={fileTypes}
                    isSaving={isSaving}
                    onSave={(steps) => void handleSave(route.kind, steps)}
                  />
                </Tabs.Panel>
              ))}
            </Tabs>
          )}
        </Widget.Content>
      </Widget>
    </div>
  );
}
