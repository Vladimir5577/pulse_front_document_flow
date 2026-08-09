'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import { boardPendingTaskMenuIdSet } from '@/redux/projects/projectsSlice';
import { deleteBoardCard, duplicateBoardCard } from '@/redux/projects/projectsThunkCards';
import type { ProjectBoard } from '@/types/features/projects';
import { SelectBoard } from './SelectBoard';
import { SelectColumn } from './SelectColumn';

type Step = 'board' | 'column';

export type CardToBoardMode = 'duplicate' | 'move';

interface DuplicateToBoardDialogProps {
  cardId: number;
  mode: CardToBoardMode;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DuplicateToBoardDialog({
  cardId,
  mode,
  isOpen,
  onOpenChange,
}: DuplicateToBoardDialogProps) {
  const dispatch = useAppDispatch();

  const [step, setStep] = useState<Step>('board');
  const [selectedBoard, setSelectedBoard] = useState<ProjectBoard | null>(null);
  const [selectedColumnId, setSelectedColumnId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep('board');
    setSelectedBoard(null);
    setSelectedColumnId(null);
    setIsSubmitting(false);
  }, [isOpen]);

  const handleSelectBoard = (board: ProjectBoard) => {
    setSelectedBoard(board);
    setSelectedColumnId(null);
    setStep('column');
  };

  const handleBackToBoards = useCallback(() => {
    setStep('board');
    setSelectedBoard(null);
    setSelectedColumnId(null);
  }, []);

  const handleSubmit = async () => {
    if (selectedBoard == null || selectedColumnId == null || isSubmitting) return;

    setIsSubmitting(true);
    dispatch(boardPendingTaskMenuIdSet(cardId));
    try {
      await dispatch(
        duplicateBoardCard(cardId, { boardId: selectedBoard.id, columnId: selectedColumnId }),
      );
      if (mode === 'move') {
        await dispatch(deleteBoardCard(cardId));
        toast.success(`Задача перенесена на доску ${selectedBoard.title}`);
      } else {
        toast.success(`Задача продублирована на доску ${selectedBoard.title}`);
      }
      onOpenChange(false);
    } catch {
      toast.error(
        mode === 'move' ? 'Не удалось перенести задачу' : 'Не удалось продублировать задачу',
      );
    } finally {
      setIsSubmitting(false);
      dispatch(boardPendingTaskMenuIdSet(null));
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="ps-3">
              {step === 'board' ? 'Выберите доску' : 'Выберите колонку'}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-3">
            {step === 'board' ? (
              <SelectBoard onSelect={handleSelectBoard} />
            ) : selectedBoard ? (
              <SelectColumn
                boardId={selectedBoard.id}
                boardTitle={selectedBoard.title}
                selectedColumnId={selectedColumnId}
                disabled={isSubmitting}
                onSelect={setSelectedColumnId}
                onError={handleBackToBoards}
              />
            ) : null}
          </Modal.Body>
          <Modal.Footer className="flex justify-between gap-2">
            {step === 'column' ? (
              <Button
                type="button"
                variant="secondary"
                isDisabled={isSubmitting}
                onPress={handleBackToBoards}
              >
                <ArrowLeft className="size-4" />
                Назад
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                isDisabled={isSubmitting}
                onPress={() => onOpenChange(false)}
              >
                Отмена
              </Button>
              {step === 'column' ? (
                <Button
                  type="button"
                  variant="primary"
                  isDisabled={selectedColumnId == null || isSubmitting}
                  onPress={() => void handleSubmit()}
                >
                  {isSubmitting ? <Spinner size="sm" color="current" /> : null}
                  {mode === 'move' ? 'Перенести' : 'Дублировать'}
                </Button>
              ) : null}
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
