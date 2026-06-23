import type { DataGridColumn } from '@heroui-pro/react';
import { useMemo } from 'react';

type BreakpointVisibility = {
  sm?: boolean;
  md?: boolean;
  lg?: boolean;
  xl?: boolean;
};

type DocumentsFlowGridColumn<T extends object> = DataGridColumn<T> & {
  visibility?: BreakpointVisibility;
};

export function useVisibleDocumentsFlowColumns<T extends object>(
  columns: DocumentsFlowGridColumn<T>[],
  breakpoints: { isSm: boolean; isMd: boolean; isLg: boolean; isXl: boolean },
): DataGridColumn<T>[] {
  const { isSm, isMd, isLg, isXl } = breakpoints;

  return useMemo(
    () =>
      columns
        .filter((column) => {
          const visibility = column.visibility;
          if (!visibility) return true;
          if (visibility.sm && !isSm) return false;
          if (visibility.md && !isMd) return false;
          if (visibility.lg && !isLg) return false;
          if (visibility.xl && !isXl) return false;
          return true;
        })
        .map(({ visibility: _visibility, ...column }) => column),
    [columns, isLg, isMd, isSm, isXl],
  );
}
