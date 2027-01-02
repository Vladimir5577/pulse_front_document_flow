'use client';

import { ChevronRight } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import type { OrganizationChild } from '@/types/features/organizations';

interface OrgTreeItemProps {
  org: OrganizationChild;
  currentId: number;
}

export function OrgTreeItem({ org, currentId }: OrgTreeItemProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const hasChildren = org.childOrganizations.length > 0;

  return (
    <div className="mb-0.5">
      <div
        role="button"
        tabIndex={0}
        className="group flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-default"
        onClick={() => router.push(`/organizations/${org.id}`)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            router.push(`/organizations/${org.id}`);
          }
        }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={open ? 'Свернуть' : 'Развернуть'}
            className="text-muted group-hover:text-foreground flex size-5 shrink-0 items-center justify-center rounded transition-colors hover:bg-default/20"
            onClick={(e) => {
              e.stopPropagation();
              setOpen((v) => !v);
            }}
          >
            <ChevronRight
              className={`size-4 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
            />
          </button>
        ) : null}

        <span className="text-accent group-hover:text-accent-hover flex-1 text-left text-sm font-medium transition-colors">
          {org.name}
        </span>

        {hasChildren && (
          <span className="bg-default text-muted group-hover:bg-default rounded-full px-1.5 py-0.5 text-xs transition-colors">
            {org.childOrganizations.length}
          </span>
        )}
      </div>

      {hasChildren && open && (
        <div className="border-default/30 ml-3 border-l-2 pl-2 pt-0.5">
          {org.childOrganizations.map((child) => (
            <OrgTreeItem key={child.id} org={child} currentId={currentId} />
          ))}
        </div>
      )}
    </div>
  );
}
