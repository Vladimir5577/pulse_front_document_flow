'use client';

import {
  ArrowRotateRight,
  Check,
  CircleCheck,
  Clock,
  Terminal,
  TrashBin,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Chip,
  Input,
  Label,
  ListBox,
  Select,
  Spinner,
  Switch,
  Table,
  TextField,
} from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  cancelWeighingSession,
  closeWeighingSession,
  createFlowWeighingSession,
  createWeighingSession,
  fetchWeighingSessions,
  uploadWeighingSessionPhoto,
} from '@/redux/weighing/weighingThunk';
import type { WeighingAppSettings, WeighingPass, WeighingSession } from '@/types/features/weighing';

import { AgentLivePanel, formatTonnes } from '../Agent/AgentLivePanel';
import { useAgentWeight } from '../Agent/useAgentWeight';
import { fetchWeighingPermissions } from '../permissionsApi';
import { fetchAppSettings } from '../Settings/settingsApi';
import { WeightingPage } from '../WeightingPage';
import { PassPanel } from './PassPanel';
import { useDictionaryOptions, type DictionaryOption } from './useDictionaryOptions';

const EMPTY_FORM = {
  transportNumber: '',
  trailerNumber: '',
  driverName: '',
  cargoId: 'none',
  counterpartyId: 'none',
  carrierId: 'none',
  storageId: 'none',
  operationTypeId: 'none',
  passId: 'none',
};

function optionalId(value: string): number | null {
  const id = Number(value);
  return Number.isFinite(id) && id > 0 ? id : null;
}

interface DictionarySelectProps {
  label: string;
  value: string;
  options: DictionaryOption[];
  loading: boolean;
  required?: boolean;
  onChange: (value: string) => void;
}

