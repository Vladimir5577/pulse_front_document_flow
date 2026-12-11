'use client';

import { Spinner } from '@heroui/react';

/**
 * Заглушка экрана модуля, пока или вместо содержимого.
 *
 * Полномочия приходят запросом, а не из JWT, поэтому у экрана есть третье
 * состояние помимо «можно» и «нельзя»: ответа ещё нет. Без спиннера каждый
 * заход мигал бы «недостаточно прав» тем, у кого права есть.
 */
export function PurchaseAccessGate({ isLoaded, message }: { isLoaded: boolean; message: string }) {
  if (!isLoaded) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  return <div className="text-danger p-4 text-sm">{message}</div>;
}
