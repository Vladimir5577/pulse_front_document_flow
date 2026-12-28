'use client';

import {
  ArrowDownToLine,
  Pause,
  Play,
  Xmark,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  Input,
  Label,
  ListBox,
  Modal,
  Select,
  Slider,
  Spinner,
} from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import { formatDate, formatValueMillionsFull } from '@/lib/utils';
import { callRecordsParamsChanged } from '@/redux/citizenAppeals/citizenAppealsSlice';
import {
  fetchCallRecords,
  fetchCallsStatsDepartments,
} from '@/redux/citizenAppeals/citizenAppealsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { CallRecordItem } from '@/types/features/citizenAppeals';

import { getTodayMoscowDate } from '../CallsStatsModal/utils';

type StatusFilter = 'all' | 'ANSWERED' | 'NO ANSWER' | 'BUSY';

const STATUS_TABS: ReadonlyArray<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'ANSWERED', label: 'Отвечено' },
  { id: 'NO ANSWER', label: 'Без ответа' },
  { id: 'BUSY', label: 'Занято' },
];

const DISPOSITION_META: Record<
  string,
  { label: string; color: 'success' | 'warning' | 'danger' | 'default' }
> = {
  ANSWERED: { label: 'Отвечено', color: 'success' },
  'NO ANSWER': { label: 'Без ответа', color: 'danger' },
  BUSY: { label: 'Занято', color: 'warning' },
  FAILED: { label: 'Ошибка', color: 'danger' },
  CONGESTION: { label: 'Перегрузка', color: 'warning' },
};

