'use client';

import { Modal, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';

import { apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';
import type { UserListItem, UsersListResponse } from '@/types/features/users';

type ParticipantProfileModalProps = {
  user: DocumentUserBriefDto | null;
  onClose: () => void;
};

function ProfileRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="grid grid-cols-[minmax(110px,150px)_1fr] gap-x-3 border-b border-default/20 py-2 text-sm last:border-b-0">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground break-words">{value?.trim() ? value : '—'}</span>
    </div>
  );
}

/**
 * Профиль участника документа. Отдельного эндпоинта пользователя в SPA API нет,
 * поэтому данные ищем в списке `GET /spa/api/users` по фамилии + id.
 */
export function ParticipantProfileModal({ user, onClose }: ParticipantProfileModalProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [loading, setLoading] = useState(false);
  const [details, setDetails] = useState<UserListItem | null>(null);

  useEffect(() => {
    setDetails(null);
    if (!user) return;

    const lastname = user.fullName.trim().split(/\s+/)[0] ?? '';
    if (lastname.length < 2) return;

    let cancelled = false;
    setLoading(true);

    const load = async () => {
      try {
        const query = new URLSearchParams({
          page: '1',
          page_size: '50',
          search: lastname,
        });
        const data = await apiFetch<UsersListResponse>(`/spa/api/users?${query.toString()}`, {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          isCustomErrorHandler: true,
        });

        if (!cancelled) {
          setDetails(data.users.find((item) => item.id === user.id) ?? null);
        }
      } catch {
        // показываем базовые данные из документа
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [accessToken, user]);

  const fullName =
    details
      ? [details.lastname, details.firstname, details.patronymic].filter(Boolean).join(' ')
      : user?.fullName;

  return (
    <Modal.Backdrop
      isOpen={user !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Container placement="center">
        <Modal.Dialog className="w-[94vw] max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="pe-8 text-base">Участник документа</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="pb-4">
            {loading ? (
              <div className="flex min-h-32 items-center justify-center">
                <Spinner color="accent" size="lg" />
              </div>
            ) : (
              <div>
                <ProfileRow label="ФИО" value={fullName} />
                <ProfileRow
                  label="Должность"
                  value={details?.profession ?? user?.profession}
                />
                <ProfileRow
                  label="Организация"
                  value={details?.organization?.fullName ?? details?.organization?.name}
                />
                {details ? (
                  <>
                    <ProfileRow label="Телефон" value={details.phone} />
                    <ProfileRow label="Логин" value={details.login} />
                    <ProfileRow label="Статус" value={details.statusLabel} />
                    <ProfileRow
                      label="Активность"
                      value={
                        details.lastSeenAt ? formatDateTime(details.lastSeenAt) : null
                      }
                    />
                  </>
                ) : (
                  <p className="text-muted pt-2 text-xs">
                    Подробные данные пользователя недоступны.
                  </p>
                )}
              </div>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
