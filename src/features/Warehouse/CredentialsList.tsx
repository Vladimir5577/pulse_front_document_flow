'use client';

import { Eye, EyeSlash } from '@gravity-ui/icons';
import { Button, Chip, Spinner } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  WAREHOUSE_CREDENTIAL_KIND_LABELS,
  WAREHOUSE_SECRET_AUTOHIDE_MS,
} from '@/features/Warehouse/constants';
import { useAppSelector } from '@/redux/hooks';
import { revealWarehouseCredential } from '@/redux/warehouse/warehouseThunk';
import type { WarehouseCredential } from '@/types/features/warehouse';

/**
 * Список доступов к позиции.
 *
 * ⚠ Секрет НИКОГДА не приходит в списке (`GET /credentials` отдаёт только метаданные)
 * и НИКОГДА не попадает в redux, localStorage или лог. Раскрытое значение живёт
 * только в локальном состоянии этого компонента и ровно столько, сколько показано;
 * каждый показ пишется в аудит на бэкенде.
 */
export function CredentialsList({ holdingId }: { holdingId: number }) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const { credentials, loading, error } = useAppSelector((state) => state.warehouse.detail);

  const [revealed, setRevealed] = useState<{ credentialId: number; secret: string } | null>(null);
  const [revealingId, setRevealingId] = useState<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current != null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const hideSecret = useCallback(() => {
    clearHideTimer();
    setRevealed(null);
  }, [clearHideTimer]);

  // Смена позиции и размонтирование гасят показанный секрет.
  useEffect(() => {
    hideSecret();
    return hideSecret;
  }, [hideSecret, holdingId]);

  /**
   * Жив ли ещё этот показ. Без флага закрытие панели во время запроса reveal давало
   * худший исход: cleanup отрабатывал первым, а пришедший следом ответ заводил таймер
   * автоскрытия заново — пароль пережил бы закрытие панели, и гасить его было бы некому.
   */
  const isLiveRef = useRef(true);
  useEffect(() => {
    isLiveRef.current = true;

    return () => {
      isLiveRef.current = false;
    };
  }, [holdingId]);

  const handleReveal = async (credential: WarehouseCredential) => {
    // Повторное нажатие на уже раскрытом доступе работает как «Скрыть».
    if (revealed?.credentialId === credential.id) {
      hideSecret();
      return;
    }

    setRevealingId(credential.id);
    try {
      const secret = await revealWarehouseCredential(accessToken ?? '', credential.id);
      if (!isLiveRef.current) {
        return;
      }
      clearHideTimer();
      setRevealed({ credentialId: credential.id, secret });
      hideTimerRef.current = window.setTimeout(() => {
        setRevealed(null);
        hideTimerRef.current = null;
      }, WAREHOUSE_SECRET_AUTOHIDE_MS);
    } catch {
      // Ошибка уже показана toast-ом в apiFetch.
    } finally {
      setRevealingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner size="md" color="accent" />
      </div>
    );
  }

  if (error !== null) {
    return (
      <p className="text-danger text-sm" role="alert">
        Не удалось загрузить доступы: {error}
      </p>
    );
  }

  if (credentials.length === 0) {
    return <p className="text-muted text-sm">Доступов к этой позиции нет.</p>;
  }

  return (
    <ul className="border-border divide-border divide-y rounded-xl border">
      {credentials.map((credential) => {
        const isRevealed = revealed?.credentialId === credential.id;
        const isWiped = credential.wipedAt !== null;

        return (
          <li key={credential.id} className="flex flex-col gap-2 px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Chip size="sm" variant="soft">
                  {WAREHOUSE_CREDENTIAL_KIND_LABELS[credential.kind]}
                </Chip>
                <span className="text-foreground truncate text-sm font-medium">
                  {credential.title}
                </span>
              </div>
              {credential.hasSecret && !isWiped ? (
                <Button
                  isDisabled={revealingId === credential.id}
                  size="sm"
                  variant="ghost"
                  onPress={() => void handleReveal(credential)}
                >
                  {revealingId === credential.id ? (
                    <Spinner size="sm" color="accent" />
                  ) : isRevealed ? (
                    <EyeSlash className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                  {isRevealed ? 'Скрыть' : 'Показать пароль'}
                </Button>
              ) : null}
            </div>

            <div className="text-muted flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <span>
                Логин: <span className="font-mono">{credential.login ?? '—'}</span>
              </span>
              {credential.rotatedAt !== null ? <span>Смена: {credential.rotatedAt}</span> : null}
              {isWiped ? <span>Секрет затёрт, запись сохранена для аудита.</span> : null}
            </div>

            {credential.url !== null ? (
              <a
                className="text-accent w-fit text-sm underline"
                href={credential.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                {credential.url}
              </a>
            ) : null}
            {credential.note !== null ? (
              <p className="text-muted text-xs">{credential.note}</p>
            ) : null}

            {isRevealed ? (
              <div className="border-warning flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2">
                <span className="text-foreground text-sm">
                  Пароль: <span className="font-mono">{revealed.secret}</span>
                </span>
                <Button size="sm" variant="ghost" onPress={hideSecret}>
                  <EyeSlash className="size-4" />
                  Скрыть
                </Button>
                <span className="text-muted text-xs">Скроется автоматически через 30 секунд.</span>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
