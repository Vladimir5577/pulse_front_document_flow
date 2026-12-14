'use client';

import { DragDropProvider, PointerSensor, type DragEndEvent } from '@dnd-kit/react';
import { Feedback, PointerActivationConstraints } from '@dnd-kit/dom';
import { isSortable, useSortable } from '@dnd-kit/react/sortable';
import {
  ArrowRotateRight,
  GeoPolygons,
  Grip,
  MapPin,
  Pencil,
  Plus,
} from '@gravity-ui/icons';
import { Button, Chip, SearchField, Skeleton } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';

import { ButtonCopy } from '@/components/ButtonCopy';
import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPolygons, reorderPolygons } from '@/redux/polygons/polygonsThunk';
import type { PolygonItem } from '@/types/features/polygons';

import { PolygonFormDialog } from './PolygonFormDialog';
import {
  buildWeighGateCarsUrl,
  buildWeighGatePostUrl,
  formatDateTimeRu,
} from './utils';

const subscribeOrigin = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => '';

type SortablePolygonRowProps = {
  polygon: PolygonItem;
  index: number;
  isLast: boolean;
  isAdmin: boolean;
  canDrag: boolean;
  origin: string;
  weighGatePassword: string;
  showFullUrls: boolean;
  onEdit: (polygon: PolygonItem) => void;
};

