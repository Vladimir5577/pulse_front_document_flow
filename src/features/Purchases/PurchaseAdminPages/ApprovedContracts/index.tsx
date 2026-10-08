'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Spinner, Table, Tag, TagGroup } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Selection } from 'react-aria-components';

import { Pagination } from '@/components/Pagination';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { cn, formatDate } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseApprovedContracts } from '@/redux/purchases/purchasesThunk';
import type { PurchaseApprovedContract, PurchaseContractApprover } from '@/types/features/purchases';

import { PurchaseAccessGate } from '../../components/PurchaseAccessGate';
import { DEFAULT_PURCHASE_PAGE_SIZE, PURCHASE_NAV_LINK_CLASS } from '../../constants';
import { usePurchaseAccess } from '../../hooks/usePurchaseAccess';

const CONTRACT_FILTERS = [
  { id: 'confirmed', label: 'Подтвержденные' },
  { id: 'all', label: 'Все' },
] as const;

function Approver({ mark }: { mark: PurchaseContractApprover | null }) {
  if (mark == null) {
    return <span className="text-muted">—</span>;
  }

  return <span>{mark.name}, {formatDate(mark.decidedAt)}</span>;
}

/** Договоры, по которым утвердили рецензии. Ведёт отдел закупок. */
export default function ApprovedContracts() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { can, isLoaded } = usePurchaseAccess();
  const canView = can('MANAGE_DICTIONARIES');
  const [items, setItems] = useState<PurchaseApprovedContract[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [onlyConfirmed, setOnlyConfirmed] = useState(false);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const handle = setTimeout(() => {
      setSearch(searchDraft);
      setPage(1);
    }, 400);
    return () => clearTimeout(handle);
  }, [searchDraft]);

  useEffect(() => {
    if (!canView) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    void dispatch(fetchPurchaseApprovedContracts({ page, search, confirmed: onlyConfirmed }))
      .then((data) => {
        if (!cancelled) {
          setItems(data.items);
          setTotal(data.pagination.total_items);
          setTotalPages(Math.max(1, data.pagination.total_pages));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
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
  }, [canView, dispatch, onlyConfirmed, page, search]);

  if (!isLoaded || !canView) {
    return (
      <PurchaseAccessGate
        isLoaded={isLoaded}
        message="Недостаточно прав для просмотра подтвержденных договоров."
      />
    );
  }

  const handleFilter = (keys: Selection) => {
    const id = keys === 'all' ? 'all' : [...keys][0];
    setOnlyConfirmed(id === 'confirmed');
    setPage(1);
  };

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <Button
        size="sm"
        variant="ghost"
        className={`mb-3 w-fit shrink-0 ${PURCHASE_NAV_LINK_CLASS}`}
        onPress={() => router.push('/purchases')}
      >
        <ArrowLeft className="size-4" />
        <span>Закупки</span>
      </Button>
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="w-full min-w-0 sm:w-56">
            <DocumentsFlowTextFilter
              aria-label="Поиск по договорам"
              placeholder="Название договора"
              value={searchDraft}
              onChange={setSearchDraft}
            />
          </div>
        </div>
        <TagGroup
          aria-label="Фильтр договоров"
          className="shrink-0"
          selectionMode="single"
          selectedKeys={new Set([onlyConfirmed ? 'confirmed' : 'all'])}
          onSelectionChange={handleFilter}
        >
          <TagGroup.List className="flex flex-wrap gap-1.5">
            {CONTRACT_FILTERS.map((filter) => (
              <Tag key={filter.id} id={filter.id} textValue={filter.label}>
                {filter.label}
              </Tag>
            ))}
          </TagGroup.List>
        </TagGroup>

        {failed ? (
          <p className="text-danger shrink-0 text-sm" role="alert">Не удалось загрузить список.</p>
        ) : null}

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-16">
              <Spinner size="lg" color="accent" />
            </div>
          ) : null}
          {!loading && !failed && items.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Title>Договоров нет</EmptyState.Title>
                <EmptyState.Description>По текущим фильтрам договоры отсутствуют.</EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}
          {!loading && items.length > 0 ? (
            <Table
              variant="primary"
              className="lg:h-full lg:min-h-0 lg:[grid-template-rows:minmax(0,1fr)]"
            >
              <Table.ScrollContainer className="overflow-x-auto lg:max-h-full lg:overflow-y-auto">
                <Table.Content aria-label="Договоры" className="w-full min-w-fit">
                  <Table.Header className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10">
                    <Table.Column isRowHeader className="min-w-0">Название договора</Table.Column>
                    <Table.Column>Загрузил</Table.Column>
                    <Table.Column>Утверждено Юротделом</Table.Column>
                    <Table.Column>Утверждено Бухгалтерией</Table.Column>
                    <Table.Column>Утверждено Профзамом</Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {items.map((item, index) => (
                      <Table.Row
                        key={item.id}
                        id={String(item.id)}
                        className={cn(
                          'group/row cursor-pointer',
                          index === items.length - 1 && '[&_td]:border-b-0',
                        )}
                        onAction={() => router.push(`/purchases/${item.purchaseId}`)}
                      >
                        <Table.Cell className="max-w-0 min-w-0 font-medium">
                          <span className="block min-w-0 max-w-[420px] truncate underline-offset-2 group-hover/row:underline">
                            {item.name}
                          </span>
                        </Table.Cell>
                        <Table.Cell>
                          <Approver mark={item.uploadedBy
                            ? { name: item.uploadedBy.name, decidedAt: item.createdAt }
                            : null}
                          />
                        </Table.Cell>
                        <Table.Cell><Approver mark={item.approvedByLegal} /></Table.Cell>
                        <Table.Cell><Approver mark={item.approvedByAccounting} /></Table.Cell>
                        <Table.Cell><Approver mark={item.approvedByDeputy} /></Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          ) : null}
        </div>

        {!loading && total > 0 ? (
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={DEFAULT_PURCHASE_PAGE_SIZE}
            isLoading={loading}
            onPageChange={setPage}
          />
        ) : null}
      </Widget>
    </div>
  );
}
