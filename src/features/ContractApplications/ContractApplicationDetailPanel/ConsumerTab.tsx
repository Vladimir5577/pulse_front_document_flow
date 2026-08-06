'use client';

import { Envelope, Handset } from '@gravity-ui/icons';
import { Tabs } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import type { ContractApplicationDetail } from '@/types/features/contractApplications';

import { buildRequisitesRows, buildSignerRows } from '../utils';
import { DETAIL_PANEL_CLASS, InfoRow, SectionWidget } from './DetailShared';

type ConsumerTabProps = {
  detail: ContractApplicationDetail;
};

export function ConsumerTab({ detail }: ConsumerTabProps) {
  const requisitesRows = buildRequisitesRows(detail.requisites);
  const signerRows = buildSignerRows(detail.signer);

  return (
    <Tabs.Panel id="consumer" className={DETAIL_PANEL_CLASS}>
      <Widget className="w-full shrink-0 !overflow-visible">
        <Widget.Header>
          <Widget.Title>Данные потребителя</Widget.Title>
        </Widget.Header>
        <Widget.Content className="!overflow-visible">
          <InfoRow label="Тип" value={detail.consumerTypeLabel} />
          <InfoRow label="Наименование" value={detail.consumerName} />
          {detail.organization ? (
            <InfoRow label="Организация" value={detail.organization} />
          ) : null}
          <InfoRow
            label="Телефон"
            value={
              detail.primaryPhone ? (
                <a
                  className="inline-flex items-center gap-1.5 hover:text-accent hover:underline"
                  href={`tel:${detail.primaryPhone}`}
                >
                  <Handset className="size-3.5 shrink-0" />
                  {detail.primaryPhone}
                </a>
              ) : (
                '—'
              )
            }
          />
          <InfoRow
            label="Email"
            value={
              detail.primaryEmail ? (
                <a
                  className="inline-flex items-center gap-1.5 hover:text-accent hover:underline"
                  href={`mailto:${detail.primaryEmail}`}
                >
                  <Envelope className="size-3.5 shrink-0" />
                  {detail.primaryEmail}
                </a>
              ) : (
                '—'
              )
            }
          />
        </Widget.Content>
      </Widget>

      <SectionWidget title="Реквизиты" rows={requisitesRows} />
      <SectionWidget title="Подписант и доставка" rows={signerRows} />
    </Tabs.Panel>
  );
}
