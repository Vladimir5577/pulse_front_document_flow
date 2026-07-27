'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Label } from '@heroui/react';

import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

type DocumentSelectedUsersPanelProps = {
  users: DocumentUserBriefDto[];
  onRemove: (userId: number) => void;
};

export function DocumentSelectedUsersPanel({ users, onRemove }: DocumentSelectedUsersPanelProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label>Выбранные пользователи ({users.length})</Label>
      <div className="border-border bg-default flex min-h-[64px] flex-col gap-1 rounded-xl border p-2">
        {users.length === 0 ? (
          <p className="text-muted text-sm">Пока никого не выбрано</p>
        ) : (
          users.map((user) => (
            <div
              key={user.id}
              className="bg-default-hover flex items-center justify-between gap-2 rounded-lg border border-separator/50 px-2 py-1"
            >
              <span className="text-foreground min-w-0 text-sm">
                {user.fullName || `#${user.id}`}
                {user.profession ? (
                  <span className="text-muted"> — {user.profession}</span>
                ) : null}
              </span>
              <Button
                isIconOnly
                aria-label={`Удалить ${user.fullName}`}
                className="text-danger shrink-0"
                size="sm"
                variant="ghost"
                onPress={() => onRemove(user.id)}
              >
                <Xmark className="size-3.5" />
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
