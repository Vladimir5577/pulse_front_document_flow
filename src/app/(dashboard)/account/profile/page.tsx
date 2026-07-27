'use client';

import { ProfileSettingsForm } from '@/features/Settings/ProfileSettingsForm';
import { SettingsPageShell } from '@/features/Settings/SettingsPageShell';

export default function AccountProfilePage() {
  return (
    <SettingsPageShell>
      <ProfileSettingsForm />
    </SettingsPageShell>
  );
}
