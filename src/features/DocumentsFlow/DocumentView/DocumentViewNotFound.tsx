'use client';

import { FileExclamation } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';

type DocumentViewNotFoundProps = {
  backHref: string;
  backLabel: string;
  /** Текст ошибки от API — показываем как пояснение, если есть. */
  error?: string | null;
};

export function DocumentViewNotFound({ backHref, backLabel, error }: DocumentViewNotFoundProps) {
  const router = useRouter();

  return (
    <div className="flex min-h-[50dvh] items-center justify-center p-4 sm:p-6">
      <EmptyState>
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <FileExclamation className="size-6" />
          </EmptyState.Media>
          <EmptyState.Title>Документ не найден</EmptyState.Title>
          <EmptyState.Description>
            {error?.trim() ||
              'Документ не существует, был удалён или у вас нет к нему доступа.'}
          </EmptyState.Description>
        </EmptyState.Header>
        <EmptyState.Content>
          <Button variant="outline" onPress={() => router.push(backHref)}>
            {backLabel}
          </Button>
        </EmptyState.Content>
      </EmptyState>
    </div>
  );
}