function SortablePolygonRow({
  polygon: p,
  index,
  isLast,
  isAdmin,
  canDrag,
  origin,
  weighGatePassword,
  showFullUrls,
  onEdit,
}: SortablePolygonRowProps) {
  const { ref, handleRef, isDragging } = useSortable({
    id: p.id,
    index,
    type: 'polygon',
    accept: 'polygon',
    group: 'polygons-table',
    disabled: !canDrag,
    transition: { duration: 150 },
  });

  const carsUrl = buildWeighGateCarsUrl(origin, weighGatePassword, p.id);
  const postUrl = buildWeighGatePostUrl(origin, weighGatePassword, p.id);
  const hasCoords = p.gps_lat !== null && p.gps_lng !== null;

  return (
    <tr
      ref={ref}
      className={cn(
        'transition-colors hover:bg-default/25',
        !isLast && 'border-separator border-b',
        isDragging && 'bg-accent/10 opacity-60',
      )}
    >
      {isAdmin ? (
        <td className="w-[44px] px-2 py-3 text-center align-middle">
          <button
            ref={handleRef}
            aria-label={`Переместить «${p.name}»`}
            className={cn(
              'text-muted inline-flex size-7 touch-none items-center justify-center rounded-md transition-colors',
              canDrag
                ? 'hover:bg-default/50 hover:text-foreground cursor-grab active:cursor-grabbing'
                : 'cursor-not-allowed opacity-35',
            )}
            disabled={!canDrag}
            title={
              canDrag
                ? 'Перетащите для изменения порядка'
                : 'Очистите поиск, чтобы менять порядок'
            }
            type="button"
          >
            <Grip className="size-4" />
          </button>
        </td>
      ) : null}

      <td className="min-w-[220px] px-3 py-3 align-middle">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-foreground text-sm font-medium">{p.name}</span>
          <span className="text-muted font-mono text-xs">#{p.id}</span>
          <Chip color={p.is_active ? 'success' : 'default'} size="sm" variant="soft">
            <Chip.Label>{p.is_active ? 'Активен' : 'Неактивен'}</Chip.Label>
          </Chip>
        </div>
      </td>

      <td className="w-[225px] px-3 py-3 align-middle">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip
              color={
                p.weigh_gate_camera_connected
                  ? 'success'
                  : p.weigh_gate_online
                    ? 'danger'
                    : 'default'
              }
              size="sm"
              variant="soft"
            >
              <Chip.Label>
                {p.weigh_gate_camera_connected ? 'Камера: да' : 'Камера: нет'}
              </Chip.Label>
            </Chip>
            <Chip
              color={
                p.weigh_gate_scale_connected
                  ? 'success'
                  : p.weigh_gate_online
                    ? 'danger'
                    : 'default'
              }
              size="sm"
              variant="soft"
            >
              <Chip.Label>
                {p.weigh_gate_scale_connected ? 'Весы: да' : 'Весы: нет'}
              </Chip.Label>
            </Chip>
          </div>
          <span className="text-muted whitespace-nowrap font-mono text-[11px] tabular-nums">
            {p.weigh_gate_online
              ? `онлайн · ${formatDateTimeRu(p.weigh_gate_last_seen_at)}`
              : p.weigh_gate_last_seen_at
                ? `нет связи · ${formatDateTimeRu(p.weigh_gate_last_seen_at)}`
                : 'не подключалась'}
          </span>
        </div>
      </td>

      <td className="min-w-[165px] px-3 py-3 align-middle">
        {hasCoords ? (
          <a
            className="text-accent inline-flex items-center gap-1 font-mono text-xs hover:underline"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.gps_lat},${p.gps_lng}`)}`}
            rel="noopener noreferrer"
            target="_blank"
            title="Открыть на Google Картах"
          >
            <MapPin className="size-3.5 shrink-0" />
            <span className="tabular-nums">
              {p.gps_lat}, {p.gps_lng}
            </span>
          </a>
        ) : (
          <span className="text-muted text-xs">—</span>
        )}
      </td>

      <td className="min-w-[160px] px-3 py-3 align-middle">
        <div className="flex flex-col gap-0.5 text-xs">
          <span className="text-foreground">{p.contact_name || '—'}</span>
          {p.contact_phone ? (
            <span className="text-muted">{p.contact_phone}</span>
          ) : null}
        </div>
      </td>

      <td className="w-[155px] px-3 py-3 align-middle">
        <div className="flex items-center gap-2 font-mono text-sm tabular-nums">
          <Chip
            color={p.today_weighings_count > 0 ? 'success' : 'default'}
            size="sm"
            variant="soft"
          >
            <Chip.Label>{p.today_weighings_count}</Chip.Label>
          </Chip>
          <span className="text-muted text-xs">
            / {p.total_weighings_count.toLocaleString('ru-RU')}
          </span>
        </div>
      </td>

      <td className="w-[160px] px-3 py-3 align-middle">
        <span className="text-muted whitespace-nowrap font-mono text-xs tabular-nums">
          {formatDateTimeRu(p.last_weighed_at)}
        </span>
      </td>

      {isAdmin ? (
        <td className="min-w-[250px] px-3 py-3 align-middle">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <ButtonCopy
                isDisabled={!weighGatePassword}
                size="sm"
                successMessage={`URL номеров для «${p.name}» скопирован`}
                textToCopy={carsUrl}
                variant="secondary"
              >
                Справочник (GET)
              </ButtonCopy>
              <ButtonCopy
                isDisabled={!weighGatePassword}
                size="sm"
                successMessage={`URL отправки для «${p.name}» скопирован`}
                textToCopy={postUrl}
                variant="secondary"
              >
                Отправка (POST)
              </ButtonCopy>
            </div>
            {showFullUrls ? (
              <div className="text-muted space-y-1 font-mono text-[11px] break-all">
                <div>GET: {carsUrl}</div>
                <div>POST: {postUrl}</div>
              </div>
            ) : null}
          </div>
        </td>
      ) : null}

      {isAdmin ? (
        <td className="w-[56px] px-2 py-3 text-right align-middle">
          <ButtonIcon
            label="Редактировать полигон"
            size="sm"
            variant="ghost"
            onPress={() => onEdit(p)}
          >
            <Pencil className="size-4" />
          </ButtonIcon>
        </td>
      ) : null}
    </tr>
  );
}

