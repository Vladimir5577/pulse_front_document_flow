import React from 'react';
import { Badge, Card } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { UserIcon } from '@hugeicons/core-free-icons';
import { cn } from '@/lib/utils';

const toneToColor: Record<string, 'accent' | 'success' | 'default' | 'warning' | 'danger'> = {
  primary: 'accent',
  success: 'success',
  neutral: 'default',
  warning: 'warning',
  danger: 'danger',
};

export const Delta = ({
  value,
  dir = 'up',
  suffix = 'к периоду',
}: {
  value: string | number;
  dir?: 'up' | 'down' | 'flat';
  suffix?: string;
}) => {
  const sym = dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→';
  return (
    <span
      className={cn('inline-flex items-center gap-1 text-xs font-semibold', {
        'text-success': dir === 'up',
        'text-danger': dir === 'down',
        'text-muted-foreground': dir === 'flat',
      })}
    >
      {sym} {value}
      {suffix && <span className="ml-1 font-medium text-muted-foreground">{suffix}</span>}
    </span>
  );
};

export const KpiCard = ({
  title,
  value,
  unit,
  delta,
  deltaDir = 'up',
  deltaSuffix,
  status,
  statusTone = 'success'
}: {
  title: string;
  value: string | number;
  unit?: string;
  delta?: string | number;
  deltaDir?: 'up' | 'down' | 'flat';
  deltaSuffix?: string;
  status?: string;
  statusTone?: string;
  spark?: number[];
  sparkColor?: string;
}) => (
  <Card className="flex flex-col gap-2">
    <Card.Header className="pb-0">
      <div className="flex items-center gap-2">
        <div
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--icon-bg)] text-[var(--icon-color)] dark:bg-[color-mix(in_oklab,var(--icon-color)_20%,transparent)]"
          style={
            {
              '--icon-bg': 'var(--color-accent-soft)',
              '--icon-color': 'var(--color-accent)',
            } as React.CSSProperties
          }
        >
          <span>
            <HugeiconsIcon icon={UserIcon} size={20} strokeWidth={1.8}/>
          </span>
        </div>
        <div className="text-sm font-medium text-muted-foreground">{title}</div>
        <div className="ml-auto">
          {status ? (
            <Badge
              size="sm"
              variant="soft"
              color={toneToColor[statusTone] ?? 'default'}
              className="block static transform-none font-bold pl-1 pr-1"
            >
              {status}
            </Badge>
          ) : null}
        </div>
      </div>
    </Card.Header>
    <Card.Content className="flex-grow">
      <div className="text-3xl font-bold">
        {value}
        {unit && <span className="ml-1 text-md font-semibold text-muted-foreground">{unit}</span>}
      </div>
    </Card.Content>
    <Card.Footer className="flex items-center justify-between gap-2">
      {delta ? <Delta value={delta} dir={deltaDir} suffix={deltaSuffix} /> : <span />}
    </Card.Footer>
  </Card>
);
