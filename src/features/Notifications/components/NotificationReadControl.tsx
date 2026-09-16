'use client';

import { CircleCheck } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';

type NotificationReadControlProps = {
  isPending?: boolean;
  onRead: () => void;
};

export function NotificationReadControl({ isPending, onRead }: NotificationReadControlProps) {
  return (
    <div className="group relative flex w-10 shrink-0 items-start justify-center pt-3 pe-3">
      <button
        type="button"
        className="absolute inset-0 z-10 cursor-pointer"
        aria-label="Отметить прочитанным"
        title="Отметить прочитанным"
        disabled={isPending}
        onClick={onRead}
      />
      {isPending ? (
        <Spinner size="sm" color="accent" className="pointer-events-none" />
      ) : (
        <CircleCheck className="text-muted group-hover:text-foreground pointer-events-none size-4" />
      )}
    </div>
  );
}
