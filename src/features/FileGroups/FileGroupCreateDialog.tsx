'use client';

import { Button, Input, Label, Modal, TextField } from '@heroui/react';
import { useCallback, useId, useState } from 'react';

import { toast } from '@/components/Toast';
import { createFileGroupThunk } from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch } from '@/redux/hooks';
import type { FileGroupSummary } from '@/types/features/fileGroups';

type FileGroupCreateDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (group: FileGroupSummary) => void;
};

export function FileGroupCreateDialog({
  isOpen,
  onOpenChange,
  onCreated,
}: FileGroupCreateDialogProps) {
  const dispatch = useAppDispatch();
  const formId = useId();
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      onOpenChange(open);
      if (!open) {
        setName('');
        setCreating(false);
      }
    },
    [onOpenChange],
  );

  const handleCreate = useCallback(async () => {
    const title = name.trim();
    if (!title || creating) return;
    setCreating(true);
    try {
      const group = await dispatch(createFileGroupThunk(title));
      toast.success('Каталог создан');
      handleOpenChange(false);
      onCreated(group);
    } catch {
      setCreating(false);
    }
  }, [creating, dispatch, handleOpenChange, name, onCreated]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={handleOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Новый общий каталог</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <form
              id={formId}
              className="pt-1"
              onSubmit={(event) => {
                event.preventDefault();
                void handleCreate();
              }}
            >
              <TextField className="w-full" name="file-group-name">
                <Label>Название каталога</Label>
                <Input
                  autoFocus
                  fullWidth
                  maxLength={255}
                  placeholder="Например, «Договоры 2026»"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </TextField>
              <p className="text-muted mt-3 text-xs">
                После создания загрузите файлы и пригласите участников — они увидят содержимое каталога.
              </p>
            </form>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onPress={() => handleOpenChange(false)}>
              Отмена
            </Button>
            <Button
              type="submit"
              form={formId}
              variant="primary"
              isDisabled={creating || name.trim() === ''}
              isPending={creating}
            >
              Создать
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
