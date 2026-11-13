'use client';

import { ArrowDownToLine, ChartColumn, FileText, ListCheck, Magnifier, Printer } from '@gravity-ui/icons';
import {
  Button,
  Card,
  Chip,
  Input,
  Label,
  ListBox,
  Modal,
  Select,
  Spinner,
  Table,
  TextField,
} from '@heroui/react';
import type { Key } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { downloadAuthedFile } from '@/lib/download';
import type {
  WeighingDocumentKind,
  WeighingReportDefinition,
  WeighingReportSettings,
  WeighingSession,
} from '@/types/features/weighing';

import { WeightingPage } from '../WeightingPage';
import { DocumentDialog, type DocumentPreviewRequest } from './DocumentDialog';
import { MultiSelect } from './MultiSelect';
import { ReportPreview } from './ReportPreview';
import {
  buildReportUrl,
  fetchDictionaryOptions,
  fetchReportCatalog,
  fetchReportFavorites,
  fetchReportSettings,
  fetchSessionsForReport,
  saveReportSettings,
  sessionLabel,
  setReportFavorite,
  type DictionaryOption,
} from './reportsApi';

const STATUS_OPTIONS = [
  { value: 'all', label: 'Все' },
  { value: 'closed', label: 'Закрытые' },
  { value: 'open', label: 'Открытые' },
  { value: 'cancelled', label: 'Отменённые' },
] as const;

const TALON_VARIANTS = [
  { value: 'base', label: 'Базовый' },
  { value: 'vzrm', label: 'ВЗРМ' },
  { value: 'tula-prihod', label: 'Приход' },
  { value: 'tula-prodazha', label: 'Продажа' },
  { value: 'tula-second', label: 'Второе взвешивание' },
  { value: 'tula-defect', label: 'Дефектный' },
] as const;

const EMPTY_SETTINGS: WeighingReportSettings = {
  organizationName: '',
  inn: '',
  kpp: '',
  address: '',
  okpo: '',
  chief: '',
  chiefPosition: '',
  accountant: '',
};

const SETTINGS_FIELDS: Array<{ key: keyof WeighingReportSettings; label: string }> = [
  { key: 'organizationName', label: 'Организация' },
  { key: 'inn', label: 'ИНН' },
  { key: 'kpp', label: 'КПП' },
  { key: 'address', label: 'Адрес' },
  { key: 'okpo', label: 'ОКПО' },
  { key: 'chief', label: 'Руководитель' },
  { key: 'chiefPosition', label: 'Должность руководителя' },
  { key: 'accountant', label: 'Главный бухгалтер' },
];

type ReportPreviewState = ({ open: true } & DocumentPreviewRequest) | { open: false };

