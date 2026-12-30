'use client';

import dynamic from 'next/dynamic';
import { findPortalGameById, type PortalGameId } from './gamesRegistry';
import styles from './GameWindowShell.module.css';

export interface GameLoadingStateProps {
  title: string;
  isFullBleed?: boolean;
}

export function GameLoadingState({ title, isFullBleed = false }: GameLoadingStateProps) {
  const surfaceClass = isFullBleed ? styles.loadingStateFullBleed : styles.loadingStateTheme;

  return (
    <div
      className={`${styles.loadingState} ${surfaceClass}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className={styles.loadingSpinner} aria-hidden="true" />
      <span className={styles.loadingTitle}>{title}</span>
      <span className={styles.loadingSubtitle}>Загрузка игры…</span>
    </div>
  );
}

function renderLoadingStateForGame(gameId: PortalGameId) {
  const portalGame = findPortalGameById(gameId);
  return (
    <GameLoadingState
      title={portalGame?.title ?? 'Игровое окно'}
      isFullBleed={portalGame?.fullBleed ?? false}
    />
  );
}

const FrogGameDynamic = dynamic(
  () => import('./FrogGameHost').then((gameModule) => gameModule.FrogGameHost),
  { ssr: false, loading: () => renderLoadingStateForGame('frog') },
);

const KeepOnMiningGameDynamic = dynamic(
  () => import('./KeepOnMining/KeepOnMiningGame').then((gameModule) => gameModule.KeepOnMiningGame),
  { ssr: false, loading: () => renderLoadingStateForGame('kopatel') },
);

const DonbassWormsGameDynamic = dynamic(
  () => import('./DonbassWorms/DonbassWormsGame').then((gameModule) => gameModule.DonbassWormsGame),
  { ssr: false, loading: () => renderLoadingStateForGame('hate') },
);

const BastionGameDynamic = dynamic(
  () => import('./Redcon/RedconGame').then((gameModule) => gameModule.RedconGame),
  { ssr: false, loading: () => renderLoadingStateForGame('bastion') },
);

const SingularityGameDynamic = dynamic(
  () => import('./Singularity/SingularityGame').then((gameModule) => gameModule.SingularityGame),
  { ssr: false, loading: () => renderLoadingStateForGame('singularity') },
);

const BlockBlastGameDynamic = dynamic(
  () => import('./BlockBlastGame').then((gameModule) => gameModule.BlockBlastGame),
  { ssr: false, loading: () => renderLoadingStateForGame('block-blast') },
);

const TetrisGameDynamic = dynamic(
  () => import('./TetrisGame').then((gameModule) => gameModule.TetrisGame),
  { ssr: false, loading: () => renderLoadingStateForGame('tetris') },
);

const BackgammonGameDynamic = dynamic(
  () => import('./BackgammonGame').then((gameModule) => gameModule.BackgammonGame),
  { ssr: false, loading: () => renderLoadingStateForGame('backgammon') },
);

export interface GameRouteLoaderProps {
  gameId: PortalGameId;
}

export function GameRouteLoader({ gameId }: GameRouteLoaderProps) {
  switch (gameId) {
    case 'kopatel':
      return <KeepOnMiningGameDynamic />;
    case 'hate':
      return <DonbassWormsGameDynamic />;
    case 'bastion':
      return <BastionGameDynamic />;
    case 'singularity':
      return <SingularityGameDynamic />;
    case 'block-blast':
      return <BlockBlastGameDynamic />;
    case 'tetris':
      return <TetrisGameDynamic />;
    case 'backgammon':
      return <BackgammonGameDynamic />;
    case 'frog':
      return <FrogGameDynamic />;
  }
}
