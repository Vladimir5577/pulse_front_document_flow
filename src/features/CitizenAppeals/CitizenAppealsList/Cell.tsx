import {
  formatDateTimeCompact,
  formatDateTimeHumanized,
} from '@/lib/utils';
import type { CitizenAppealListItem } from '@/types/features/citizenAppeals';

import { CitizenAppealStatusChip } from '../components/CitizenAppealStatusChip';
import { getCitizenAppealCityLabel, getCitizenAppealTypeLabel } from '../utils';

type CellProps = {
  columnId: 'publicId' | 'applicant' | 'appealType' | 'city' | 'createdAt';
  item: CitizenAppealListItem;
};

export function Cell({ columnId, item }: CellProps) {
  switch (columnId) {
    case 'publicId':
      return (
        <span className="flex items-center gap-1.5">
          <span className="text-foreground font-mono font-bold mr-1">
            {item.publicId}
          </span>
          <CitizenAppealStatusChip status={item.status} />
        </span>
      );
    case 'applicant':
      return (
        <span className="block truncate font-medium" title={item.fio}>
          {item.fio}
        </span>
      );
    case 'appealType': {
      const typeLabel = getCitizenAppealTypeLabel(item);
      return (
        <span className="block truncate text-sm" title={typeLabel}>
          {typeLabel}
        </span>
      );
    }
    case 'city':
      return (
        <span className="text-muted text-sm">
          {getCitizenAppealCityLabel(item.city)}
        </span>
      );
    case 'createdAt':
      return (
        <span
          className="text-muted whitespace-nowrap text-xs"
          title={formatDateTimeHumanized(item.createdAt)}
        >
          {formatDateTimeCompact(item.createdAt)}
        </span>
      );
  }
}
