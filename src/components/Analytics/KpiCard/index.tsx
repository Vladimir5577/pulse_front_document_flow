import React from 'react';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/ui-kit/card';
import styles from './index.module.scss';
import { cn } from '@/lib/utils';

type IconName = 'home' | 'truck' | 'chat' | 'coin' | 'grid' | 'bell' | 'search' | 'filter' | 'arrowUp' | 'arrowDown' | 'arrowRight' | 'chevronRight' | 'alert' | 'check' | 'clock' | 'refresh' | 'users' | 'map' | 'fuel' | 'trash' | 'moreH' | 'plus' | 'download' | 'building' | 'settings' | 'wallet' | 'chart' | 'sparkles' | 'inbox' | 'flag';

export const Icon = ({ name, size = 20, color = 'currentColor', strokeWidth = 1.8 }: { name: IconName, size?: number, color?: string, strokeWidth?: number }) => {
  const props: React.SVGProps<SVGSVGElement> = {
    width: size, height: size, viewBox: '0 0 24 24',
    fill: 'none', stroke: color, strokeWidth,
    strokeLinecap: 'round', strokeLinejoin: 'round',
  };
  const paths: Record<IconName, React.ReactNode> = {
    home: <><path d='M3 11l9-7 9 7v9a2 2 0 0 1-2 2h-4v-6h-6v6H5a2 2 0 0 1-2-2z'/></>,
    truck: <><rect x='2' y='7' width='13' height='10' rx='1.5'/><path d='M15 10h4l3 3v4h-7z'/><circle cx='6' cy='18' r='2'/><circle cx='18' cy='18' r='2'/></>,
    chat: <><path d='M21 12a8 8 0 0 1-11.4 7.3L4 21l1.7-5.6A8 8 0 1 1 21 12z'/></>,
    coin: <><circle cx='12' cy='12' r='9'/><path d='M9 10c0-1.5 1.3-2.5 3-2.5s3 1 3 2.5-1.3 2-3 2.5-3 1-3 2.5 1.3 2.5 3 2.5 3-1 3-2.5'/><path d='M12 6v12'/></>,
    grid: <><rect x='3' y='3' width='7' height='7' rx='1.5'/><rect x='14' y='3' width='7' height='7' rx='1.5'/><rect x='3' y='14' width='7' height='7' rx='1.5'/><rect x='14' y='14' width='7' height='7' rx='1.5'/></>,
    bell: <><path d='M6 8a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9z'/><path d='M10 21a2 2 0 0 0 4 0'/></>,
    search: <><circle cx='11' cy='11' r='7'/><path d='M21 21l-4.3-4.3'/></>,
    filter: <><path d='M4 5h16M7 12h10M10 19h4'/></>,
    arrowUp: <><path d='M12 19V5M5 12l7-7 7 7'/></>,
    arrowDown: <><path d='M12 5v14M19 12l-7 7-7-7'/></>,
    arrowRight: <><path d='M5 12h14M12 5l7 7-7 7'/></>,
    chevronRight: <><path d='M9 6l6 6-6 6'/></>,
    alert: <><path d='M12 9v4M12 17h.01'/><path d='M10.3 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.7 3.86a2 2 0 0 0-3.4 0z'/></>,
    check: <><path d='M20 6 9 17l-5-5'/></>,
    clock: <><circle cx='12' cy='12' r='9'/><path d='M12 7v5l3 2'/></>,
    refresh: <><path d='M21 12a9 9 0 1 1-3-6.7L21 8'/><path d='M21 3v5h-5'/></>,
    users: <><circle cx='9' cy='8' r='4'/><path d='M2 21a7 7 0 0 1 14 0'/><path d='M22 21a6 6 0 0 0-6-6'/><path d='M17 4a4 4 0 0 1 0 8'/></>,
    map: <><path d='M9 3 3 6v15l6-3 6 3 6-3V3l-6 3z'/><path d='M9 3v15M15 6v15'/></>,
    fuel: <><path d='M3 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16'/><path d='M3 21h12'/><path d='M14 9h2a2 2 0 0 1 2 2v6a2 2 0 0 0 4 0V8l-3-3'/></>,
    trash: <><path d='M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6'/></>,
    moreH: <><circle cx='6' cy='12' r='1.5'/><circle cx='12' cy='12' r='1.5'/><circle cx='18' cy='12' r='1.5'/></>,
    plus: <><path d='M12 5v14M5 12h14'/></>,
    download: <><path d='M12 3v13M6 11l6 6 6-6'/><path d='M5 21h14'/></>,
    building: <><rect x='4' y='3' width='16' height='18' rx='2'/><path d='M9 8h.01M15 8h.01M9 12h.01M15 12h.01M9 16h.01M15 16h.01'/></>,
    settings: <><circle cx='12' cy='12' r='3'/><path d='M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.7 15a1.7 1.7 0 0 0-1.5-1H2a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H8a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H22a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'/></>,
    wallet: <><path d='M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3'/><path d='M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3'/><path d='M21 10h-5a2 2 0 0 0 0 4h5'/></>,
    chart: <><path d='M3 3v18h18'/><path d='M7 14l4-4 3 3 5-6'/></>,
    sparkles: <><path d='M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8'/></>,
    inbox: <><path d='M22 12h-6l-2 3h-4l-2-3H2'/><path d='M5.5 5h13l3.5 7v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z'/></>,
    flag: <><path d='M4 21V4M4 4h12l-2 4 2 4H4'/></>,
  };
  return <svg {...props}>{paths[name] || null}</svg>;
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

export const Badge = ({ tone = 'neutral', children, dot = false }: { tone?: string, children: React.ReactNode, dot?: boolean }) => (
  <span className={cn(styles.ds_badge, styles[tone])}>
    {dot && <span className={styles.dot} />}
    {children}
  </span>
);

export const Delta = ({ value, dir = 'up', suffix = 'к вчера' }: { value: string | number, dir?: 'up' | 'down' | 'flat', suffix?: string }) => {
  const tone = dir === 'up' ? 'up' : dir === 'down' ? 'down' : 'flat';
  const sym = dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→';
  return (
    <span className={cn(styles.delta, styles[tone])}>
      {sym} {value}
      {suffix && <span style={{ color: 'var(--muted-foreground)', fontWeight: 500, marginLeft: 4 }}>{suffix}</span>}
    </span>
  );
};

export const KpiCard = ({ icon, iconBg, iconColor, title, value, unit, delta, deltaDir = 'up', deltaSuffix, status, statusTone = 'success', spark, sparkColor = 'var(--primary)' }: { icon: IconName; iconBg: string; iconColor: string; title: string; value: string | number; unit?: string; delta?: string | number; deltaDir?: 'up' | 'down' | 'flat'; deltaSuffix?: string; status?: string; statusTone?: string; spark?: number[]; sparkColor?: string; }) => (
  <Card className='flex flex-col gap-2'>
    <CardHeader className='pb-0'>
      <div className='flex items-center gap-2'>
        <div className='flex h-7 w-7 items-center justify-center rounded-lg' style={{ background: iconBg, color: iconColor }}>
          <Icon name={icon} size={16} />
        </div>
        <CardTitle className='text-sm font-medium text-muted-foreground'>{title}</CardTitle>
        <div className="ml-auto">
          {status && <Badge tone={statusTone}>{status}</Badge>}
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
