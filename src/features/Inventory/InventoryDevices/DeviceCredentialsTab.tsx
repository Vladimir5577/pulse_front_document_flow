'use client';

import { Copy, Eye, EyeSlash, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Input, Label, ListBox, Select, Spinner, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { selectInventoryDevices } from '@/redux/inventory/inventoryDevicesSlice';
import {
  createInventoryDeviceCredential,
  deleteInventoryDeviceCredential,
  revealInventoryCredential,
  updateInventoryDeviceCredential,
} from '@/redux/inventory/inventoryDevicesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryCredentialKindValue,
  InventoryDevice,
  InventoryDeviceCredential,
  InventoryDeviceCredentialInput,
  InventoryRevealedSecret,
} from '@/types/features/inventory';

// Константы фичи живут в `index.tsx` — см. комментарий в DeviceFormSheet.
import { CREDENTIAL_KIND_CHOICES } from './index';

/** Секрет показываем недолго: автоскрытие, чтобы не висел на экране забытым. */
const SECRET_AUTOHIDE_MS = 30_000;

function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

type CredentialFormState = {
  title: string;
  kind: InventoryCredentialKindValue;
  url: string;
  login: string;
  password: string;
  note: string;
};

const EMPTY_FORM: CredentialFormState = {
  title: '',
  kind: 'admin',
  url: '',
  login: '',
  password: '',
  note: '',
};

export type DeviceCredentialsTabProps = {
  device: InventoryDevice;
  /** Вкладки не размонтируются при переключении — по этому флагу прячем секрет. */
  isActive: boolean;
  isAdmin: boolean;
};

/**
 * Вкладка «Доступы». ⚠ Раскрытый секрет живёт ТОЛЬКО в локальном состоянии
 * этого компонента и ровно столько, сколько показан: не в redux, не в
 * localStorage/URL/логах. Каждый показ пишется в журнал на бэкенде.
 */
