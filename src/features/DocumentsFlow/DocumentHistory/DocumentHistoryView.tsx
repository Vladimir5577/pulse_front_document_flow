'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { Button, Spinner } from '@heroui/react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetDocumentHistory } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchDocumentRecipientHistory } from '@/redux/documentsFlow/documentsFlowThunkHistory';
import type { DocumentFlowDirection } from '@/types/features/documentsFlow';

import { DocumentHistoryTable } from './DocumentHistoryTable';
import { parseDocumentHistorySearchParams } from './documentHistoryUtils';

type DocumentHistoryViewProps = {
  direction: DocumentFlowDirection;
};

export function DocumentHistoryView({ direction }: DocumentHistoryViewProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data, loading, error } = useAppSelector((state) => state.documentsFlow.documentHistory);

  const parsed = parseDocumentHistorySearchParams(
    searchParams.get('doc'),
    searchParams.get('user'),
  );

  useEffect(() => {
    if (!parsed) return;

    void dispatch(
      fetchDocumentRecipientHistory(direction, parsed.documentId, parsed.userId),
    );

    return () => {
      dispatch(resetDocumentHistory());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, direction, parsed?.documentId, parsed?.userId]);

  const listHref = direction === 'incoming' ? '/document-in' : '/document-out';
  const documentHref = parsed
    ? `${listHref}?doc=${parsed.documentId}`
    : listHref;

  if (!parsed) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <p className="text-danger text-sm">Некорректные параметры истории документа.</p>
        <Button variant="outline" onPress={() => router.push(listHref)}>
          {direction === 'incoming' ? 'Входящие' : 'Исходящие'}
        </Button>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="flex h-[calc(100dvh-3.5rem)] items-center justify-center p-6">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <p className="text-danger text-sm">{error}</p>
        <Button variant="outline" onPress={() => router.push(documentHref)}>
          К документу
        </Button>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-foreground text-2xl font-semibold">История документа</h1>
          <p className="text-foreground text-base font-medium">{data.document.name}</p>
          <p className="text-muted text-sm">
            История для пользователя: {data.historyUser.fullName}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onPress={() => router.push(documentHref)}>
            К документу
          </Button>
          <Button size="sm" variant="outline" onPress={() => router.push(listHref)}>
            {direction === 'incoming' ? 'Входящие' : 'Исходящие'}
          </Button>
        </div>
      </div>

      <DocumentHistoryTable items={data.items} />
    </div>
  );
}
