"use client";

import { Copy, Envelope, Handset, MapPin } from "@gravity-ui/icons";
import type { Key } from "@heroui/react";
import {
  Avatar,
  Button,
  Label,
  Spinner,
  Tabs,
  TextArea,
  TextField,
} from "@heroui/react";
import { Segment, Widget } from "@heroui-pro/react";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { toast } from "@/components/Toast";
import { cn, formatDateTimeHumanized } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { resetCitizenAppealDetail } from "@/redux/citizenAppeals/citizenAppealsSlice";
import {
  fetchCitizenAppealDetail,
  updateCitizenAppeal,
} from "@/redux/citizenAppeals/citizenAppealsThunk";

import { CitizenAppealFiles } from "./CitizenAppealFiles";
import { CitizenAppealStatusChip } from "./CitizenAppealStatusChip";
import { CITIZEN_APPEAL_STATUS_CHOICES } from "./constants";
import {
  buildCitizenAppealCopyText,
  getCitizenAppealCityLabel,
  getCitizenAppealInitials,
  getCitizenAppealStatusColor,
} from "./utils";

type CitizenAppealDetailPanelProps = {
  appealId: number;
  /** Skip desktop offset reserved for the list-panel toggle. */
  flushTop?: boolean;
};

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-y-0.5 border-b border-default/20 py-2 text-sm last:border-b-0 sm:grid-cols-[minmax(100px,140px)_1fr] sm:gap-x-3">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground break-words">{value}</span>
    </div>
  );
}

const STATUS_SEGMENT_CLASS: Record<"accent" | "warning" | "success", string> = {
  accent:
    "bg-accent-soft text-accent-soft-foreground data-[selected=true]:text-accent-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-accent",
  warning:
    "bg-warning-soft text-warning-soft-foreground data-[selected=true]:text-warning-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-warning",
  success:
    "bg-success-soft text-success-soft-foreground data-[selected=true]:text-success-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-success",
};

