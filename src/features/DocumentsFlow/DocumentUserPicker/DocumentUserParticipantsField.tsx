'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Chip, Label } from '@heroui/react';
import { useState } from 'react';

import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

import { DocumentOrganizationUserModal } from './DocumentOrganizationUserModal';

type DocumentUserParticipantsFieldProps = {
  label: string;
  users: DocumentUserBriefDto[];
  onChange: (users: DocumentUserBriefDto[]) => void;
  hint?: string;
};

export function DocumentUserParticipantsField({
  label,
  users,
  onChange,
  hint,
}: DocumentUserParticipantsFieldProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const handleRemove = (userId: number) => {
    onChange(users.filter((user) => user.id !== userId));
  };

  return (
    <div className="flex w-full flex-col gap-2 text-left">
      <Label>{label}</Label>
      <div className="border-border flex min-h-[72px] flex-wrap gap-2 rounded-xl border p-3">
        {users.length === 0 ? (
          <p className="text-muted text-sm">Пока никого не выбрано</p>
        ) : (
          users.map((user) => (
            <div key={user.id} className="flex items-center gap-1">
              <Chip size="sm" variant="secondary" className="max-w-full">
                {user.fullName}
                {user.profession ? ` · ${user.profession}` : ''}
              </Chip>
              <Button
                isIconOnly
                aria-label={`Удалить ${user.fullName}`}
                size="sm"
                variant="ghost"
                onPress={() => handleRemove(user.id)}
              >
                <Xmark className="size-3" />
              </Button>
            </div>
          ))
        )}
      </div>
      {hint ? <p className="text-muted text-xs">{hint}</p> : null}
      <Button className="w-fit" size="sm" type="button" variant="outline" onPress={() => setModalOpen(true)}>
        Выбрать по организациям
      </Button>

      <DocumentOrganizationUserModal
        initialUsers={users}
        isOpen={modalOpen}
        title={label}
        onConfirm={onChange}
        onOpenChange={setModalOpen}
      />
    </div>
  );
}
