'use client';

import { Button, Input, Label, ListBox, Select, Spinner, TextField } from '@heroui/react';
import React, { useMemo } from 'react';

import { toast } from '@/components/Toast';
import { userAvatarUpdated } from '@/redux/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchProfileData,
  updateProfileData,
  type ProfileStatusOption,
} from './profileApi';
import { getProfileFormValidationError, isAllowedAvatarFile, profileFormLimits } from './profileFormUtils';

interface ProfileFormState {
  login: string;
  phone: string;
  status: string;
  currentPassword: string;
  password: string;
  passwordRepeat: string;
}

const DEFAULT_FORM_STATE: ProfileFormState = {
  login: '',
  phone: '',
  status: '',
  currentPassword: '',
  password: '',
  passwordRepeat: '',
};

export function ProfileSettingsForm() {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const userId = useAppSelector((state) => state.auth.user?.id);
  const [form, setForm] = React.useState<ProfileFormState>(DEFAULT_FORM_STATE);
  const [initialForm, setInitialForm] = React.useState<ProfileFormState>(DEFAULT_FORM_STATE);
  const [statusOptions, setStatusOptions] = React.useState<ProfileStatusOption[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(null);
  const [initialAvatarUrl, setInitialAvatarUrl] = React.useState<string | null>(null);
  const [avatarFile, setAvatarFile] = React.useState<File | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const localAvatarObjectUrlRef = React.useRef<string | null>(null);
  const initializedUserId = React.useRef<number | null>(null);

  const revokeLocalAvatarObjectUrl = React.useCallback(() => {
    if (localAvatarObjectUrlRef.current) {
      URL.revokeObjectURL(localAvatarObjectUrlRef.current);
      localAvatarObjectUrlRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    initializedUserId.current = null;
    return revokeLocalAvatarObjectUrl;
  }, [userId, revokeLocalAvatarObjectUrl]);

  React.useEffect(() => {
    if (!accessToken || userId == null) {
      setIsLoading(false);
      return;
    }
    if (initializedUserId.current === userId) return;

    let mounted = true;

    const run = async () => {
      setIsLoading(true);
      try {
        const profile = await fetchProfileData(accessToken);
        if (!mounted) {
          return;
        }
        initializedUserId.current = userId;
        const nextState: ProfileFormState = {
          login: profile.login,
          phone: profile.phone,
          status: profile.status,
          currentPassword: '',
          password: '',
          passwordRepeat: '',
        };
        setForm(nextState);
        setInitialForm(nextState);
        setStatusOptions(profile.statusOptions);
        setAvatarFile(null);
        revokeLocalAvatarObjectUrl();
        setAvatarUrl(profile.avatarUrl);
        setInitialAvatarUrl(profile.avatarUrl);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void run();
    return () => {
      mounted = false;
    };
  }, [accessToken, userId, revokeLocalAvatarObjectUrl]);

  const hasChanges = useMemo(() => {
    return (
      form.login !== initialForm.login ||
      form.phone !== initialForm.phone ||
      form.status !== initialForm.status ||
      form.password.trim().length > 0 ||
      form.passwordRepeat.trim().length > 0 ||
      avatarFile !== null
    );
  }, [avatarFile, form, initialForm]);

  const requiresCurrentPassword =
    form.login.trim() !== initialForm.login ||
    form.password.trim().length > 0 ||
    form.passwordRepeat.trim().length > 0;

  const setField = (key: keyof ProfileFormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const processAvatarFile = (file: File | undefined) => {
    if (!file) {
      return;
    }

    if (!isAllowedAvatarFile(file)) {
      toast.error('Некорректный файл', {
        description: `Разрешены JPG/PNG/WEBP/GIF до ${Math.round(profileFormLimits.maxAvatarSizeBytes / 1024 / 1024)} МБ.`,
      });
      return;
    }

    revokeLocalAvatarObjectUrl();
    const objectUrl = URL.createObjectURL(file);
    localAvatarObjectUrlRef.current = objectUrl;

    setAvatarFile(file);
    setAvatarUrl(objectUrl);
  };

  const handleDrop: React.DragEventHandler<HTMLDivElement> = (event) => {
    event.preventDefault();
    processAvatarFile(event.dataTransfer.files[0]);
  };

  const handleCancel = () => {
    setForm({ ...initialForm, currentPassword: '', password: '', passwordRepeat: '' });
    setAvatarFile(null);
    setAvatarUrl(initialAvatarUrl);
    revokeLocalAvatarObjectUrl();
  };

  const handleSave = async () => {
    if (!accessToken) {
      return;
    }

    const validationError = getProfileFormValidationError(form.password, form.passwordRepeat);
    if (validationError) {
      toast.error('Ошибка валидации', { description: validationError });
      return;
    }

    if (requiresCurrentPassword && form.currentPassword === '') {
      toast.error('Ошибка валидации', { description: 'Для смены логина или пароля введите текущий пароль.' });
      return;
    }

    setIsSaving(true);
    const submittedAvatarUrl = localAvatarObjectUrlRef.current;
    try {
      const savedProfile = await updateProfileData(accessToken, {
        login: form.login,
        phone: form.phone,
        status: form.status,
        currentPassword: requiresCurrentPassword ? form.currentPassword : undefined,
        password: form.password,
        passwordRepeat: form.passwordRepeat,
        avatarFile,
      });

      const nextState: ProfileFormState = {
        login: savedProfile.login,
        phone: savedProfile.phone,
        status: savedProfile.status,
        currentPassword: '',
        password: '',
        passwordRepeat: '',
      };
      setForm((current) => ({
        login: current.login === form.login ? nextState.login : current.login,
        phone: current.phone === form.phone ? nextState.phone : current.phone,
        status: current.status === form.status ? nextState.status : current.status,
        currentPassword: current.currentPassword === form.currentPassword ? '' : current.currentPassword,
        password: current.password === form.password ? '' : current.password,
        passwordRepeat: current.passwordRepeat === form.passwordRepeat ? '' : current.passwordRepeat,
      }));
      setInitialForm(nextState);
      if (localAvatarObjectUrlRef.current === submittedAvatarUrl) {
        setAvatarFile(null);
        revokeLocalAvatarObjectUrl();
        setAvatarUrl(savedProfile.avatarUrl);
      }
      setInitialAvatarUrl(savedProfile.avatarUrl);
      dispatch(userAvatarUpdated(savedProfile.avatarUrl));

      toast.success('Профиль сохранен');
    } catch {
      // apiFetch уже показывает ошибку сервера; введённые данные оставляем для повторной попытки.
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-4">
        <div className="bg-default/30 flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="Аватар пользователя" className="h-full w-full object-cover" />
          ) : (
            <span className="text-muted text-xs text-center px-2">Нет фото</span>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          onChange={(event) => processAvatarFile(event.target.files?.[0])}
        />
        <div
          role="button"
          tabIndex={0}
          className="border-accent text-foreground flex min-h-28 min-w-[260px] flex-1 cursor-pointer items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
        >
          Перетащите фото сюда или нажмите для выбора
        </div>
      </div>

      <TextField className="w-full" name="profile-phone">
        <Label>Телефон</Label>
        <Input value={form.phone} variant="secondary" onChange={(event) => setField('phone', event.target.value)} />
      </TextField>

      <Select
        className="w-full"
        value={form.status}
        aria-label="Статус сотрудника"
        onChange={(value) => setField('status', value ? String(value) : '')}
      >
        <Label>Статус сотрудника</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {statusOptions.map((option) => (
              <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                {option.label}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <TextField className="w-full" name="profile-login">
        <Label>Логин</Label>
        <Input value={form.login} variant="secondary" onChange={(event) => setField('login', event.target.value)} />
      </TextField>

      {requiresCurrentPassword && (
        <TextField className="w-full" name="profile-current-password">
          <Label>Текущий пароль</Label>
          <Input
            type="password"
            autoComplete="current-password"
            value={form.currentPassword}
            variant="secondary"
            onChange={(event) => setField('currentPassword', event.target.value)}
          />
        </TextField>
      )}

      <TextField className="w-full" name="profile-new-password">
        <Label>Новый пароль</Label>
        <Input
          type="password"
          autoComplete="new-password"
          value={form.password}
          variant="secondary"
          onChange={(event) => setField('password', event.target.value)}
        />
      </TextField>

      <TextField className="w-full" name="profile-repeat-password">
        <Label>Повторите пароль</Label>
        <Input
          type="password"
          autoComplete="new-password"
          value={form.passwordRepeat}
          variant="secondary"
          onChange={(event) => setField('passwordRepeat', event.target.value)}
        />
      </TextField>

      <div className="mt-2 flex justify-end gap-3">
        <Button variant="tertiary" isDisabled={isSaving || !hasChanges} onPress={handleCancel}>
          Отмена
        </Button>
        <Button variant="primary" isDisabled={isSaving || !hasChanges} onPress={() => void handleSave()}>
          {isSaving ? <Spinner size="sm" color="current" /> : 'Сохранить'}
        </Button>
      </div>
    </div>
  );
}
