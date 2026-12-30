export type Game =
  | 'tetris'
  | 'backgammon'
  | 'block-blast'
  | 'singularity'
  | 'kopatel'
  | 'bastion'
  | 'hate'
  | 'zuma';

export type Score = { name: string; score: number };
export type Move = { from: number; to: number; die: number };
export type Side = 0 | 1;

export type NardeMatch = {
  code: string;
  mode: 'queue' | 'private' | 'bot';
  status: 'waiting' | 'active' | 'finished';
  version: number;
  side: Side;
  opponent: string | null;
  turn: Side;
  points: number[];
  off: [number, number];
  dice: number[];
  rolled: number[];
  legal: Move[];
  lastMoves: Move[];
  botRolled?: number[];
  botMoves?: Move[];
  winner: Side | null;
  reason: 'resigned' | 'timeout' | 'borne_off' | null;
  pointsWon: number | null;
  ratingDelta: number | null;
  canClaim: boolean;
};

export type NardeAction =
  | { action: 'queue' | 'private' | 'bot' }
  | { action: 'join'; code: string }
  | { action: 'cancel' | 'roll' | 'resign' | 'timeout'; code: string; version: number }
  | ({ action: 'move'; code: string; version: number } & Move);
