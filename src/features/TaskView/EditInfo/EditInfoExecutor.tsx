'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setBoardCardAssignees } from '@/redux/taskView/thunks/cards';
import { AssigneePicker } from '../AssigneePicker';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

export function EditInfoExecutor() {
  const dispatch = useAppDispatch();
  const card = useAppSelector((state) => state.taskView.card.data);
  const isArchived = card?.isArchived === true;
  const assignees = card?.assignees ?? [];
  const names = assignees.map((assignee) => assignee.name).filter(Boolean).join(', ');

  return (
    <div>
      <InfoFieldLabel>Исполнители</InfoFieldLabel>
      <InfoFieldRow isSaving={false}>
        <AssigneePicker
          isDisabled={isArchived}
          multiple
          className="w-full"
          selectedUserIds={assignees.map((assignee) => String(assignee.id))}
          onAssign={async (userIds) => {
            if (card == null || isArchived) return;
            await dispatch(setBoardCardAssignees(card.id, userIds.map(Number)));
          }}
        >
          <div className="select select--secondary select--full-width w-full">
            <button
              type="button"
              title={names || undefined}
              aria-label="Исполнители"
              aria-haspopup="listbox"
              disabled={isArchived}
              className="select__trigger select__trigger--full-width w-full disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span
                className={cn(
                  'select__value flex min-w-0 items-center gap-2',
                  !names && 'text-field-placeholder',
                )}
              >
                {names ? <span className="truncate">{names}</span> : 'Не назначены'}
              </span>
              <span aria-hidden className="select__indicator">
                <ChevronDown className="size-4" />
              </span>
            </button>
          </div>
        </AssigneePicker>
      </InfoFieldRow>
    </div>
  );
}
