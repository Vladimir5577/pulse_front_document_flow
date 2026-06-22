'use client';

import { Popover } from '@heroui/react';
import { useState } from 'react';
import { resolveColor } from '../../../utils/columnColor';
import { ColumnColorPalette } from './ColumnColorPalette';

interface ColumnColorPickerPopoverProps {
  colorId: string;
  disabled?: boolean;
  onSelect: (colorId: string) => void;
}

export function ColumnColorPickerPopover({
  colorId,
  disabled = false,
  onSelect,
}: ColumnColorPickerPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger>
        <button
          type="button"
          aria-label="Выбрать цвет столбца"
          title="Цвет столбца"
          disabled={disabled}
          className="ring-border size-8 shrink-0 rounded-full ring-1 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: resolveColor(colorId) }}
        />
      </Popover.Trigger>
      <Popover.Content className="p-2" placement="bottom start">
        <Popover.Dialog>
          <ColumnColorPalette
            activeColor={colorId}
            disabled={disabled}
            onSelect={(nextColor) => {
              onSelect(nextColor);
              setIsOpen(false);
            }}
          />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
