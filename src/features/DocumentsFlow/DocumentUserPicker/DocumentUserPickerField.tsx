'use client';

import { PersonPlus } from '@gravity-ui/icons';

import { DocumentStatusChip } from '@/features/DocumentsFlow/DocumentDetail/DocumentStatusChip';
import { type ParticipantUserStatus } from '@/features/DocumentsFlow/DocumentDetail/ParticipantUserChip';
import { cn } from '@/lib/utils';
import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

type DocumentUserPickerFieldProps = {
  id?: string;
  label: string;
  users: DocumentUserBriefDto[];
  userStatuses?: Record<number, ParticipantUserStatus>;
  error?: string | null;
  disabled?: boolean;
  onOpen: () => void;
};

/** Компактное поле формы: чипы выбранных; клик открывает модалку выбора. */
export function DocumentUserPickerField({
  id,
  label,
  users,
  userStatuses,
  error,
  disabled = false,
  onOpen,
}: DocumentUserPickerFieldProps) {
  return (
    <div
      className={cn(
        'border-border rounded-xl border',
        error ? 'border-danger' : undefined,
      )}
      id={id}
    >
      <button
        className="hover:bg-default/20 focus-visible:outline-accent w-full cursor-pointer rounded-xl px-3 py-3 text-left outline-none focus-visible:outline-2"
        disabled={disabled}
        title="Нажмите, чтобы изменить состав"
        type="button"
        onClick={onOpen}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-foreground text-sm font-medium">
            {label} <span className="text-muted font-normal">({users.length})</span>
          </span>
          <span className="text-accent inline-flex shrink-0 items-center gap-1 text-xs">
            <PersonPlus className="size-3.5" />
            Изменить состав
          </span>
        </div>

        <div className="mt-2">
          {users.length === 0 ? (
            <span className="text-muted text-sm">Пока никого не выбрано</span>
          ) : (
            <ul className="flex flex-col gap-y-1">
              {users.map((user) => {
                const participantStatus = userStatuses?.[user.id];
                return (
                  <li key={user.id} className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden
                      className="bg-accent/60 size-1.5 shrink-0 rounded-full"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm" title={user.fullName}>
                      <span className="text-foreground">{user.fullName}</span>
                      {user.profession ? (
                        <span className="text-muted"> — {user.profession}</span>
                      ) : null}
                    </span>
                    {participantStatus?.statusLabel ? (
                      <span className="shrink-0">
                        <DocumentStatusChip
                          status={participantStatus.status}
                          statusLabel={participantStatus.statusLabel}
                        />
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </button>

      {error ? (
        <p className="text-danger px-3 pb-2 text-xs" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
