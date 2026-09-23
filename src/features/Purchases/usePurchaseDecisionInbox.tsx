'use client';

import { ListUl } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseDecisionRequired } from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail } from '@/types/features/purchases';

export function PurchaseDecisionInboxButton({
  count,
  loaded,
  loading,
  onPress,
}: {
  count: number;
  loaded: boolean;
  loading: boolean;
  onPress: () => void;
}) {
  return (
    <Button
      fullWidth
      variant={count === 0 ? 'secondary' : 'primary'}
      size="lg"
      className="mb-3 shrink-0 disabled:!opacity-100 aria-disabled:!opacity-100"
      isPending={loading}
      isDisabled={count === 0 && loaded}
      onPress={onPress}
    >
      <ListUl className="size-5" />
      {count > 0 ? `Нужно решение (${count})` : 'Заявок на решение нет'}
    </Button>
  );
}

export function usePurchaseDecisionInbox(options?: {
  onDecided?: (purchaseId: number) => void;
  /** false — не грузить: родитель ещё выбирает вид и inbox живёт в другом дереве. */
  enabled?: boolean;
}) {
  const dispatch = useAppDispatch();
  const onDecided = options?.onDecided;
  const enabled = options?.enabled !== false;

  const [queue, setQueue] = useState<PurchaseDetail[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueLoaded, setQueueLoaded] = useState(false);
  const [isOpen, setOpen] = useState(false);
  const [focusId, setFocusId] = useState<number | null>(null);

  const load = useCallback(() => {
    if (!enabled) {
      return;
    }
    setQueueLoading(true);
    void dispatch(fetchPurchaseDecisionRequired())
      .then(setQueue)
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => {
        setQueueLoading(false);
        setQueueLoaded(true);
      });
  }, [dispatch, enabled]);

  useEffect(load, [load]);

  const open = useCallback((purchaseId?: number, fallback?: PurchaseDetail) => {
    setFocusId(purchaseId ?? null);
    setOpen(true);
    setQueueLoading(true);
    void dispatch(fetchPurchaseDecisionRequired())
      .then((items) => {
        if (
          purchaseId != null
          && !items.some((item) => item.id === purchaseId)
          && fallback?.id === purchaseId
        ) {
          setQueue([fallback, ...items]);
          return;
        }
        setQueue(items);
      })
      .catch(() => {
        if (fallback && fallback.id === purchaseId) {
          setQueue([fallback]);
        }
      })
      .finally(() => {
        setQueueLoading(false);
        setQueueLoaded(true);
      });
  }, [dispatch]);

  const handleDecided = useCallback(
    (purchaseId: number) => {
      setQueue((current) => current.filter((item) => item.id !== purchaseId));
      onDecided?.(purchaseId);
    },
    [onDecided],
  );

  const handlePurchaseUpdated = useCallback((purchase: PurchaseDetail) => {
    setQueue((current) => current.map((item) => (item.id === purchase.id ? purchase : item)));
  }, []);

  return {
    queue,
    queueLoading,
    queueLoaded,
    isOpen,
    setOpen,
    focusId,
    open,
    handleDecided,
    handlePurchaseUpdated,
  };
}
