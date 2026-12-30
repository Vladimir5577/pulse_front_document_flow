import styles from '@/features/RestGames/GameWindowShell.module.css';

export default function GameRestLoading() {
  return (
    <div
      className={styles.loadingState}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className={styles.loadingSpinner} aria-hidden="true" />
      <span className={styles.loadingTitle}>Загрузка игры</span>
      <span className={styles.loadingSubtitle}>Подготавливаем игровое окно…</span>
    </div>
  );
}
