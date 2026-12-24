'use client';

import { Car, Pencil } from '@gravity-ui/icons';
import { useSearchParams } from 'next/navigation';
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { cn } from '@/lib/utils';

import { TKO_FILL_TABS, type TkoFillTabKey } from './constants';
import { TkoFillTab } from './TkoFillTab';
import { TkoMachineryVehiclesTab } from './TkoMachineryVehiclesTab';

function resolveTabFromQuery(value: string | null): TkoFillTabKey {
  return value === 'machinery' ? 'machinery' : 'fill';
}

export function TkoFillWorkspace() {
  const searchParams = useSearchParams();
  const urlTab = resolveTabFromQuery(searchParams.get('tab'));
  const [activeTab, setActiveTab] = useState<TkoFillTabKey>(urlTab);
  const [machineryVisited, setMachineryVisited] = useState(urlTab === 'machinery');
  const tabRefs = useRef<Partial<Record<TkoFillTabKey, HTMLButtonElement | null>>>({});

  useEffect(() => {
    setActiveTab(urlTab);
    if (urlTab === 'machinery') {
      setMachineryVisited(true);
    }
  }, [urlTab]);

  const handleTabChange = useCallback(
    (nextTab: TkoFillTabKey) => {
      if (nextTab === activeTab) return;
      setActiveTab(nextTab);
      if (nextTab === 'machinery') {
        setMachineryVisited(true);
      }

      const url = new URL(window.location.href);
      if (nextTab === 'machinery') {
        url.searchParams.set('tab', 'machinery');
      } else {
        url.searchParams.delete('tab');
      }
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      window.requestAnimationFrame(() => tabRefs.current[nextTab]?.focus());
    },
    [activeTab],
  );

  const handleOpenMachineryCatalog = useCallback(() => {
    handleTabChange('machinery');
  }, [handleTabChange]);

  const handleTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      let nextIndex: number | null = null;
      if (event.key === 'ArrowRight') {
        nextIndex = (currentIndex + 1) % TKO_FILL_TABS.length;
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (currentIndex - 1 + TKO_FILL_TABS.length) % TKO_FILL_TABS.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = TKO_FILL_TABS.length - 1;
      }
      if (nextIndex === null) return;

      const nextTab = TKO_FILL_TABS[nextIndex];
      if (!nextTab) return;
      event.preventDefault();
      handleTabChange(nextTab.key);
      window.requestAnimationFrame(() => tabRefs.current[nextTab.key]?.focus());
    },
    [handleTabChange],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="border-border bg-default/40 inline-flex w-fit max-w-full shrink-0 items-center gap-1 overflow-x-auto rounded-xl border p-1">
        <div
          aria-label="Режимы раздела ТКО"
          className="flex items-center gap-1"
          role="tablist"
        >
          {TKO_FILL_TABS.map((tab, index) => {
            const isActive = activeTab === tab.key;
            const Icon = tab.key === 'fill' ? Pencil : Car;
            return (
              <button
                key={tab.key}
                ref={(node) => {
                  tabRefs.current[tab.key] = node;
                }}
                aria-controls={`tko-panel-${tab.key}`}
                aria-selected={isActive}
                className={cn(
                  'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
                  isActive
                    ? 'bg-surface text-foreground shadow-xs'
                    : 'text-muted hover:bg-surface/60 hover:text-foreground',
                )}
                id={`tko-tab-${tab.key}`}
                role="tab"
                tabIndex={isActive ? 0 : -1}
                title={tab.fullLabel}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        aria-labelledby="tko-tab-fill"
        aria-hidden={activeTab !== 'fill'}
        className={cn(
          'min-h-0 flex-1 flex-col',
          activeTab === 'fill' ? 'flex' : 'hidden',
        )}
        id="tko-panel-fill"
        role="tabpanel"
      >
        <TkoFillTab onOpenMachineryCatalog={handleOpenMachineryCatalog} />
      </div>

      {machineryVisited ? (
        <div
          aria-labelledby="tko-tab-machinery"
          aria-hidden={activeTab !== 'machinery'}
          className={cn(
            'min-h-0 flex-1 flex-col overflow-hidden',
            activeTab === 'machinery' ? 'flex' : 'hidden',
          )}
          id="tko-panel-machinery"
          role="tabpanel"
        >
          <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto pe-1">
            <TkoMachineryVehiclesTab />
          </div>
        </div>
      ) : null}
    </div>
  );
}
