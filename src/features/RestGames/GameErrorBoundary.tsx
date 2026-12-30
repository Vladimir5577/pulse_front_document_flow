'use client';

import { Component, type ReactNode } from 'react';
import Link from 'next/link';
import { TriangleExclamation } from '@gravity-ui/icons';
import styles from './GameWindowShell.module.css';

export interface GameErrorBoundaryProps {
  gameTitle: string;
  resetKey: string;
  onRetry: () => void;
  children: ReactNode;
}

interface GameErrorBoundaryState {
  hasError: boolean;
  previousResetKey: string;
}

export class GameErrorBoundary extends Component<
  GameErrorBoundaryProps,
  GameErrorBoundaryState
> {
  constructor(props: GameErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      previousResetKey: props.resetKey,
    };
  }

  static getDerivedStateFromError(): Partial<GameErrorBoundaryState> {
    return { hasError: true };
  }

  static getDerivedStateFromProps(
    nextProps: GameErrorBoundaryProps,
    previousState: GameErrorBoundaryState,
  ): GameErrorBoundaryState | null {
    if (nextProps.resetKey !== previousState.previousResetKey) {
      return {
        hasError: false,
        previousResetKey: nextProps.resetKey,
      };
    }
    return null;
  }

  retryGame = () => {
    this.setState({ hasError: false });
    this.props.onRetry();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className={styles.recoveryViewport}>
        <section className={styles.recoveryCard} role="alert" aria-live="assertive">
          <span className={styles.recoveryIconBadge} aria-hidden="true">
            <TriangleExclamation className={styles.recoveryIcon} />
          </span>
          <div className={styles.recoveryBody}>
            <h2 className={styles.recoveryTitle}>{this.props.gameTitle}</h2>
            <p className={styles.recoveryDescription}>
              В окне игры произошла непредвиденная ошибка. Перезагрузите игру или вернитесь в каталог.
            </p>
          </div>
          <div className={styles.recoveryActions}>
            <button
              type="button"
              className={styles.recoveryPrimaryButton}
              onClick={this.retryGame}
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
}
