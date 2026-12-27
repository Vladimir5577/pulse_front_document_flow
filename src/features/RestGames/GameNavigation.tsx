'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './RestGames.module.css';

const games = [
  { href: '/rest', title: 'Лягуш' },
  { href: '/rest/tetris', title: 'Тетрис' },
  { href: '/rest/backgammon', title: 'Длинные нарды' },
  { href: '/rest/block-blast', title: 'Block Blast' },
  { href: '/rest/singularity', title: 'Сингулярность' },
  { href: '/rest/bastion', title: 'ГУП ДНР Бастион' },
];

export function GameNavigation() {
  const path = usePathname();
  return (
    <nav aria-label="Игры" className={styles.navigation}>
      {games.map(({ href, title }) => (
        <Link key={href} href={href} aria-current={href === path ? 'page' : undefined}>{title}</Link>
      ))}
    </nav>
  );
}