export function CitizenAppealDetailPanel({
  appealId,
  flushTop = false,
}: CitizenAppealDetailPanelProps) {
  const dispatch = useAppDispatch();
  const { detail, detailLoading, detailError, updateLoading } = useAppSelector(
    (state) => state.citizenAppeals,
  );

  const [adminComment, setAdminComment] = useState("");
  const [copyPending, setCopyPending] = useState(false);

  useEffect(() => {
    void dispatch(fetchCitizenAppealDetail(appealId));
    return () => {
      dispatch(resetCitizenAppealDetail());
    };
  }, [appealId, dispatch]);

  useEffect(() => {
    if (detail) {
      setAdminComment(detail.adminComment ?? "");
    }
  }, [detail]);

  const handleStatusChange = useCallback(
    async (status: string) => {
      try {
        await dispatch(updateCitizenAppeal(appealId, { status }));
        toast.success("Статус обновлён");
      } catch {
        // apiFetch toast
      }
    },
    [appealId, dispatch],
  );

  const handleSaveComment = useCallback(async () => {
    try {
      await dispatch(
        updateCitizenAppeal(appealId, {
          adminComment: adminComment.trim() || null,
        }),
      );
      toast.success("Комментарий сохранён");
    } catch {
      // apiFetch toast
    }
  }, [adminComment, appealId, dispatch]);

  const handleCopy = useCallback(async () => {
    if (!detail) return;
    setCopyPending(true);
    try {
      await navigator.clipboard.writeText(buildCitizenAppealCopyText(detail));
      toast.success("Содержимое обращения скопировано");
    } catch {
      toast.error("Не удалось скопировать");
    } finally {
      setCopyPending(false);
    }
  }, [detail]);

  if (detailLoading && !detail) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

  if (detailError && !detail) {
    return (
      <p className="text-danger px-4 py-6 text-sm" role="alert">
        {detailError}
      </p>
    );
  }

  if (!detail) {
    return null;
  }

  return (
    <Tabs
      className={cn(
        "documents-flow-detail-tabs flex min-h-0 w-full flex-1 flex-col",
        flushTop && "documents-flow-detail-tabs--flush",
      )}
      defaultSelectedKey="main"
    >
      <div className="border-separator sticky top-0 z-10 min-w-0 border-b px-4 pt-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3">
          <div className="min-w-0 flex-1 flex flex-col gap-1">
            <h1 className="text-foreground truncate text-lg font-semibold">
              Обращение {detail.publicId}
            </h1>
            <p className="text-muted text-sm break-words">
              {detail.appealTypeLabel}
              {" · "}
              {getCitizenAppealCityLabel(detail.city)}
              {" · "}
              {formatDateTimeHumanized(detail.createdAt)}
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="shrink-0"
            aria-label="Копировать"
            isPending={copyPending}
            onPress={() => void handleCopy()}
          >
            <Copy className="size-4" />
            <span className="hidden sm:inline">Копировать</span>
          </Button>
        </div>

        <Tabs.ListContainer className="min-w-0 max-w-full px-0">
          <Tabs.List
            aria-label="Разделы обращения"
            className="justify-around max-w-full overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <Tabs.Tab
              id="main"
              className="w-auto shrink-0 px-3 text-xs sm:px-5 sm:text-sm"
            >
              Основное
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab
              id="applicant"
              className="w-auto shrink-0 px-3 text-xs sm:px-5 sm:text-sm"
            >
              Заявитель
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab
              id="comment"
              className="w-auto shrink-0 px-3 text-xs sm:px-5 sm:text-sm"
            >
              Комментарий
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab
              id="files"
              className="w-auto shrink-0 px-3 text-xs sm:px-5 sm:text-sm"
            >
              Файлы
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
      </div>

      <Tabs.Panel
        id="main"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3"
      >
        <div className="border-border bg-default/30 shrink-0 rounded-xl border p-3">
          <div className="flex flex-col gap-2">
            <Label>Изменить статус</Label>
            <Segment
              aria-label="Изменить статус обращения"
              className="w-full flex-wrap gap-3"
              isDisabled={updateLoading}
              selectedKey={detail.status}
              size="sm"
              variant="ghost"
              onSelectionChange={(key: Key) => {
                const next = String(key);
                if (next !== detail.status) void handleStatusChange(next);
              }}
            >
              {CITIZEN_APPEAL_STATUS_CHOICES.map((choice) => {
                const color = getCitizenAppealStatusColor(choice.value);
                return (
                  <Segment.Item
                    key={choice.value}
                    className={cn(
                      "min-w-fit flex-1",
                      STATUS_SEGMENT_CLASS[color],
                    )}
                    id={choice.value}
                  >
                    {choice.label}
                  </Segment.Item>
                );
              })}
            </Segment>
          </div>
        </div>

        <Widget className="w-full shrink-0 !overflow-visible">
          <Widget.Header>
            <Widget.Title>Основной</Widget.Title>
          </Widget.Header>
          <Widget.Content className="!overflow-visible">
            <InfoRow label="№" value={detail.publicId} />
            <InfoRow label="Тип обращения" value={detail.appealTypeLabel} />
            <InfoRow
              label="Город"
              value={getCitizenAppealCityLabel(detail.city)}
            />
            <InfoRow
              label="Статус"
              value={
                <CitizenAppealStatusChip
                  status={detail.status}
                  statusLabel={detail.statusLabel}
                />
              }
            />
            <InfoRow
              label="Дата подачи"
              value={formatDateTimeHumanized(detail.createdAt)}
            />
            <InfoRow
              label="Обновлено"
              value={formatDateTimeHumanized(detail.updatedAt)}
            />
            <InfoRow
              label="Текст"
              value={
                <span className="whitespace-pre-wrap break-words">
                  {detail.message ?? "Текст обращения отсутствует."}
                </span>
              }
            />
          </Widget.Content>
        </Widget>
      </Tabs.Panel>

      <Tabs.Panel
        id="applicant"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-3"
      >
        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Заявитель</Widget.Title>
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
      </Tabs.Panel>

      <Tabs.Panel
        id="comment"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-3"
      >
        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Комментарий администратора</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-3">
            <TextField>
              <TextArea
                rows={6}
                value={adminComment}
                onChange={(event) => setAdminComment(event.target.value)}
                placeholder="Комментарий администратора"
                aria-label="Комментарий администратора"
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
      </Tabs.Panel>

      <Tabs.Panel
        id="files"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-3 pb-4"
      >
        {detail.files.length > 0 ? (
          <CitizenAppealFiles files={detail.files} />
        ) : (
          <p className="text-muted text-sm">Приложений нет.</p>
        )}
      </Tabs.Panel>
    </Tabs>
  );
}