function formatTimeFromSeconds(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function extractCallTime(calldate: string): string {
  const parts = calldate.split(' ');
  return parts[1] ?? calldate;
}

function buildAudioDownloadUrl(audioUrl: string): string {
  return `${audioUrl}${audioUrl.includes('?') ? '&' : '?'}download=1`;
}

function buildAudioFilename(record: CallRecordItem): string {
  return `call-${record.dst}-${record.uniqueid}.wav`;
}

interface CallRecordingsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CallRecordingsModal({
  isOpen,
  onOpenChange,
}: CallRecordingsModalProps) {
  const dispatch = useAppDispatch();
  const {
    departments,
    departmentsLoading,
    departmentsLoaded,
    departmentsError,
  } = useAppSelector((state) => state.citizenAppeals.callsStats);
  const { date, number, data, loading, error } = useAppSelector(
    (state) => state.citizenAppeals.callRecords,
  );

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [srcQuery, setSrcQuery] = useState('');
  const [onlyWithRecording, setOnlyWithRecording] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [activeRecord, setActiveRecord] = useState<CallRecordItem | null>(null);
  const [activeRowKey, setActiveRowKey] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const seekingRef = useRef(false);
  const blobUrlRef = useRef<string | null>(null);
  const loadSeqRef = useRef(0);

  const revokeBlobUrl = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  const stopPlayer = useCallback(() => {
    loadSeqRef.current += 1;
    audioRef.current?.pause();
    revokeBlobUrl();
    setActiveRecord(null);
    setActiveRowKey(null);
    setBlobUrl(null);
    setAudioLoading(false);
    setAudioError(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [revokeBlobUrl]);

  useEffect(() => {
    if (!isOpen) {
      stopPlayer();
      return;
    }

    if (!date) {
      dispatch(callRecordsParamsChanged({ date: getTodayMoscowDate() }));
    }
    if (!departmentsLoaded && !departmentsLoading) {
      void dispatch(fetchCallsStatsDepartments());
    }
  }, [date, departmentsLoaded, departmentsLoading, dispatch, isOpen, stopPlayer]);

  useEffect(() => {
    if (isOpen && !number && departments.length > 0) {
      dispatch(callRecordsParamsChanged({ number: departments[0]!.code }));
    }
  }, [departments, dispatch, isOpen, number]);

  useEffect(() => {
    return () => {
      revokeBlobUrl();
    };
  }, [revokeBlobUrl]);

  useEffect(() => {
    if (!blobUrl || !audioRef.current) return;
    void audioRef.current.play().catch(() => undefined);
  }, [blobUrl]);

  const selectedDeptLabel = useMemo(() => {
    const found = departments.find((d) => d.code === number);
    return found ? `${found.name} (${found.code})` : number || undefined;
  }, [departments, number]);

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    const needle = srcQuery.trim().toLowerCase();
    const datasetPrefix = `${data?.number ?? ''}:${data?.date ?? ''}`;

    return items
      .map((item, rawIndex) => ({
        item,
        rowKey: `${datasetPrefix}:${rawIndex}:${item.uniqueid}`,
      }))
      .filter(({ item }) => {
        if (statusFilter !== 'all' && item.disposition !== statusFilter) {
          return false;
        }
        if (onlyWithRecording && !item.hasRecording) {
          return false;
        }
        if (needle && !item.src.toLowerCase().includes(needle)) {
          return false;
        }
        return true;
      });
  }, [data, onlyWithRecording, srcQuery, statusFilter]);

  const handleLoadRecords = () => {
    if (!date) {
      setValidationError('Выберите дату.');
      return;
    }
    if (!number) {
      setValidationError('Выберите подразделение.');
      return;
    }

    setValidationError(null);
    stopPlayer();
    void dispatch(fetchCallRecords({ date, number }));
  };

  const handlePlayToggle = async (record: CallRecordItem, rowKey: string) => {
    if (!record.hasRecording || !record.audioUrl) return;

    if (activeRowKey === rowKey && blobUrl) {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.paused) {
        await audio.play().catch(() => undefined);
      } else {
        audio.pause();
      }
      return;
    }

    const reqId = ++loadSeqRef.current;
    audioRef.current?.pause();
    revokeBlobUrl();
    setActiveRecord(record);
    setActiveRowKey(rowKey);
    setBlobUrl(null);
    setAudioError(null);
    setAudioLoading(true);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(record.billsec || record.durationSec || 0);

    try {
      const blob = await fetchAuthedBlob(record.audioUrl);
      if (loadSeqRef.current !== reqId) return;

      const audioBlob = blob.type.startsWith('audio/')
        ? blob
        : new Blob([blob], { type: 'audio/wav' });
      const objectUrl = URL.createObjectURL(audioBlob);
      blobUrlRef.current = objectUrl;
      setBlobUrl(objectUrl);
    } catch {
      if (loadSeqRef.current !== reqId) return;
      setAudioError('Не удалось загрузить аудиозапись.');
    } finally {
      if (loadSeqRef.current === reqId) {
        setAudioLoading(false);
      }
    }
  };

  const handleDownload = async (record: CallRecordItem, rowKey: string) => {
    if (!record.hasRecording || !record.audioUrl) return;
    setDownloadingKey(rowKey);
    try {
      await downloadAuthedFile(
        buildAudioDownloadUrl(record.audioUrl),
        buildAudioFilename(record),
      );
    } finally {
      setDownloadingKey(null);
    }
  };

  const seekTo = (value: number | number[]) => {
    const time = Array.isArray(value) ? value[0] : value;
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
    setCurrentTime(time);
  };

  const displayError = validationError ?? error;
  const durationSafe = Number.isFinite(duration) && duration > 0 ? duration : 0;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-[95vw] xl:max-w-5xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Записи звонков</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label>Подразделение</Label>
                <Select
                  aria-label="Подразделение"
                  className="w-full"
                  isDisabled={loading || (departmentsLoading && departments.length === 0)}
                  placeholder={departmentsLoading ? 'Загрузка...' : 'Выберите подразделение'}
                  value={number || null}
                  onChange={(value: Key | null) => {
                    setValidationError(null);
                    dispatch(callRecordsParamsChanged({ number: value ? String(value) : '' }));
                  }}
                >
                  <Select.Trigger>
                    <Select.Value>{selectedDeptLabel}</Select.Value>
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover className="rounded-xl">
                    <ListBox>
                      {departments.map((dept) => (
                        <ListBox.Item
                          key={dept.code}
                          id={dept.code}
                          textValue={`${dept.name} ${dept.code}`}
                        >
                          {dept.name}
                          <span className="text-muted ms-1 font-mono text-xs">
                            ({dept.code})
                          </span>
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="call-records-date">Дата</Label>
                <Input
                  id="call-records-date"
                  type="date"
                  variant="secondary"
                  value={date}
                  disabled={loading}
                  onChange={(event) => {
                    setValidationError(null);
                    dispatch(callRecordsParamsChanged({ date: event.target.value }));
                  }}
                />
              </div>

              <Button
                type="button"
                variant="primary"
                isDisabled={loading || !number || !date}
                className="sm:justify-self-start"
                onPress={handleLoadRecords}
              >
                {loading ? <Spinner size="sm" color="current" /> : null}
                Показать
              </Button>
            </div>

            {departmentsError ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-danger">{departmentsError}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="tertiary"
                  isDisabled={departmentsLoading}
                  onPress={() => void dispatch(fetchCallsStatsDepartments())}
                >
                  Повторить
                </Button>
              </div>
            ) : null}

            {displayError ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Ошибка</Alert.Title>
                  <Alert.Description>{displayError}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            {loading ? (
              <div className="border-border bg-default/20 flex items-center justify-center gap-3 rounded-xl border px-4 py-6">
                <Spinner aria-label="Загрузка записей звонков" color="accent" size="md" />
                <span className="text-sm font-medium">Загрузка звонков с АТС...</span>
              </div>
            ) : null}

            {data ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                  <span className="font-medium">
                    {data.departmentName || data.number} ({data.number}) · {formatDate(data.date)}
                  </span>
                  <span className="text-muted">
                    Всего: <strong className="text-foreground tabular-nums">{formatValueMillionsFull(data.summary.total, 0)}</strong>
                  </span>
                  <span className="text-muted">
                    Отвечено: <strong className="text-foreground tabular-nums">{formatValueMillionsFull(data.summary.answered, 0)}</strong>
                  </span>
                  <span className="text-muted">
                    Без ответа: <strong className="text-foreground tabular-nums">{formatValueMillionsFull(data.summary.noAnswer, 0)}</strong>
                  </span>
                  <span className="text-muted">
                    Абонентов: <strong className="text-foreground tabular-nums">{formatValueMillionsFull(data.summary.uniqueCallers, 0)}</strong>
                  </span>
                </div>

                {data.truncated ? (
                  <Alert status="warning">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Description>
                        Показаны не все звонки за день (сработал лимит ответа сервера).
                      </Alert.Description>
                    </Alert.Content>
                  </Alert>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-full sm:w-56">
                    <Input
                      aria-label="Поиск по номеру звонящего"
                      placeholder="Поиск по номеру"
                      variant="secondary"
                      value={srcQuery}
                      onChange={(event) => setSrcQuery(event.target.value)}
                    />
                  </div>
                  <Segment
                    aria-label="Фильтр по статусу звонка"
                    selectedKey={statusFilter}
                    size="sm"
                    onSelectionChange={(key: Key) => setStatusFilter(String(key) as StatusFilter)}
                  >
                    {STATUS_TABS.map((tab) => (
                      <Segment.Item key={tab.id} id={tab.id}>
                        {tab.label}
                      </Segment.Item>
                    ))}
                  </Segment>
                  <Checkbox
                    className="ms-auto"
                    isSelected={onlyWithRecording}
                    onChange={setOnlyWithRecording}
                  >
                    <Checkbox.Content>
                      <Checkbox.Control>
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                      <span className="text-sm whitespace-nowrap">Только с записью</span>
                    </Checkbox.Content>
                  </Checkbox>
                </div>

                <div className="border-border bg-surface max-h-[45vh] overflow-auto rounded-xl border">
                  {filteredItems.length === 0 ? (
                    <p className="text-muted p-6 text-center text-sm">
                      Звонков по выбранным фильтрам нет.
                    </p>
                  ) : (
                    <table className="w-full min-w-[660px] border-collapse text-sm">
                      <thead className="bg-surface sticky top-0 z-10">
                        <tr className="border-border border-b text-left">
                          <th className="text-muted w-10 px-3 py-2 font-semibold whitespace-nowrap">
                            #
                          </th>
                          <th className="text-muted px-3 py-2 font-semibold whitespace-nowrap">
                            Код
                          </th>
                          <th className="text-muted px-3 py-2 font-semibold whitespace-nowrap">
                            Время
                          </th>
                          <th className="text-muted px-3 py-2 font-semibold whitespace-nowrap">
                            Кто звонил
                          </th>
                          <th className="text-muted px-3 py-2 font-semibold whitespace-nowrap">
                            Статус
                          </th>
                          <th className="text-muted px-3 py-2 text-right font-semibold whitespace-nowrap">
                            Длительность
                          </th>
                          <th className="text-muted px-3 py-2 text-right font-semibold whitespace-nowrap">
                            Запись
                          </th>
                        </tr>
                      </thead>
                      <tbody key={`${data.number}:${data.date}`}>
                        {filteredItems.map(({ item, rowKey }, index) => {
                          const disp = DISPOSITION_META[item.disposition] ?? {
                            label: item.disposition,
                            color: 'default' as const,
                          };
                          const isActive = activeRowKey === rowKey;
                          const isThisLoading = isActive && audioLoading;
                          const isThisPlaying = isActive && isPlaying;

                          return (
                            <tr
                              key={rowKey}
                              className={[
                                'border-border/60 border-b last:border-b-0',
                                isActive ? 'bg-accent/10' : '',
                              ]
                                .filter(Boolean)
                                .join(' ')}
                            >
                              <td className="text-muted px-3 py-2 font-mono text-xs tabular-nums whitespace-nowrap">
                                {index + 1}
                              </td>
                              <td className="px-3 py-2 font-mono text-xs tabular-nums whitespace-nowrap">
                                {item.dst || '—'}
                              </td>
                              <td className="px-3 py-2 font-mono text-xs tabular-nums whitespace-nowrap">
                                {extractCallTime(item.calldate)}
                              </td>
                              <td className="px-3 py-2 font-mono text-xs whitespace-nowrap sm:text-sm">
                                {item.src || '—'}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <Chip color={disp.color} size="sm" variant="soft">
                                  <Chip.Label>{disp.label}</Chip.Label>
                                </Chip>
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                                <div>{item.durationFormatted}</div>
                                {item.billsec > 0 ? (
                                  <div className="text-muted text-[11px]">
                                    разг. {item.billsecFormatted}
                                  </div>
                                ) : null}
                              </td>
                              <td className="px-3 py-2 text-right whitespace-nowrap">
                                {item.hasRecording && item.audioUrl ? (
                                  <div className="inline-flex items-center gap-1">
                                    <ButtonIcon
                                      label={isThisPlaying ? 'Пауза' : 'Слушать'}
                                      size="sm"
                                      variant={isActive ? 'primary' : 'tertiary'}
                                      isPending={isThisLoading}
                                      onPress={() => void handlePlayToggle(item, rowKey)}
                                    >
                                      {isThisPlaying ? (
                                        <Pause className="size-4" />
                                      ) : (
                                        <Play className="size-4" />
                                      )}
                                    </ButtonIcon>
                                    <ButtonIcon
                                      label="Скачать запись"
                                      size="sm"
                                      variant="tertiary"
                                      isPending={downloadingKey === rowKey}
                                      onPress={() => void handleDownload(item, rowKey)}
                                    >
                                      <ArrowDownToLine className="size-4" />
                                    </ButtonIcon>
                                  </div>
                                ) : (
                                  <span className="text-muted text-xs">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>

                {activeRecord && activeRowKey ? (
                  <div className="border-border bg-default/50 flex flex-col gap-2 rounded-xl border p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium">
                        <span className="font-mono">{activeRecord.src || '—'}</span>
                        {' · '}
                        {extractCallTime(activeRecord.calldate)}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {activeRecord.audioUrl ? (
                          <ButtonIcon
                            label="Скачать запись"
                            size="sm"
                            variant="ghost"
                            isPending={downloadingKey === activeRowKey}
                            onPress={() => void handleDownload(activeRecord, activeRowKey)}
                          >
                            <ArrowDownToLine className="size-4" />
                          </ButtonIcon>
                        ) : null}
                        <ButtonIcon
                          label="Закрыть плеер"
                          size="sm"
                          variant="ghost"
                          onPress={stopPlayer}
                        >
                          <Xmark className="size-4" />
                        </ButtonIcon>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <ButtonIcon
                        label={isPlaying ? 'Пауза' : 'Слушать'}
                        size="sm"
                        variant="tertiary"
                        isPending={audioLoading}
                        isDisabled={!blobUrl}
                        onPress={() => void handlePlayToggle(activeRecord, activeRowKey)}
                      >
                        {isPlaying ? (
                          <Pause className="size-4" />
                        ) : (
                          <Play className="size-4" />
                        )}
                      </ButtonIcon>

                      {blobUrl ? (
                        <audio
                          ref={audioRef}
                          className="hidden"
                          src={blobUrl}
                          onDurationChange={(event) => {
                            const next = event.currentTarget.duration;
                            if (Number.isFinite(next) && next > 0) setDuration(next);
                          }}
                          onEnded={() => setIsPlaying(false)}
                          onLoadedMetadata={(event) => {
                            const next = event.currentTarget.duration;
                            if (Number.isFinite(next) && next > 0) setDuration(next);
                          }}
                          onPause={() => setIsPlaying(false)}
                          onPlay={() => setIsPlaying(true)}
                          onTimeUpdate={(event) => {
                            if (!seekingRef.current) {
                              setCurrentTime(event.currentTarget.currentTime);
                            }
                          }}
                        />
                      ) : null}

                      {audioError ? (
                        <span className="text-danger flex-1 text-xs" role="alert">
                          {audioError}
                        </span>
                      ) : (
                        <Slider
                          aria-label="Позиция записи"
                          className="min-w-0 flex-1"
                          isDisabled={!blobUrl || durationSafe <= 0}
                          maxValue={durationSafe || 1}
                          minValue={0}
                          step={0.1}
                          value={Number.isFinite(currentTime) ? currentTime : 0}
                          onChange={(value) => {
                            seekingRef.current = true;
                            seekTo(value);
                          }}
                          onChangeEnd={() => {
                            seekingRef.current = false;
                          }}
                        >
                          <Slider.Track>
                            <Slider.Fill />
                            <Slider.Thumb />
                          </Slider.Track>
                        </Slider>
                      )}

                      <span className="text-muted shrink-0 font-mono text-xs tabular-nums">
                        {formatTimeFromSeconds(currentTime)} / {formatTimeFromSeconds(durationSafe)}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </Modal.Body>

          <Modal.Footer>
            <Button
              type="button"
              variant="secondary"
              onPress={() => onOpenChange(false)}
            >
              Закрыть
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
