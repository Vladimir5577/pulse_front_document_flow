import React from 'react';
import { Badge, Card } from '@heroui/react';
import { CircleRuble, ChartMixed, Person, Bell } from '@gravity-ui/icons';
import { cn } from '@/lib/utils';

type IconName =
  | 'home'
  | 'truck'
  | 'chat'
  | 'coin'
  | 'grid'
  | 'bell'
  | 'search'
  | 'filter'
  | 'arrowUp'
  | 'arrowDown'
  | 'arrowRight'
  | 'chevronRight'
  | 'alert'
  | 'check'
  | 'clock'
  | 'refresh'
  | 'users'
  | 'map'
  | 'fuel'
  | 'trash'
  | 'moreH'
  | 'plus'
  | 'download'
  | 'building'
  | 'settings'
  | 'wallet'
  | 'chart'
  | 'sparkles'
  | 'inbox'
  | 'flag';

const iconByName: Partial<Record<IconName, React.FC>> = {
  coin: CircleRuble,
  users: Person,
  bell: Bell,
  map: ChartMixed,
};

export const Icon = React.memo(function Icon({
  name,
  size = 20,
  color = 'currentColor',
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const IconComponent = iconByName[name] ?? CircleRuble;
  return (
    <span style={{ color }}>
      <IconComponent width={size} height={size} />
    </span>
  );
});

export type KpiColor = 'success' | 'danger' | 'muted' | 'accent' | 'foreground';

const kpiColorClasses: Record<KpiColor, string> = {
  success: 'text-success',
  danger: 'text-danger',
  muted: 'text-muted-foreground',
  accent: 'text-accent',
  foreground: 'text-foreground',
};

const kpiColorValues: Record<KpiColor, string> = {
  success: 'var(--success)',
  danger: 'var(--color-danger)',
  muted: 'var(--muted-foreground)',
  accent: 'var(--color-accent)',
  foreground: 'var(--foreground)',
};

export const Sparkline = React.memo(function Sparkline({
  values = [4, 6, 5, 7, 6, 8, 9],
  color = 'accent',
}: {
  values?: number[];
  color?: KpiColor;
}) {
  const strokeColor = kpiColorValues[color];
  const w = 80;
  const h = 28;
  const normalizedValues =
    values.length >= 2 ? values : values.length === 1 ? [values[0]!, values[0]!] : [0, 0];
  const max = Math.max(...normalizedValues);
  const min = Math.min(...normalizedValues);
  const range = max - min || 1;
  const step = w / (normalizedValues.length - 1);
  const pts = normalizedValues.map((v, i) => {
    const x = i * step;
    const y = h - ((v - min) / range) * h;
    return [x, y] as const;
  });
  const d = pts.map((p, i) => (i === 0 ? `M${p[0]},${p[1]}` : `L${p[0]},${p[1]}`)).join(' ');
  const area = `${d} L${w},${h} L0,${h} Z`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }}>
      <path d={area} fill={strokeColor} opacity="0.12" />
      <path
        d={d}
        stroke={strokeColor}
        strokeWidth="1.8"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
});

const toneToColor: Record<string, 'accent' | 'success' | 'default' | 'warning' | 'danger'> = {
  primary: 'accent',
  success: 'success',
  neutral: 'default',
  warning: 'warning',
  danger: 'danger',
};

export const Delta = React.memo(function Delta({
  value,
  dir = 'up',
  suffix = 'к периоду',
  color,
}: {
  value: string | number;
  dir?: 'up' | 'down' | 'flat';
  suffix?: string;
  color?: KpiColor;
}) {
  const sym = dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs font-semibold',
        color
          ? kpiColorClasses[color]
          : {
            'text-success': dir === 'up',
            'text-danger': dir === 'down',
            'text-muted-foreground': dir === 'flat',
          },
      )}
    >
      {sym}&nbsp;{value}
      {suffix && <span className="ml-1 font-medium text-muted-foreground">{suffix}</span>}
    </span>
  );
});

export const KpiCard = React.memo(function KpiCard({
  icon,
  iconBg,
  iconColor,
  title,
  value,
  unit,
  delta,
  deltaDir = 'up',
  deltaColor,
  deltaSuffix,
  status,
  statusTone = 'success',
  spark,
  sparkColor = 'muted',
  isHoverEffect = false,
  dataNotActual = false,
}: {
  icon: IconName;
  iconBg: string;
  iconColor: KpiColor;
  title: string;
  value: string | number;
  unit?: string;
  delta?: string | number;
  deltaDir?: 'up' | 'down' | 'flat';
  deltaColor?: KpiColor;
  deltaSuffix?: string;
  status?: string;
  statusTone?: string;
  spark?: number[];
  sparkColor?: KpiColor;
  isHoverEffect?: boolean;
  dataNotActual?: boolean;
}) {
  const resolvedIconColor = kpiColorValues[iconColor];

  return (
    <div className="relative">
      <Card
        className={cn(
          dataNotActual ? 'pointer-events-none' : '',
          'flex flex-col gap-2',
          isHoverEffect && [
            'shadow-[0_2px_6px_-2px_color-mix(in_oklab,var(--foreground)_6%,transparent)]',
            'transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
            'hover:-translate-y-0.5 motion-reduce:hover:translate-y-0',
            // Большая тень готова в ::after, на hover меняется только её opacity — без перерисовки box-shadow.
            'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit]',
            'after:shadow-[0_4px_12px_-3px_color-mix(in_oklab,var(--foreground)_12%,transparent)]',
            'after:opacity-0 after:transition-opacity after:duration-200 after:ease-[cubic-bezier(0.23,1,0.32,1)]',
            'hover:after:opacity-100 motion-reduce:after:transition-none',
          ],
        )}
      >
        <Card.Header className="pb-0">
          <div className="flex items-center gap-2">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--icon-bg)] text-[var(--icon-color)] dark:bg-[color-mix(in_oklab,var(--icon-color)_20%,transparent)]"
              style={
                {
                  '--icon-bg': iconBg,
                  '--icon-color': resolvedIconColor,
                } as React.CSSProperties
              }
            >
              <Icon name={icon} size={16} />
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
          <div className="text-3xl font-bold tabular-nums">
            {value}
            {unit && <span className="ml-1 text-md font-semibold text-muted-foreground">{unit}</span>}
          </div>
        </Card.Content>
        <Card.Footer className="flex items-center justify-between gap-2">
          {delta ? (
            <Delta value={delta} dir={deltaDir} suffix={deltaSuffix} color={deltaColor} />
          ) : (
            <span />
          )}
          {spark?.length ? <Sparkline values={spark} color={sparkColor} /> : <div />}
        </Card.Footer>
      </Card>
      {dataNotActual ? (
        <div className="bg-background/60 pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl">
          <span className="inline-flex shrink-0 rotate-340 items-center rounded-2xl bg-[color-mix(in_oklab,var(--color-danger)_15%,var(--background))] px-2 py-0 text-xs font-medium leading-5 text-danger">
            Данные уточняются
          </span>
        </div>
      ) : null}
    </div>
  );
});
