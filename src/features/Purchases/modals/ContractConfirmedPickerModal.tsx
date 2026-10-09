'use client';

import { Button, Modal, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseApprovedContracts } from '@/redux/purchases/purchasesThunk';
import type { PurchaseApprovedContract } from '@/types/features/purchases';

import { DEFAULT_PURCHASE_PAGE_SIZE } from '../constants';

export function ContractConfirmedPickerModal({
  isOpen,
  purchaseId,
  isDisabled,
  onOpenChange,
  onPick,
}: {
  isOpen: boolean;
  purchaseId: number;
  isDisabled: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (contractId: number) => void;
}) {
  const dispatch = useAppDispatch();
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PurchaseApprovedContract[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handle = setTimeout(() => {
      setSearch(searchDraft);
      setPage(1);
    }, 400);
    return () => clearTimeout(handle);
  }, [searchDraft]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    void dispatch(fetchPurchaseApprovedContracts({ page, search, confirmed: true, excludePurchaseId: purchaseId }))
      .then((data) => {
        if (!cancelled) {
          setItems(data.items);
          setTotal(data.pagination.total_items);
          setTotalPages(Math.max(1, data.pagination.total_pages));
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
  }, [dispatch, isOpen, page, purchaseId, search]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top">
        <Modal.Dialog className="max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Подтвержденные договоры</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <DocumentsFlowTextFilter
              aria-label="Поиск по договорам"
              placeholder="Название договора"
              value={searchDraft}
              onChange={setSearchDraft}
            />
            {loading ? (
              <div className="flex justify-center py-8">
                <Spinner size="lg" color="accent" />
              </div>
            ) : items.length === 0 ? (
              <div className="text-muted text-sm pt-5">
                Подтвержденных договоров нет.
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {items.map((item) => (
                  <li key={item.id}>
                    <Button
                      fullWidth
                      variant="ghost"
                      className="justify-start"
                      isDisabled={isDisabled}
                      onPress={() => onPick(item.id)}
                    >
                      <span className="min-w-0 truncate">{item.name}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {!loading && total > DEFAULT_PURCHASE_PAGE_SIZE ? (
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                totalItems={total}
                itemsPerPage={DEFAULT_PURCHASE_PAGE_SIZE}
                isLoading={loading}
                onPageChange={setPage}
              />
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
