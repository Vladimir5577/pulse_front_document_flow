import type { Metadata } from 'next';
import { RestCatalog } from '@/features/RestGames/RestCatalog';

export const metadata: Metadata = {
  title: 'Игры — Корпоративный портал',
};

export default function RestPage() {
  return <RestCatalog />;
}
