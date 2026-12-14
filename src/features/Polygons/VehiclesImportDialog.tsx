'use client';

import { FileArrowUp, Xmark } from '@gravity-ui/icons';
import {
  Button,
  Checkbox,
  Chip,
  Label,
  SearchField,
  Spinner,
} from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { importPolygonVehicles } from '@/redux/polygons/polygonsThunk';
import type { PolygonItem } from '@/types/features/polygons';

import { formatPlateInput, hasLatinLetters } from './utils';

const PREVIEW_LIMIT = 30;
const MAX_IMPORT_PLATES = 500;

type ParsedFileState = {
  fileName: string;
  rawCount: number;
  plates: string[];
  latinPlates: string[];
  duplicatesInFile: number;
};

type VehiclesImportDialogProps = {
  isOpen: boolean;
  polygons: PolygonItem[];
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
};

export function VehiclesImportDialog({
  isOpen,
  polygons,
  onOpenChange,
  onImported,
}: VehiclesImportDialogProps) {
  const dispatch = useAppDispatch();
  const { vehicleSaveLoading } = useAppSelector((state) => state.polygons);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [parsed, setParsed] = useState<ParsedFileState | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [polygonIds, setPolygonIds] = useState<number[]>([]);
  const [polygonSearch, setPolygonSearch] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setParsed(null);
    setParseError(null);
    setPolygonIds([]);
    setPolygonSearch('');
  }, [isOpen]);

  const handleFileChange = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setParseError(null);
    setParsed(null);

    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      const data: unknown = JSON.parse(text);
      if (!Array.isArray(data) || !data.every((item) => typeof item === 'string')) {
        setParseError('Ожидается JSON-массив строк в формате cars.json, например: ["Т337ЕХ180", "В666УТ05"]');
        return;
      }

      const unique = new Set<string>();
      const latinPlates: string[] = [];
      let duplicatesInFile = 0;

      for (const raw of data) {
        const cleaned = formatPlateInput(raw);
        if (!cleaned) continue;
        if (hasLatinLetters(cleaned)) {
          if (!latinPlates.includes(cleaned)) latinPlates.push(cleaned);
        }
        if (unique.has(cleaned)) {
          duplicatesInFile += 1;
        } else {
          unique.add(cleaned);
        }
      }

      const plates = Array.from(unique);
      if (plates.length === 0) {
        setParseError('В файле не найдено ни одного номера');
        return;
      }
      if (plates.length > MAX_IMPORT_PLATES) {
        setParseError(`Слишком много номеров в одном файле (максимум ${MAX_IMPORT_PLATES})`);
        return;
      }

      setParsed({
        fileName: file.name,
        rawCount: data.length,
        plates,
        latinPlates,
        duplicatesInFile,
      });
    } catch {
      setParseError('Не удалось прочитать JSON — проверьте синтаксис файла');
    }
  }, []);

  const filteredPolygons = useMemo(() => {
    const q = polygonSearch.trim().toLowerCase();
    if (!q) return polygons;
    return polygons.filter((p) => p.name.toLowerCase().includes(q));
  }, [polygonSearch, polygons]);

  const selectedPolygonSet = useMemo(() => new Set(polygonIds), [polygonIds]);

  const togglePolygon = useCallback((id: number) => {
    setPolygonIds((prev) =>
      prev.includes(id) ? prev.filter((pid) => pid !== id) : [...prev, id],
    );
  }, []);

  const canSubmit = Boolean(
    parsed &&
      parsed.plates.length > 0 &&
      parsed.latinPlates.length === 0 &&
      !vehicleSaveLoading,
  );

  const handleImport = useCallback(async () => {
    if (!parsed || !canSubmit) return;
    try {
      const res = await dispatch(
        importPolygonVehicles({
          plates: parsed.plates,
          polygon_ids: polygonIds,
        }),
      );
      toast.success('Импорт завершён', {
        description: `Добавлено: ${res.created}, пропущено (уже в базе): ${res.skipped}`,
      });
      onOpenChange(false);
      onImported();
    } catch {
      // apiFetch уже показал тост с ошибкой
    }
  }, [canSubmit, dispatch, onImported, onOpenChange, parsed, polygonIds]);

  return (
    <Sheet
      isDismissable={false}
      isOpen={isOpen}
      placement="right"
      onOpenChange={onOpenChange}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className="h-full w-screen max-w-none lg:w-[46vw] lg:max-w-[620px]">
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="border-separator shrink-0 border-b px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  isDisabled={vehicleSaveLoading}
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                  Загрузка автомобилей из файла
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="border-border bg-default/20 flex flex-col gap-3 rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-foreground text-sm font-medium">
                      Файл справочника (формат cars.json)
                    </p>
                    <p className="text-muted mt-0.5 text-xs">
                      JSON-массив госномеров, например: <code>[&quot;В666УТ05&quot;, &quot;Т337ЕХ180&quot;]</code>
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    accept=".json,application/json"
                    className="hidden"
                    type="file"
                    onChange={(e) => void handleFileChange(e)}
                  />
                  <Button
                    isDisabled={vehicleSaveLoading}
                    size="sm"
                    variant="secondary"
                    onPress={() => fileInputRef.current?.click()}
                  >
                    <FileArrowUp className="size-4" />
                    {parsed ? 'Выбрать другой файл' : 'Выбрать файл'}
                  </Button>
                </div>

                {parseError ? (
                  <p className="text-danger text-sm" role="alert">
                    {parseError}
                  </p>
                ) : null}

                {parsed ? (
                  <div className="border-border bg-surface space-y-2.5 rounded-xl border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-foreground font-medium">{parsed.fileName}</span>
                      <span className="text-muted">
                        Уникальных номеров:{' '}
                        <strong className="text-foreground tabular-nums">
                          {parsed.plates.length}
                        </strong>
                        {parsed.duplicatesInFile > 0
                          ? ` (дублей в файле: ${parsed.duplicatesInFile})`
                          : ''}
                      </span>
                    </div>

                    {parsed.latinPlates.length > 0 ? (
                      <div
                        className="border-danger/40 bg-danger/10 text-danger rounded-lg border p-2.5 text-xs"
                        role="alert"
                      >
                        <p className="font-medium">
                          В файле есть номера с латинскими буквами ({parsed.latinPlates.length}) — замените их на кириллицу:
                        </p>
                        <p className="mt-1 font-mono break-all">
                          {parsed.latinPlates.slice(0, 15).join(', ')}
                          {parsed.latinPlates.length > 15
                            ? ` … и ещё ${parsed.latinPlates.length - 15}`
                            : ''}
                        </p>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap gap-1.5">
                      {parsed.plates.slice(0, PREVIEW_LIMIT).map((plate) => (
                        <Chip key={plate} color="default" size="sm" variant="soft">
                          <Chip.Label className="font-mono">{plate}</Chip.Label>
                        </Chip>
                      ))}
                      {parsed.plates.length > PREVIEW_LIMIT ? (
                        <span className="text-muted self-center text-xs">
                          … и ещё {parsed.plates.length - PREVIEW_LIMIT}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="border-border bg-default/20 flex flex-col gap-2.5 rounded-xl border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Привязать новые ТС к полигонам ({polygonIds.length})</Label>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onPress={() =>
                        setPolygonIds(polygons.filter((p) => p.is_active).map((p) => p.id))
                      }
                    >
                      Выбрать активные
                    </Button>
                    {polygonIds.length > 0 ? (
                      <Button size="sm" variant="ghost" onPress={() => setPolygonIds([])}>
                        Очистить
                      </Button>
                    ) : null}
                  </div>
                </div>

                <p className="text-muted text-xs">
                  Необязательно. Уже существующие в базе номера не перезаписываются и пропускаются.
                </p>

                <SearchField
                  aria-label="Поиск полигона"
                  className="w-full"
                  value={polygonSearch}
                  variant="primary"
                  onChange={setPolygonSearch}
                >
                  <SearchField.Group className="w-full">
                    <SearchField.SearchIcon />
                    <SearchField.Input className="w-full" placeholder="Фильтр по названию полигона" />
                    <SearchField.ClearButton />
                  </SearchField.Group>
                </SearchField>

                <div className="app-scrollbar max-h-52 space-y-1.5 overflow-y-auto pe-1">
                  {filteredPolygons.map((p) => (
                    <Checkbox
                      key={p.id}
                      className="w-full cursor-pointer"
                      isSelected={selectedPolygonSet.has(p.id)}
                      onChange={() => togglePolygon(p.id)}
                    >
                      <Checkbox.Content className="flex items-center gap-2">
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                        <span className="text-foreground text-sm">
                          {p.name}
                          {!p.is_active ? (
                            <span className="text-muted ms-1.5 text-xs">(неактивен)</span>
                          ) : null}
                        </span>
                      </Checkbox.Content>
                    </Checkbox>
                  ))}
                  {filteredPolygons.length === 0 ? (
                    <p className="text-muted py-2 text-center text-xs">Полигоны не найдены</p>
                  ) : null}
                </div>
              </div>
            </Sheet.Body>

            <Sheet.Footer className="border-separator flex shrink-0 flex-col gap-3 border-t px-4 py-4 sm:px-6">
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={vehicleSaveLoading}
                  type="button"
                  variant="tertiary"
                  onPress={() => onOpenChange(false)}
                >
                  Отмена
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={!canSubmit}
                  type="button"
                  variant="primary"
                  onPress={() => void handleImport()}
                >
                  {vehicleSaveLoading ? <Spinner color="current" size="sm" /> : null}
                  {parsed ? `Загрузить (${parsed.plates.length})` : 'Загрузить'}
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
