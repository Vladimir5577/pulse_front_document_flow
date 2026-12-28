import type { ReactNode } from 'react';
import { GameWindowShell } from '@/features/RestGames/GameWindowShell';

export default function GameRestLayout({ children }: { children: ReactNode }) {
  return <GameWindowShell>{children}</GameWindowShell>;
}
