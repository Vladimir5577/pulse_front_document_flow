'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { Button, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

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
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center p-6">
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
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 sm:p-6">
      <Widget className="w-full min-w-0">
        <Widget.Content className="flex flex-col gap-4 !overflow-visible">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="text-foreground text-xl font-semibold sm:text-2xl">
                История документа
              </h1>
              <p className="text-foreground text-base font-medium break-words">
                {data.document.name}
              </p>
              <p className="text-foreground/70 text-sm break-words">
                История для пользователя:{' '}
                <span className="text-foreground font-medium">{data.historyUser.fullName}</span>
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
              <Button
                className="w-full sm:w-auto"
                size="sm"
                variant="outline"
                onPress={() => router.push(documentHref)}
              >
                К документу
              </Button>
              <Button
                className="w-full sm:w-auto"
                size="sm"
                variant="outline"
                onPress={() => router.push(listHref)}
              >
                {direction === 'incoming' ? 'Входящие' : 'Исходящие'}
              </Button>
            </div>
          </div>
        </Widget.Content>
      </Widget>

      <DocumentHistoryTable items={data.items} />
    </div>
  );
}
