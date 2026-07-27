'use client';

import { Card } from '@heroui/react';
import type { ReactNode } from 'react';

interface SettingsPageShellProps {
  children: ReactNode;
}

export function SettingsPageShell({ children }: SettingsPageShellProps) {
  return (
    <main className="box-border flex w-full justify-center px-4 py-6 sm:px-6 sm:py-10">
      <Card className="settings-panel glass-panel w-full max-w-xl shrink-0 rounded-xl border border-separator shadow-sm">
        <Card.Content>{children}</Card.Content>
      </Card>
    </main>
  );
}
