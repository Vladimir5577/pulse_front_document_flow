'use client';

import { Button, Checkbox, Modal } from '@heroui/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { saveFileGroupWritersThunk } from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch } from '@/redux/hooks';
import type { FileGroupDetail, FileGroupFileItem } from '@/types/features/fileGroups';

type FileGroupWritersDialogProps = {
  file: FileGroupFileItem | null;
  groupId: number;
  folderId?: number;
  detail: FileGroupDetail;
  onOpenChange: (open: boolean) => void;
};

/** Кто из участников каталога может править офисный файл. */
export function FileGroupWritersDialog({
  file,
  groupId,
  folderId,
  detail,
  onOpenChange,
}: FileGroupWritersDialogProps) {
  const dispatch = useAppDispatch();
  const [picked, setPicked] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const membersRef = useRef(detail.members);

  useLayoutEffect(() => {
    membersRef.current = detail.members;
  }, [detail.members]);

  useEffect(() => {
    const memberIds = new Set(membersRef.current.map((member) => member.id));
    const ids = (file?.writers.map((writer) => writer.id) ?? []).filter((id) => memberIds.has(id));
    if (file?.authorId != null && memberIds.has(file.authorId) && !ids.includes(file.authorId)) {
      ids.push(file.authorId);
    }
    setPicked(ids);
    setSaving(false);
  }, [file]);

  useEffect(() => {
    const memberIds = new Set(detail.members.map((member) => member.id));
    setPicked((prev) => {
      const next = prev.filter((id) => memberIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [detail.members]);

  const handleSave = async () => {
    if (!file) return;
    const memberIds = new Set(detail.members.map((member) => member.id));
    const validUserIds = picked.filter((id) => memberIds.has(id));
    setSaving(true);
    try {
      await dispatch(saveFileGroupWritersThunk(groupId, file.id, validUserIds, folderId));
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
              {file?.authorId != null
                ? '. Автор правит его сам. Здесь — кому ещё разрешить запись.'
                : '. Отметьте, кто ещё может редактировать.'}
            </p>
            {detail.members.length === 0 ? (
              <p className="text-muted text-sm">Сначала пригласите участников в каталог.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {detail.members.map((member) => {
                  const isAuthor = member.id === file?.authorId;
                  return (
                    <li key={member.id}>
                      <Checkbox
                        isDisabled={isAuthor}
                        isSelected={picked.includes(member.id)}
                        onChange={(selected) => {
                          if (isAuthor) return;
                          setPicked((current) =>
                            selected ? [...current, member.id] : current.filter((id) => id !== member.id),
                          );
                        }}
                      >
                        <Checkbox.Content>
                          <Checkbox.Control>
                            <Checkbox.Indicator />
                          </Checkbox.Control>
                          <span className="text-sm">
                            {member.fullName}
                            {isAuthor ? <span className="text-muted"> · автор</span> : null}
                          </span>
                        </Checkbox.Content>
                      </Checkbox>
                    </li>
                  );
                })}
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