export function PolygonsTab() {
  const dispatch = useAppDispatch();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const isAdmin = userRoles.includes('ROLE_ADMIN');
  const { polygons, weighGatePassword, polygonsLoading, polygonsError } = useAppSelector(
    (state) => state.polygons,
  );
  const [search, setSearch] = useState('');
  const [showFullUrls, setShowFullUrls] = useState(false);
  const [editingPolygon, setEditingPolygon] = useState<PolygonItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const origin = useSyncExternalStore(subscribeOrigin, getClientOrigin, getServerOrigin);

  const isSearchEmpty = search.trim() === '';
  const canDrag = isAdmin && isSearchEmpty && polygons.length > 1;

  const filteredPolygons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return polygons;
    return polygons.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.contact_name ?? '').toLowerCase().includes(q) ||
        (p.contact_phone ?? '').toLowerCase().includes(q),
    );
  }, [polygons, search]);

  const commonCarsUrl = useMemo(
    () => buildWeighGateCarsUrl(origin, weighGatePassword),
    [origin, weighGatePassword],
  );

  const handleCreate = useCallback(() => {
    setEditingPolygon(null);
    setFormOpen(true);
  }, []);

  const handleEdit = useCallback((polygon: PolygonItem) => {
    setEditingPolygon(polygon);
    setFormOpen(true);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (event.canceled || !canDrag) return;
      const { source } = event.operation;
      if (!source || !isSortable(source)) return;

      const polygonId = Number(source.id);
      const newIndex = source.index;
      const oldIndex = polygons.findIndex((p) => p.id === polygonId);

      if (
        Number.isNaN(polygonId) ||
        oldIndex === -1 ||
        newIndex < 0 ||
        newIndex >= polygons.length ||
        oldIndex === newIndex
      ) {
        return;
      }

      const next = [...polygons];
      const [moved] = next.splice(oldIndex, 1);
      if (!moved) return;
      next.splice(newIndex, 0, moved);

      void dispatch(reorderPolygons(next))
        .then(() => {
          toast.success('Порядок полигонов сохранён');
        })
        .catch(() => {
          // apiFetch уже показал тост, а thunk вернул актуальный порядок с сервера
        });
    },
    [canDrag, dispatch, polygons],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {isAdmin && !polygonsLoading && !weighGatePassword ? (
        <div
          className="border-warning/40 bg-warning/10 text-warning rounded-xl border px-3.5 py-2.5 text-sm"
          role="alert"
        >
          В <code>.env</code> бэкенда не задан <code>WEIGH_GATE_API_KEY</code> — программа{' '}
          <code>weigh-gate</code> не сможет авторизоваться до настройки пароля.
        </div>
      ) : null}

      {isAdmin ? (
        <div className="border-border bg-default/30 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
          <div className="min-w-0 flex-1">
            <p className="text-foreground text-sm font-medium">
              Общий справочник активных номеров (без фильтра по полигону)
            </p>
            <p className="text-muted mt-0.5 truncate font-mono text-xs" title={commonCarsUrl}>
              {commonCarsUrl}
            </p>
          </div>
          <ButtonCopy
            isDisabled={!weighGatePassword}
            size="sm"
            successMessage="Общий URL справочника скопирован"
            textToCopy={commonCarsUrl}
            variant="secondary"
          >
            Копировать общий URL
          </ButtonCopy>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-80">
          <SearchField
            aria-label="Поиск полигона"
            className="w-full"
            value={search}
            variant="primary"
            onChange={setSearch}
          >
            <SearchField.Group className="w-full">
              <SearchField.SearchIcon />
              <SearchField.Input className="w-full" placeholder="Поиск по названию или контакту" />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          {isAdmin ? (
            <Button
              size="sm"
              variant="secondary"
              onPress={() => setShowFullUrls((prev) => !prev)}
            >
              {showFullUrls ? 'Скрыть полные URL' : 'Показать полные URL'}
            </Button>
          ) : null}
          <ButtonIcon
            isPending={polygonsLoading}
            label="Обновить список полигонов"
            size="md"
            variant="secondary"
            onPress={() => void dispatch(fetchPolygons())}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
          {isAdmin ? (
            <Button size="sm" variant="primary" onPress={handleCreate}>
              <Plus className="size-4" />
              Добавить полигон
            </Button>
          ) : null}
        </div>
      </div>

      {isAdmin && polygons.length > 1 ? (
        <p className="text-muted text-xs">
          {isSearchEmpty
            ? 'Перетаскивайте строки за значок слева, чтобы изменить порядок полигонов. Сохранение происходит автоматически.'
            : 'Очистите поиск, чтобы менять порядок полигонов перетаскиванием.'}
        </p>
      ) : null}

      {polygonsError ? (
        <p className="text-danger text-sm" role="alert">
          {polygonsError}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {polygonsLoading && polygons.length === 0 ? (
          <div className="space-y-2 px-2 py-3" aria-hidden>
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-4 py-2">
                <Skeleton className="h-4 flex-1 rounded" />
                <Skeleton className="h-4 w-36 rounded" />
                <Skeleton className="h-4 w-24 rounded" />
                <Skeleton className="h-8 w-44 rounded" />
              </div>
            ))}
          </div>
        ) : filteredPolygons.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <GeoPolygons className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Полигоны не найдены</EmptyState.Title>
              <EmptyState.Description>
                {search ? 'Измените поисковый запрос.' : 'В базе данных пока нет полигонов.'}
              </EmptyState.Description>
            </EmptyState.Header>
            {isAdmin && !search ? (
              <EmptyState.Content>
                <Button size="sm" variant="primary" onPress={handleCreate}>
                  <Plus className="size-4" />
                  Добавить полигон
                </Button>
              </EmptyState.Content>
            ) : null}
          </EmptyState>
        ) : (
          <div className="border-border bg-surface overflow-x-auto rounded-xl border">
            <DragDropProvider
              plugins={(defaults) =>
                defaults.map((plugin) =>
                  plugin === Feedback
                    ? Feedback.configure({
                      dropAnimation: { duration: 60 },
                      keyboardTransition: { duration: 60 },
                    })
                    : plugin,
                )
              }
              sensors={(defaults) =>
                defaults.map((sensor) =>
                  sensor === PointerSensor
                    ? PointerSensor.configure({
                      activationConstraints: (event) =>
                        event.pointerType === 'touch'
                          ? [new PointerActivationConstraints.Delay({ value: 200, tolerance: 5 })]
                          : [new PointerActivationConstraints.Distance({ value: 3 })],
                    })
                    : sensor,
                )
              }
              onDragEnd={handleDragEnd}
            >
              <table
                aria-label="Полигоны и настройки весовых"
                className={cn(
                  'w-full border-collapse text-left',
                  isAdmin ? 'min-w-[1220px]' : 'min-w-[920px]',
                )}
              >
                <thead>
                  <tr className="bg-surface-secondary border-separator text-muted border-b text-xs font-medium">
                    {isAdmin ? (
                      <th className="bg-surface-secondary sticky top-0 z-10 w-[44px] px-2 py-2.5" />
                    ) : null}
                    <th className="bg-surface-secondary sticky top-0 z-10 min-w-[220px] px-3 py-2.5">
                      Полигон
                    </th>
                    <th className="bg-surface-secondary sticky top-0 z-10 w-[225px] px-3 py-2.5">
                      Весовая (камера / весы)
                    </th>
                    <th className="bg-surface-secondary sticky top-0 z-10 min-w-[165px] px-3 py-2.5">
                      GPS
                    </th>
                    <th className="bg-surface-secondary sticky top-0 z-10 min-w-[160px] px-3 py-2.5">
                      Контакты
                    </th>
                    <th className="bg-surface-secondary sticky top-0 z-10 w-[155px] px-3 py-2.5">
                      Заездов сегодня / всего
                    </th>
                    <th className="bg-surface-secondary sticky top-0 z-10 w-[160px] px-3 py-2.5">
                      Последнее взвешивание
                    </th>
                    {isAdmin ? (
                      <th className="bg-surface-secondary sticky top-0 z-10 min-w-[250px] px-3 py-2.5">
                        URL для weigh-gate
                      </th>
                    ) : null}
                    {isAdmin ? (
                      <th className="bg-surface-secondary sticky top-0 z-10 w-[56px] px-2 py-2.5" />
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {filteredPolygons.map((p, idx) => (
                    <SortablePolygonRow
                      key={p.id}
                      canDrag={canDrag}
                      index={idx}
                      isAdmin={isAdmin}
                      isLast={idx === filteredPolygons.length - 1}
                      origin={origin}
                      polygon={p}
                      showFullUrls={showFullUrls}
                      weighGatePassword={weighGatePassword}
                      onEdit={handleEdit}
                    />
                  ))}
                </tbody>
              </table>
            </DragDropProvider>
          </div>
        )}
      </div>

      {isAdmin ? (
        <PolygonFormDialog
          isOpen={formOpen}
          polygon={editingPolygon}
          onOpenChange={setFormOpen}
          onSaved={() => void dispatch(fetchPolygons())}
        />
      ) : null}
    </div>
  );
}
