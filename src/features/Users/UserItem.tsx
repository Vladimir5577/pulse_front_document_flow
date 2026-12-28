'use client';

import { Chip, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';

import { BackLink } from '@/components/BackLink';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { getUsersBackHref } from '@/features/Users/hooks/useUsersPageUrl';
import { formatDateTime } from '@/lib/utils';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetUserView } from '@/redux/users/usersSlice';
import { fetchUserById } from '@/redux/users/usersThunk';

const ONLINE_THRESHOLD_MS = 5 * 60 * 1000;

interface UserItemProps {
  id: number;
}

function fmt(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : '—';
}

function isOnline(lastSeenAt: string | null): boolean {
  if (!lastSeenAt) return false;
  const ts = new Date(lastSeenAt).getTime();
  if (Number.isNaN(ts)) return false;
  const diff = Date.now() - ts;
  return diff < ONLINE_THRESHOLD_MS;
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-default/20 grid grid-cols-1 gap-x-4 gap-y-1 border-b py-2.5 text-sm last:border-b-0 sm:grid-cols-[220px_1fr]">
      <span className="text-muted font-medium">{label}</span>
      <div className="text-foreground min-w-0 break-words">{children}</div>
    </div>
  );
}

export default function UserItem({ id }: UserItemProps) {
  const dispatch = useAppDispatch();
  const { data: user, loading, error } = useAppSelector((state) => state.users.view);
  const [previewOpen, setPreviewOpen] = useState(false);

  const isValidId = Number.isInteger(id) && id > 0;
  const backButton = <BackLink href={getUsersBackHref()} title="Пользователи" surface />;

  useEffect(() => {
    if (!isValidId) {
      return;
    }

    void dispatch(fetchUserById(id));
    return () => {
      dispatch(resetUserView());
    };
  }, [dispatch, id, isValidId]);

  if (!isValidId) {
    return (
      <div className="flex flex-col gap-4 p-2 md:p-6">
        {backButton}
        <div className="text-muted text-sm">Пользователь не найден</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center p-6">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="flex flex-col gap-4 p-2 md:p-6">
        {backButton}
        <div className="text-muted text-sm">{error ? i18n(error) : 'Пользователь не найден'}</div>
      </div>
    );
  }

  const fullName = [user.lastname, user.firstname, user.patronymic]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  const userOnline = isOnline(user.lastSeenAt);

  return (
    <div className="flex flex-col gap-4 p-2 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {backButton}
        <h1 className="text-foreground text-xl font-semibold">Просмотр пользователя</h1>
      </div>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Информация о пользователе</Widget.Title>
        </Widget.Header>
        <Widget.Content className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            {user.avatarUrl ? (
              <button
                type="button"
                aria-label="Открыть фото в полном размере"
                className="border-border bg-default/30 h-[240px] w-[200px] shrink-0 cursor-pointer overflow-hidden rounded-xl border p-0"
                onClick={() => setPreviewOpen(true)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={user.avatarUrl}
                  alt={fullName || user.login}
                  className="h-full w-full object-cover"
                />
              </button>
            ) : (
              <p className="text-muted text-sm">Фото не загружено</p>
            )}
          </div>

          <div className="flex flex-col">
            <InfoRow label="Был(а) онлайн">
              {userOnline ? (
                <span className="text-success font-medium">Онлайн</span>
              ) : (
                <span className="tabular-nums">{formatDateTime(user.lastSeenAt)}</span>
              )}
            </InfoRow>

            <InfoRow label="ID">
              <strong className="tabular-nums">{user.id}</strong>
            </InfoRow>

            <InfoRow label="Фамилия">{fmt(user.lastname)}</InfoRow>
            <InfoRow label="Имя">{fmt(user.firstname)}</InfoRow>
            <InfoRow label="Отчество">{fmt(user.patronymic)}</InfoRow>

            <InfoRow label="Логин">
              <code className="text-foreground text-sm">{user.login}</code>
            </InfoRow>

            <InfoRow label="Телефон">{fmt(user.phone)}</InfoRow>

            <InfoRow label="Статус">
              {user.statusLabel ? (
                <Chip size="sm" variant="secondary" className="max-w-[180px] whitespace-normal">
                  {user.statusLabel}
                </Chip>
              ) : (
                '—'
              )}
            </InfoRow>

            <InfoRow label="Организация">
              {user.organization ? (
                <Link
                  href={`/organizations/${user.organization.id}`}
                  className="text-accent hover:underline"
                >
                  {user.organization.name}
                </Link>
              ) : (
                '—'
              )}
            </InfoRow>

            <InfoRow label="Дата создания">
              <span className="tabular-nums">{formatDateTime(user.createdAt)}</span>
            </InfoRow>

            <InfoRow label="Начальник">
              {user.boss ? (
                <Link
                  href={`/users/${user.boss.id}`}
                  className="text-accent hover:underline"
                >
                  {user.boss.fullName || `#${user.boss.id}`}
                </Link>
              ) : (
                <span className="text-muted">—</span>
              )}
            </InfoRow>

            <InfoRow label="Роли">
              {user.roles.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {user.roles.map((role) => (
                    <Chip
                      key={role.id ?? role.name}
                      color="accent"
                      size="sm"
                      variant="soft"
                      title={role.name}
                    >
                      <Chip.Label>
                        {role.label}
                      </Chip.Label>
                    </Chip>
                  ))}
                </div>
              ) : (
                <span className="text-muted">Нет ролей</span>
              )}
            </InfoRow>

            {user.profession !== null && user.profession !== '' ? (
              <InfoRow label="Профессия">
                <strong>{user.profession}</strong>
              </InfoRow>
            ) : null}

            {user.description ? (
              <InfoRow label="Описание">
                <span className="whitespace-pre-wrap">{user.description}</span>
              </InfoRow>
            ) : null}
          </div>
        </Widget.Content>
      </Widget>

      {user.avatarOriginalUrl ? (
        <DialogImagePreview
          filename={fullName || user.login}
          heading="Просмотр изображения"
          isOpen={previewOpen}
          url={user.avatarOriginalUrl}
          onOpenChange={setPreviewOpen}
        />
      ) : null}
    </div>
  );
}
