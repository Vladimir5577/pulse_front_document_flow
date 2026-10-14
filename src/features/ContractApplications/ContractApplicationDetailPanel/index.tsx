'use client';

import { ArrowDownToLine, Plus } from '@gravity-ui/icons';
import { Button, Spinner, Tabs } from '@heroui/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { ButtonCopy } from '@/components/ButtonCopy';
import { DialogCreateTask } from '@/components/DialogCreateTask';
import { toast } from '@/components/Toast';
import { downloadAuthedFile } from '@/lib/download';
import { cn, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetContractApplicationDetail } from '@/redux/contractApplications/contractApplicationsSlice';
import {
  fetchContractApplicationDetail,
  updateContractApplication,
} from '@/redux/contractApplications/contractApplicationsThunk';

import { ContractApplicationFiles } from '../components/ContractApplicationFiles';
import { ContractApplicationStatusChip } from '../components/ContractApplicationStatusChip';
import { buildContractApplicationCopyText } from '../utils';
import { CommentTab } from './CommentTab';
import { ConsumerTab } from './ConsumerTab';
import { BackButton, DETAIL_TAB_CLASS } from './DetailShared';
import { FilesTab } from './FilesTab';
import { MainTab } from './MainTab';
import { ObjectTab } from './ObjectTab';

type ContractApplicationDetailPanelProps = {
  applicationId: number;
  flushTop?: boolean;
  onBack?: () => void;
  detailPanelToggle?: ReactNode;
};

