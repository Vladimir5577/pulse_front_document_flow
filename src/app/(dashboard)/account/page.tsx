'use client';

import { GeneralSettings } from '@/features/Settings/GeneralSettings';
import { SettingsPageShell } from '@/features/Settings/SettingsPageShell';

export default function AccountGeneralPage() {
  return (
    <SettingsPageShell>
      <GeneralSettings />
    </SettingsPageShell>
  );
}
