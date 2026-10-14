'use client';

import { CircleCheck, Clock, Envelope, Handset, MapPin, Plus } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Avatar,
  Button,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';
import { Segment, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { ButtonCopy } from '@/components/ButtonCopy';
import { DialogCreateTask } from '@/components/DialogCreateTask';
import { toast } from '@/components/Toast';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetCitizenAppealDetail } from '@/redux/citizenAppeals/citizenAppealsSlice';
import {
  fetchCitizenAppealDetail,
  updateCitizenAppeal,
} from '@/redux/citizenAppeals/citizenAppealsThunk';

import { CitizenAppealFiles } from './components/CitizenAppealFiles';
import { CITIZEN_APPEAL_STATUS_CHOICES } from './constants';
import {
  buildCitizenAppealCopyText,
  getCitizenAppealCityLabel,
  getCitizenAppealInitials,
  getCitizenAppealTypeLabel,
} from './utils';

type CitizenAppealDetailPanelProps = {
  appealId: number;
  detailPanelToggle?: ReactNode;
};

export function CitizenAppealDetailPanel({
  appealId,
  detailPanelToggle,
}: CitizenAppealDetailPanelProps) {
  const dispatch = useAppDispatch();
  const { detail, detailLoading, detailError, updateLoading } = useAppSelector(
    (state) => state.citizenAppeals,
  );

  const [adminComment, setAdminComment] = useState('');
  const initializedDetailId = useRef<number | null>(null);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);

  useEffect(() => {
    initializedDetailId.current = null;
    void dispatch(fetchCitizenAppealDetail(appealId));
  }, [appealId, dispatch]);

  // Reset only on unmount — resetting on every appealId change wiped loading mid-switch.
  useEffect(() => {
    return () => {
      dispatch(resetCitizenAppealDetail());
    };
  }, [dispatch]);

  useEffect(() => {
    if (detail?.id === appealId && initializedDetailId.current !== appealId) {
      initializedDetailId.current = appealId;
      setAdminComment(detail.adminComment ?? '');
    }
  }, [appealId, detail]);

  const handleStatusChange = useCallback(
    async (status: string) => {
      if (detail?.id === appealId && detail.status === status) return;
      try {
        await dispatch(updateCitizenAppeal(appealId, { status }));
        toast.success('Статус обновлён');
      } catch {
        // apiFetch toast
      }
    },
    [appealId, detail, dispatch],
  );

  const handleSaveComment = useCallback(async () => {
    try {
      await dispatch(
        updateCitizenAppeal(appealId, {
          adminComment: adminComment.trim(),
        }),
      );
      toast.success('Комментарий сохранён');
    } catch {
      // apiFetch toast
    }
  }, [adminComment, appealId, dispatch]);

  const detailMatches = detail?.id === appealId;

  if (!detailMatches && (detailLoading || !detailError)) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Spinner className="spinner-balanced" color="accent" size="lg" />
      </div>
    );
  }

  if (!detailMatches && detailError) {
    return (
      <div className="flex flex-col items-start gap-3 px-4 py-6">
        {detailPanelToggle}
        <p className="text-danger text-sm" role="alert">
          {detailError}
        </p>
      </div>
    );
  }

  if (!detail) {
    return null;
  }

  return (
    <div className="documents-flow-detail-tabs documents-flow-detail-tabs--flush flex min-h-0 w-full flex-1 flex-col">
      <div
        id="tour-citizen-appeals-detail-tabs"
        className="app-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-4 pb-4"
      >
        <div className="flex shrink-0 items-start gap-2">
          {detailPanelToggle ? (
            <div className="flex shrink-0 pt-0.5">{detailPanelToggle}</div>
          ) : null}
          <div className="ms-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
            <ButtonCopy
              className="shrink-0"
              textToCopy={buildCitizenAppealCopyText(detail)}
              successMessage="Содержимое обращения скопировано"
            >
              Скопировать все
            </ButtonCopy>
            <Button size="sm" variant="primary" onPress={() => setCreateTaskOpen(true)}>
              <Plus className="size-4" />
              Создать задачу
            </Button>
          </div>
          <DialogCreateTask
            isOpen={createTaskOpen}
            onOpenChange={setCreateTaskOpen}
            defaultTitle={`Обращение ${detail.publicId} · ${detail.fio}`}
            defaultDescription={buildCitizenAppealCopyText(detail)}
            sourceFiles={detail.files}
            sourceFilesLabel={`Добавить файлы из обращения (${detail.files.length} шт.)`}
            sourceFilesPreview={<CitizenAppealFiles files={detail.files} />}
          />
        </div>
        <div className="border-border bg-default/60 shrink-0 rounded-xl border p-3">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex min-w-0 items-center gap-1">
                <h1 className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg">
                  Обращение {detail.publicId}
                </h1>
                <ButtonCopy
                  className="text-muted shrink-0 ml-1"
                  label="Скопировать номер обращения"
                  successMessage="Номер обращения скопирован"
                  textToCopy={`Обращение ${detail.publicId}`}
                />
              </div>
              <p className="text-muted text-xs leading-snug break-words sm:text-sm">
                <span title="Тип обращения">{getCitizenAppealTypeLabel(detail)}</span>
                {' · '}
                <span title="Город">{getCitizenAppealCityLabel(detail.city)}</span>
                {' · '}
                <span title="Дата подачи обращения">{formatDateTimeHumanized(detail.createdAt)}</span>
              </p>
            </div>
            <div id="tour-citizen-appeals-detail-status" className="flex flex-col gap-2">
              <p
                className="text-sm font-medium"
                title={`Обновлено в ${formatDateTimeHumanized(detail.updatedAt)}`}
              >
                Изменить статус
              </p>
              <Segment
                aria-label="Изменить статус обращения"
                isDisabled={updateLoading}
                selectedKey={detail.status === 'new' ? null : detail.status}
                onSelectionChange={(key: Key) => {
                  void handleStatusChange(String(key));
                }}
              >
                {CITIZEN_APPEAL_STATUS_CHOICES.filter((choice) => choice.value !== 'new').map(
                  (choice) => {
                    const Icon = choice.value === 'done' ? CircleCheck : Clock;
                    return (
                      <Segment.Item
                        key={choice.value}
                        className={
                          choice.value === 'done'
                            ? 'data-[selected=true]:text-white [&[data-selected=true]_[data-slot=segment-indicator]]:bg-success'
                            : 'data-[selected=true]:text-white [&[data-selected=true]_[data-slot=segment-indicator]]:bg-warning'
                        }
                        id={choice.value}
                      >
                        <Icon className="size-4" />
                        {choice.label}
                      </Segment.Item>
                    );
                  },
                )}
              </Segment>
            </div>
          </div>
        </div>

        <Widget className="w-full shrink-0 !overflow-visible">
          <Widget.Header className="flex h-auto flex-row items-center justify-between">
            <Widget.Title>Текст обращения</Widget.Title>
            <ButtonCopy
              className="text-muted shrink-0"
              label="Скопировать текст обращения"
              successMessage="Текст обращения скопирован"
              textToCopy={detail.message ?? ''}
            />
          </Widget.Header>
          <Widget.Content className="!overflow-visible">
            <span className="whitespace-pre-wrap break-words">
              {detail.message ?? 'Текст обращения отсутствует.'}
            </span>
          </Widget.Content>
        </Widget>

        <Widget className="w-full shrink-0">
          <Widget.Header className="flex h-auto flex-row items-center justify-between">
            <Widget.Title>Заявитель</Widget.Title>
            <ButtonCopy
              className="text-muted shrink-0"
              label="Скопировать данные заявителя"
              successMessage="Данные заявителя скопированы"
              textToCopy={[
                detail.fio,
                detail.phone,
                detail.email,
                `${getCitizenAppealCityLabel(detail.city)}, ${detail.address}`,
              ]
                .filter(Boolean)
                .join('\n')}
            />
          </Widget.Header>
          <Widget.Content className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar size="lg">
                <Avatar.Fallback>
                  {getCitizenAppealInitials(detail.fio)}
                </Avatar.Fallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-medium">{detail.fio}</p>
                <p className="text-muted text-xs">Заявитель</p>
              </div>
            </div>

            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2.5">
                <Handset className="text-muted size-4 shrink-0" />
                {detail.phone ? (
                  <a
                    className="hover:text-accent hover:underline"
                    href={`tel:${detail.phone}`}
                  >
                    {detail.phone}
                  </a>
                ) : (
                  <span className="text-muted">Не указан</span>
                )}
              </li>
              <li className="flex items-center gap-2.5">
                <Envelope className="text-muted size-4 shrink-0" />
                {detail.email ? (
                  <a
                    className="truncate hover:text-accent hover:underline"
                    href={`mailto:${detail.email}`}
                  >
                    {detail.email}
                  </a>
                ) : (
                  <span className="text-muted">Не указан</span>
                )}
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="text-muted mt-0.5 size-4 shrink-0" />
                <span>
                  {getCitizenAppealCityLabel(detail.city)}, {detail.address}
                </span>
              </li>
            </ul>
          </Widget.Content>
        </Widget>

        <Widget className="w-full shrink-0">
          <Widget.Header>
            <Widget.Title>Файлы</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <CitizenAppealFiles files={detail.files} />
          </Widget.Content>
        </Widget>

        <Widget className="w-full shrink-0">
          <Widget.Header>
            <Widget.Title>Комментарий администратора</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-3">
            <TextField aria-label="Комментарий администратора">
              <TextArea
                rows={6}
                value={adminComment}
                onChange={(event) => setAdminComment(event.target.value)}
                placeholder="Комментарий администратора"
              />
            </TextField>
            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                isPending={updateLoading}
                onPress={() => void handleSaveComment()}
              >
                Сохранить комментарий
              </Button>
            </div>
          </Widget.Content>
        </Widget>
      </div>
    </div>
  );
}
