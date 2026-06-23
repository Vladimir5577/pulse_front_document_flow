import { File } from '@gravity-ui/icons';
import type { CSSProperties } from 'react';

import { cn } from '@/lib/utils';

import { getDocumentTypeGroupColor } from './DocumentCreate/documentTypeGroups';

type DocumentTypeIconProps = {
  typeName?: string | null;
  className?: string;
};

export function DocumentTypeIcon({ typeName, className }: DocumentTypeIconProps) {
  return (
    <File
      aria-hidden
      className={cn('size-4 shrink-0', className)}
      style={{ color: getDocumentTypeGroupColor(typeName) } as CSSProperties}
    />
  );
}
