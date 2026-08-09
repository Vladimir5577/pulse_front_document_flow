'use client';

import { CirclePlus } from '@gravity-ui/icons';
import { Button, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { i18n } from '@/localization';
import { createProject } from '@/redux/projects/thunks/project';

interface CreateProjectDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateProjectDialog({ isOpen, onOpenChange }: CreateProjectDialogProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const formId = useId();
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const resetForm = useCallback(() => {
    setName('');
    setError(null);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    resetForm();
    const prefersCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    if (prefersCoarsePointer) return;

    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [isOpen, resetForm]);

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length > 0 && !isSubmitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const project = await dispatch(createProject(trimmedName));
      if (project) {
        onOpenChange(false);
        router.push(`/projects/${project.id}`);
      }
    } catch (e: unknown) {
      const code = e instanceof Error ? e.message : '';
      setError(code ? i18n(code) : 'Не удалось создать проект');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Новый проект</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <form
              id={formId}
              className="flex flex-col gap-4 p-1"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSubmit();
              }}
            >
              <TextField isRequired className="w-full" name="project-name">
                <Label>Название</Label>
                <Input
                  ref={nameInputRef}
                  fullWidth
                  placeholder="Например: Проект Договоры"
                  value={name}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSubmit();
                    }
                  }}
                />
              </TextField>

              {error ? <p className="text-danger text-sm">{error}</p> : null}
            </form>
          </Modal.Body>
          <div className="flex justify-end gap-2 py-4">
            <Button
              type="button"
              variant="secondary"
              isDisabled={isSubmitting}
              onPress={() => onOpenChange(false)}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              form={formId}
              variant="primary"
              isDisabled={!canSubmit}
              onPress={() => void handleSubmit()}
            >
              {isSubmitting ? (
                <>
                  <Spinner color="current" size="sm" />
                  Создание…
                </>
              ) : (
                <>
                  <CirclePlus className="size-4" />
                  Создать проект
                </>
              )}
            </Button>
          </div>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