function localDate(value: Date): string {
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

function formatDateTime(value: string | null): string {
  return value ? new Date(value).toLocaleString('ru-RU') : '—';
}

function FavoriteButton({
  code,
  active,
  onToggle,
}: {
  code: string;
  active: boolean;
  onToggle: (code: string) => void;
}) {
  return (
    <Button
      isIconOnly
      aria-label={active ? 'Убрать из избранного' : 'В избранное'}
      size="sm"
      variant="ghost"
      onPress={() => onToggle(code)}
    >
      <span className={active ? 'text-warning' : 'text-muted'}>{active ? '★' : '☆'}</span>
    </Button>
  );
}

export default function Reports() {
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  const [catalog, setCatalog] = useState<WeighingReportDefinition[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);

  const [dateFrom, setDateFrom] = useState(localDate(monthStart));
  const [dateTo, setDateTo] = useState(localDate(today));
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');

  const [aggregateFrom, setAggregateFrom] = useState(localDate(monthStart));
  const [aggregateTo, setAggregateTo] = useState(localDate(today));
  const [aggregateDownloading, setAggregateDownloading] = useState<string | null>(null);
  const [journalDownloading, setJournalDownloading] = useState<string | null>(null);
  const [filterOptions, setFilterOptions] = useState<{
    cargo: DictionaryOption[];
    counterparty: DictionaryOption[];
    carrier: DictionaryOption[];
    storage: DictionaryOption[];
  }>({ cargo: [], counterparty: [], carrier: [], storage: [] });
  const [aggregateFilter, setAggregateFilter] = useState({
    cargo: [] as number[],
    counterparty: [] as number[],
    carrier: [] as number[],
    storage: [] as number[],
  });

  const [sessions, setSessions] = useState<WeighingSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [sessionSearch, setSessionSearch] = useState('');
  const [selectedSession, setSelectedSession] = useState<WeighingSession | null>(null);

  const [downloading, setDownloading] = useState(false);
  const [talonVariant, setTalonVariant] = useState('base');
  const [preview, setPreview] = useState<ReportPreviewState>({ open: false });

  const [dialog, setDialog] = useState<{ sessionId: number; kind: WeighingDocumentKind } | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState<WeighingReportSettings>(EMPTY_SETTINGS);
  const [settingsSaving, setSettingsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setCatalogLoading(true);
    setCatalogError(null);

    Promise.all([fetchReportCatalog(), fetchReportSettings(), fetchReportFavorites()])
      .then(([items, settings, favoriteCodes]) => {
        if (cancelled) {
          return;
        }
        setCatalog(items);
        setSettingsForm(settings);
        setFavorites(favoriteCodes);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        setCatalogError(error instanceof Error ? error.message : 'Не удалось загрузить каталог отчётов');
      })
      .finally(() => {
        if (!cancelled) {
          setCatalogLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const loadSessions = (term: string) => {
    setSessionsLoading(true);
    setSessionsError(null);

    fetchSessionsForReport({ search: term, pageSize: 10 })
      .then((response) => {
        setSessions(response.items);
      })
      .catch((error: unknown) => {
        setSessionsError(error instanceof Error ? error.message : 'Не удалось загрузить рейсы');
      })
      .finally(() => {
        setSessionsLoading(false);
      });
  };

  useEffect(() => {
    loadSessions('');
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchDictionaryOptions('cargo'),
      fetchDictionaryOptions('counterparty'),
      fetchDictionaryOptions('carrier'),
      fetchDictionaryOptions('storage'),
    ])
      .then(([cargo, counterparty, carrier, storage]) => {
        if (cancelled) {
          return;
        }
        setFilterOptions({ cargo, counterparty, carrier, storage });
      })
      .catch(() => {
        // Фильтры агрегатов необязательны: без справочников отчёты работают.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const catalogTerm = catalogSearch.trim().toLowerCase();
  const matchesCatalog = (report: WeighingReportDefinition) =>
    (groupFilter === 'all' || report.group === groupFilter) &&
    (!onlyFavorites || favorites.includes(report.code)) &&
    (!catalogTerm ||
      `${report.title} ${report.description}`.toLowerCase().includes(catalogTerm));

  const filteredCatalog = catalog.filter(matchesCatalog);
  const journalReport = filteredCatalog.find((report) => report.code === 'journal');
  const journalGroup = journalReport?.group ?? 'Журналы и реестры';
  const otherJournalReports = filteredCatalog.filter(
    (report) => report.group === journalGroup && report.code !== 'journal',
  );
  const aggregateReports = filteredCatalog.filter((report) => report.code.endsWith('-summary'));
  const documentReports = filteredCatalog.filter((report) => report.kind === 'document');
  const catalogGroups = Array.from(new Set(catalog.map((report) => report.group)));
  const journalParams = { dateFrom, dateTo, status, search };

  const toggleFavorite = async (code: string) => {
    const next = !favorites.includes(code);
    try {
      await setReportFavorite(code, next);
      setFavorites((previous) =>
        next ? [...previous, code] : previous.filter((item) => item !== code),
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось изменить избранное');
    }
  };
  const aggregateParams = {
    dateFrom: aggregateFrom,
    dateTo: aggregateTo,
    cargoIds: aggregateFilter.cargo.join(','),
    counterpartyIds: aggregateFilter.counterparty.join(','),
    carrierIds: aggregateFilter.carrier.join(','),
    storageIds: aggregateFilter.storage.join(','),
  };
  const hasAggregateFilter =
    aggregateFilter.cargo.length > 0 ||
    aggregateFilter.counterparty.length > 0 ||
    aggregateFilter.carrier.length > 0 ||
    aggregateFilter.storage.length > 0;

  const openJournalPreview = () => {
    setPreview({
      open: true,
      title: 'Журнал взвешиваний',
      url: buildReportUrl('journal', journalParams, 'html'),
      filename: `weighing-journal-${localDate(new Date())}.html`,
    });
  };

  const openJournalReport = (report: WeighingReportDefinition) => {
    setPreview({
      open: true,
      title: report.title,
      url: buildReportUrl(
        report.code,
        { dateFrom, dateTo, search: report.code === 'journal-by-transport' ? search : '' },
        'html',
      ),
      filename: `${report.code}-${localDate(new Date())}.html`,
    });
  };
  const openSessionReport = (code: string, title: string, extra: Record<string, string> = {}) => {
    if (!selectedSession) {
      return;
    }
    setPreview({
      open: true,
      title: `${title} · ${sessionLabel(selectedSession)}`,
      url: buildReportUrl(code, { sessionId: selectedSession.id, ...extra }),
      filename: [code, extra.variant, selectedSession.id].filter(Boolean).join('-') + '.html',
    });
  };

  const handleJournalXlsx = async () => {
    setDownloading(true);
    try {
      await downloadAuthedFile(
        buildReportUrl('journal', journalParams, 'xlsx'),
        `weighing-journal-${localDate(new Date())}.xlsx`,
      );
      toast.success('XLSX сформирован');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сформировать XLSX');
    } finally {
      setDownloading(false);
    }
  };

  const openAggregate = (report: WeighingReportDefinition) => {
    setPreview({
      open: true,
      title: `${report.title} · ${aggregateFrom || 'начало'} — ${aggregateTo || 'сегодня'}`,
      url: buildReportUrl(report.code, aggregateParams, 'html'),
      filename: `${report.code}-${localDate(new Date())}.html`,
    });
  };

  const handleAggregateXlsx = async (report: WeighingReportDefinition) => {
    setAggregateDownloading(report.code);
    try {
      await downloadAuthedFile(
        buildReportUrl(report.code, aggregateParams, 'xlsx'),
        `${report.code}-${localDate(new Date())}.xlsx`,
      );
      toast.success(`${report.title}: XLSX сформирован`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сформировать XLSX');
    } finally {
      setAggregateDownloading(null);
    }
  };

  const handleJournalReportXlsx = async (report: WeighingReportDefinition) => {
    setJournalDownloading(report.code);
    try {
      await downloadAuthedFile(
        buildReportUrl(
          report.code,
          {
            dateFrom,
            dateTo,
            search: report.code === 'journal-by-transport' ? search : '',
          },
          'xlsx',
        ),
        `${report.code}-${localDate(new Date())}.xlsx`,
      );
      toast.success(`${report.title}: XLSX сформирован`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сформировать XLSX');
    } finally {
      setJournalDownloading(null);
    }
  };

  const handleSaveSettings = async () => {
    setSettingsSaving(true);
    try {
      const saved = await saveReportSettings(settingsForm);
      setSettingsForm(saved);
      setSettingsOpen(false);
      toast.success('Реквизиты организации сохранены');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить реквизиты');
    } finally {
      setSettingsSaving(false);
    }
  };

  return (
    <WeightingPage
      description="Печатные формы формируются сервером весовой и открываются в браузере: журнал с XLSX, карточка ТС, ТТН и ТОРГ-12 — с печатью и сохранением реквизитов на рейсе."
      eyebrow="Документы"
      icon={<ChartColumn className="size-5" />}
      title="Отчёты и документы"
      actions={
        <>
          <Chip size="sm" variant="secondary">
            {catalog.length} отчётов
          </Chip>
          <Button size="sm" variant="secondary" onPress={() => setSettingsOpen(true)}>
            Реквизиты организации
          </Button>
        </>
      }
    >
      <section className="border-separator/60 bg-surface rounded-xl border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <TextField className="min-w-0 flex-1 sm:w-64 sm:flex-none">
            <Label className="sr-only">Поиск отчёта</Label>
            <Input
              fullWidth
              placeholder="Поиск отчёта"
              value={catalogSearch}
              onChange={(event) => setCatalogSearch(event.target.value)}
            />
          </TextField>
          <select
            aria-label="Группа отчётов"
            className="border-separator bg-background h-9 rounded-lg border px-2 text-sm"
            value={groupFilter}
            onChange={(event) => setGroupFilter(event.target.value)}
          >
            <option value="all">Все группы</option>
            {catalogGroups.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
          <label className="text-muted flex items-center gap-2 text-xs">
            <input
              checked={onlyFavorites}
              className="accent-accent size-4"
              type="checkbox"
              onChange={(event) => setOnlyFavorites(event.target.checked)}
            />
            Только избранные
          </label>
          <span className="text-muted ml-auto text-xs">
            {journalReport ? 'журналы · агрегаты · документы' : 'журналы · документы'}
          </span>
        </div>
      </section>

      {catalogError ? <p className="text-danger text-sm">{catalogError}</p> : null}

      {catalogLoading ? (
        <div className="flex justify-center py-16">
          <Spinner color="accent" size="lg" />
        </div>
      ) : (
        <>
          <section aria-labelledby="weighing-journal-reports" className="space-y-3">
            <h2 className="text-lg font-semibold" id="weighing-journal-reports">
              {journalReport?.group ?? 'Журналы и реестры'}
            </h2>

            <Card className="border-separator/60 bg-surface rounded-xl border">
              <Card.Header className="flex flex-row items-start justify-between gap-3">
                <div className="space-y-1">
                  <Card.Title className="flex items-center gap-2 text-base">
                    <ListCheck className="text-accent size-4" />
                    {journalReport?.title ?? 'Журнал взвешиваний'}
                    {journalReport ? (
                      <FavoriteButton
                        active={favorites.includes(journalReport.code)}
                        code={journalReport.code}
                        onToggle={(code) => void toggleFavorite(code)}
                      />
                    ) : null}
                  </Card.Title>
                  <Card.Description className="text-xs">
                    {journalReport?.description ??
                      'Рейсы за период с весами, грузом и контрагентом.'}
                  </Card.Description>
                </div>
                <Chip size="sm" variant="secondary">
                  HTML · XLSX
                </Chip>
              </Card.Header>

              <Card.Content className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[150px_150px_170px_1fr_auto] xl:items-end">
                <TextField className="w-full">
                  <Label>С даты</Label>
                  <Input
                    fullWidth
                    type="date"
                    value={dateFrom}
                    onChange={(event) => setDateFrom(event.target.value)}
                  />
                </TextField>

                <TextField className="w-full">
                  <Label>По дату</Label>
                  <Input
                    fullWidth
                    type="date"
                    value={dateTo}
                    onChange={(event) => setDateTo(event.target.value)}
                  />
                </TextField>

                <Select
                  aria-label="Статус"
                  className="w-full"
                  value={status}
                  onChange={(next: Key | null) => setStatus(next ? String(next) : 'all')}
                >
                  <Label>Статус</Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox>
                      {STATUS_OPTIONS.map((option) => (
                        <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                          {option.label}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>

                <TextField className="w-full sm:col-span-2 xl:col-span-1">
                  <Label>Поиск</Label>
                  <Input
                    fullWidth
                    placeholder="Номер ТС или пропуска"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </TextField>

                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onPress={openJournalPreview}>
                    <Printer className="size-4" />
                    Предпросмотр
                  </Button>
                  <Button
                    isDisabled={downloading}
                    variant="tertiary"
                    onPress={() => void handleJournalXlsx()}
                  >
                    {downloading ? (
                      <Spinner color="current" size="sm" />
                    ) : (
                      <ArrowDownToLine className="size-4" />
                    )}
                    XLSX
                  </Button>
                </div>
              </Card.Content>
            </Card>

            {otherJournalReports.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {otherJournalReports.map((report) => (
                  <Card
                    key={report.code}
                    className="border-separator/60 bg-surface flex flex-col rounded-xl border"
                  >
                    <Card.Header className="flex flex-col items-start gap-1">
                      <Card.Title className="flex items-center gap-2 text-base">
                        <ListCheck className="text-accent size-4" />
                        {report.title}
                        <FavoriteButton
                          active={favorites.includes(report.code)}
                          code={report.code}
                          onToggle={(code) => void toggleFavorite(code)}
                        />
                      </Card.Title>
                      <Card.Description className="text-xs">
                        {report.description}
                      </Card.Description>
                    </Card.Header>
                    <Card.Footer>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() => openJournalReport(report)}
                        >
                          <Printer className="size-4" />
                          Открыть
                        </Button>
                        {report.formats.includes('xlsx') ? (
                          <Button
                            isDisabled={journalDownloading === report.code}
                            size="sm"
                            variant="tertiary"
                            onPress={() => void handleJournalReportXlsx(report)}
                          >
                            {journalDownloading === report.code ? (
                              <Spinner color="current" size="sm" />
                            ) : (
                              <ArrowDownToLine className="size-4" />
                            )}
                            XLSX
                          </Button>
                        ) : null}
                      </div>
                    </Card.Footer>
                  </Card>
                ))}
              </div>
            ) : null}
          </section>

          <section aria-labelledby="weighing-aggregates" className="space-y-3">
            <h2 className="text-lg font-semibold" id="weighing-aggregates">
              Агрегаты
            </h2>

            <Card className="border-separator/60 bg-surface rounded-xl border">
              <Card.Header className="flex flex-row flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                  <Card.Title className="text-base">Сводные отчёты за период</Card.Title>
                  <Card.Description className="text-xs">
                    Учитываются только закрытые рейсы. Нетто суммируется по группировке, доступна
                    выгрузка XLSX.
                  </Card.Description>
                </div>
                <div className="flex gap-2">
                  <TextField className="w-[150px]">
                    <Label>С даты</Label>
                    <Input
                      fullWidth
                      type="date"
                      value={aggregateFrom}
                      onChange={(event) => setAggregateFrom(event.target.value)}
                    />
                  </TextField>
                  <TextField className="w-[150px]">
                    <Label>По дату</Label>
                    <Input
                      fullWidth
                      type="date"
                      value={aggregateTo}
                      onChange={(event) => setAggregateTo(event.target.value)}
                    />
                  </TextField>
                </div>
              </Card.Header>

              <Card.Content>
                <div className="mb-4 grid items-end gap-2 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                  <MultiSelect
                    label="Груз"
                    options={filterOptions.cargo}
                    values={aggregateFilter.cargo}
                    onChange={(next) => setAggregateFilter((previous) => ({ ...previous, cargo: next }))}
                  />
                  <MultiSelect
                    label="Контрагент"
                    options={filterOptions.counterparty}
                    values={aggregateFilter.counterparty}
                    onChange={(next) =>
                      setAggregateFilter((previous) => ({ ...previous, counterparty: next }))
                    }
                  />
                  <MultiSelect
                    label="Перевозчик"
                    options={filterOptions.carrier}
                    values={aggregateFilter.carrier}
                    onChange={(next) =>
                      setAggregateFilter((previous) => ({ ...previous, carrier: next }))
                    }
                  />
                  <MultiSelect
                    label="Склад"
                    options={filterOptions.storage}
                    values={aggregateFilter.storage}
                    onChange={(next) =>
                      setAggregateFilter((previous) => ({ ...previous, storage: next }))
                    }
                  />
                  <Button
                    isDisabled={!hasAggregateFilter}
                    size="sm"
                    variant="tertiary"
                    onPress={() =>
                      setAggregateFilter({ cargo: [], counterparty: [], carrier: [], storage: [] })
                    }
                  >
                    Сбросить фильтры
                  </Button>
                </div>

                {aggregateReports.length === 0 ? (
                  <p className="text-muted text-sm">Сервер не вернул агрегатных отчётов.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {aggregateReports.map((report) => (
                      <div
                        key={report.code}
                        className="flex flex-col gap-2 rounded-xl border border-separator p-3"
                      >
                        <p className="text-sm font-medium">
                          <span className="flex items-center justify-between gap-2">
                            {report.title}
                            <FavoriteButton
                              active={favorites.includes(report.code)}
                              code={report.code}
                              onToggle={(code) => void toggleFavorite(code)}
                            />
                          </span>
                        </p>
                        <p className="text-muted text-xs">{report.description}</p>
                        <div className="mt-auto flex flex-wrap gap-2 pt-1">
                          <Button size="sm" variant="secondary" onPress={() => openAggregate(report)}>
                            <Printer className="size-4" />
                            Открыть
                          </Button>
                          <Button
                            isDisabled={aggregateDownloading === report.code}
                            size="sm"
                            variant="tertiary"
                            onPress={() => void handleAggregateXlsx(report)}
                          >
                            {aggregateDownloading === report.code ? (
                              <Spinner color="current" size="sm" />
                            ) : (
                              <ArrowDownToLine className="size-4" />
                            )}
                            XLSX
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card.Content>
            </Card>
          </section>

          <section aria-labelledby="weighing-documents" className="space-y-3">
            <h2 className="text-lg font-semibold" id="weighing-documents">
              Документы по рейсу
            </h2>

            <Card className="border-separator/60 bg-surface rounded-xl border">
              <Card.Header className="flex flex-row flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <Card.Title className="text-base">Выбор рейса</Card.Title>
                  <Card.Description className="text-xs">
                    Найдите рейс по номеру ТС или пропуска, затем откройте бланк.
                  </Card.Description>
                </div>
                <div className="flex gap-2">
                  <TextField className="w-[260px]">
                    <Label>Поиск рейса</Label>
                    <Input
                      fullWidth
                      placeholder="Номер ТС или пропуска"
                      value={sessionSearch}
                      onChange={(event) => setSessionSearch(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          loadSessions(sessionSearch);
                        }
                      }}
                    />
                  </TextField>
                  <Button
                    isDisabled={sessionsLoading}
                    variant="secondary"
                    onPress={() => loadSessions(sessionSearch)}
                  >
                    <Magnifier className="size-4" />
                    Найти
                  </Button>
                </div>
              </Card.Header>

              <Card.Content className="space-y-3">
                {sessionsError ? <p className="text-danger text-sm">{sessionsError}</p> : null}

                {sessionsLoading ? (
                  <div className="flex justify-center py-8">
                    <Spinner color="accent" />
                  </div>
                ) : sessions.length === 0 ? (
                  <p className="text-muted py-4 text-sm">Рейсы не найдены.</p>
                ) : (
                  <Table variant="primary">
                    <Table.ScrollContainer>
                      <Table.Content aria-label="Рейсы для документов" className="min-w-[760px]">
                        <Table.Header
                          columns={[
                            { id: 'id', name: '№', className: 'w-[70px]' },
                            { id: 'transport', name: 'Транспорт', className: 'min-w-[140px]' },
                            { id: 'cargo', name: 'Груз', className: 'min-w-[160px]' },
                            { id: 'netto', name: 'Нетто, т', className: 'w-[110px]' },
                            { id: 'date', name: 'Дата', className: 'w-[170px]' },
                            { id: 'actions', name: '', className: 'w-[120px]' },
                          ]}
                        >
                          {(column) => (
                            <Table.Column isRowHeader={column.id === 'id'} className={column.className}>
                              {column.name}
                            </Table.Column>
                          )}
                        </Table.Header>
                        <Table.Body>
                          {sessions.map((session) => (
                            <Table.Row key={session.id} id={String(session.id)}>
                              <Table.Cell>
                                <span className="text-muted font-mono text-xs">{session.id}</span>
                              </Table.Cell>
                              <Table.Cell>
                                <span className="font-medium">{session.transportNumber}</span>
                              </Table.Cell>
                              <Table.Cell>{session.cargoName || '—'}</Table.Cell>
                              <Table.Cell>
                                <span className="font-mono tabular-nums">
                                  {session.netWeightKg === null
                                    ? '—'
                                    : (session.netWeightKg / 1000).toLocaleString('ru-RU', {
                                      minimumFractionDigits: 3,
                                      maximumFractionDigits: 3,
                                    })}
                                </span>
                              </Table.Cell>
                              <Table.Cell>
                                <span className="text-muted text-xs">
                                  {formatDateTime(session.firstMeasuredAt)}
                                </span>
                              </Table.Cell>
                              <Table.Cell>
                                <div className="flex justify-end">
                                  <Button
                                    size="sm"
                                    variant={
                                      selectedSession?.id === session.id ? undefined : 'secondary'
                                    }
                                    onPress={() => setSelectedSession(session)}
                                  >
                                    {selectedSession?.id === session.id ? 'Выбран' : 'Выбрать'}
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
              </Card.Content>

              {selectedSession ? (
                <Card.Footer className="flex flex-wrap items-center gap-2">
                  <span className="text-muted text-xs">Выбран рейс:</span>
                  <Chip color="accent" size="sm" variant="soft">
                    {sessionLabel(selectedSession)}
                  </Chip>
                  <span className="text-muted text-xs">
                    {selectedSession.cargoName || 'груз не указан'}
                  </span>
                </Card.Footer>
              ) : null}
            </Card>

            {documentReports.length === 0 ? (
              <p className="text-muted text-sm">Сервер не вернул документов.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {documentReports.map((report) => {
                  const Icon = report.code === 'ts-card' ? ChartColumn : FileText;
                  const disabled = !selectedSession;
                  const isDirect =
                    report.code === 'ts-card' ||
                    report.code === 'session-pack' ||
                    report.code === 'talon' ||
                    report.code === 'cargo-act' ||
                    report.code === 'uploading-certificate';

                  return (
                    <Card
                      key={report.code}
                      className="border-separator/60 bg-surface flex flex-col rounded-xl border"
                    >
                      <Card.Header className="flex flex-col items-start gap-1">
                        <Card.Title className="flex items-center gap-2 text-base">
                          <Icon className="text-accent size-4" />
                          {report.title}
                          <FavoriteButton
                            active={favorites.includes(report.code)}
                            code={report.code}
                            onToggle={(code) => void toggleFavorite(code)}
                          />
                        </Card.Title>
                        <Card.Description className="text-xs">
                          {report.description}
                        </Card.Description>
                      </Card.Header>
                      <Card.Footer className="flex flex-wrap items-center gap-2">
                        {report.code === 'talon' ? (
                          <>
                            <Select
                              aria-label="Вариант талона"
                              className="w-[190px]"
                              value={talonVariant}
                              onChange={(next: Key | null) =>
                                setTalonVariant(next ? String(next) : 'base')
                              }
                            >
                              <Select.Trigger>
                                <Select.Value />
                                <Select.Indicator />
                              </Select.Trigger>
                              <Select.Popover>
                                <ListBox>
                                  {TALON_VARIANTS.map((option) => (
                                    <ListBox.Item
                                      key={option.value}
                                      id={option.value}
                                      textValue={option.label}
                                    >
                                      {option.label}
                                      <ListBox.ItemIndicator />
                                    </ListBox.Item>
                                  ))}
                                </ListBox>
                              </Select.Popover>
                            </Select>
                            <Button
                              isDisabled={disabled}
                              size="sm"
                              onPress={() =>
                                openSessionReport('talon', report.title, { variant: talonVariant })
                              }
                            >
                              <Printer className="size-4" />
                              Открыть
                            </Button>
                          </>
                        ) : isDirect ? (
                          <Button
                            isDisabled={disabled}
                            size="sm"
                            onPress={() => openSessionReport(report.code, report.title)}
                          >
                            <Printer className="size-4" />
                            Открыть бланк
                          </Button>
                        ) : (
                          <>
                            <Button
                              isDisabled={disabled}
                              size="sm"
                              onPress={() => {
                                if (!selectedSession) {
                                  return;
                                }
                                setDialog({
                                  sessionId: selectedSession.id,
                                  kind: report.code as WeighingDocumentKind,
                                });
                              }}
                            >
                              <FileText className="size-4" />
                              Реквизиты и печать
                            </Button>
                            <Button
                              isDisabled={disabled}
                              size="sm"
                              variant="secondary"
                              onPress={() => openSessionReport(report.code, report.title)}
                            >
                              <Printer className="size-4" />
                              Печать
                            </Button>
                          </>
                        )}
                      </Card.Footer>
                    </Card>
                  );
                })}
              </div>
            )}

            <p className="text-muted text-xs">
              ТТН и ТОРГ-12 используют сохранённые реквизиты рейса; если документ ещё не заполняли,
              подставляются значения по умолчанию из карточки организации и рейса.
            </p>
          </section>
        </>
      )}

      <ReportPreview
        filename={preview.open ? preview.filename : ''}
        open={preview.open}
        title={preview.open ? preview.title : ''}
        url={preview.open ? preview.url : null}
        onClose={() => setPreview({ open: false })}
      />

      <DocumentDialog
        kind={dialog?.kind ?? null}
        sessionId={dialog?.sessionId ?? null}
        onClose={() => setDialog(null)}
        onPreview={(request) => setPreview({ open: true, ...request })}
      />

      <Modal
        isOpen={settingsOpen}
        onOpenChange={(next) => {
          if (!next) {
            setSettingsOpen(false);
          }
        }}
      >
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="sm:max-w-2xl">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>Реквизиты организации</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <p className="text-muted mb-3 text-xs">
                  Подставляются в шапку ТТН и ТОРГ-12. Хранятся в настройках печати весовой.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {SETTINGS_FIELDS.map((field) => (
                    <TextField key={field.key} className="w-full">
                      <Label>{field.label}</Label>
                      <Input
                        fullWidth
                        value={settingsForm[field.key]}
                        onChange={(event) =>
                          setSettingsForm((previous) => ({
                            ...previous,
                            [field.key]: event.target.value,
                          }))
                        }
                      />
                    </TextField>
                  ))}
                </div>
              </Modal.Body>
              <Modal.Footer>
                <Button isDisabled={settingsSaving} onPress={() => void handleSaveSettings()}>
                  {settingsSaving ? <Spinner color="current" size="sm" /> : null}
                  Сохранить
                </Button>
                <Button variant="tertiary" onPress={() => setSettingsOpen(false)}>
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