export function ContractApplicationDetailPanel({
  applicationId,
  flushTop = false,
  onBack,
  detailPanelToggle,
}: ContractApplicationDetailPanelProps) {
  const dispatch = useAppDispatch();
  const { detail, detailLoading, detailError, updateLoading } = useAppSelector(
    (state) => state.contractApplications,
  );

  const [adminComment, setAdminComment] = useState('');
  const initializedDetailId = useRef<number | null>(null);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    initializedDetailId.current = null;
    void dispatch(fetchContractApplicationDetail(applicationId));
  }, [dispatch, applicationId]);

  useEffect(() => {
    return () => {
      dispatch(resetContractApplicationDetail());
    };
  }, [dispatch]);

  useEffect(() => {
    if (detail?.id === applicationId && initializedDetailId.current !== applicationId) {
      initializedDetailId.current = applicationId;
      setAdminComment(detail.adminComment ?? '');
    }
  }, [detail, applicationId]);

  const handleStatusChange = useCallback(
    async (status: string) => {
      if (!detail || detail.id !== applicationId || detail.status === status) {
        return;
      }

      try {
        await dispatch(updateContractApplication(applicationId, { status }));
        toast.success('Статус обновлён');
      } catch {
        // apiFetch toast
      }
    },
    [detail, dispatch, applicationId],
  );

  const handleDownloadPdf = useCallback(async () => {
    if (!detail || detail.id !== applicationId) return;
    setPdfBusy(true);
    try {
      await downloadAuthedFile(
        `/spa/api/contract-applications/${applicationId}/pdf`,
        `application-${detail.publicId}.pdf`,
      );
    } catch {
      // apiFetch toast
    } finally {
      setPdfBusy(false);
    }
  }, [detail, applicationId]);

  const handleSaveComment = useCallback(async () => {
    try {
      await dispatch(
        updateContractApplication(applicationId, {
          adminComment: adminComment.trim(),
        }),
      );
      toast.success('Комментарий сохранён');
    } catch {
      // apiFetch toast
    }
  }, [adminComment, dispatch, applicationId]);

  const detailMatches = detail?.id === applicationId;

  if (!detailMatches && (detailLoading || !detailError)) {
    return (
      <div className="relative flex h-full items-center justify-center p-6">
        {onBack ? (
          <div className="absolute left-4 top-4">
            <BackButton onBack={onBack} />
          </div>
        ) : null}
        <Spinner className="spinner-balanced" color="accent" size="lg" />
      </div>
    );
  }

  if (!detailMatches && detailError) {
    return (
      <div className="flex flex-col items-start gap-3 px-4 py-6">
        {onBack ? <BackButton onBack={onBack} /> : null}
        <p className="text-danger text-sm" role="alert">
          {detailError}
        </p>
      </div>
    );
  }

  if (!detail) {
    return null;
  }

  return (
    <>
      <Tabs
        className={cn(
          'documents-flow-detail-tabs flex min-h-0 w-full flex-1 flex-col',
          flushTop && 'documents-flow-detail-tabs--flush',
        )}
        defaultSelectedKey="main"
      >
        <div className="sticky top-0 z-10 shrink-0 min-w-0 px-4 pt-4">
          <div className="flex shrink-0 items-start gap-2 pb-3">
            {onBack ? <BackButton onBack={onBack} /> : null}
            {detailPanelToggle ? (
              <div className="flex shrink-0 pt-0.5">{detailPanelToggle}</div>
            ) : null}
            <div className="ms-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
              <ButtonCopy
                textToCopy={buildContractApplicationCopyText(detail)}
                successMessage="Содержимое заявки скопировано"
              >
              Копировать все
              </ButtonCopy>
              <Button
                size="sm"
                variant="tertiary"
                isPending={pdfBusy}
                onPress={() => void handleDownloadPdf()}
              >
                <ArrowDownToLine className="size-4" />
              Скачать PDF
              </Button>
              <Button size="sm" variant="primary" onPress={() => setCreateTaskOpen(true)}>
                <Plus className="size-4" />
              Создать задачу
              </Button>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5 pb-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h1 className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg">
              Заявка {detail.publicId}
              </h1>
              <ContractApplicationStatusChip
                status={detail.status}
                statusLabel={detail.statusLabel}
              />
            </div>
            <p className="text-muted text-xs leading-snug break-words sm:text-sm">
              {detail.consumerName}
              {' · '}
              {detail.consumerTypeLabel}
              {' · '}
              {formatDateTimeHumanized(detail.createdAt)}
            </p>
          </div>

          <Tabs.ListContainer className="@container min-w-0 px-0">
            <Tabs.List
              aria-label="Разделы заявки"
              className="w-full overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <Tabs.Tab id="main" className={DETAIL_TAB_CLASS}>
              Основное
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="consumer" className={DETAIL_TAB_CLASS}>
              Потребитель
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="object" className={DETAIL_TAB_CLASS}>
              Объект
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="comment" className={DETAIL_TAB_CLASS}>
                {detail.adminComment?.trim() ? (
                  <span>Комментарий&nbsp;(1)</span>
                ) : (
                  'Комментарий'
                )}
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="files" className={DETAIL_TAB_CLASS}>
                {detail.files.length > 0 ? (
                  <span>Файлы&nbsp;({detail.files.length})</span>
                ) : (
                  'Файлы'
                )}
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </div>

        <MainTab
          detail={detail}
          updateLoading={updateLoading}
          onStatusChange={(status) => void handleStatusChange(status)}
        />
        <ConsumerTab detail={detail} />
        <ObjectTab detail={detail} />
        <CommentTab
          adminComment={adminComment}
          updateLoading={updateLoading}
          onAdminCommentChange={setAdminComment}
          onSave={() => void handleSaveComment()}
        />
        <FilesTab files={detail.files} />
      </Tabs>
      <DialogCreateTask
        isOpen={createTaskOpen}
        onOpenChange={setCreateTaskOpen}
        defaultTitle={`Заявка ${detail.publicId} · ${detail.consumerName}`}
        defaultDescription={buildContractApplicationCopyText(detail)}
        sourceFiles={detail.files}
        sourceFilesLabel={`Добавить файлы из заявки (${detail.files.length} шт.)`}
        sourceFilesPreview={<ContractApplicationFiles files={detail.files} />}
      />
    </>
  );
}
