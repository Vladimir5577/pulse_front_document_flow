'use client';

import { Widget } from '@heroui-pro/react';
import type { OrganizationDetail } from '@/types/features/organizations';
import { fmt, formatDate } from './utils';

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[180px_1fr] gap-x-3 border-b border-default/20 py-2 text-sm last:border-b-0">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground">{value}</span>
    </div>
  );
}

function hasRequisites(org: OrganizationDetail): boolean {
  return Boolean(
    org.inn ||
      org.kpp ||
      org.ogrn ||
      org.registrationDate ||
      org.taxType ||
      org.registrationOrgan ||
      org.bankName ||
      org.bik ||
      org.bankAccount,
  );
}

interface OrgRequisitesProps {
  org: OrganizationDetail;
}

export function OrgRequisites({ org }: OrgRequisitesProps) {
  if (!hasRequisites(org)) {
    return null;
  }

  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Реквизиты и банк</Widget.Title>
      </Widget.Header>
      <Widget.Content>
        <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
          <div>
            <InfoRow label="ИНН" value={fmt(org.inn)} />
            <InfoRow label="КПП" value={fmt(org.kpp)} />
            <InfoRow label="ОГРН / ОГРНИП" value={fmt(org.ogrn)} />
            <InfoRow label="Дата регистрации" value={formatDate(org.registrationDate)} />
            <InfoRow label="Тип налогообложения" value={fmt(org.taxTypeLabel)} />
            <InfoRow label="Орган регистрации" value={fmt(org.registrationOrgan)} />
          </div>
          <div>
            <InfoRow label="Наименование банка" value={fmt(org.bankName)} />
            <InfoRow label="БИК" value={fmt(org.bik)} />
            <InfoRow label="Расчётный счёт" value={fmt(org.bankAccount)} />
          </div>
        </div>
      </Widget.Content>
    </Widget>
  );
}