function DictionarySelect({
  label,
  value,
  options,
  loading,
  required,
  onChange,
}: DictionarySelectProps) {
  return (
    <Select
      aria-label={label}
      className="w-full"
      value={value || 'none'}
      onChange={(next: Key | null) => onChange(next ? String(next) : 'none')}
    >
      <Label>
        {label}
        {required ? ' *' : ''}
      </Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id="none" textValue="Не выбрано">
            Не выбрано
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {options.map((option) => (
            <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
      {loading ? <p className="text-muted mt-1 text-xs">Загрузка…</p> : null}
    </Select>
  );
}

const COLUMNS = [
  { id: 'id', name: '№', className: 'w-[70px]' },
  { id: 'transport', name: 'Транспорт', className: 'min-w-[160px]' },
  { id: 'trailer', name: 'Прицеп', className: 'min-w-[140px]' },
  { id: 'driver', name: 'Водитель', className: 'min-w-[180px]' },
  { id: 'cargo', name: 'Груз', className: 'min-w-[160px]' },
  { id: 'counterparty', name: 'Контрагент', className: 'min-w-[180px]' },
  { id: 'weight', name: 'Вес 1-го, т', className: 'w-[140px]' },
  { id: 'time', name: 'Время', className: 'w-[110px]' },
  { id: 'actions', name: '', className: 'w-[180px]' },
] as const;

function timeOf(value: string): string {
  return new Date(value).toLocaleTimeString('ru-RU');
}

export function OperatorConsole() {
  const dispatch = useAppDispatch();
  const { items, total, loading, saving, error } = useAppSelector(
    (state) => state.weighing.sessions,
  );
  const { snapshot, connection, captureMeasurement, capturePhoto, simulate } = useAgentWeight();
  const cargo = useDictionaryOptions('cargo');
  const counterparty = useDictionaryOptions('counterparty');
  const carrier = useDictionaryOptions('carrier');
  const storage = useDictionaryOptions('storage');
  const operationType = useDictionaryOptions('operationType');

  const [form, setForm] = useState(EMPTY_FORM);
  const [appSettings, setAppSettings] = useState<WeighingAppSettings | null>(null);
  const [manualWeightKg, setManualWeightKg] = useState('');
  const [canManual, setCanManual] = useState(false);
  const [canZero, setCanZero] = useState(false);
  const [agentPending, setAgentPending] = useState(false);
  const [selectedPass, setSelectedPass] = useState<WeighingPass | null>(null);
  const [passRefreshKey, setPassRefreshKey] = useState(0);
  const [flowMode, setFlowMode] = useState(false);
  const [tareKg, setTareKg] = useState('');

  const refresh = useCallback(() => {
    void dispatch(fetchWeighingSessions({ status: 'open', page: 1, pageSize: 50 }));
  }, [dispatch]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    fetchAppSettings()
      .then((settings) => {
        if (!cancelled) {
          setAppSettings(settings);
        }
      })
      .catch(() => {
        // Без настроек показываем все поля: сервер всё равно проверит обязательные.
      });

    fetchWeighingPermissions()
      .then((permissions) => {
        if (cancelled) {
          return;
        }
        const codes = permissions.permissions;
        setCanManual(permissions.isRoot || codes.includes('W010'));
        setCanZero(permissions.isRoot || codes.includes('W011'));
      })
      .catch(() => {
        // Без прав ручной ввод просто скрыт.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visible = {
    driver: appSettings?.visibleDriver ?? true,
    trailer: appSettings?.visibleTrailer ?? true,
    cargo: appSettings?.visibleCargo ?? true,
    counterparty: appSettings?.visibleCounterparty ?? true,
    carrier: appSettings?.visibleCarrier ?? true,
    storage: appSettings?.visibleStorage ?? true,
    operationType: appSettings?.visibleOperationType ?? true,
    pass: appSettings?.visiblePass ?? true,
  };
  const required = {
    driver: appSettings?.requireDriver ?? false,
    trailer: appSettings?.requireTrailer ?? false,
    cargo: appSettings?.requireCargo ?? false,
    counterparty: appSettings?.requireCounterparty ?? false,
    carrier: appSettings?.requireCarrier ?? false,
    storage: appSettings?.requireStorage ?? false,
    operationType: appSettings?.requireOperationType ?? false,
  };

  const isOnline = connection === 'online' && snapshot?.connected === true;
  const manualMode = canManual && manualWeightKg.trim() !== '';
  const manualValue = Number(manualWeightKg.replace(',', '.'));
  const manualValid =
    manualMode &&
    Number.isFinite(manualValue) &&
    (manualValue > 0 || (manualValue === 0 && canZero));
  const canSave = manualMode
    ? manualValid && !saving && !agentPending
    : isOnline && snapshot?.stable === true && !saving && !agentPending;

  const handleSimulate = async (weightKg: number | null) => {
    setAgentPending(true);
    try {
      await simulate(weightKg);
    } catch (simulateError) {
      toast.error(
        simulateError instanceof Error ? simulateError.message : 'Команда эмулятору не выполнена',
      );
    } finally {
      setAgentPending(false);
    }
  };

  const handlePassSelect = (pass: WeighingPass) => {
    setSelectedPass(pass);
    setForm((prev) => ({
      ...prev,
      passId: String(pass.id),
      transportNumber: pass.transportNumber,
      trailerNumber: pass.trailerNumber,
      driverName: pass.driverName,
      cargoId: pass.cargoId ? String(pass.cargoId) : 'none',
      counterpartyId: pass.counterpartyId ? String(pass.counterpartyId) : 'none',
      carrierId: pass.carrierId ? String(pass.carrierId) : 'none',
    }));
  };

  const handlePassClear = () => {
    setSelectedPass(null);
    setForm((prev) => ({ ...prev, passId: 'none' }));
  };

  const savePhoto = async (sessionId: number, firstWeight: boolean) => {
    try {
      const frame = await capturePhoto();
      await dispatch(
        uploadWeighingSessionPhoto({
          sessionId,
          base64: frame.base64,
          contentType: frame.contentType,
          firstWeight,
        }),
      ).unwrap();
    } catch {
      toast.error('Рейс сохранён, но фото с камеры не прикреплено');
    }
  };

  const handleFirstWeight = async () => {
    if (!form.transportNumber.trim()) {
      toast.error('Укажите номер транспортного средства');
      return;
    }
    if (!manualMode && !snapshot?.stable) {
      toast.error('Вес не стабилен — сохранение запрещено');
      return;
    }
    if (manualMode && !manualValid) {
      toast.error(
        manualValue === 0 && !canZero
          ? 'Нет права на нулевой вес'
          : 'Укажите корректный ручной вес',
      );
      return;
    }

    setAgentPending(true);
    try {
      const measurement = manualMode ? undefined : await captureMeasurement();
      const session = await dispatch(
        createWeighingSession({
          ...(measurement ? { measurement } : {}),
          manualWeightKg: manualMode ? manualValue : null,
          transportNumber: form.transportNumber.trim(),
          trailerNumber: form.trailerNumber.trim(),
          driverName: form.driverName.trim(),
          cargoId: optionalId(form.cargoId),
          counterpartyId: optionalId(form.counterpartyId),
          carrierId: optionalId(form.carrierId),
          storageId: optionalId(form.storageId),
          operationTypeId: optionalId(form.operationTypeId),
          passId: optionalId(form.passId),
        }),
      ).unwrap();

      toast.success(`Рейс №${session.id} сохранён: ${formatTonnes(session.firstWeightKg)} т`);
      if (isOnline) {
        await savePhoto(session.id, true);
      }
      setForm(EMPTY_FORM);
      setManualWeightKg('');
      setSelectedPass(null);
      refresh();
    } catch (createError) {
      toast.error(
        typeof createError === 'string' ? createError : 'Не удалось сохранить взвешивание',
      );
    } finally {
      setAgentPending(false);
    }
  };

  const handleFlowWeight = async () => {
    if (!form.transportNumber.trim()) {
      toast.error('Укажите номер транспортного средства');
      return;
    }
    if (!manualMode && !snapshot?.stable) {
      toast.error('Вес не стабилен — сохранение запрещено');
      return;
    }
    if (manualMode && !manualValid) {
      toast.error(
        manualValue === 0 && !canZero
          ? 'Нет права на нулевой вес'
          : 'Укажите корректный ручной вес',
      );
      return;
    }

    const tare = Number(tareKg.replace(',', '.'));
    if (!Number.isFinite(tare) || tare <= 0) {
      toast.error('Укажите тару больше нуля');
      return;
    }
    const gross = manualMode ? manualValue : (snapshot?.weightKg ?? 0);
    if (tare >= gross) {
      toast.error('Тара должна быть меньше брутто');
      return;
    }

    setAgentPending(true);
    try {
      const measurement = manualMode ? undefined : await captureMeasurement();
      const session = await dispatch(
        createFlowWeighingSession({
          ...(measurement ? { measurement } : {}),
          manualWeightKg: manualMode ? manualValue : null,
          transportNumber: form.transportNumber.trim(),
          trailerNumber: form.trailerNumber.trim(),
          driverName: form.driverName.trim(),
          cargoId: optionalId(form.cargoId),
          counterpartyId: optionalId(form.counterpartyId),
          carrierId: optionalId(form.carrierId),
          storageId: optionalId(form.storageId),
          operationTypeId: optionalId(form.operationTypeId),
          passId: optionalId(form.passId),
          tareKg: tare,
        }),
      ).unwrap();

      toast.success(
        `Поточный рейс №${session.id}: брутто ${formatTonnes(session.firstWeightKg)} т, ` +
          `тара ${formatTonnes(tare)} т, нетто ${formatTonnes(session.netWeightKg ?? 0)} т`,
      );
      if (isOnline) {
        await savePhoto(session.id, true);
      }
      setForm(EMPTY_FORM);
      setManualWeightKg('');
      setSelectedPass(null);
      setTareKg('');
      refresh();
      setPassRefreshKey((prev) => prev + 1);
    } catch (flowError) {
      toast.error(
        typeof flowError === 'string' ? flowError : 'Не удалось сохранить поточное взвешивание',
      );
    } finally {
      setAgentPending(false);
    }
  };

  const handleSecondWeight = async (session: WeighingSession) => {
    if (!snapshot?.stable) {
      toast.error('Вес не стабилен — сохранение запрещено');
      return;
    }

    setAgentPending(true);
    try {
      const measurement = await captureMeasurement();
      const closed = await dispatch(closeWeighingSession({ id: session.id, measurement })).unwrap();

      toast.success(
        `Рейс №${closed.id} закрыт: нетто ${formatTonnes(closed.netWeightKg ?? 0)} т`,
      );
      await savePhoto(closed.id, false);
      refresh();
      setPassRefreshKey((prev) => prev + 1);
    } catch (closeError) {
      toast.error(
        typeof closeError === 'string' ? closeError : 'Не удалось закрыть взвешивание',
      );
    } finally {
      setAgentPending(false);
    }
  };

  const handleCancel = async (session: WeighingSession) => {
    if (!window.confirm(`Отменить рейс №${session.id} (${session.transportNumber})?`)) {
      return;
    }

    try {
      await dispatch(cancelWeighingSession(session.id)).unwrap();
      toast.success('Рейс отменён');
      refresh();
    } catch (cancelError) {
      toast.error(
        typeof cancelError === 'string' ? cancelError : 'Не удалось отменить рейс',
      );
    }
  };

  return (
    <WeightingPage
      description="Живой вес, первое и второе взвешивание, пропуска и открытые рейсы. Вес приходит от Station Agent и проверяется сервером по HMAC."
      eyebrow="Рабочее место"
      icon={<Terminal className="size-5" />}
      title="Пульт оператора"
      actions={
        <>
          <Chip color={isOnline ? 'success' : 'danger'} size="sm" variant="soft">
            {isOnline ? 'агент онлайн' : 'агент офлайн'}
          </Chip>
          <Chip size="sm" variant="secondary">
            открытых: {total}
          </Chip>
          <Button isDisabled={loading} size="sm" variant="secondary" onPress={refresh}>
            <ArrowRotateRight className="size-4" />
            Обновить
          </Button>
        </>
      }
    >
      <AgentLivePanel
        connection={connection}
        pending={agentPending}
        snapshot={snapshot}
        onSimulate={(weightKg) => void handleSimulate(weightKg)}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.85fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="border-separator/60 bg-surface overflow-hidden rounded-xl border">
            <div className="border-separator/50 flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold">Новое взвешивание</h2>
                <p className="text-muted mt-0.5 text-xs">
                  Номер ТС обязателен. Остальные поля и их обязательность задаются в настройках
                  весовой.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Switch isSelected={flowMode} onChange={setFlowMode}>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                  <Switch.Content>Поточный режим</Switch.Content>
                </Switch>
                {selectedPass ? (
                  <Chip color="accent" size="sm" variant="soft">
                    Пропуск: {selectedPass.number}
                  </Chip>
                ) : null}
              </div>
            </div>

            <div className="space-y-4 p-4">
              <div>
                <h3 className="text-muted mb-2 text-[11px] font-medium tracking-[0.12em] uppercase">
                  Транспорт
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <TextField isRequired className="w-full">
                    <Label>Номер ТС</Label>
                    <Input
                      fullWidth
                      placeholder="А123ВС77"
                      value={form.transportNumber}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, transportNumber: event.target.value }))
                      }
                    />
                  </TextField>
                  {visible.trailer ? (
                    <TextField className="w-full" isRequired={required.trailer}>
                      <Label>Прицеп{required.trailer ? ' *' : ''}</Label>
                      <Input
                        fullWidth
                        placeholder="ЕА1234-77"
                        value={form.trailerNumber}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, trailerNumber: event.target.value }))
                        }
                      />
                    </TextField>
                  ) : null}
                  {visible.driver ? (
                    <TextField className="w-full" isRequired={required.driver}>
                      <Label>Водитель{required.driver ? ' *' : ''}</Label>
                      <Input
                        fullWidth
                        placeholder="Иванов Иван Иванович"
                        value={form.driverName}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, driverName: event.target.value }))
                        }
                      />
                    </TextField>
                  ) : null}
                </div>
              </div>

              <div>
                <h3 className="text-muted mb-2 text-[11px] font-medium tracking-[0.12em] uppercase">
                  Груз и операция
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {visible.cargo ? (
                    <DictionarySelect
                      label="Груз"
                      loading={cargo.loading}
                      options={cargo.options}
                      required={required.cargo}
                      value={form.cargoId}
                      onChange={(value) => setForm((prev) => ({ ...prev, cargoId: value }))}
                    />
                  ) : null}
                  {visible.counterparty ? (
                    <DictionarySelect
                      label="Контрагент"
                      loading={counterparty.loading}
                      options={counterparty.options}
                      required={required.counterparty}
                      value={form.counterpartyId}
                      onChange={(value) =>
                        setForm((prev) => ({ ...prev, counterpartyId: value }))
                      }
                    />
                  ) : null}
                  {visible.carrier ? (
                    <DictionarySelect
                      label="Перевозчик"
                      loading={carrier.loading}
                      options={carrier.options}
                      required={required.carrier}
                      value={form.carrierId}
                      onChange={(value) => setForm((prev) => ({ ...prev, carrierId: value }))}
                    />
                  ) : null}
                  {visible.storage ? (
                    <DictionarySelect
                      label="Склад"
                      loading={storage.loading}
                      options={storage.options}
                      required={required.storage}
                      value={form.storageId}
                      onChange={(value) => setForm((prev) => ({ ...prev, storageId: value }))}
                    />
                  ) : null}
                  {visible.operationType ? (
                    <DictionarySelect
                      label="Тип операции"
                      loading={operationType.loading}
                      options={operationType.options}
                      required={required.operationType}
                      value={form.operationTypeId}
                      onChange={(value) =>
                        setForm((prev) => ({ ...prev, operationTypeId: value }))
                      }
                    />
                  ) : null}
                </div>
              </div>

              {canManual || flowMode ? (
                <div className="border-warning/25 bg-warning/5 grid gap-3 rounded-xl border p-3 sm:grid-cols-2">
                  {canManual ? (
                    <TextField className="w-full">
                      <Label>Ручной вес, кг</Label>
                      <Input
                        fullWidth
                        inputMode="decimal"
                        placeholder={canZero ? '0 — нулевой вес' : 'Только при неисправных весах'}
                        value={manualWeightKg}
                        onChange={(event) => setManualWeightKg(event.target.value)}
                      />
                    </TextField>
                  ) : null}
                  {flowMode ? (
                    <TextField className="w-full">
                      <Label>Тара, кг</Label>
                      <Input
                        fullWidth
                        inputMode="decimal"
                        placeholder="15000"
                        value={tareKg}
                        onChange={(event) => setTareKg(event.target.value)}
                      />
                    </TextField>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="border-separator/50 bg-surface/95 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
              <p className="text-muted text-xs">
                {manualMode
                  ? `Ручной вес: ${manualWeightKg} кг`
                  : snapshot?.stable
                    ? flowMode
                      ? `Брутто ${formatTonnes(snapshot.weightKg)} т · тара ${tareKg || '—'} кг`
                      : `Готово к сохранению: ${formatTonnes(snapshot.weightKg)} т`
                    : 'Ожидание стабильного веса на платформе'}
              </p>
              <Button
                isDisabled={!canSave || (flowMode && !tareKg.trim())}
                variant="primary"
                onPress={() => void (flowMode ? handleFlowWeight() : handleFirstWeight())}
              >
                {saving || agentPending ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <Check className="size-4" />
                )}
                {flowMode ? 'Сохранить поточное' : 'Сохранить первое взвешивание'}
              </Button>
            </div>
          </section>

          <section className="border-separator/60 bg-surface overflow-hidden rounded-xl border">
            <div className="border-separator/50 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold">
                  Открытые рейсы
                  <Chip className="ml-2" size="sm" variant="secondary">
                    {total}
                  </Chip>
                </h2>
                <p className="text-muted mt-0.5 text-xs">
                  Ожидают второго взвешивания. Второе закрывает рейс и считает нетто.
                </p>
              </div>
              <Button isDisabled={loading} size="sm" variant="ghost" onPress={refresh}>
                <ArrowRotateRight className="size-4" />
                Обновить
              </Button>
            </div>

            <div className="p-0">
              {error ? (
                <p className="text-danger px-4 py-3 text-sm" role="alert">
                  {error}
                </p>
              ) : null}

              {loading && items.length === 0 ? (
                <div className="flex justify-center py-10">
                  <Spinner color="accent" size="lg" />
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                  <span className="bg-success/10 text-success grid size-10 place-items-center rounded-xl">
                    <CircleCheck className="size-5" />
                  </span>
                  <p className="text-sm font-medium">Открытых рейсов нет</p>
                  <p className="text-muted max-w-sm text-xs">
                    Сохраните первое взвешивание — рейс появится здесь до второго.
                  </p>
                </div>
              ) : (
                <Table variant="primary">
                  <Table.ScrollContainer>
                    <Table.Content aria-label="Открытые рейсы" className="min-w-[860px]">
                      <Table.Header columns={[...COLUMNS]}>
                        {(column) => (
                          <Table.Column
                            isRowHeader={column.id === 'id'}
                            className={column.className}
                          >
                            {column.name}
                          </Table.Column>
                        )}
                      </Table.Header>
                      <Table.Body>
                        {items.map((session, index) => (
                          <Table.Row
                            key={session.id}
                            id={String(session.id)}
                            className={index === items.length - 1 ? '[&_td]:border-b-0' : ''}
                          >
                            <Table.Cell>
                              <span className="text-muted font-mono text-xs">{session.id}</span>
                            </Table.Cell>
                            <Table.Cell>
                              <span className="font-medium">{session.transportNumber}</span>
                            </Table.Cell>
                            <Table.Cell>{session.trailerNumber || '—'}</Table.Cell>
                            <Table.Cell>{session.driverName || '—'}</Table.Cell>
                            <Table.Cell>{session.cargoName || '—'}</Table.Cell>
                            <Table.Cell>{session.counterpartyName || '—'}</Table.Cell>
                            <Table.Cell>
                              <span className="font-mono tabular-nums">
                                {formatTonnes(session.firstWeightKg)}
                              </span>
                            </Table.Cell>
                            <Table.Cell>
                              <span className="text-muted text-xs">
                                {timeOf(session.firstMeasuredAt)}
                              </span>
                            </Table.Cell>
                            <Table.Cell>
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  isDisabled={!canSave}
                                  size="sm"
                                  variant="secondary"
                                  onPress={() => void handleSecondWeight(session)}
                                >
                                  <Check className="size-3.5" />
                                  Второе
                                </Button>
                                <Button
                                  isIconOnly
                                  aria-label="Отменить рейс"
                                  isDisabled={saving}
                                  size="sm"
                                  variant="ghost"
                                  onPress={() => void handleCancel(session)}
                                >
                                  <TrashBin className="text-danger size-4" />
                                </Button>
                              </div>
                            </Table.Cell>
                          </Table.Row>
                        ))}
                      </Table.Body>
                    </Table.Content>
                  </Table.ScrollContainer>
                </Table>
              )}
            </div>
          </section>
        </div>

        <div className="order-first flex min-w-0 flex-col gap-4 xl:order-none">
          {visible.pass ? (
            <PassPanel
              refreshKey={passRefreshKey}
              selectedPassId={selectedPass?.id ?? null}
              onClear={handlePassClear}
              onSelect={handlePassSelect}
            />
          ) : null}

          <section className="border-separator/60 bg-surface hidden rounded-xl border p-4 xl:block">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Clock className="text-muted size-4" />
              Порядок работы
            </h2>
            <ol className="mt-3 space-y-2.5">
              {[
                'Выберите активный пропуск или заполните номер ТС вручную.',
                'Проверьте груз, контрагента и тип операции.',
                'Дождитесь стабильного веса на табло.',
                'Сохраните первое взвешивание и передайте талон.',
                'При выезде найдите рейс в «Открытых» и нажмите «Второе».',
              ].map((step, index) => (
                <li key={step} className="flex items-start gap-2.5 text-xs">
                  <span className="bg-default/70 text-muted mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold">
                    {index + 1}
                  </span>
                  <span className="text-muted leading-snug">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <p className="text-muted hidden px-1 text-[11px] leading-snug xl:block">
            Тестовый режим: подпись измерения проверяется сервером, повторная отправка того же
            измерения не создаёт дубль. Для реального поста эмулятор отключается в
            <code className="bg-default mx-1 rounded px-1 py-0.5">appsettings.json</code>.
          </p>
        </div>
      </div>
    </WeightingPage>
  );
}
