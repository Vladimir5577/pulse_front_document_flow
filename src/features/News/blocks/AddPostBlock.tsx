'use client';

import { FileText, Plus } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';

import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { useAppSelector } from '@/redux/hooks';

export function AddPostBlock() {
  const router = useRouter();
  const user = useAppSelector((state) => state.auth.user);

  return (
    <div className="rounded-2xl border border-default-200 bg-surface p-4 shadow-sm space-y-3">
      <div className="flex items-center gap-3">
        <AvatarWithNameLetters
          name={user?.respectname ?? 'Пользователь'}
          avatarUrl={user?.avatarUrl}
          className="size-10"
        />
        <button
          onClick={() => router.push('/news/create')}
          className="cursor-pointer flex-1 rounded-full bg-default-100 px-4 py-2.5 text-left text-sm text-muted-foreground hover:bg-default-200 active:bg-default-200 transition-colors duration-200 outline-hidden focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Что у вас нового, {user?.respectname || 'коллега'}?
        </button>
      </div>
      <div className="flex items-center justify-between border-t border-default-100 pt-2 text-xs">
        <button
          onClick={() => router.push('/news/create')}
          className="cursor-pointer flex items-center gap-2 rounded-lg px-3 py-1.5 font-semibold text-muted-foreground hover:bg-default-100 hover:text-foreground active:bg-default-100 active:text-foreground transition-colors duration-200"
        >
          <Plus className="size-4 text-accent" />
          Новая запись
        </button>
        <button
          onClick={() => router.push('/news/create')}
          className="cursor-pointer flex items-center gap-2 rounded-lg px-3 py-1.5 font-semibold text-muted-foreground hover:bg-default-100 hover:text-foreground active:bg-default-100 active:text-foreground transition-colors duration-200"
        >
          <FileText className="size-4 text-success" />
          Приказ/Положение
        </button>
      </div>
    </div>
  );
}
