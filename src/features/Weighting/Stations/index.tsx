'use client';

import { Terminal } from '@gravity-ui/icons';
import { Button, Card, Chip, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type { WeighingStation } from '@/types/features/weighing';

import { WeightingPage } from '../WeightingPage';
import { WeightingSubNav } from '../WeightingSubNav';
import { WEIGHING_SETTINGS_TABS } from '../constants';
import { fetchWeighingPermissions } from '../permissionsApi';
import { fetchStations, saveStation } from './api';

type EditableStation = Omit<
  WeighingStation,
  'terminalId' | 'weightRoomId' | 'weightRoomName' | 'updatedAt'
>;

function toForm(station: WeighingStation): EditableStation {
  const { terminalId: _terminalId, weightRoomId: _weightRoomId, weightRoomName: _name, updatedAt: _updatedAt, ...rest } =
    station;
  return rest;
}

export default function Stations() {
  const [stations, setStations] = useState<WeighingStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState<WeighingStation | null>(null);
  const [form, setForm] = useState<EditableStation | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchStations(), fetchWeighingPermissions()])
      .then(([items, permissions]) => {
        if (cancelled) {
          return;
        }
        setStations(items);
        setCanEdit(permissions.isRoot || permissions.permissions.includes('W009'));
      })
      .catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : 'Не удалось загрузить станции');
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

  const openEdit = (station: WeighingStation) => {
    setEditing(station);
    setForm(toForm(station));
  };

  const update = (key: keyof EditableStation, value: string | number | boolean) => {
    setForm((previous) => (previous ? { ...previous, [key]: value } : previous));
  };

  const handleSave = async () => {
    if (!editing || !form) {
      return;
    }
    setSaving(true);
    try {
      const items = await saveStation(editing.terminalId, form);
      setStations(items);
      setEditing(null);
      setForm(null);
      toast.success('Настройки терминала сохранены');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить настройки');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WeightingPage
      description="Весовые и настройки терминалов. Изменения сохраняются в настройках станции; агент применяет их при следующей синхронизации."
      eyebrow="Настройки"
      icon={<Terminal className="size-5" />}
      subnav={<WeightingSubNav ariaLabel="Настройки весовой" items={WEIGHING_SETTINGS_TABS} />}
      title="Станции и терминалы"
      actions={
        <>
          <Chip size="sm" variant="secondary">
            {stations.length} терминалов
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
      ) : stations.length === 0 ? (
        <Card className="border-separator/60 bg-surface rounded-xl border">
          <Card.Content>
            <p className="text-muted text-sm">Терминалы не настроены.</p>
          </Card.Content>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {stations.map((station) => (
            <Card
              key={station.terminalId}
              className="border-separator/60 bg-surface rounded-xl border"
            >
              <Card.Header className="flex flex-row items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="bg-accent/10 text-accent grid size-10 shrink-0 place-items-center rounded-xl">
                    <Terminal className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <Card.Title className="truncate text-base">
                      {station.weightRoomName || 'Весовая'} · платформа {station.platformNumber}
                    </Card.Title>
                    <Card.Description className="text-xs">
                      {station.terminalModel || 'модель не задана'} ·{' '}
                      {station.interfaceType || 'интерфейс не задан'}
                    </Card.Description>
                  </div>
                </div>
                <Chip color={station.enable ? 'success' : 'default'} size="sm" variant="soft">
                  {station.enable ? 'Включён' : 'Выключен'}
                </Chip>
              </Card.Header>
              <Card.Content className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-default/40 rounded-lg p-2.5">
                  <p className="text-muted text-[10px]">Интерфейс</p>
                  <p className="mt-0.5 truncate font-medium">
                    {station.isModbus ? 'Modbus TCP' : station.comName || 'COM—'}
                  </p>
                </div>
                <div className="bg-default/40 rounded-lg p-2.5">
                  <p className="text-muted text-[10px]">Связь</p>
                  <p className="mt-0.5 truncate font-medium">
                    {station.isModbus
                      ? `${station.ip}:${station.port}`
                      : `${station.baudrate || '—'} · ${station.parity || '—'}`}
                  </p>
                </div>
                <div className="bg-default/40 rounded-lg p-2.5">
                  <p className="text-muted text-[10px]">Множитель</p>
                  <p className="mt-0.5 font-medium">{station.multiplierWeight}</p>
                </div>
                <div className="bg-default/40 rounded-lg p-2.5">
                  <p className="text-muted text-[10px]">Интервал</p>
                  <p className="mt-0.5 font-medium">{station.terminalInterval || '—'} мс</p>
                </div>
                {station.useSocket ? (
                  <p className="text-muted col-span-2 text-[11px]">
                    Сокет: {station.socketIp}:{station.socketPort}
                  </p>
                ) : null}
              </Card.Content>
              <Card.Footer>
                <Button
                  isDisabled={!canEdit}
                  size="sm"
                  variant="secondary"
                  onPress={() => openEdit(station)}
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
            <Modal.Dialog className="sm:max-w-2xl">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>Терминал весовой</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                {!form ? null : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField className="w-full">
                      <Label>Модель терминала</Label>
                      <Input
                        fullWidth
                        value={form.terminalModel}
                        onChange={(event) => update('terminalModel', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Интерфейс</Label>
                      <Input
                        fullWidth
                        value={form.interfaceType}
                        onChange={(event) => update('interfaceType', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>COM-порт</Label>
                      <Input
                        fullWidth
                        value={form.comName}
                        onChange={(event) => update('comName', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Скорость</Label>
                      <Input
                        fullWidth
                        value={form.baudrate}
                        onChange={(event) => update('baudrate', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Parity</Label>
                      <Input
                        fullWidth
                        value={form.parity}
                        onChange={(event) => update('parity', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Биты данных</Label>
                      <Input
                        fullWidth
                        value={form.databits}
                        onChange={(event) => update('databits', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Стоп-биты</Label>
                      <Input
                        fullWidth
                        value={form.stopbits}
                        onChange={(event) => update('stopbits', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Множитель веса</Label>
                      <Input
                        fullWidth
                        inputMode="decimal"
                        value={String(form.multiplierWeight)}
                        onChange={(event) =>
                          update('multiplierWeight', Number(event.target.value.replace(',', '.')))
                        }
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Modbus IP</Label>
                      <Input
                        fullWidth
                        value={form.ip}
                        onChange={(event) => update('ip', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Modbus порт</Label>
                      <Input
                        fullWidth
                        value={form.port}
                        onChange={(event) => update('port', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Socket IP</Label>
                      <Input
                        fullWidth
                        value={form.socketIp}
                        onChange={(event) => update('socketIp', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Socket порт</Label>
                      <Input
                        fullWidth
                        value={form.socketPort}
                        onChange={(event) => update('socketPort', event.target.value)}
                      />
                    </TextField>
                    <TextField className="w-full">
                      <Label>Интервал опроса, мс</Label>
                      <Input
                        fullWidth
                        value={form.terminalInterval}
                        onChange={(event) => update('terminalInterval', event.target.value)}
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
                        checked={form.isModbus}
                        className="accent-accent size-4"
                        type="checkbox"
                        onChange={() => update('isModbus', !form.isModbus)}
                      />
                      Modbus TCP
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        checked={form.useSocket}
                        className="accent-accent size-4"
                        type="checkbox"
                        onChange={() => update('useSocket', !form.useSocket)}
                      />
                      Использовать сокет
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        checked={form.enable}
                        className="accent-accent size-4"
                        type="checkbox"
                        onChange={() => update('enable', !form.enable)}
                      />
                      Терминал включён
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
