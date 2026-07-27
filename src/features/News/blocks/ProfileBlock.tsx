'use client';

import { Check } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { formatUserRole } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

export function ProfileBlock() {
  const user = useAppSelector((state) => state.auth.user);
  const unacknowledgedCount = useAppSelector((state) => state.news.unacknowledgedCount);

  if (!user) {
    return null;
  }

  return (
    <div
      id="tour-news-profile"
      className="overflow-hidden rounded-2xl border border-default-200 bg-surface shadow-sm"
    >
      <div className="h-16 w-full bg-gradient-to-r from-accent/80 to-accent" />
      <div className="flex flex-col items-center px-4 pb-4">
        <AvatarWithNameLetters
          name={user.respectname ?? 'Пользователь'}
          avatarUrl={user.avatarUrl}
          className="size-16 -mt-8 border-3 border-background bg-surface text-lg font-semibold shadow-md"
        />
        <h3 className="mt-2 text-center text-sm font-semibold text-foreground">
          {user.respectname}
        </h3>
        <p className="text-center text-xs text-muted-foreground mt-0.5 font-medium">
          {formatUserRole(user) || 'Сотрудник'}
        </p>

        {unacknowledgedCount > 0 ? (
          <div className="mt-4 flex w-full items-center justify-between rounded-xl bg-warning/10 p-2.5 border border-warning/20">
            <span className="text-xs font-semibold text-warning-soft-foreground">
              Обязательно к прочтению:
            </span>
            <Chip size="sm" color="warning" className="font-bold text-white">
              {unacknowledgedCount}
            </Chip>
          </div>
        ) : (
          <div className="mt-4 flex w-full items-center justify-between rounded-xl bg-success/10 p-2.5 border border-success/20">
            <span className="text-xs font-semibold text-success-soft-foreground">
              С публикациями ознакомлен(а)!
            </span>
            <Check className="size-4 text-success" />
          </div>
        )}
      </div>
    </div>
  );
}
