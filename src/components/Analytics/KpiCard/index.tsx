import React from 'react';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/ui-kit/card';
import { Badge } from '@/ui-kit/badge';
import { HugeiconsIcon } from '@hugeicons/react';
import { BadgeRussianRubleIcon, Chart01Icon, SmileIcon, UserIcon } from '@hugeicons/core-free-icons';
import { cn } from '@/lib/utils';

type IconName = 'home' | 'truck' | 'chat' | 'coin' | 'grid' | 'bell' | 'search' | 'filter' | 'arrowUp' | 'arrowDown' | 'arrowRight' | 'chevronRight' | 'alert' | 'check' | 'clock' | 'refresh' | 'users' | 'map' | 'fuel' | 'trash' | 'moreH' | 'plus' | 'download' | 'building' | 'settings' | 'wallet' | 'chart' | 'sparkles' | 'inbox' | 'flag';

export const Icon = ({ name, size = 20, color = 'currentColor', strokeWidth = 1.8 }: { name: IconName, size?: number, color?: string, strokeWidth?: number }) => {
  const iconByName: Partial<Record<IconName, typeof UserIcon>> = {
    coin: BadgeRussianRubleIcon,
    users: UserIcon,
    map: Chart01Icon,
  };
  return (
    <span style={{ color }}>
      <HugeiconsIcon icon={iconByName[name] ?? SmileIcon} size={size} strokeWidth={strokeWidth} />
    </span>
  );
};

export const Sparkline = ({ values = [4, 6, 5, 7, 6, 8, 9], color = 'var(--primary)' }: { values?: number[], color?: string }) => {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const w = 80, h = 28, step = w / (values.length - 1);
  const pts = values.map((v, i) => {
    const x = i * step;
    const y = h - ((v - min) / (max - min || 1)) * h;
    return [x, y];
  });
  const d = pts.map((p, i) => (i === 0 ? `M${p[0]},${p[1]}` : `L${p[0]},${p[1]}`)).join(' ');
  const area = `${d} L${w},${h} L0,${h} Z`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }}>
      <path d={area} fill={color} opacity='0.12' />
      <path d={d} stroke={color} strokeWidth='1.8' fill='none' strokeLinejoin='round' strokeLinecap='round' />
    </svg>
  );
};

const badgeToneClasses: Record<string, string> = {
  primary: 'bg-primary/15 text-primary hover:bg-primary/15',
  success: 'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400',
  neutral: 'bg-muted text-muted-foreground hover:bg-muted',
  warning: 'bg-amber-500/15 text-amber-700 hover:bg-amber-500/15 dark:text-amber-400',
  danger: 'bg-destructive/15 text-destructive hover:bg-destructive/15',
};

export const Delta = ({ value, dir = 'up', suffix = 'к вчера' }: { value: string | number, dir?: 'up' | 'down' | 'flat', suffix?: string }) => {
  const sym = dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→';
  return (
    <span
      className={cn('inline-flex items-center gap-1 text-xs font-semibold', {
        'text-emerald-700 dark:text-emerald-400': dir === 'up',
        'text-destructive': dir === 'down',
        'text-muted-foreground': dir === 'flat',
      })}
    >
      {sym} {value}
      {suffix && <span className='ml-1 font-medium text-muted-foreground'>{suffix}</span>}
    </span>
  );
};

export const KpiCard = ({ icon, iconBg, iconColor, title, value, unit, delta, deltaDir = 'up', deltaSuffix, status, statusTone = 'success', spark, sparkColor = 'var(--primary)' }: { icon: IconName; iconBg: string; iconColor: string; title: string; value: string | number; unit?: string; delta?: string | number; deltaDir?: 'up' | 'down' | 'flat'; deltaSuffix?: string; status?: string; statusTone?: string; spark?: number[]; sparkColor?: string; }) => (
  <Card className='flex flex-col gap-2'>
    <CardHeader className='pb-0'>
      <div className='flex items-center gap-2'>
        <div
          className='flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--icon-bg)] text-[var(--icon-color)] dark:bg-[color-mix(in_oklab,var(--icon-color)_20%,transparent)]'
          style={
            {
              '--icon-bg': iconBg,
              '--icon-color': iconColor,
            } as React.CSSProperties
          }
        >
          <Icon name={icon} size={16} />
        </div>
        <CardTitle className='text-sm font-medium text-muted-foreground'>{title}</CardTitle>
        <div className='ml-auto'>
          {status && (
            <Badge
              className={cn(
                'h-auto rounded-[var(--radius)] border-transparent px-2 py-[3px] text-[11px] font-semibold leading-none tracking-[0.01em]',
                badgeToneClasses[statusTone] ?? badgeToneClasses.neutral,
              )}
            >
              {status}
            </Badge>
          )}
        </div>
      </div>
    </CardHeader>
    <CardContent className='flex-grow'>
      <div className='text-3xl font-bold'>
        {value}
        {unit && <span className='ml-1 text-sm font-semibold text-muted-foreground'>{unit}</span>}
      </div>

    </CardContent>
    <CardFooter className='justify-between flex items-center gap-2'>
      {delta && <Delta value={delta} dir={deltaDir} suffix={deltaSuffix}/>}
      {spark ? <Sparkline values={spark} color={sparkColor}/> : <div/>}
    </CardFooter>
  </Card>
);
