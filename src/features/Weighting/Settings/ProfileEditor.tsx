'use client';

import { Button, Card, Chip, Input, Label, Spinner, TextField } from '@heroui/react';
import { useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import type {
  WeighingSettingsProfile,
  WeighingSettingsValues,
} from '@/types/features/weighing';

import { applySettingsProfile, saveSettingsDraft } from './profileApi';
import { readValue, type ProfileField, type ProfileSection } from './profileSchema';

interface ProfileEditorProps {
  section: ProfileSection;
  profile: WeighingSettingsProfile;
  canSave: boolean;
  onSaved: (profile: WeighingSettingsProfile) => void;
}

function stringify(values: WeighingSettingsValues): string {
  return JSON.stringify(values);
}

export function ProfileEditor({ section, profile, canSave, onSaved }: ProfileEditorProps) {
  const [form, setForm] = useState<WeighingSettingsValues>({ ...profile.draft });
  const [busy, setBusy] = useState<'save' | 'apply' | null>(null);

  const dirty = useMemo(() => stringify(form) !== stringify(profile.draft), [form, profile.draft]);
  const notApplied = useMemo(
    () => stringify(profile.draft) !== stringify(profile.applied),
    [profile.applied, profile.draft],
  );

  const update = (field: ProfileField, value: string | number | boolean) => {
    setForm((previous) => ({ ...previous, [field.key]: value }));
  };

  const handleSave = async () => {
    setBusy('save');
    try {
      const saved = await saveSettingsDraft(section.scope, form);
      setForm({ ...saved.draft });
      onSaved(saved);
      toast.success('Черновик настроек сохранён');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить настройки');
    } finally {
      setBusy(null);
    }
  };

  const handleApply = async () => {
    setBusy('apply');
    try {
      const applied = await applySettingsProfile(section.scope);
      setForm({ ...applied.draft });
      onSaved(applied);
      toast.success(`Настройки «${section.title}» применены`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось применить настройки');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="border-separator/60 bg-surface rounded-xl border">
      <Card.Header className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <Card.Title className="text-base">{section.title}</Card.Title>
          <Card.Description className="text-xs">{section.description}</Card.Description>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip size="sm" variant="secondary">
            Версия {profile.version}
          </Chip>
          {section.agent ? (
            <Chip color="accent" size="sm" variant="soft">
              Агент станции
            </Chip>
          ) : null}
          {notApplied ? (
            <Chip color="warning" size="sm" variant="soft">
              Есть неприменённый черновик
            </Chip>
          ) : null}
        </div>
      </Card.Header>
      <Card.Content>
        <div className="grid gap-3 sm:grid-cols-2">
          {section.fields.map((field) => {
            const value = readValue(form, field.key);

            if (field.type === 'bool') {
              return (
                <label key={field.key} className="flex items-center gap-2 text-sm">
                  <input
                    checked={value === true}
                    className="accent-accent size-4"
                    disabled={!canSave}
                    type="checkbox"
                    onChange={() => update(field, !(value === true))}
                  />
                  {field.label}
                </label>
              );
            }

            if (field.type === 'select') {
              return (
                <div key={field.key} className="flex flex-col gap-1">
                  <Label>{field.label}</Label>
                  <select
                    className="border-separator bg-background h-9 rounded-lg border px-2 text-sm disabled:opacity-60"
                    disabled={!canSave}
                    value={String(value)}
                    onChange={(event) => update(field, event.target.value)}
                  >
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {field.hint ? <span className="text-muted text-[11px]">{field.hint}</span> : null}
                </div>
              );
            }

            return (
              <TextField key={field.key} className="w-full">
                <Label>{field.label}</Label>
                <Input
                  fullWidth
                  disabled={!canSave}
                  inputMode={field.type === 'number' ? 'decimal' : undefined}
                  type={field.type === 'password' ? 'password' : field.type === 'number' ? 'number' : 'text'}
                  value={String(value)}
                  onChange={(event) =>
                    update(
                      field,
                      field.type === 'number'
                        ? Number(event.target.value) || 0
                        : event.target.value,
                    )
                  }
                />
                {field.hint ? <span className="text-muted text-[11px]">{field.hint}</span> : null}
              </TextField>
            );
          })}
        </div>
      </Card.Content>
      <Card.Footer className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted text-xs">
          {profile.appliedAt
            ? `Применено: ${new Date(profile.appliedAt).toLocaleString('ru-RU')}${
              profile.appliedByName ? ` · ${profile.appliedByName}` : ''
            }`
            : 'Настройки ещё не применялись'}
        </p>
        <div className="flex gap-2">
          <Button
            isDisabled={!canSave || busy !== null || !dirty}
            variant="secondary"
            onPress={() => void handleSave()}
          >
            {busy === 'save' ? <Spinner color="current" size="sm" /> : null}
            Сохранить черновик
          </Button>
          <Button
            isDisabled={!canSave || busy !== null}
            onPress={() => void handleApply()}
          >
            {busy === 'apply' ? <Spinner color="current" size="sm" /> : null}
            Применить
          </Button>
        </div>
      </Card.Footer>
    </Card>
  );
}
