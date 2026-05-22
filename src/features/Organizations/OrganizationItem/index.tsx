'use client';

import { Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { resetOrganizationView } from '@/redux/organizations/organizationsSlice';
import { fetchOrganizationById } from '@/redux/organizations/organizationsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { OrgInfo } from './OrgInfo';
import { OrgRequisites } from './OrgRequisites';
import { OrgTreeItem } from './OrgTreeItem';
import { OrgUsers } from './OrgUsers';
import { BackLink } from '@/components/BackLink';

interface OrganizationItemProps {
  id: number;
}

export default function OrganizationItem({ id }: OrganizationItemProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();

  const { data: org, users, loading, error } = useAppSelector(
    (state) => state.organizations.view,
  );

  useEffect(() => {
    void dispatch(fetchOrganizationById(id));
    return () => {
      dispatch(resetOrganizationView());
    };
  }, [dispatch, id]);

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center p-6">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (error || !org) {
    return (
      <div className="p-2 md:p-6">
        Организация не найдена
      </div>
    );
  }

  const withChildren = org.childOrganizations.filter((c) => c.childOrganizations.length > 0);
  const leaves = org.childOrganizations.filter((c) => c.childOrganizations.length === 0);
  const sortedChildren = [...withChildren, ...leaves];

  return (
    <div className="flex flex-col gap-4 p-2 md:p-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 max-w-[200px] md:max-w-[500px]">
          {org.parent ?
            <BackLink href={`/organizations/${org.parent!.id}`} title={org.parent.name} /> :
            <BackLink href="/organizations" title="Организации" />
          }
        </div>
        <h1 className="text-foreground text-xl font-semibold">{org.typeLabel}</h1>
      </div>

      <OrgInfo org={org} />

      <OrgRequisites org={org} />

      {/* Child organizations tree */}
      {sortedChildren.length > 0 && (
        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Структура подразделения</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <div className="py-1">
              {sortedChildren.map((child) => (
                <OrgTreeItem key={child.id} org={child} currentId={org.id} />
              ))}
            </div>
          </Widget.Content>
        </Widget>
      )}

      <OrgUsers users={users} />

    </div>
  );
}
