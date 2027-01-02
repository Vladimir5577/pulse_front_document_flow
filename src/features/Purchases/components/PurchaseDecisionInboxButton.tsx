'use client';

import { ListUl } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';

export function PurchaseDecisionInboxButton({
  count,
  loaded,
  onPress,
  pendingLabel = 'Нужно решение',
  emptyLabel = 'Заявок на решение нет',
  shortLabel,
  tone = 'primary',
  className = 'mb-3 shrink-0',
}: {
  count: number;
  loaded: boolean;
  onPress: () => void;
  pendingLabel?: string;
  emptyLabel?: string;
  /** Короткая подпись без иконки ниже lg. */
  shortLabel?: string;
  tone?: 'primary' | 'success';
  className?: string;
}) {
  const fullLabel = count > 0 ? `${pendingLabel} (${count})` : emptyLabel;
  const compactLabel = shortLabel
    ? (count > 0 ? `${shortLabel} (${count})` : shortLabel)
    : fullLabel;

  return (
    <Button
      fullWidth
      variant={count === 0 ? 'secondary' : 'primary'}
      size="lg"
      className={[
        'disabled:!opacity-100 aria-disabled:!opacity-100',
        count > 0 && tone === 'success' ? '!bg-success !text-success-foreground hover:!bg-success/90' : '',
        className,
      ].filter(Boolean).join(' ')}
      isPending={!loaded}
      isDisabled={count === 0 && loaded}
      onPress={onPress}
    >
      {({ isPending }) => (
        isPending ? <Spinner color="current" size="sm" /> : (
          <>
            <ListUl className={shortLabel ? 'size-5 max-lg:hidden' : 'size-5'} />
            {shortLabel ? (
              <>
                <span className="lg:hidden">{compactLabel}</span>
                <span className="hidden lg:inline">{fullLabel}</span>
              </>
            ) : fullLabel}
          </>
        )
      )}
    </Button>
  );
}
