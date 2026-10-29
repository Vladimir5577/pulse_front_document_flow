'use client';

import { Button, Checkbox, Modal } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';

import { saveFileGroupWriters, type FileGroupDetail, type FileGroupFileItem } from './api';

type FileGroupWritersDialogProps = {
  file: FileGroupFileItem | null;
  groupId: number;
  folderId?: number;
  detail: FileGroupDetail;
  onOpenChange: (open: boolean) => void;
  onSaved: (next: FileGroupDetail) => void;
};

/** Кто из участников группы может править офисный файл. */
export function FileGroupWritersDialog({
  file,
  groupId,
  folderId,
  detail,
  onOpenChange,
  onSaved,
}: FileGroupWritersDialogProps) {
  const [picked, setPicked] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPicked(file?.writers.map((writer) => writer.id) ?? []);
    setSaving(false);
  }, [file]);

  const handleSave = async () => {
    if (!file) return;
    setSaving(true);
    try {
      onSaved(await saveFileGroupWriters(groupId, file.id, picked, folderId));
      toast.success('Права записи обновлены');
      onOpenChange(false);
    } catch {
      // apiFetch показывает причину
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal.Backdrop isOpen={file !== null} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Права записи</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-3">
            <p className="text-muted min-w-0 text-xs">
              Файл: <span className="text-foreground break-all">{file?.name}</span>
            </p>
            {detail.members.length === 0 ? (
              <p className="text-muted text-sm">Сначала пригласите участников в группу.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {detail.members.map((member) => (
                  <li key={member.id}>
                    <Checkbox
                      isSelected={picked.includes(member.id)}
                      onChange={(selected) =>
                        setPicked((current) =>
                          selected ? [...current, member.id] : current.filter((id) => id !== member.id),
                        )}
                    >
                      <Checkbox.Content>
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                        <span className="text-sm">{member.fullName}</span>
                      </Checkbox.Content>
                    </Checkbox>
                  </li>
                ))}
              </ul>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onPress={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              isDisabled={detail.members.length === 0}
              isPending={saving}
              onPress={() => void handleSave()}
            >
              Сохранить
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
