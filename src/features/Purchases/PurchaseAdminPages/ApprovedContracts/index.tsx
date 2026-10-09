'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, ListBox, Select, Spinner, Table, Tag, TagGroup } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Selection } from 'react-aria-components';

import { Pagination } from '@/components/Pagination';
import { canPreviewDocumentFile } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { FilePreview, fileKind } from '@/features/Purchases/PurchaseDetail/FilePreview';
import { downloadAuthedFile } from '@/lib/download';
import { formatDate } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseApprovedContracts, updatePurchaseContractStatus } from '@/redux/purchases/purchasesThunk';
import type { PurchaseApprovedContract, PurchaseChoice, PurchaseContractApprover, PurchaseFile } from '@/types/features/purchases';

import { PurchaseAccessGate } from '../../components/PurchaseAccessGate';
import { DEFAULT_PURCHASE_PAGE_SIZE, PURCHASE_CONTRACT_STATUS_CHOICES, PURCHASE_NAV_LINK_CLASS } from '../../constants';
import { usePurchaseAccess } from '../../hooks/usePurchaseAccess';

const CONTRACT_FILTERS = [
  { id: 'confirmed', label: 'Подтвержденные' },
  { id: 'all', label: 'Все' },
] as const;

function previewFile(purchaseId: number, id: number, name: string): PurchaseFile {
  const dot = name.lastIndexOf('.');
  return {
    id,
    originalName: name,
    extension: dot >= 0 ? name.slice(dot + 1).toLowerCase() : '',
    type: { value: 'CONTRACT', label: 'Договор' },
    color: null,
    contractFileId: null,
    uploadedBy: null,
    createdAt: null,
    canDelete: false,
    canRename: false,
    canEdit: false,
    downloadUrl: `/spa/api/purchases/${purchaseId}/files/${id}/download`,
  };
}

function Approver({ mark }: { mark: PurchaseContractApprover | null }) {
  if (mark == null) {
    return <span className="text-muted">—</span>;
  }

  return <span>{mark.name}, {formatDate(mark.decidedAt)}</span>;
}

function ContractStatus({
  status,
  onChange,
}: {
  status: PurchaseChoice;
  onChange: (status: string) => void;
}) {
  return (
    <Select
      aria-label="Статус договора"
      className="w-44"
      value={status.value}
      onChange={(next: Key | null) => {
        if (next != null && next !== status.value) {
          onChange(String(next));
        }
      }}
    >
      <Select.Trigger className="min-w-0">
        <Select.Value className="min-w-0 truncate" />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox aria-label="Статус договора">
          {PURCHASE_CONTRACT_STATUS_CHOICES.map((choice) => (
            <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
              <span className="min-w-0 truncate">{choice.label}</span>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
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
  const [preview, setPreview] = useState<{ purchaseId: number; file: PurchaseFile } | null>(null);

  const openPreview = (purchaseId: number, id: number, name: string) => {
    const file = previewFile(purchaseId, id, name);
    if (!canPreviewDocumentFile(fileKind(file))) {
      void downloadAuthedFile(file.downloadUrl, file.originalName);
      return;
    }
    setPreview({ purchaseId, file });
  };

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

  const changeStatus = async (item: PurchaseApprovedContract, status: string) => {
    try {
      const next = await dispatch(updatePurchaseContractStatus(item.id, status));
      setItems((current) => current.flatMap((row) => {
        if (row.id !== item.id) {
          return [row];
        }
        if (onlyConfirmed && next.value !== 'ACTIVE') {
          return [];
        }
        return [{ ...row, status: next, confirmed: next.value === 'ACTIVE' }];
      }));
      if (onlyConfirmed && next.value !== 'ACTIVE') {
        setTotal((current) => Math.max(0, current - 1));
      }
    } catch {
      // apiFetch показывает toast
    }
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
                    <Table.Column isRowHeader className="w-[280px] max-w-[280px]">Название договора</Table.Column>
                    <Table.Column>Статус</Table.Column>
                    <Table.Column>Подписанный договор</Table.Column>
                    <Table.Column>Связанные заявки</Table.Column>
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
                        className={index === items.length - 1 ? '[&_td]:border-b-0' : undefined}
                      >
                        <Table.Cell className="w-[280px] max-w-[280px] font-medium">
                          <button
                            type="button"
                            title={item.name}
                            className="block w-full max-w-[280px] cursor-pointer truncate text-left underline-offset-2 hover:underline"
                            onClick={() => openPreview(item.purchaseId, item.fileId, item.name)}
                          >
                            {item.name}
                          </button>
                        </Table.Cell>
                        <Table.Cell>
                          <ContractStatus
                            status={item.status}
                            onChange={(status) => void changeStatus(item, status)}
                          />
                        </Table.Cell>
                        <Table.Cell className="max-w-0 min-w-0">
                          {item.signedContracts.length === 0 ? (
                            <span className="text-muted">—</span>
                          ) : (
                            <span className="flex min-w-0 max-w-[280px] flex-col gap-0.5">
                              {item.signedContracts.map((file) => (
                                <button
                                  key={file.id}
                                  type="button"
                                  className="cursor-pointer truncate text-left underline-offset-2 hover:underline"
                                  title={file.name}
                                  onClick={() => openPreview(file.purchaseId, file.id, file.name)}
                                >
                                  {file.name}
                                </button>
                              ))}
                            </span>
                          )}
                        </Table.Cell>
                        <Table.Cell className="max-w-0 min-w-0">
                          {item.relatedRequests.length === 0 ? (
                            <span className="text-muted">—</span>
                          ) : (
                            <span className="flex min-w-0 max-w-[280px] flex-col gap-0.5">
                              {item.relatedRequests.map((request) => (
                                <Link
                                  key={request.id}
                                  href={`/purchases/${request.id}`}
                                  className="truncate underline-offset-2 hover:underline"
                                  title={request.title}
                                >
                                  №{request.id} {request.title}
                                </Link>
                              ))}
                            </span>
                          )}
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
      {preview != null ? (
        <FilePreview
          file={preview.file}
          purchaseId={preview.purchaseId}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </div>
  );
}
