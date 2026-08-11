'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { Disclosure } from '@heroui/react';

import {
  ParticipantUserChip,
  type ParticipantUserStatus,
} from '@/features/DocumentsFlow/DocumentDetail/ParticipantUserChip';
import { cn } from '@/lib/utils';
import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

import { DocumentUserPickerPanel } from './DocumentUserPickerPanel';
import type { OrgTreeItem } from './organizationTree';

const PICKER_PANEL_CLASS = 'border-border overflow-hidden rounded-xl border bg-default/30';
const PICKER_DISCLOSURE_SURFACE_CLASS =
  'bg-default/70 [&_[data-slot=disclosure-content]]:!bg-default/30 [&_[data-slot=disclosure-body]]:!bg-default/30';

type DocumentUserPickerSectionProps = {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  instruction?: string;
  users: DocumentUserBriefDto[];
  userStatuses?: Record<number, ParticipantUserStatus>;
  onChange: (users: DocumentUserBriefDto[]) => void;
  orgTreeItems: OrgTreeItem[];
  defaultOrgId: number | null;
  loadingOrgTree?: boolean;
  orgTreeError?: string | null;
  isExpanded: boolean;
  error?: string | null;
  excludedUsers?: DocumentUserBriefDto[];
  excludedHint?: string;
};

function SelectedUsersPreview({
  users,
  userStatuses,
}: {
  users: DocumentUserBriefDto[];
  userStatuses?: Record<number, ParticipantUserStatus>;
}) {
  if (users.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {users.map((user) => {
        const participantStatus = userStatuses?.[user.id];

        return (
          <ParticipantUserChip
            key={user.id}
            status={participantStatus?.status}
            statusLabel={participantStatus?.statusLabel}
            user={user}
          />
        );
      })}
    </div>
  );
}

export function DocumentUserPickerSection({
  id,
  label,
  required = false,
  hint,
  instruction,
  users,
  userStatuses,
  onChange,
  orgTreeItems,
  defaultOrgId,
  loadingOrgTree = false,
  orgTreeError = null,
  isExpanded,
  error,
  excludedUsers,
  excludedHint,
}: DocumentUserPickerSectionProps) {
  return (
    <Disclosure
      id={id}
      className={cn(PICKER_PANEL_CLASS, error ? 'border-danger' : undefined)}
    >
      <Disclosure.Heading>
        <Disclosure.Trigger
          className={cn(
            'flex w-full cursor-pointer items-start gap-2 rounded-xl px-3 py-3 text-left',
            PICKER_DISCLOSURE_SURFACE_CLASS,
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="text-foreground inline-flex items-center gap-1.5 text-sm font-medium">
              <span>
                {label}
                {required ? (
                  <span aria-hidden className="text-danger ml-0.5">
                    *
                  </span>
                ) : null}
              </span>
              <Disclosure.Indicator className="text-muted ml-0 shrink-0">
                <ChevronDown className="size-4" />
              </Disclosure.Indicator>
            </span>
            {!isExpanded ? (
              <SelectedUsersPreview userStatuses={userStatuses} users={users} />
            ) : null}
            {hint && !isExpanded ? <span className="text-muted text-xs">{hint}</span> : null}
            {error ? (
              <span className="text-danger text-xs" role="alert">
                {error}
              </span>
            ) : null}
          </div>
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content className={cn(PICKER_DISCLOSURE_SURFACE_CLASS, '[&_[data-slot=disclosure-body]]:p-0')}>
        <Disclosure.Body className="border-border border-t px-3 py-4">
          <DocumentUserPickerPanel
            defaultOrgId={defaultOrgId}
            excludedHint={excludedHint}
            excludedUsers={excludedUsers}
            instruction={instruction}
            isActive={isExpanded}
            loadingOrgTree={loadingOrgTree}
            orgTreeError={orgTreeError}
            orgTreeItems={orgTreeItems}
            users={users}
            onChange={onChange}
          />
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}
