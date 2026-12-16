'use client';

import { Button, Chip, Modal, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { fetchAnalyticsAvailableBoards } from '@/redux/analyticsReports/analyticsReportsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

interface SelectBoardModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SelectBoardModal({ isOpen, onOpenChange }: SelectBoardModalProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { availableBoards, availableBoardsLoading, availableBoardsError } = useAppSelector(
    (state) => state.analyticsReports,
  );

  useEffect(() => {
    if (isOpen) {
      void dispatch(fetchAnalyticsAvailableBoards());
    }
  }, [dispatch, isOpen]);

  const handleSelectBoard = (boardId: number) => {
    onOpenChange(false);
    router.push(`/analytics-reports/new/${boardId}`);
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-2xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Выберите доску для отчёта</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <p className="text-muted mb-4 text-sm">
              Нажмите на карточку, чтобы перейти к заполнению. Отчёт будет создан только после
              первого сохранения данных.
            </p>

            {availableBoardsLoading ? (
              <div className="flex justify-center py-10">
                <Spinner aria-label="Загрузка доступных досок" color="accent" size="md" />
              </div>
            ) : availableBoardsError ? (
              <p className="text-danger py-4 text-sm" role="alert">
                {availableBoardsError}
              </p>
            ) : availableBoards.length === 0 ? (
              <p className="text-muted py-4 text-sm">
                Вам не назначено ни одной доски с активной версией. Обратитесь к администратору.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {availableBoards.map((board) => (
                  <button
                    key={board.id}
                    type="button"
                    onClick={() => handleSelectBoard(board.boardId)}
                    className="border-border bg-surface hover:border-accent hover:bg-accent-soft/40 flex cursor-pointer flex-col gap-2 rounded-xl border p-4 text-left transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold leading-snug">{board.boardName}</span>
                      {board.isRequired ? (
                        <Chip size="sm" color="warning" variant="soft" className="shrink-0">
                          <Chip.Label>Обязательная</Chip.Label>
                        </Chip>
                      ) : null}
                    </div>
                    <div className="text-muted text-xs">
                      Назначена: {board.organizationName}
                    </div>
                    <div className="text-muted flex items-center gap-2 text-xs">
                      <span>v{board.versionNumber}</span>
                      <span>·</span>
                      <span>{board.periodTypeLabel}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button type="button" variant="secondary" onPress={() => onOpenChange(false)}>
              Закрыть
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
