'use client';

import { Button, Card, Chip, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type {
  WeighingAppSettings,
  WeighingSettingsProfile,
} from '@/types/features/weighing';

import { WeightingSectionNav } from '../WeightingSectionNav';
import { fetchWeighingPermissions } from '../permissionsApi';
import { ProfileEditor } from './ProfileEditor';
import { PROFILE_SECTIONS, sectionByScope } from './profileSchema';
import { fetchSettingsProfiles } from './profileApi';
import { fetchAppSettings, saveAppSettings } from './settingsApi';

interface FieldRow {
  label: string;
  requireKey?: keyof WeighingAppSettings;
  visibleKey?: keyof WeighingAppSettings;
}

const FIELD_ROWS: FieldRow[] = [
  { label: 'Водитель', requireKey: 'requireDriver', visibleKey: 'visibleDriver' },
  { label: 'Прицеп', requireKey: 'requireTrailer', visibleKey: 'visibleTrailer' },
  { label: 'Груз', requireKey: 'requireCargo', visibleKey: 'visibleCargo' },
  { label: 'Контрагент', requireKey: 'requireCounterparty', visibleKey: 'visibleCounterparty' },
  { label: 'Перевозчик', requireKey: 'requireCarrier', visibleKey: 'visibleCarrier' },
  { label: 'Склад', requireKey: 'requireStorage', visibleKey: 'visibleStorage' },
  {
    label: 'Тип операции',
    requireKey: 'requireOperationType',
    visibleKey: 'visibleOperationType',
  },
  { label: 'Пропуск', visibleKey: 'visiblePass' },
];

function Checkbox({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        checked={checked}
        className="accent-accent size-4"
        disabled={disabled}
        type="checkbox"
        onChange={onChange}
      />
      <span className="sr-only">{label}</span>
    </label>
  );
}

export default function Settings() {
  const [settings, setSettings] = useState<WeighingAppSettings | null>(null);
  const [profiles, setProfiles] = useState<Record<string, WeighingSettingsProfile>>({});
  const [activeScope, setActiveScope] = useState(PROFILE_SECTIONS[0]?.scope ?? 'scoreboard');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canSave, setCanSave] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchAppSettings(), fetchSettingsProfiles(), fetchWeighingPermissions()])
      .then(([appSettings, profileItems, permissions]) => {
        if (cancelled) {
          return;
        }
        setSettings(appSettings);
        setProfiles(
          Object.fromEntries(profileItems.map((profile) => [profile.scope, profile])),
        );
        setCanSave(permissions.isRoot || permissions.permissions.includes('W009'));
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : 'Не удалось загрузить настройки');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = (key: keyof WeighingAppSettings) => {
    setSettings((previous) =>
      previous ? { ...previous, [key]: !previous[key] } : previous,
    );
  };

  const handleSave = async () => {
    if (!settings) {
      return;
    }
    setSaving(true);
    try {
      const saved = await saveAppSettings(settings);
      setSettings(saved);
      toast.success('Настройки полей сохранены');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить настройки');
    } finally {
      setSaving(false);
    }
  };

  const activeSection = sectionByScope(activeScope) ?? PROFILE_SECTIONS[0];
  const activeProfile = profiles[activeScope];

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Настройки весовой</h1>
          <Chip color="accent" size="sm" variant="soft">
            Поля рейса и оборудование
          </Chip>
          {!canSave && !loading ? (
            <Chip size="sm" variant="secondary">
              Только просмотр
            </Chip>
          ) : null}
        </div>
        <p className="text-muted max-w-3xl text-sm">
          Обязательность и видимость полей формы рейса, а также профили оборудования и
          интеграций. Изменения сохраняются как черновик и применяются отдельной кнопкой;
          агент станции получает только применённые значения.
        </p>
      </header>

      <Card className="border border-separator">
        <Card.Header>
          <Card.Title className="text-base">Поля формы рейса</Card.Title>
          <Card.Description className="text-xs">
            «Обязательное» проверяется сервером, «Показывать» скрывает поле в пульте оператора.
          </Card.Description>
        </Card.Header>
        <Card.Content>
          {loading ? (
            <div className="flex justify-center py-12">
              <Spinner color="accent" size="lg" />
            </div>
          ) : !settings ? (
            <p className="text-muted text-sm">Настройки недоступны.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-separator">
              <div className="bg-default/60 grid grid-cols-[1fr_130px_130px] gap-2 px-3 py-2 text-xs font-medium">
                <span>Поле</span>
                <span className="text-center">Обязательное</span>
                <span className="text-center">Показывать</span>
              </div>
              <div className="divide-separator divide-y">
                <div className="grid grid-cols-[1fr_130px_130px] items-center gap-2 px-3 py-2">
                  <span className="text-sm">Номер ТС</span>
                  <div className="flex justify-center">
                    <Checkbox checked disabled label="Номер ТС обязателен" onChange={() => {}} />
                  </div>
                  <div className="flex justify-center">
                    <Checkbox checked disabled label="Номер ТС виден" onChange={() => {}} />
                  </div>
                </div>
                {FIELD_ROWS.map((row) => (
                  <div
                    key={row.label}
                    className="grid grid-cols-[1fr_130px_130px] items-center gap-2 px-3 py-2"
                  >
                    <span className="text-sm">{row.label}</span>
                    <div className="flex justify-center">
                      {row.requireKey ? (
                        <Checkbox
                          checked={settings[row.requireKey]}
                          disabled={!canSave}
                          label={`${row.label}: обязательное`}
                          onChange={() => toggle(row.requireKey as keyof WeighingAppSettings)}
                        />
                      ) : (
                        <span className="text-muted text-xs">—</span>
                      )}
                    </div>
                    <div className="flex justify-center">
                      {row.visibleKey ? (
                        <Checkbox
                          checked={settings[row.visibleKey]}
                          disabled={!canSave}
                          label={`${row.label}: показывать`}
                          onChange={() => toggle(row.visibleKey as keyof WeighingAppSettings)}
                        />
                      ) : (
                        <span className="text-muted text-xs">—</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card.Content>
        <Card.Footer className="flex items-center justify-between gap-3">
          <p className="text-muted text-xs">
            Скрытые поля не показываются в пульте, но остаются в карточке и отчётах.
          </p>
          <Button
            isDisabled={!canSave || !settings || saving}
            onPress={() => void handleSave()}
          >
            {saving ? <Spinner color="current" size="sm" /> : null}
            Сохранить
          </Button>
        </Card.Footer>
      </Card>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Оборудование и интеграции</h2>
          <span className="text-muted text-xs">{PROFILE_SECTIONS.length} разделов</span>
        </div>
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {PROFILE_SECTIONS.map((section) => (
            <Button
              key={section.scope}
              size="sm"
              variant={section.scope === activeScope ? 'primary' : 'secondary'}
              onPress={() => setActiveScope(section.scope)}
            >
              {section.title}
            </Button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <Spinner color="accent" />
          </div>
        ) : !activeProfile ? (
          <Card className="border border-separator">
            <Card.Content>
              <p className="text-muted text-sm">Раздел настроек недоступен.</p>
            </Card.Content>
          </Card>
        ) : (
          <ProfileEditor
            key={activeProfile.scope}
            canSave={canSave}
            profile={activeProfile}
            section={activeSection}
            onSaved={(saved) =>
              setProfiles((previous) => ({ ...previous, [saved.scope]: saved }))
            }
          />
        )}
      </section>
    </main>
  );
}
