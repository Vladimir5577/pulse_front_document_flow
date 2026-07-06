'use client';

import { Button, Input, Label, ListBox, Select, Spinner, TextField } from '@heroui/react';
import React, { useMemo } from 'react';

import { toast } from '@/components/Toast';
import { userAvatarUpdated } from '@/redux/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchProfileAvatarPreview,
  fetchProfileData,
  updateProfileData,
  type ProfileStatusOption,
} from './profileApi';
import { getProfileFormValidationError, isAllowedAvatarFile, profileFormLimits } from './profileFormUtils';

interface ProfileFormState {
  login: string;
  phone: string;
  status: string;
  password: string;
  passwordRepeat: string;
}

const DEFAULT_FORM_STATE: ProfileFormState = {
  login: '',
  phone: '',
  status: '',
  password: '',
  passwordRepeat: '',
};

export function ProfileSettingsForm() {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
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
  const remoteAvatarObjectUrlRef = React.useRef<string | null>(null);
  const avatarLoadSeqRef = React.useRef(0);

  const revokeLocalAvatarObjectUrl = React.useCallback(() => {
    if (localAvatarObjectUrlRef.current) {
      URL.revokeObjectURL(localAvatarObjectUrlRef.current);
      localAvatarObjectUrlRef.current = null;
    }
  }, []);

  const revokeRemoteAvatarObjectUrl = React.useCallback(() => {
    if (remoteAvatarObjectUrlRef.current) {
      URL.revokeObjectURL(remoteAvatarObjectUrlRef.current);
      remoteAvatarObjectUrlRef.current = null;
    }
  }, []);

  const applyRemoteAvatar = React.useCallback(async (
    sourceAvatarUrl: string | null,
    token: string,
    setAsInitial: boolean,
  ) => {
    avatarLoadSeqRef.current += 1;
    const loadSeq = avatarLoadSeqRef.current;

    revokeRemoteAvatarObjectUrl();

    if (!sourceAvatarUrl) {
      if (loadSeq !== avatarLoadSeqRef.current) {
        return;
      }
      setAvatarUrl(null);
      if (setAsInitial) {
        setInitialAvatarUrl(null);
      }
      return;
    }

    try {
      const previewObjectUrl = await fetchProfileAvatarPreview(token, sourceAvatarUrl);
      if (loadSeq !== avatarLoadSeqRef.current) {
        URL.revokeObjectURL(previewObjectUrl);
        return;
      }
      remoteAvatarObjectUrlRef.current = previewObjectUrl;
      setAvatarUrl(previewObjectUrl);
      if (setAsInitial) {
        setInitialAvatarUrl(previewObjectUrl);
      }
    } catch {
      if (loadSeq !== avatarLoadSeqRef.current) {
        return;
      }
      setAvatarUrl(null);
      if (setAsInitial) {
        setInitialAvatarUrl(null);
      }
    }
  }, [revokeRemoteAvatarObjectUrl]);

  React.useEffect(() => {
    if (!accessToken) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    const run = async () => {
      setIsLoading(true);
      try {
        const profile = await fetchProfileData(accessToken);
        if (!mounted) {
          return;
        }
        const nextState: ProfileFormState = {
          login: profile.login,
          phone: profile.phone,
          status: profile.status,
          password: '',
          passwordRepeat: '',
        };
        setForm(nextState);
        setInitialForm(nextState);
        setStatusOptions(profile.statusOptions);
        setAvatarFile(null);
        revokeLocalAvatarObjectUrl();
        await applyRemoteAvatar(profile.avatarUrl, accessToken, true);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void run();
    return () => {
      mounted = false;
      avatarLoadSeqRef.current += 1;
      revokeLocalAvatarObjectUrl();
      revokeRemoteAvatarObjectUrl();
    };
  }, [accessToken, applyRemoteAvatar, revokeLocalAvatarObjectUrl, revokeRemoteAvatarObjectUrl]);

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
    setForm({ ...initialForm, password: '', passwordRepeat: '' });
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

    setIsSaving(true);
    try {
      const savedProfile = await updateProfileData(accessToken, {
        login: form.login,
        phone: form.phone,
        status: form.status,
        password: form.password,
        passwordRepeat: form.passwordRepeat,
        avatarFile,
      });

      const nextState: ProfileFormState = {
        login: savedProfile.login,
        phone: savedProfile.phone,
        status: savedProfile.status,
        password: '',
        passwordRepeat: '',
      };
      setForm(nextState);
      setInitialForm(nextState);
      setAvatarFile(null);
      revokeLocalAvatarObjectUrl();
      await applyRemoteAvatar(savedProfile.avatarUrl, accessToken, true);
      dispatch(userAvatarUpdated(savedProfile.avatarUrl));

      toast.success('Профиль сохранен');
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
