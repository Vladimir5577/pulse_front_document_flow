'use client';

import { PersonPlus, Xmark } from '@gravity-ui/icons';
import { Button, Checkbox, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import { useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import {
  addFileGroupMemberThunk,
  removeFileGroupMemberThunk,
  searchFileGroupUsersThunk,
  setFileGroupMemberUploadThunk,
} from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch } from '@/redux/hooks';
import type {
  FileGroupDetail,
  FileGroupMember,
  FileGroupUser,
} from '@/types/features/fileGroups';

type FileGroupMembersDialogProps = {
  isOpen: boolean;
  groupId: number;
  folderId?: number;
  detail: FileGroupDetail;
  onOpenChange: (open: boolean) => void;
  onChanged?: (next: FileGroupDetail) => void;
};

/** Участники каталога: приглашение по поиску сотрудников и исключение из каталога. */
export function FileGroupMembersDialog({
  isOpen,
  groupId,
  folderId,
  detail,
  onOpenChange,
  onChanged,
}: FileGroupMembersDialogProps) {
  const dispatch = useAppDispatch();
  // Приглашать и исключать может только создатель (бэк: manageable → canManage).
  const canManage = detail.group.isOwner;
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<FileGroupUser[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setFound([]);
      setBusyId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setFound([]);
      return;
    }
    let cancelled = false;
    void dispatch(searchFileGroupUsersThunk(text))
      .then((users) => {
        if (!cancelled) setFound(users);
      })
      .catch(() => {
        if (!cancelled) setFound([]);
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch, query]);

  const memberIds = useMemo(() => new Set(detail.members.map((member) => member.id)), [detail.members]);

  const candidates = useMemo(
    () => found.filter((user) => !memberIds.has(user.id) && user.id !== detail.group.owner.id),
    [detail.group.owner.id, found, memberIds],
  );

  const handleAdd = async (user: FileGroupUser) => {
    setBusyId(user.id);
    try {
      const next = await dispatch(addFileGroupMemberThunk(groupId, user.id, folderId));
      onChanged?.(next);
      setQuery('');
      setFound([]);
      toast.success(`${user.fullName} добавлен в каталог`);
    } catch {
      // apiFetch показывает причину
    } finally {
      setBusyId(null);
    }
  };

  const handleUpload = async (member: FileGroupMember, canUpload: boolean) => {
    if (member.canUpload === canUpload) return;
    setBusyId(member.id);
    try {
      const next = await dispatch(
        setFileGroupMemberUploadThunk(groupId, member.id, canUpload, folderId),
      );
      onChanged?.(next);
    } catch {
      // apiFetch показывает причину
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (member: FileGroupUser) => {
    setBusyId(member.id);
    try {
      const next = await dispatch(removeFileGroupMemberThunk(groupId, member.id, folderId));
      onChanged?.(next);
      toast.success(`${member.fullName} удалён из каталога`);
    } catch {
      // apiFetch показывает причину
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Участники каталога</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <p className="text-muted text-xs">
              Участники видят все файлы. Загрузку включает создатель: свой файл автор правит сам,
              остальных к записи допускает он же.
            </p>

            <div className="flex flex-col gap-2">
              <span className="text-foreground text-sm font-medium">В каталоге</span>
              {detail.members.length === 0 ? (
                <p className="text-muted text-sm">Пока только вы.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {detail.members.map((member) => (
                    <li key={member.id} className="flex items-center justify-between gap-2 py-0.5">
                      <span className="min-w-0 truncate text-sm">{member.fullName}</span>
                      <span className="flex shrink-0 items-center gap-1">
                        {canManage ? (
                          <Checkbox
                            isDisabled={busyId !== null}
                            isSelected={member.canUpload}
                            onChange={(selected) => void handleUpload(member, selected)}
                          >
                            <Checkbox.Content>
                              <Checkbox.Control>
                                <Checkbox.Indicator />
                              </Checkbox.Control>
                              <span className="text-xs">Может загружать</span>
                            </Checkbox.Content>
                          </Checkbox>
                        ) : member.canUpload ? (
                          <span className="text-muted text-xs">может загружать</span>
                        ) : null}
                        {canManage ? (
                          <ButtonIcon
                            label={`Убрать из каталога: ${member.fullName}`}
                            className="size-6 min-h-6 min-w-6 shrink-0"
                            isDisabled={busyId !== null}
                            size="sm"
                            variant="ghost"
                            onPress={() => void handleRemove(member)}
                          >
                            <Xmark className="size-3" />
                          </ButtonIcon>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {canManage ? (
              <TextField className="w-full" name="file-group-member-search">
                <Label>Пригласить сотрудника</Label>
                <Input
                  placeholder="Фамилия, имя или логин"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </TextField>
            ) : null}

            {canManage && query.trim().length >= 2 ? (
              <div className="border-border max-h-56 overflow-y-auto rounded-xl border">
                {candidates.length === 0 ? (
                  <p className="text-muted px-3 py-3 text-sm">Никого не нашли.</p>
                ) : (
                  <ul className="flex flex-col">
                    {candidates.map((user) => (
                      <li key={user.id} className="border-border border-b last:border-b-0">
                        <button
                          className="hover:bg-default/60 flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors disabled:opacity-60"
                          disabled={busyId !== null}
                          type="button"
                          onClick={() => void handleAdd(user)}
                        >
                          <span className="min-w-0 truncate text-sm">{user.fullName}</span>
                          {busyId === user.id ? (
                            <Spinner color="accent" size="sm" />
                          ) : (
                            <PersonPlus className="text-accent size-4 shrink-0" />
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            {canManage ? null : (
              <p className="text-muted text-xs">Приглашать и исключать может только создатель каталога.</p>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onPress={() => onOpenChange(false)}>
              Готово
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
