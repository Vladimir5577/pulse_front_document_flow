'use client';

import { Switch } from '@heroui/react';
import { useEffect, useState } from 'react';

import { useLocalStorage } from '@/hooks/useLocalStorage';

export const AUTOSEND_ON_BLUR_STORAGE_KEY = 'settings:autosendOnBlurEnabled';

export function AutosendOnBlurToggle() {
  const [getEnabled, setEnabled, removeEnabled] = useLocalStorage<boolean>(
    AUTOSEND_ON_BLUR_STORAGE_KEY,
  );
  const [mounted, setMounted] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsEnabled(getEnabled() === true);
  }, [getEnabled]);

  const handleChange = (nextEnabled: boolean) => {
    setIsEnabled(nextEnabled);
    if (nextEnabled) {
      setEnabled(true);
    } else {
      removeEnabled();
    }
  };

  if (!mounted) {
    return <div className="ml-auto h-6 w-11 rounded-full bg-default/40" />;
  }

  return (
    <Switch
      aria-label="Автоотправка сообщений при потере фокуса в поле ввода"
      isSelected={isEnabled}
      onChange={handleChange}
    >
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Content>
    </Switch>
  );
}
