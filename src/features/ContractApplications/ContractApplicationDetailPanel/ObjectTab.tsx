'use client';

import { Tabs } from '@heroui/react';

import type { ContractApplicationDetail } from '@/types/features/contractApplications';

import {
  buildContainersRows,
  buildExtraRows,
  buildSiteRows,
  buildWasteRows,
} from '../utils';
import { DETAIL_PANEL_CLASS, SectionWidget } from './DetailShared';

type ObjectTabProps = {
  detail: ContractApplicationDetail;
};

export function ObjectTab({ detail }: ObjectTabProps) {
  const wasteRows = buildWasteRows(detail.waste);
  const siteRows = buildSiteRows(detail.site);
  const containersRows = buildContainersRows(detail.containers);
  const extraRows = buildExtraRows(detail.extra);
  const hasObjectData =
    wasteRows.length > 0
    || siteRows.length > 0
    || containersRows.length > 0
    || extraRows.length > 0;

  return (
    <Tabs.Panel id="object" className={DETAIL_PANEL_CLASS}>
      {hasObjectData ? (
        <>
          <SectionWidget title="Сведения об отходах" rows={wasteRows} />
          <SectionWidget title="Объект" rows={siteRows} />
          <SectionWidget title="Контейнеры и вывоз" rows={containersRows} />
          <SectionWidget title="Дополнительная информация" rows={extraRows} />
        </>
      ) : (
        <p className="text-muted text-sm">Нет данных об объекте.</p>
      )}
    </Tabs.Panel>
  );
}
