'use client';

import { Briefcase, ChartColumn, FileText, LayoutColumns3, ShoppingCart } from '@gravity-ui/icons';
import LoginForm from '@/features/Auth/LoginForm';

// Экран из двух половин вместо узора из игрушек на весь экран («Было и можно», 24.10.2026):
// слева форма, справа — что есть в портале. На узком экране остаётся только форма.
const SERVICES = [
  { icon: LayoutColumns3, label: 'Задачи и канбан-доски' },
  { icon: FileText, label: 'Документооборот' },
  { icon: ShoppingCart, label: 'Закупки' },
  { icon: Briefcase, label: 'Проекты' },
  { icon: ChartColumn, label: 'Аналитика' },
];

export default function Auth() {
  return (
    <div className="grid min-h-screen w-full bg-background lg:grid-cols-2">
      <div className="flex items-center justify-center py-10">
        <LoginForm />
      </div>
      <aside className="hidden flex-col justify-center gap-8 bg-accent px-16 text-accent-foreground lg:flex">
        <h2 className="text-sm font-semibold uppercase tracking-wider opacity-80">Сервисы портала</h2>
        <ul className="flex flex-col gap-5">
          {SERVICES.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-4 text-2xl font-semibold">
              <Icon className="h-7 w-7 shrink-0 opacity-90" aria-hidden />
              {label}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
