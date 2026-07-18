'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button } from '@heroui/react';

type DocumentsFlowDateFilterProps = {
  id?: string;
  'aria-label': string;
  value: string;
  onChange: (value: string) => void;
};

export function DocumentsFlowDateFilter({
  id,
  'aria-label': ariaLabel,
  value,
  onChange,
}: DocumentsFlowDateFilterProps) {
  return (
    <div className="relative w-full">
      <input
        id={id}
        aria-label={ariaLabel}
        className="border-border w-full rounded-lg border px-3 py-2 pe-9 text-sm"
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value ? (
        <Button
          isIconOnly
          aria-label={`Очистить: ${ariaLabel}`}
          className="absolute top-1/2 right-1 -translate-y-1/2"
          size="sm"
          variant="ghost"
          onPress={() => onChange('')}
        >
          <Xmark className="size-3.5" />
        </Button>
      ) : null}
    </div>
  );
}
