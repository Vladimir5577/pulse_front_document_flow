'use client';

import { ListUl } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseDecisionRequired } from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail } from '@/types/features/purchases';

export function PurchaseDecisionInboxButton({
  count,
  loaded,
  onPress,
  pendingLabel = 'Нужно решение',
  emptyLabel = 'Заявок на решение нет',
  className = 'mb-3 shrink-0',
}: {
  count: number;
  loaded: boolean;
  onPress: () => void;
  pendingLabel?: string;
  emptyLabel?: string;
  className?: string;
}) {
  return (
    <Button
      fullWidth
      variant={count === 0 ? 'secondary' : 'primary'}
      size="lg"
      className={`disabled:!opacity-100 aria-disabled:!opacity-100 ${className}`}
      isPending={!loaded}
      isDisabled={count === 0 && loaded}
      onPress={onPress}
    >
      {({ isPending }) => (
        isPending ? <Spinner color="current" size="sm" /> : (
          <>
            <ListUl className="size-5" />
            {count > 0 ? `${pendingLabel} (${count})` : emptyLabel}
          </>
        )
      )}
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
  const ticket = useRef(0);

  const load = useCallback(() => {
    if (!enabled) {
      return;
    }
    const id = ++ticket.current;
    setQueueLoading(true);
    void dispatch(fetchPurchaseDecisionRequired())
      .then((items) => {
        if (ticket.current === id) {
          setQueue(items);
        }
      })
      .catch(() => {
        // apiFetch показывает toast
      })
      .finally(() => {
        if (ticket.current !== id) {
          return;
        }
        setQueueLoading(false);
        setQueueLoaded(true);
      });
  }, [dispatch, enabled]);

  useEffect(load, [load]);

  const open = useCallback((purchaseId?: number, fallback?: PurchaseDetail) => {
    const id = ++ticket.current;
    setFocusId(purchaseId ?? null);
    setOpen(true);
    setQueueLoading(true);
    void dispatch(fetchPurchaseDecisionRequired())
      .then((items) => {
        if (ticket.current !== id) {
          return;
        }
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
        if (ticket.current === id && fallback && fallback.id === purchaseId) {
          setQueue([fallback]);
        }
      })
      .finally(() => {
        if (ticket.current !== id) {
          return;
        }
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

/** `?decision=1` после рецензии: открыть «Нужно решение» на этой заявке. Флаг в адресе остаётся. */
export function useOpenDecisionFromUrl(open: (purchaseId?: number) => void, purchaseId: number | null) {
  const searchParams = useSearchParams();
  const opened = useRef(false);

  useEffect(() => {
    if (purchaseId == null || searchParams.get('decision') !== '1' || opened.current) {
      return;
    }
    opened.current = true;
    open(purchaseId);
  }, [open, purchaseId, searchParams]);
}
