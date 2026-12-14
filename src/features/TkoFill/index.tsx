'use client';

import { Shield } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { EmptyState, Segment, Widget } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useRef, useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { useAppSelector } from '@/redux/hooks';
import type { TkoFillTabKey } from '@/types/features/tkoFill';

import {
  TKO_FILL_ALLOWED_ROLES,
  TKO_FILL_TAB_KEYS,
  TKO_FILL_TABS,
} from './constants';
import { TkoFillTab } from './TkoFillTab';
import { TkoSummaryTab } from './TkoSummaryTab';
import { TkoViewTab, type TkoViewJumpTarget } from './TkoViewTab';

function resolveTab(raw: string | null): TkoFillTabKey {
  if (raw === TKO_FILL_TAB_KEYS.VIEW) return TKO_FILL_TAB_KEYS.VIEW;
  if (raw === TKO_FILL_TAB_KEYS.SUMMARY) return TKO_FILL_TAB_KEYS.SUMMARY;
  return TKO_FILL_TAB_KEYS.FILL;
}

function TkoFillContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const confirm = useConfirm();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);

  const hasAccess = TKO_FILL_ALLOWED_ROLES.some((role) => userRoles.includes(role));
  const activeTab = resolveTab(searchParams.get('tab'));

  const fillDirtyRef = useRef(false);
  const [viewJumpTarget, setViewJumpTarget] = useState<TkoViewJumpTarget | null>(null);

  const handleDirtyChange = useCallback((dirty: boolean) => {
    fillDirtyRef.current = dirty;
  }, []);

  const replaceTab = useCallback(
    (next: TkoFillTabKey) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === TKO_FILL_TAB_KEYS.FILL) {
        params.delete('tab');
      } else {
        params.set('tab', next);
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleTabChange = useCallback(
    async (key: Key) => {
      const next = resolveTab(String(key));
      if (next === activeTab) return;

      if (activeTab === TKO_FILL_TAB_KEYS.FILL && fillDirtyRef.current) {
        const ok = await confirm({
          title: 'Есть несохранённые изменения',
          message: 'Внесённые правки за эту неделю не сохранены. Переключить вкладку без сохранения?',
          confirmLabel: 'Переключить без сохранения',
          cancelLabel: 'Остаться',
          danger: true,
        });
        if (!ok) return;
      }

      setViewJumpTarget(null);
      replaceTab(next);
    },
    [activeTab, confirm, replaceTab],
  );

  const handleOpenDetailView = useCallback(
    (weekStart: string) => {
      setViewJumpTarget({
        level: 'day',
        period: weekStart,
        token: Date.now(),
      });
      replaceTab(TKO_FILL_TAB_KEYS.VIEW);
    },
    [replaceTab],
  );

  if (!hasAccess) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center p-6">
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Shield className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Недостаточно прав</EmptyState.Title>
            <EmptyState.Description>
              Раздел «Заполнение ТКО» доступен ролям ТКО, Аналитик и Администратор.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 w-full flex-col overflow-hidden px-2 pt-3 pb-4 md:px-6">
      <Widget className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-hidden p-4">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 overflow-x-auto">
          <Segment
            aria-label="Разделы заполнения ТКО"
            className="w-fit max-w-full sm:w-auto"
            selectedKey={activeTab}
            size="sm"
            onSelectionChange={(key) => void handleTabChange(key)}
          >
            {TKO_FILL_TABS.map((tab) => (
              <Segment.Item
                key={tab.value}
                className="min-w-fit sm:flex-initial"
                id={tab.value}
              >
                {tab.label}
              </Segment.Item>
            ))}
          </Segment>
        </div>

        {activeTab === TKO_FILL_TAB_KEYS.FILL ? (
          <TkoFillTab onDirtyChange={handleDirtyChange} />
        ) : null}
        {activeTab === TKO_FILL_TAB_KEYS.VIEW ? (
          <TkoViewTab jumpTarget={viewJumpTarget} />
        ) : null}
        {activeTab === TKO_FILL_TAB_KEYS.SUMMARY ? (
          <TkoSummaryTab onOpenDetailView={handleOpenDetailView} />
        ) : null}
      </Widget>
    </div>
  );
}

export default function TkoFill() {
  return (
    <Suspense fallback={null}>
      <TkoFillContent />
    </Suspense>
  );
}
