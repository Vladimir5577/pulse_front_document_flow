'use client';

import Link from 'next/link';
import { TriangleExclamation } from '@gravity-ui/icons';
import styles from '@/features/RestGames/GameWindowShell.module.css';

interface GameRouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GameRouteError({ reset }: GameRouteErrorProps) {
  return (
    <div className={styles.recoveryViewport}>
      <section className={styles.recoveryCard} role="alert" aria-live="assertive">
        <span className={styles.recoveryIconBadge} aria-hidden="true">
          <TriangleExclamation className={styles.recoveryIcon} />
        </span>
        <div className={styles.recoveryBody}>
          <h2 className={styles.recoveryTitle}>Не удалось открыть игру</h2>
          <p className={styles.recoveryDescription}>
            Во время загрузки игрового окна произошла ошибка. Попробуйте повторить запуск или вернитесь в каталог.
          </p>
        </div>
        <div className={styles.recoveryActions}>
          <button
            type="button"
            className={styles.recoveryPrimaryButton}
            onClick={reset}
          >
            Перезагрузить игру
          </button>
          <Link href="/rest" prefetch={false} className={styles.recoverySecondaryLink}>
            Вернуться в каталог
          </Link>
        </div>
      </section>
    </div>
  );
}
