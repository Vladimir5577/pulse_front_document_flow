import type { ReactNode } from 'react';
import { GameNavigation } from '@/features/RestGames/GameNavigation';

export default function RestLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <GameNavigation />
      {children}
    </>
  );
}
