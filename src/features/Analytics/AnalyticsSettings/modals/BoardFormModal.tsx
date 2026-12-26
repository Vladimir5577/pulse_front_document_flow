'use client';

import { Lock } from '@gravity-ui/icons';
import { Button, Input, Label, Modal, Spinner, TextArea, TextField } from '@heroui/react';
import { useEffect, useId, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import {
  createAnalyticsAdminBoard,
  updateAnalyticsAdminBoard,
} from '@/redux/analyticsSettings/analyticsSettingsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  AnalyticsAdminBoardItem,
  AnalyticsAdminBoardPayload,
  AnalyticsAdminBoardsMeta,
} from '@/types/features/analyticsSettings';

import { OptionSelect } from '../components/OptionSelect';

const NO_ROLE = '__none__';

interface BoardFormModalProps {
  isOpen: boolean;
  board: AnalyticsAdminBoardItem | null;
  meta: AnalyticsAdminBoardsMeta;
  onOpenChange: (open: boolean) => void;
}

interface BoardFormState {
  name: string;
  periodType: string;
  category: string;
  belongsToRoleId: string;
  description: string;
}

function makeInitialState(board: AnalyticsAdminBoardItem | null): BoardFormState {
  if (!board) {
    return {
      name: '',
      periodType: 'weekly',
      category: '',
      belongsToRoleId: '',
      description: '',
    };
  }

  return {
    name: board.name,
    periodType: board.periodType,
    category: board.category,
    belongsToRoleId: board.belongsToRole ? String(board.belongsToRole.id) : '',
    description: board.description ?? '',
  };
}

export function BoardFormModal({ isOpen, board, meta, onOpenChange }: BoardFormModalProps) {
  const dispatch = useAppDispatch();
  const formId = useId();
  const saving = useAppSelector((state) => state.analyticsSettings.boardSaving);
  const [form, setForm] = useState<BoardFormState>(() => makeInitialState(board));

  const isEdit = board !== null;
  const periodLocked = isEdit && !board.canChangePeriodType;
  const categoryLocked = isEdit && !board.canChangeCategory;

  useEffect(() => {
    if (isOpen) {
      setForm(makeInitialState(board));
    }
  }, [isOpen, board]);

  const roleOptions = useMemo(() => {
    const items = meta.roles.map((r) => ({ value: String(r.id), label: r.label }));
    if (
      board?.belongsToRole &&
      !items.some((item) => item.value === String(board.belongsToRole!.id))
    ) {
      items.push({
        value: String(board.belongsToRole.id),
        label: board.belongsToRole.label,
      });
    }
    return items;
  }, [board, meta.roles]);

  const canSubmit =
    form.name.trim().length > 0 &&
    form.category.trim().length > 0 &&
    form.periodType.trim().length > 0 &&
    !saving;

  const handleSubmit = async () => {
    if (!canSubmit) return;

    const payload: AnalyticsAdminBoardPayload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      category: form.category,
      periodType: form.periodType,
      belongsToRoleId: form.belongsToRoleId ? Number(form.belongsToRoleId) : null,
    };

    try {
      if (isEdit) {
        await dispatch(updateAnalyticsAdminBoard(board.id, payload));
        toast.success('Доска обновлена');
      } else {
        await dispatch(createAnalyticsAdminBoard(payload));
        toast.success('Доска создана вместе с первой активной версией');
      }
      onOpenChange(false);
    } catch {
      // Ошибка показана в apiFetch
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-2xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{isEdit ? 'Редактирование доски' : 'Новая доска'}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <form
              id={formId}
              noValidate
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSubmit();
              }}
            >
              <TextField className="w-full" isRequired>
                <Label>Название</Label>
                <Input
                  fullWidth
                  maxLength={255}
                  placeholder="Аналитика механиков"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                />
              </TextField>

              <div className="flex flex-col gap-1">
                <OptionSelect
                  isDisabled={periodLocked}
                  isRequired
                  label="Частота отчётов"
                  options={meta.periodTypes}
                  value={form.periodType}
                  onChange={(val) =>
                    setForm((prev) => ({ ...prev, periodType: val || 'weekly' }))
                  }
                />
                {periodLocked ? (
                  <p className="text-muted flex items-center gap-1 text-xs">
                    <Lock className="size-3 shrink-0" />
                    Частоту нельзя менять: по доске уже есть отчёты
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1">
                <OptionSelect
                  isDisabled={categoryLocked}
                  isRequired
                  label="Категория"
                  options={meta.categories}
                  placeholder="Выберите категорию"
                  value={form.category}
                  onChange={(val) => setForm((prev) => ({ ...prev, category: val }))}
                />
                {categoryLocked ? (
                  <p className="text-muted flex items-center gap-1 text-xs">
                    <Lock className="size-3 shrink-0" />
                    Категорию нельзя менять: на доске уже есть метрики или отчёты
                  </p>
                ) : (
                  <p className="text-muted text-xs">
                    Все метрики на доске должны принадлежать этой категории
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <OptionSelect
                  emptyOption={{ value: NO_ROLE, label: 'Не выбрано' }}
                  label="Роль доступа"
                  options={roleOptions}
                  value={form.belongsToRoleId}
                  onChange={(val) => setForm((prev) => ({ ...prev, belongsToRoleId: val }))}
                />
                <p className="text-muted text-xs">
                  Пользователи с этой ролью смогут заполнять отчёты по доске
                </p>
              </div>

              <TextField className="w-full sm:col-span-2">
                <Label>Описание</Label>
                <TextArea
                  fullWidth
                  placeholder="Описание доски"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                />
              </TextField>
            </form>
          </Modal.Body>
          <Modal.Footer>
            <Button
              isDisabled={saving}
              type="button"
              variant="tertiary"
              onPress={() => onOpenChange(false)}
            >
              Отмена
            </Button>
            <Button
              form={formId}
              isDisabled={!canSubmit}
              type="submit"
              variant="primary"
            >
              {saving ? <Spinner color="current" size="sm" /> : null}
              {isEdit ? 'Сохранить' : 'Создать'}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
