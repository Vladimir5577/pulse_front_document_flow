'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setBoardCardAssignee } from '@/redux/taskView/thunks/cards';
import { AssigneePicker } from '../AssigneePicker';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

export function EditInfoExecutor() {
  const dispatch = useAppDispatch();
  const card = useAppSelector((state) => state.taskView.card.data);
  const assignee = card?.assignees[0] ?? null;

  return (
    <div>
      <InfoFieldLabel>Исполнитель</InfoFieldLabel>
      <InfoFieldRow isSaving={false}>
        <AssigneePicker
          className="w-full"
          selectedUserId={assignee?.id != null ? String(assignee.id) : null}
          onAssign={async (userId) => {
            if (card == null) return;
            await dispatch(setBoardCardAssignee(card.id, userId != null ? Number(userId) : null));
          }}
        >
          <div className="select select--secondary select--full-width w-full">
            <button
              type="button"
              aria-label="Исполнитель"
              aria-haspopup="listbox"
              className="select__trigger select__trigger--full-width w-full"
            >
              <span
                className={cn(
                  'select__value flex min-w-0 items-center gap-2',
                  !assignee && 'text-field-placeholder',
                )}
              >
                {assignee ? <span className="truncate">{assignee.name}</span> : 'Не назначен'}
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
