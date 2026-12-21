'use client';

import type { Key } from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { AnalyticsAdminGuard } from '@/features/Analytics/AnalyticsSettings/AnalyticsAdminGuard';

const SETTINGS_TABS = [
  { href: '/analytics-settings/metrics', label: 'Метрики' },
  { href: '/analytics-settings/boards', label: 'Доски' },
] as const;

function resolveActiveTab(pathname: string): string {
  if (pathname.startsWith('/analytics-settings/boards')) {
    return '/analytics-settings/boards';
  }
  return '/analytics-settings/metrics';
}

export default function AnalyticsSettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeTab = resolveActiveTab(pathname);

  const handleTabChange = (key: Key) => {
    const target = String(key);
    if (target !== pathname) {
      router.push(target);
    }
  };

  return (
    <AnalyticsAdminGuard>
      <div className="flex flex-col gap-4 p-2 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segment
            aria-label="Разделы настроек аналитики"
            className="w-full sm:w-auto"
            selectedKey={activeTab}
            size="md"
            onSelectionChange={handleTabChange}
          >
            {SETTINGS_TABS.map((tab) => (
              <Segment.Item
                key={tab.href}
                className="min-w-fit flex-1 sm:flex-initial"
                id={tab.href}
              >
                {tab.label}
              </Segment.Item>
            ))}
          </Segment>
        </div>
        {children}
      </div>
    </AnalyticsAdminGuard>
  );
}
