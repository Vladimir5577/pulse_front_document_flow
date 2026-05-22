'use client';

import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { fmt, formatDateTime } from './utils';

import type { OrganizationDetail } from '@/types/features/organizations';
import Link from 'next/link';

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[180px_1fr] gap-x-3 border-b border-default/20 py-2 text-sm last:border-b-0">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground">{value}</span>
    </div>
  );
}

interface OrgInfoProps {
  org: OrganizationDetail;
}

export function OrgInfo({ org }: OrgInfoProps) {
  const router = useRouter();

  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Информация об организации</Widget.Title>
      </Widget.Header>
      <Widget.Content>
        <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
          <div>
            <InfoRow label="Название" value={fmt(org.name)} />
            <InfoRow label="Полное название" value={fmt(org.fullName)} />
            <InfoRow label="Описание" value={fmt(org.description)} />
            {org.parent && (
              <div className="grid grid-cols-[180px_1fr] gap-x-3 border-b border-default/20 py-2 text-sm last:border-b-0">
                <span className="text-muted font-medium">Родительская организация</span>
                <Link
                  href={`/organizations/${org.parent!.id}`}
                  className="text-accent hover:underline text-left"
                >
                  {org.parent.name}
                </Link>
              </div>
            )}
            <InfoRow label="Дата создания" value={formatDateTime(org.createdAt)} />
            <InfoRow label="Дата обновления" value={formatDateTime(org.updatedAt)} />
          </div>
          <div>
            <InfoRow label="Юридический адрес" value={fmt(org.legalAddress)} />
            <InfoRow label="Фактический адрес" value={fmt(org.actualAddress)} />
            <InfoRow label="Телефон" value={fmt(org.phone)} />
            <InfoRow label="Email" value={fmt(org.email)} />
          </div>
        </div>
      </Widget.Content>
    </Widget>
  );
}
