'use client';

import { ArrowLeft, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Modal, Select, Spinner, Table, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { Pagination } from '@/components/Pagination';
import { TableSkeleton } from '@/components/TableSkeleton';
import { toast } from '@/components/Toast';
import { canPreviewDocumentFile } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { FilePreview, fileKind } from '@/features/Purchases/PurchaseDetail/FilePreview';
import { downloadAuthedFile } from '@/lib/download';
import { cn, formatDate } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { createPurchaseApprovedContract, deletePurchaseApprovedContract, fetchPurchaseApprovedContracts, fetchPurchaseContractFiles, fetchPurchaseContractRequests, renamePurchaseContract, updatePurchaseContractStatus } from '@/redux/purchases/purchasesThunk';
import type { PurchaseApprovedContract, PurchaseChoice, PurchaseContractApprover, PurchaseFile } from '@/types/features/purchases';

import { PurchaseAccessGate } from '../../components/PurchaseAccessGate';
import { DEFAULT_PURCHASE_PAGE_SIZE, PURCHASE_CONTRACT_FILE_ACCEPT, PURCHASE_CONTRACT_STATUS_CHOICES, PURCHASE_NAV_LINK_CLASS } from '../../constants';
import { usePurchaseAccess } from '../../hooks/usePurchaseAccess';

function fileDownloadUrl(contractId: number, purchaseId: number | null, fileId: number): string {
  return purchaseId != null
    ? `/spa/api/purchases/${purchaseId}/files/${fileId}/download`
    : `/spa/api/purchases/approved-contracts/${contractId}/files/${fileId}/download`;
}

function previewFile(contractId: number, purchaseId: number | null, id: number, name: string): PurchaseFile {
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
    downloadUrl: fileDownloadUrl(contractId, purchaseId, id),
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

function ContractRequests({
  contract,
  onClose,
}: {
  contract: PurchaseApprovedContract;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const [items, setItems] = useState<Array<{ id: number; title: string }>>([]);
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
        <Modal.Dialog className="max-w-lg">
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
              <p className="text-muted text-sm">Заявок нет.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {items.map((request) => (
                  <li key={request.id}>
                    <Link
                      href={`/purchases/${request.id}`}
                      className="block truncate underline-offset-2 hover:underline"
                      title={request.title}
                    >
                      №{request.id} {request.title}
                    </Link>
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

function ContractFiles({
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
              <p className="text-muted text-sm">Файлов нет.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {items.map((file) => (
                  <li key={file.id}>
                    <button
                      type="button"
                      className="block w-full cursor-pointer truncate text-left underline-offset-2 hover:underline"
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

function ChosenFiles({ files, onRemove }: { files: File[]; onRemove: (index: number) => void }) {
  if (files.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-col gap-1">
      {files.map((file, index) => (
        <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm" title={file.name}>{file.name}</span>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={`Убрать ${file.name}`}
            onPress={() => onRemove(index)}
          >
            <Xmark className="size-3" />
          </Button>
        </li>
      ))}
    </ul>
  );
}

function AddContractModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const dispatch = useAppDispatch();
  const [name, setName] = useState('');
  const [contractFile, setContractFile] = useState<File | null>(null);
  const [signed, setSigned] = useState<File[]>([]);
  const [others, setOthers] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const canSave = name.trim() !== '' && signed.length > 0 && !saving;

  const save = async () => {
    if (!canSave) {
      return;
    }
    setSaving(true);
    try {
      await dispatch(createPurchaseApprovedContract({
        name: name.trim(),
        contract: contractFile,
        signed,
        other: others,
      }));
      toast.success('Договор добавлен');
      onCreated();
    } catch {
      setSaving(false);
    }
  };

  return (
    <Modal.Backdrop isOpen onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <Modal.Container placement="top">
        <Modal.Dialog className="max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Добавить договор</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <div className="flex flex-col gap-4">
              <TextField isRequired className="w-full">
                <Label>Название договора</Label>
                <Input
                  autoFocus
                  fullWidth
                  maxLength={255}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </TextField>
              <div className="flex flex-col gap-2">
                <span className="text-sm">Договор</span>
                <AttachmentAddZone
                  accept={PURCHASE_CONTRACT_FILE_ACCEPT}
                  disabled={saving}
                  onAttachmentAdd={(files) => setContractFile(files[0] ?? null)}
                />
                <ChosenFiles files={contractFile != null ? [contractFile] : []} onRemove={() => setContractFile(null)} />
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-sm">Подписанный договор *</span>
                <AttachmentAddZone
                  disabled={saving}
                  onAttachmentAdd={(files) => setSigned((current) => [...current, ...files])}
                />
                <ChosenFiles
                  files={signed}
                  onRemove={(index) => setSigned((current) => current.filter((_, item) => item !== index))}
                />
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-sm">Прочие файлы договора</span>
                <AttachmentAddZone
                  disabled={saving}
                  onAttachmentAdd={(files) => setOthers((current) => [...current, ...files])}
                />
                <ChosenFiles
                  files={others}
                  onRemove={(index) => setOthers((current) => current.filter((_, item) => item !== index))}
                />
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer className="flex justify-end gap-2">
            <Button variant="secondary" isDisabled={saving} onPress={onClose}>Отмена</Button>
            <Button variant="primary" isDisabled={!canSave} onPress={() => void save()}>Добавить</Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

/** Договоры, по которым утвердили рецензии. Ведёт отдел закупок. */
export default function ApprovedContracts() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const promptDialog = usePrompt();
  const confirmDialog = useConfirm();
  const { can, isAdmin, isLoaded } = usePurchaseAccess();
  const canView = can('MANAGE_DICTIONARIES');
  const [items, setItems] = useState<PurchaseApprovedContract[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<{ purchaseId: number | null; file: PurchaseFile } | null>(null);
  const [requestsContract, setRequestsContract] = useState<PurchaseApprovedContract | null>(null);
  const [filesContract, setFilesContract] = useState<PurchaseApprovedContract | null>(null);
  const [adding, setAdding] = useState(false);
  const [revision, setRevision] = useState(0);

  const openPreview = (contractId: number, purchaseId: number | null, id: number, name: string) => {
    const file = previewFile(contractId, purchaseId, id, name);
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
    void dispatch(fetchPurchaseApprovedContracts({ page, search, confirmed: false }))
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
  }, [canView, dispatch, page, revision, search]);

  if (!isLoaded || !canView) {
    return (
      <PurchaseAccessGate
        isLoaded={isLoaded}
        message="Недостаточно прав для просмотра подтвержденных договоров."
      />
    );
  }

  const changeStatus = async (item: PurchaseApprovedContract, status: string) => {
    try {
      const next = await dispatch(updatePurchaseContractStatus(item.id, status));
      setItems((current) => current.flatMap((row) => {
        if (row.id !== item.id) {
          return [row];
        }
        return [{ ...row, status: next, confirmed: next.value === 'ACTIVE' }];
      }));
    } catch {
      // apiFetch показывает toast
    }
  };

  const rename = async (item: PurchaseApprovedContract) => {
    const name = await promptDialog({
      title: 'Переименовать договор',
      label: 'Название',
      defaultValue: item.name,
      confirmLabel: 'Сохранить',
      required: true,
    });
    const nextName = name?.trim() ?? '';
    if (nextName === '' || nextName === item.name) {
      return;
    }
    try {
      const next = await dispatch(renamePurchaseContract(item.id, nextName));
      setItems((current) => current.map((row) => (row.id === item.id ? { ...row, name: next.name } : row)));
      toast.success('Договор переименован');
    } catch {
      // apiFetch показывает toast
    }
  };

  const remove = async (item: PurchaseApprovedContract) => {
    const ok = await confirmDialog({
      title: `Удалить договор «${item.name || 'без названия'}»?`,
      message: 'Файлы договора будут удалены. Связи с заявками снимутся, сами заявки останутся.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(deletePurchaseApprovedContract(item.id));
      setItems((current) => current.filter((row) => row.id !== item.id));
      setTotal((current) => Math.max(0, current - 1));
      if (requestsContract?.id === item.id) {
        setRequestsContract(null);
      }
      if (filesContract?.id === item.id) {
        setFilesContract(null);
      }
      toast.success('Договор удалён');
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
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div className="w-full min-w-0 sm:w-56">
            <DocumentsFlowTextFilter
              aria-label="Поиск по договорам"
              placeholder="Название договора"
              value={searchDraft}
              onChange={setSearchDraft}
            />
          </div>
          <Button size="sm" variant="primary" onPress={() => setAdding(true)}>
            Добавить договор
          </Button>
        </div>

        {failed ? (
          <p className="text-danger shrink-0 text-sm" role="alert">Не удалось загрузить список.</p>
        ) : null}

        <div
          aria-busy={loading}
          className={cn(
            'w-full min-w-0 transition-opacity duration-150 ease-out lg:min-h-0 lg:flex-1 lg:overflow-y-auto',
            loading && items.length > 0 && 'opacity-60',
          )}
        >
          {loading && items.length === 0 ? (
            <TableSkeleton rows={DEFAULT_PURCHASE_PAGE_SIZE} columns={10} />
          ) : null}
          {!loading && !failed && items.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Title>Договоров нет</EmptyState.Title>
                <EmptyState.Description>По текущим фильтрам договоры отсутствуют.</EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}
          {items.length > 0 ? (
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
                    <Table.Column>Связанные файлы</Table.Column>
                    <Table.Column>Загрузил</Table.Column>
                    <Table.Column>Утверждено Юротделом</Table.Column>
                    <Table.Column>Утверждено Бухгалтерией</Table.Column>
                    <Table.Column>Утверждено Профзамом</Table.Column>
                    <Table.Column>Действия</Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {items.map((item, index) => (
                      <Table.Row
                        key={item.id}
                        id={String(item.id)}
                        className={index === items.length - 1 ? '[&_td]:border-b-0' : undefined}
                      >
                        <Table.Cell className="w-[280px] max-w-[280px] font-medium">
                          {item.fileId == null ? (
                            <span className="block max-w-[280px] truncate" title={item.name}>{item.name || '—'}</span>
                          ) : (
                            <button
                              type="button"
                              title={item.name}
                              className="block w-full max-w-[280px] cursor-pointer truncate text-left underline-offset-2 hover:underline"
                              onClick={() => openPreview(item.id, item.purchaseId, item.fileId as number, item.fileName || item.name)}
                            >
                              {item.name || '—'}
                            </button>
                          )}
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
                                  className="cursor-pointer text-accent truncate text-left underline-offset-2 hover:underline"
                                  title={file.name}
                                  onClick={() => openPreview(item.id, file.purchaseId, file.id, file.name)}
                                >
                                  {file.name}
                                </button>
                              ))}
                            </span>
                          )}
                        </Table.Cell>
                        <Table.Cell>
                          {item.relatedRequestCount === 0 ? (
                            <span className="text-muted">—</span>
                          ) : (
                            <button
                              type="button"
                              className="cursor-pointer text-accent whitespace-nowrap underline-offset-2 hover:underline"
                              onClick={() => setRequestsContract(item)}
                            >
                              Заявки {item.relatedRequestCount} шт.
                            </button>
                          )}
                        </Table.Cell>
                        <Table.Cell>
                          {item.relatedFileCount === 0 ? (
                            <span className="text-muted">—</span>
                          ) : (
                            <button
                              type="button"
                              className="cursor-pointer text-accent whitespace-nowrap underline-offset-2 hover:underline"
                              onClick={() => setFilesContract(item)}
                            >
                              Файлы {item.relatedFileCount} шт.
                            </button>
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
                        <Table.Cell>
                          <span className="flex gap-1">
                            {isAdmin ? (
                              <Button size="sm" variant="tertiary" className="text-danger" onPress={() => void remove(item)}>
                                Удалить
                              </Button>
                            ) : null}
                            <Button size="sm" variant="tertiary" onPress={() => void rename(item)}>
                              Переименовать
                            </Button>
                          </span>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          ) : null}
        </div>

        {total > 0 ? (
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
      {requestsContract != null ? (
        <ContractRequests contract={requestsContract} onClose={() => setRequestsContract(null)} />
      ) : null}
      {filesContract != null ? (
        <ContractFiles
          contract={filesContract}
          onClose={() => setFilesContract(null)}
          onOpen={openPreview}
        />
      ) : null}
      {adding ? (
        <AddContractModal
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            setPage(1);
            setRevision((current) => current + 1);
          }}
        />
      ) : null}
    </div>
  );
}
