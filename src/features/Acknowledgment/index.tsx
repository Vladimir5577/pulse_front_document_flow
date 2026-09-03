'use client';

import { CircleCheck, Clock } from '@gravity-ui/icons';
import { Button, Chip, Skeleton } from '@heroui/react';
import { EmptyState, Segment, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchAckCategories, fetchAckMyDocuments } from '@/redux/acknowledgment/acknowledgmentThunk';
import type { AckDocument } from '@/types/features/acknowledgment';

import { ACK_MY_HISTORY_PAGE_SIZE } from './constants';
import { AcknowledgmentNav } from './AcknowledgmentNav';
import { AcknowledgmentStatusChip } from './AcknowledgmentStatusChip';

type InboxTab = 'pending' | 'history';

function DocumentCard({
  document,
  onOpen,
}: {
  document: AckDocument;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className={`border-border w-full rounded-2xl border p-3 text-left transition-colors hover:bg-default/50 sm:p-4 ${
        document.isOverdue ? 'border-danger/40 bg-danger/5' : 'bg-surface'
      }`}
      onClick={onOpen}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {document.category ? (
            <p className="text-muted text-[11px] font-semibold tracking-wide uppercase">
              {document.category.name}
            </p>
          ) : null}
          <h3 className="text-foreground mt-0.5 text-sm font-semibold leading-snug sm:text-base">
            {document.title}
          </h3>
          {document.description ? (
            <p className="text-muted mt-1 line-clamp-2 text-xs sm:text-sm">{document.description}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {document.isOverdue ? (
            <Chip size="sm" color="danger" variant="primary" className="text-white">
              <Chip.Label className="text-white">Просрочен</Chip.Label>
            </Chip>
          ) : document.deadline ? (
            <Chip size="sm" color="warning" variant="soft">
              <Clock className="size-3.5" />
              <Chip.Label>до {formatDate(document.deadline)}</Chip.Label>
            </Chip>
          ) : null}
          {document.myStatus ? (
            <AcknowledgmentStatusChip status={document.myStatus} label={document.myStatusLabel} />
          ) : null}
        </div>
      </div>
      <p className="text-muted mt-2 text-xs">
        {document.files?.length
          ? `${document.files.length} ${document.files.length === 1 ? 'файл' : 'файла'}`
          : 'файлы в карточке'}
        {document.publishedAt ? ` · ${formatDateTimeHumanized(document.publishedAt)}` : ''}
        {document.myActedAt ? ` · отметка ${formatDateTimeHumanized(document.myActedAt)}` : ''}
      </p>
    </button>
  );
}

export default function AcknowledgmentInbox() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { myItems, myTotal, myPage, myLoading, myError, categories } = useAppSelector(
    (state) => state.acknowledgment,
  );
  const [tab, setTab] = useState<InboxTab>('pending');
  const [categoryId, setCategoryId] = useState<number | null>(null);

  useEffect(() => {
    void dispatch(fetchAckCategories());
  }, [dispatch]);

  useEffect(() => {
    void dispatch(fetchAckMyDocuments({ history: tab === 'history', page: 1 }));
  }, [dispatch, tab]);

  const visibleItems = useMemo(() => {
    if (!categoryId) return myItems;
    return myItems.filter((item) => item.category?.id === categoryId);
  }, [categoryId, myItems]);

  const totalPages = Math.max(1, Math.ceil(myTotal / ACK_MY_HISTORY_PAGE_SIZE));

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-6 md:px-6">
      <AcknowledgmentNav />
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="shrink-0">
          <Widget.Title>К ознакомлению</Widget.Title>
          <p className="text-muted text-xs">
            Документы, которые нужно прочитать и отметить. Отметку «ознакомлен» или «не согласен»
            потом не сменить.
          </p>
        </div>

        <Segment
          aria-label="Мои документы"
          className="w-full shrink-0"
          selectedKey={tab}
          size="sm"
          onSelectionChange={(key) => {
            setTab(String(key) as InboxTab);
            setCategoryId(null);
          }}
        >
          <Segment.Item id="pending" className="min-w-fit flex-1">
            Нужно отметить
          </Segment.Item>
          <Segment.Item id="history" className="min-w-fit flex-1">
            История
          </Segment.Item>
        </Segment>

        {categories.length > 0 && tab === 'pending' ? (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={categoryId === null ? 'primary' : 'secondary'}
              onPress={() => setCategoryId(null)}
            >
              Все
            </Button>
            {categories.map((category) => (
              <Button
                key={category.id}
                size="sm"
                variant={categoryId === category.id ? 'primary' : 'secondary'}
                onPress={() => setCategoryId(category.id)}
              >
                {category.name}
              </Button>
            ))}
          </div>
        ) : null}

        {myError ? (
          <p className="text-danger text-sm" role="alert">
            {myError}
          </p>
        ) : null}

        {myLoading && myItems.length === 0 ? (
          <div className="space-y-2" aria-hidden>
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full rounded-2xl" />
            ))}
          </div>
        ) : null}

        {!myLoading && visibleItems.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <CircleCheck className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>
                {tab === 'pending' ? 'Отмечать нечего' : 'История пуста'}
              </EmptyState.Title>
              <EmptyState.Description>
                {tab === 'pending'
                  ? 'Нет документов, которые ждут вашей отметки.'
                  : 'Здесь появятся документы, с которыми вы уже ознакомились.'}
              </EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        ) : null}

        {visibleItems.length > 0 ? (
          <div className="flex flex-col gap-2">
            {visibleItems.map((document) => (
              <DocumentCard
                key={document.id}
                document={document}
                onOpen={() => router.push(`/acknowledgment/${document.id}`)}
              />
            ))}
          </div>
        ) : null}

        {tab === 'history' && myTotal > ACK_MY_HISTORY_PAGE_SIZE ? (
          <Pagination
            currentPage={myPage}
            totalPages={totalPages}
            totalItems={myTotal}
            itemsPerPage={ACK_MY_HISTORY_PAGE_SIZE}
            isLoading={myLoading}
            onPageChange={(page) => void dispatch(fetchAckMyDocuments({ history: true, page }))}
          />
        ) : null}
      </Widget>
    </div>
  );
}
