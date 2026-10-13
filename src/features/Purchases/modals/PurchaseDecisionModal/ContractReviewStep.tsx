import { Button } from '@heroui/react';

import type { PurchaseFile } from '@/types/features/purchases';

/** Рецензирование или утверждение рецензий: у каждого договора своя кнопка. */
export function ContractReviewStep({
  review,
  passed,
  files,
  reviewedIds,
  isSaving,
  onEdit,
}: {
  review: string;
  passed: boolean;
  files: PurchaseFile[];
  reviewedIds: number[];
  isSaving: boolean;
  onEdit: (fileId: number) => void;
}) {
  const accept = review === 'ACCEPT';
  const label = accept ? 'Утвердить рецензии' : 'Рецензировать';

  return (
    <>
      {!passed ? (
        <p className="text-danger text-xs">
          {accept
            ? 'Невозможно согласовать без утверждения рецензий'
            : 'Невозможно согласовать без рецензирования договора'}
          {files.length > 1 ? ' — по каждому договору' : ''}
        </p>
      ) : null}
      {files.length === 0 ? (
        <Button fullWidth variant="primary" isDisabled>
          {label}
        </Button>
      ) : null}
      {files.map((file) => (
        <Button
          key={file.id}
          fullWidth
          variant={reviewedIds.includes(file.id) ? 'secondary' : 'primary'}
          isDisabled={isSaving}
          onPress={() => onEdit(file.id)}
        >
          <span className="min-w-0 truncate">
            {label}
            {files.length > 1 ? `: ${file.originalName}` : ''}
          </span>
        </Button>
      ))}
    </>
  );
}
