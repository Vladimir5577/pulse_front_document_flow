'use client';

import { Modal, Spinner } from '@heroui/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseContractRequests } from '@/redux/purchases/purchasesThunk';
import type { PurchaseApprovedContract } from '@/types/features/purchases';

import { formatPurchaseAmount, formatPurchaseNumber } from '../../utils/utils';

export function ContractRequests({
  contract,
  onClose,
}: {
  contract: PurchaseApprovedContract;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const [items, setItems] = useState<Array<{
    id: number;
    title: string;
    total: number;
    items: Array<{ name: string; quantity: number; amount: number }>;
  }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void dispatch(fetchPurchaseContractRequests(contract.id))
      .then((rows) => {
        if (!cancelled) {
          setItems(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [contract.id, dispatch]);

  return (
    <Modal.Backdrop isOpen onOpenChange={(open) => { if (!open) onClose(); }}>
      <Modal.Container placement="top">
        <Modal.Dialog className="max-w-xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="min-w-0 truncate" title={contract.name}>Заявки</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            {loading ? (
              <div className="flex justify-center py-8">
                <Spinner size="lg" color="accent" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-foreground text-sm">Заявок нет.</p>
            ) : (
              <div className="flex flex-col gap-4">
                <ul className="flex flex-col gap-4">
                  {items.map((request) => (
                    <li key={request.id} className="flex flex-col gap-1">
                      <Link
                        href={`/purchases/${request.id}`}
                        className="text-accent block truncate underline-offset-2 hover:underline"
                        title={request.title}
                      >
                      №{request.id} {request.title}
                      </Link>
                      {request.items.length === 0 ? (
                        <p className="text-foreground pl-3 text-xs">Позиций нет.</p>
                      ) : (
                        <div className="text-foreground grid grid-cols-[minmax(0,1fr)_4.5rem_7rem] gap-x-3 gap-y-0.5 pl-3 text-sm">
                          <span />
                          <span className="text-right text-xs">Кол-во</span>
                          <span className="text-right text-xs">Сумма</span>
                          {request.items.map((line, index) => (
                            <div key={`${request.id}-${index}`} className="col-span-3 grid grid-cols-subgrid">
                              <span className="truncate" title={line.name}>{line.name}</span>
                              <span className="text-right tabular-nums">{formatPurchaseNumber(line.quantity)}</span>
                              <span className="text-right tabular-nums">{formatPurchaseAmount(line.amount)}</span>
                            </div>
                          ))}
                          <span className="font-medium">Всего</span>
                          <span />
                          <span className="text-right font-medium tabular-nums">{formatPurchaseAmount(request.total)}</span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="text-foreground grid grid-cols-[minmax(0,1fr)_4.5rem_7rem] gap-x-3 border-t pt-2 pl-3 text-sm font-semibold">
                  <span className="col-span-2">Всего по заявкам</span>
                  <span className="text-right tabular-nums">
                    {formatPurchaseAmount(items.reduce((sum, request) => sum + request.total, 0))}
                  </span>
                </div>
              </div>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
