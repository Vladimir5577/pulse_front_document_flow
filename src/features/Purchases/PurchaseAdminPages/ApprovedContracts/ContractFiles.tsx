'use client';

import { Modal, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';

import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseContractFiles } from '@/redux/purchases/purchasesThunk';
import type { PurchaseApprovedContract, PurchaseChoice } from '@/types/features/purchases';

export function ContractFiles({
  contract,
  onClose,
  onOpen,
}: {
  contract: PurchaseApprovedContract;
  onClose: () => void;
  onOpen: (contractId: number, purchaseId: number | null, id: number, name: string) => void;
}) {
  const dispatch = useAppDispatch();
  const [items, setItems] = useState<Array<{ id: number; name: string; purchaseId: number | null; type: PurchaseChoice }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void dispatch(fetchPurchaseContractFiles(contract.id))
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
        <Modal.Dialog className="max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="min-w-0 truncate" title={contract.name}>Файлы</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            {loading ? (
              <div className="flex justify-center py-8">
                <Spinner size="lg" color="accent" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-foreground text-sm">Файлов нет.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {items.map((file) => (
                  <li key={file.id}>
                    <button
                      type="button"
                      className="text-primary block w-full cursor-pointer truncate text-left underline-offset-2 hover:underline"
                      title={file.name}
                      onClick={() => onOpen(contract.id, file.purchaseId, file.id, file.name)}
                    >
                      {file.type.label}: {file.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