export function DeviceCredentialsTab({ device, isActive, isAdmin }: DeviceCredentialsTabProps) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const credentials = useAppSelector((state) => selectInventoryDevices(state).current.credentials);

  const [revealed, setRevealed] = useState<{
    credentialId: number;
    secret: InventoryRevealedSecret;
  } | null>(null);
  const [revealingId, setRevealingId] = useState<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryDeviceCredential | null>(null);
  const [form, setForm] = useState<CredentialFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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

  // Обнуляем секрет при смене карточки, уходе со вкладки и размонтировании.
  useEffect(() => {
    hideSecret();
    return hideSecret;
  }, [hideSecret, device.id, isActive]);

  /**
   * Жив ли ещё этот показ. Без флага закрытие карточки во время запроса reveal давало
   * худший из возможных исходов: cleanup отрабатывал ПЕРВЫМ, а пришедший следом ответ
   * заводил таймер автоскрытия заново — и пароль висел в замыкании таймера ещё 30 секунд
   * после того, как человек закрыл карточку, причём очистить его было уже некому.
   * Находка ревью Kimi.
   */
  const isLiveRef = useRef(true);
  useEffect(() => {
    isLiveRef.current = true;

    return () => {
      isLiveRef.current = false;
    };
  }, [device.id, isActive]);

  if (!isAdmin) {
    return (
      <p className="text-muted text-sm">
        Доступы к устройству видны только администратору инвентаризации.
      </p>
    );
  }

  const handleReveal = async (credential: InventoryDeviceCredential) => {
    // Если этот же секрет уже показан — кнопка работает как «Скрыть».
    if (revealed?.credentialId === credential.id) {
      hideSecret();
      return;
    }
    const approved = await confirm({
      title: 'Показать пароль?',
      message: 'Просмотр будет записан в журнал. Показать пароль?',
      confirmLabel: 'Показать',
    });
    if (!approved) {
      return;
    }

    setRevealingId(credential.id);
    try {
      const secret = await revealInventoryCredential(accessToken ?? '', credential.id);
      if (!isLiveRef.current) {
        // Карточку закрыли, пока шёл запрос: показывать некуда и заводить таймер нельзя —
        // очистить его будет уже некому, и секрет пережил бы закрытие карточки.
        return;
      }
      clearHideTimer();
      setRevealed({ credentialId: credential.id, secret });
      hideTimerRef.current = window.setTimeout(() => {
        setRevealed(null);
        hideTimerRef.current = null;
      }, SECRET_AUTOHIDE_MS);
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage).
    } finally {
      setRevealingId(null);
    }
  };

  const handleCopy = async (value: string | null, what: string) => {
    if (!value) {
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${what} скопирован`);
    } catch {
      toast.error('Не удалось скопировать в буфер обмена');
    }
  };

  const openCreateForm = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (credential: InventoryDeviceCredential) => {
    setEditing(credential);
    // Секрет в форму не подставляем никогда: пустые поля означают «не менять».
    setForm({
      title: credential.title,
      kind: credential.kind.value,
      url: credential.url ?? '',
      login: '',
      password: '',
      note: credential.note ?? '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (form.title.trim() === '') {
      setFormError('Укажите заголовок доступа.');
      return;
    }
    setFormError(null);

    const input: InventoryDeviceCredentialInput = {
      title: form.title.trim(),
      kind: form.kind,
      url: nullable(form.url),
      note: nullable(form.note),
    };
    // ⚠ При правке пустые логин/пароль НЕ отправляем вовсе: бэкенд перезаписывает
    // секрет, если поля переданы, и пустая строка стёрла бы действующий пароль.
    // Сравниваем по trim: строка из одних пробелов — это «поле не заполняли»,
    // но без trim она считалась бы заполненной и стёрла бы секрет (находка ревью Kimi).
    if (!editing || form.login.trim() !== '') {
      input.login = nullable(form.login);
    }
    if (!editing || form.password.trim() !== '') {
      input.password = nullable(form.password);
    }

    setSubmitting(true);
    try {
      if (editing) {
        await dispatch(updateInventoryDeviceCredential(editing.id, device.id, input));
      } else {
        await dispatch(createInventoryDeviceCredential(device.id, input));
      }
      setFormOpen(false);
      setEditing(null);
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage) — форму оставляем открытой.
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (credential: InventoryDeviceCredential) => {
    const approved = await confirm({
      title: 'Удалить доступ?',
      message:
        'Если пароль уже кто-то просматривал, запись останется для журнала, а секрет будет затёрт.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!approved) {
      return;
    }
    if (revealed?.credentialId === credential.id) {
      hideSecret();
    }
    try {
      await dispatch(deleteInventoryDeviceCredential(credential.id, device.id));
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage).
    }
  };

  const handleKindChange = (key: Key | null) => {
    if (key != null) {
      setForm((prev) => ({ ...prev, kind: String(key) as InventoryCredentialKindValue }));
    }
  };

  const renderCredential = (credential: InventoryDeviceCredential) => {
    const isRevealed = revealed?.credentialId === credential.id;
    const secret = isRevealed ? revealed.secret : null;

    if (credential.is_wiped) {
      return (
        <li key={credential.id} className="px-3 py-2 opacity-60">
          <div className="flex items-center gap-2">
            <Chip size="sm" variant="soft">
              {credential.kind.label}
            </Chip>
            <span className="text-foreground text-sm">{credential.title}</span>
          </div>
          <p className="text-muted mt-1 text-xs">
            Секрет удалён, запись сохранена для аудита.
          </p>
        </li>
      );
    }

    return (
      <li key={credential.id} className="flex flex-col gap-2 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Chip size="sm" variant="soft">
              {credential.kind.label}
            </Chip>
            <span className="text-foreground truncate text-sm font-medium">
              {credential.title}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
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
              {isRevealed ? 'Скрыть' : 'Показать'}
            </Button>
            <Button size="sm" variant="ghost" onPress={() => openEditForm(credential)}>
              <Pencil className="size-4" />
              Изменить
            </Button>
            <Button size="sm" variant="ghost" onPress={() => void handleDelete(credential)}>
              <TrashBin className="text-danger size-4" />
              Удалить
            </Button>
          </div>
        </div>

        {credential.url ? (
          <a
            className="text-accent w-fit text-sm underline"
            href={credential.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            {credential.url}
          </a>
        ) : null}
        {credential.note ? <p className="text-muted text-xs">{credential.note}</p> : null}

        {secret ? (
          <div className="border-warning flex flex-col gap-2 rounded-xl border px-3 py-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-foreground text-sm">
                Логин: <span className="font-mono">{secret.login ?? '—'}</span>
              </span>
              <span className="text-foreground text-sm">
                Пароль: <span className="font-mono">{secret.password ?? '—'}</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                onPress={() => void handleCopy(secret.login, 'Логин')}
              >
                <Copy className="size-4" />
                Логин
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onPress={() => void handleCopy(secret.password, 'Пароль')}
              >
                <Copy className="size-4" />
                Пароль
              </Button>
              <Button size="sm" variant="ghost" onPress={hideSecret}>
                <EyeSlash className="size-4" />
                Скрыть
              </Button>
              <span className="text-muted text-xs">
                Скроется автоматически через 30 секунд.
              </span>
            </div>
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <p className="text-muted text-xs">
        Каждый показ пароля записывается в журнал доступов.
      </p>

      {credentials.length === 0 ? (
        <p className="text-muted text-sm">Доступов пока нет.</p>
      ) : (
        <ul className="border-border divide-border divide-y rounded-xl border">
          {credentials.map(renderCredential)}
        </ul>
      )}

      {formOpen ? (
        <fieldset className="border-border flex flex-col gap-3 rounded-xl border p-3">
          <legend className="text-muted px-1 text-xs font-semibold uppercase tracking-wide">
            {editing ? 'Правка доступа' : 'Новый доступ'}
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField className="w-full" name="credential-title">
              <Label>Заголовок *</Label>
              <Input
                aria-label="Заголовок доступа"
                disabled={submitting}
                placeholder="Например: админка роутера"
                value={form.title}
                variant="secondary"
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              />
            </TextField>
            <Select
              aria-label="Вид доступа"
              className="w-full"
              isDisabled={submitting}
              value={form.kind}
              onChange={handleKindChange}
            >
              <Label>Вид</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {CREDENTIAL_KIND_CHOICES.map((choice) => (
                    <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                      {choice.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            <TextField className="w-full" name="credential-url">
              <Label>Ссылка</Label>
              <Input
                aria-label="Ссылка"
                disabled={submitting}
                placeholder="https://…"
                value={form.url}
                variant="secondary"
                onChange={(event) => setForm((prev) => ({ ...prev, url: event.target.value }))}
              />
            </TextField>
            <div className="hidden sm:block" />
            <TextField className="w-full" name="credential-login">
              <Label>Логин</Label>
              <Input
                aria-label="Логин"
                autoComplete="off"
                disabled={submitting}
                value={form.login}
                variant="secondary"
                onChange={(event) => setForm((prev) => ({ ...prev, login: event.target.value }))}
              />
            </TextField>
            <TextField className="w-full" name="credential-password">
              <Label>Пароль</Label>
              <Input
                aria-label="Пароль"
                autoComplete="new-password"
                disabled={submitting}
                type="password"
                value={form.password}
                variant="secondary"
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, password: event.target.value }))
                }
              />
            </TextField>
          </div>
          {editing ? (
            <p className="text-muted text-xs">
              Логин и пароль: оставьте пустыми, чтобы не менять.
            </p>
          ) : null}
          <TextField className="w-full" name="credential-note">
            <Label>Примечание</Label>
            <TextArea
              aria-label="Примечание"
              disabled={submitting}
              rows={2}
              value={form.note}
              variant="secondary"
              onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
            />
          </TextField>

          {formError ? (
            <p className="text-danger text-sm" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              isDisabled={submitting}
              type="button"
              variant="tertiary"
              onPress={() => setFormOpen(false)}
            >
              Отмена
            </Button>
            <Button
              isDisabled={submitting}
              type="button"
              variant="primary"
              onPress={() => void handleSubmit()}
            >
              {submitting ? <Spinner size="sm" color="accent" /> : null}
              {editing ? 'Сохранить' : 'Добавить'}
            </Button>
          </div>
        </fieldset>
      ) : (
        <div>
          <Button size="sm" variant="secondary" onPress={openCreateForm}>
            <Plus className="size-4" />
            Добавить доступ
          </Button>
        </div>
      )}
    </div>
  );
}
