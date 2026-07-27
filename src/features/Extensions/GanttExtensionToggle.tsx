'use client';

import { Switch } from '@heroui/react';
import { useEffect, useState } from 'react';

import {
  readGanttExtensionEnabled,
  writeGanttExtensionEnabled,
} from './extensionStorage';

export function GanttExtensionToggle() {
  const [mounted, setMounted] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsEnabled(readGanttExtensionEnabled());
  }, []);

  const handleChange = (nextEnabled: boolean) => {
    setIsEnabled(nextEnabled);
    writeGanttExtensionEnabled(nextEnabled);
  };

  if (!mounted) {
    return <div className="h-6 w-11 shrink-0 rounded-full bg-default/40" />;
  }

  return (
    <Switch
      aria-label="Диаграмма Ганта"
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
