'use client';

import { Eye } from '@gravity-ui/icons';
import { Button, Card, Chip, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type { WeighingCamera, WeighingCameraPayload } from '@/types/features/weighing';

import { WeightingPage } from '../WeightingPage';
import { WeightingSubNav } from '../WeightingSubNav';
import { WEIGHING_SETTINGS_TABS } from '../constants';
import { fetchWeighingPermissions } from '../permissionsApi';
import { fetchCameras, saveCamera } from './api';

const STREAM_LABEL: Record<number, string> = {
  0: 'основной поток',
  1: 'субпоток',
};

export default function Cameras() {
  const [cameras, setCameras] = useState<WeighingCamera[]>([]);
  const [loading, setLoading] = useState(true);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState<WeighingCamera | null>(null);
  const [form, setForm] = useState<WeighingCameraPayload | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchCameras(), fetchWeighingPermissions()])
      .then(([items, permissions]) => {
        if (cancelled) {
          return;
        }
        setCameras(items);
        setCanEdit(permissions.isRoot || permissions.permissions.includes('W009'));
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : 'Не удалось загрузить камеры');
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

  const openEdit = (camera: WeighingCamera) => {
    const { id: _id, weightRoomName: _room, updatedAt: _updated, ...rest } = camera;
    setEditing(camera);
    setForm(rest);
  };

  const update = (key: keyof WeighingCameraPayload, value: string | number | boolean) => {
    setForm((previous) => (previous ? { ...previous, [key]: value } : previous));
  };

  const handleSave = async () => {
    if (!editing || !form) {
      return;
    }
    setSaving(true);
    try {
      setCameras(await saveCamera(editing.id, form));
      setEditing(null);
      setForm(null);
      toast.success('Камера сохранена');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить камеру');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WeightingPage
      description="Параметры видеонаблюдения из настроек весовой. Агент станции применяет их при синхронизации; пароль камеры не передаётся в портал."
      eyebrow="Настройки"
      icon={<Eye className="size-5" />}
      subnav={<WeightingSubNav ariaLabel="Настройки весовой" items={WEIGHING_SETTINGS_TABS} />}
      title="Камеры весовой"
      actions={
        <>
          <Chip size="sm" variant="secondary">
            {cameras.length} камер
          </Chip>
          {!canEdit && !loading ? (
            <Chip size="sm" variant="secondary">
              Только просмотр
            </Chip>
          ) : null}
        </>
      }
    >
      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner color="accent" size="lg" />
        </div>
      ) : cameras.length === 0 ? (
        <Card className="border-separator/60 bg-surface rounded-xl border">
          <Card.Content>
            <p className="text-muted text-sm">
              Камеры не настроены. Записи создаются в настройках весовой.
            </p>
          </Card.Content>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {cameras.map((camera) => (
            <Card key={camera.id} className="border-separator/60 bg-surface rounded-xl border">
              <Card.Header className="flex flex-row items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="bg-accent/10 text-accent grid size-10 shrink-0 place-items-center rounded-xl">
                    <Eye className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <Card.Title className="truncate text-base">
                      {camera.name || `Камера #${camera.id}`}
                    </Card.Title>
                    <Card.Description className="text-xs">
                      {camera.weightRoomName || 'весовая не задана'} · платформа{' '}
                      {camera.platformNumber}
                    </Card.Description>
                  </div>
                </div>
                <Chip color={camera.enable ? 'success' : 'default'} size="sm" variant="soft">
                  {camera.enable ? 'Включена' : 'Выключена'}
                </Chip>
              </Card.Header>
              <Card.Content className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-default/40 rounded-lg p-2.5">
                  <p className="text-muted text-[10px]">Адрес</p>
                  <p className="mt-0.5 truncate font-medium">
                    {camera.ip || 'IP не задан'}:{camera.port}
                  </p>
                </div>
                <div className="bg-default/40 rounded-lg p-2.5">
                  <p className="text-muted text-[10px]">Логин</p>
                  <p className="mt-0.5 truncate font-medium">{camera.login || '—'}</p>
                </div>
                <div className="bg-default/40 rounded-lg p-2.5">
                  <p className="text-muted text-[10px]">Ожидание / попытки</p>
                  <p className="mt-0.5 font-medium">
                    {camera.waitTime} с · {camera.tryTimes}
                  </p>
                </div>
                <div className="bg-default/40 rounded-lg p-2.5">
                  <p className="text-muted text-[10px]">Потоки</p>
                  <p className="mt-0.5 truncate font-medium">
                    {STREAM_LABEL[camera.streamTypeMini] ?? camera.streamTypeMini} /{' '}
                    {STREAM_LABEL[camera.streamTypeFull] ?? camera.streamTypeFull}
                  </p>
                </div>
              </Card.Content>
              <Card.Footer>
                <Button
                  isDisabled={!canEdit}
                  size="sm"
                  variant="secondary"
                  onPress={() => openEdit(camera)}
                >
                  Настроить
                </Button>
              </Card.Footer>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={editing !== null}
        onOpenChange={(next) => {
          if (!next) {
            setEditing(null);
            setForm(null);
          }
        }}
      >
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="sm:max-w-xl">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>Камера весовой</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                {!form ? null : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField className="w-full">
                      <Label>Название</Label>
                      <Input
                        fullWidth
                        value={form.name}
                        onChange={(event) => update('name', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>IP-адрес</Label>
                      <Input
                        fullWidth
                        value={form.ip}
                        onChange={(event) => update('ip', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Порт</Label>
                      <Input
                        fullWidth
                        inputMode="numeric"
                        value={String(form.port)}
                        onChange={(event) => update('port', Number(event.target.value) || 0)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Логин</Label>
                      <Input
                        fullWidth
                        value={form.login}
                        onChange={(event) => update('login', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Ожидание, с</Label>
                      <Input
                        fullWidth
                        inputMode="numeric"
                        value={String(form.waitTime)}
                        onChange={(event) => update('waitTime', Number(event.target.value) || 0)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Попыток</Label>
                      <Input
                        fullWidth
                        inputMode="numeric"
                        value={String(form.tryTimes)}
                        onChange={(event) => update('tryTimes', Number(event.target.value) || 0)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Поток мини-окна</Label>
                      <Input
                        fullWidth
                        inputMode="numeric"
                        value={String(form.streamTypeMini)}
                        onChange={(event) =>
                          update('streamTypeMini', Number(event.target.value) || 0)
                        }
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Поток полного окна</Label>
                      <Input
                        fullWidth
                        inputMode="numeric"
                        value={String(form.streamTypeFull)}
                        onChange={(event) =>
                          update('streamTypeFull', Number(event.target.value) || 0)
                        }
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Платформа</Label>
                      <Input
                        fullWidth
                        inputMode="numeric"
                        value={String(form.platformNumber)}
                        onChange={(event) =>
                          update('platformNumber', Number(event.target.value) || 0)
                        }
                      />
                    </TextField>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        checked={form.enable}
                        className="accent-accent size-4"
                        type="checkbox"
                        onChange={() => update('enable', !form.enable)}
                      />
                      Камера включена
                    </label>
                  </div>
                )}
              </Modal.Body>
              <Modal.Footer>
                <Button isDisabled={saving || !form} onPress={() => void handleSave()}>
                  {saving ? <Spinner color="current" size="sm" /> : null}
                  Сохранить
                </Button>
                <Button
                  variant="tertiary"
                  onPress={() => {
                    setEditing(null);
                    setForm(null);
                  }}
                >
                  Отмена
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </WeightingPage>
  );
}
