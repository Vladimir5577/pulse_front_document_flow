'use client';

import { ListUl } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';

export function PurchaseDecisionInboxButton({
  count,
  loaded,
  onPress,
  pendingLabel = 'Нужно решение',
  emptyLabel = 'Заявок на решение нет',
  tone = 'primary',
  className = 'mb-3 shrink-0',
}: {
  count: number;
  loaded: boolean;
  onPress: () => void;
  pendingLabel?: string;
  emptyLabel?: string;
  tone?: 'primary' | 'success';
  className?: string;
}) {
  return (
    <Button
      fullWidth
      variant={count === 0 ? 'secondary' : 'primary'}
      size="lg"
      className={[
        'disabled:!opacity-100 aria-disabled:!opacity-100',
        count > 0 && tone === 'success' ? '!bg-success !text-white hover:!bg-success/90' : '',
        className,
      ].filter(Boolean).join(' ')}
      isPending={!loaded}
      isDisabled={count === 0 && loaded}
      onPress={onPress}
    >
      {({ isPending }) => (
        isPending ? <Spinner color="current" size="sm" /> : (
          <>
            <ListUl className="size-5" />
            {count > 0 ? `${pendingLabel} (${count})` : emptyLabel}
          </>
        )
      )}
    </Button>
  );
}
