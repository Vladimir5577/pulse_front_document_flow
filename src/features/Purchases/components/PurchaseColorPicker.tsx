'use client';

import { Button, Popover } from '@heroui/react';
import { useState, type PointerEvent } from 'react';

import type { PurchaseFile } from '@/types/features/purchases';

type Hsv = { h: number; s: number; v: number };

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function hexToHsv(hex: string): Hsv {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex({ h, s, v }: Hsv): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0]
    : h < 120 ? [x, c, 0]
      : h < 180 ? [0, c, x]
        : h < 240 ? [0, x, c]
          : h < 300 ? [x, 0, c]
            : [c, 0, x];
  const channel = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase();
}

/** Цвет счёта. Спектр виден сразу во всплывашке, на сервер уходит только по «Применить». */
export function PurchaseColorPicker({ file, isDisabled, onPick }: {
  file: PurchaseFile;
  isDisabled: boolean;
  onPick: (color: string) => void;
}) {
  const saved = (file.color ?? '#2563EB').toUpperCase();
  const [isOpen, setIsOpen] = useState(false);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(saved));
  const [baseline, setBaseline] = useState(saved);
  const value = hsvToHex(hsv);

  const open = (next: boolean) => {
    if (isDisabled) {
      return;
    }
    if (next) {
      const start = hexToHsv(saved);
      setHsv(start);
      setBaseline(hsvToHex(start));
    }
    setIsOpen(next);
  };

  const pickSv = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setHsv((current) => ({
      ...current,
      s: clamp01((event.clientX - rect.left) / rect.width),
      v: clamp01(1 - (event.clientY - rect.top) / rect.height),
    }));
  };

  return (
    <Popover isOpen={isOpen} onOpenChange={open}>
      <Popover.Trigger>
        <button
          type="button"
          aria-label={`Цвет счёта ${file.originalName}`}
          title="Цвет счёта"
          disabled={isDisabled}
          className="ring-border size-6 shrink-0 rounded-sm ring-1 disabled:cursor-default disabled:opacity-60"
          style={{ backgroundColor: saved }}
        />
      </Popover.Trigger>
      <Popover.Content className="w-52 p-2" placement="bottom end">
        <Popover.Dialog className="flex flex-col gap-2">
          <div
            className="relative h-32 w-full touch-none rounded-md"
            style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pickSv(event);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                pickSv(event);
              }
            }}
          >
            <div className="pointer-events-none absolute inset-0 rounded-md bg-linear-to-r from-white to-transparent" />
            <div className="pointer-events-none absolute inset-0 rounded-md bg-linear-to-t from-black to-transparent" />
            <span
              className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-field"
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={360}
            aria-label="Оттенок"
            className="h-3 w-full cursor-pointer appearance-none rounded-full [&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white"
            style={{ background: 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)' }}
            value={hsv.h}
            onChange={(event) => setHsv((current) => ({ ...current, h: Number(event.target.value) }))}
          />
          <div className="flex items-center justify-between gap-2">
            <span
              aria-hidden
              className="ring-border size-6 shrink-0 rounded-sm ring-1"
              style={{ backgroundColor: value }}
            />
            <Button
              size="sm"
              variant="primary"
              className="h-6 min-h-6 px-2 text-xs"
              isDisabled={value === baseline}
              onPress={() => {
                onPick(value);
                setIsOpen(false);
              }}
            >
              Применить
            </Button>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
