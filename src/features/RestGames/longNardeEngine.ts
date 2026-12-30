import type { Move, NardeMatch, Side } from './types';

export type LocalNardeInternalState = {
  points: number[];
  off: [number, number];
  turn: Side;
  dice: number[];
  rolled: number[];
  headUsed: number;
  headLimit: number;
  first: [boolean, boolean];
  winner: Side | null;
  reason: 'resigned' | 'timeout' | 'borne_off' | null;
  pointsWon: number | null;
  lastMoves: Move[];
  botRolled: number[];
  botMoves: Move[];
  version: number;
};

function randomDie(): number {
  const randomBuffer = new Uint32Array(1);
  crypto.getRandomValues(randomBuffer);
  return 1 + (randomBuffer[0] % 6);
}

function cloneState(source: LocalNardeInternalState): LocalNardeInternalState {
  return {
    ...source,
    points: [...source.points],
    off: [source.off[0], source.off[1]],
    dice: [...source.dice],
    rolled: [...source.rolled],
    first: [source.first[0], source.first[1]],
    lastMoves: [...source.lastMoves],
    botRolled: [...source.botRolled],
    botMoves: [...source.botMoves],
  };
}

function trapsAllOpponentCheckers(
  state: LocalNardeInternalState,
  fromPoint: number,
  toPoint: number,
  sign: number,
): boolean {
  const opponent: Side = state.turn === 0 ? 1 : 0;
  if (state.off[opponent] > 0) {
    return false;
  }
  const points = [...state.points];
  points[fromPoint] -= sign;
  points[toPoint] += sign;
  let consecutiveOwnPoints = 0;
  for (let progress = 23; progress >= 0; progress -= 1) {
    const pointValue = sign * points[(opponent * 12 + progress) % 24];
    if (pointValue < 0) {
      return false;
    }
    consecutiveOwnPoints = pointValue > 0 ? consecutiveOwnPoints + 1 : 0;
    if (consecutiveOwnPoints === 6) {
      return true;
    }
  }
  return false;
}

function applySingleMove(state: LocalNardeInternalState, selectedMove: Move): LocalNardeInternalState {
  const next = cloneState(state);
  const side = next.turn;
  const sign = 1 - 2 * side;
  next.points[selectedMove.from] -= sign;
  if (selectedMove.to === -1) {
    next.off[side] += 1;
  } else {
    next.points[selectedMove.to] += sign;
  }
  if (selectedMove.from === side * 12) {
    next.headUsed += 1;
  }
  const dieIndex = next.dice.indexOf(selectedMove.die);
  if (dieIndex !== -1) {
    next.dice.splice(dieIndex, 1);
  }
  return next;
}

function enumerateCandidateMoves(state: LocalNardeInternalState): Move[] {
  if (state.dice.length === 0) {
    return [];
  }
  const side = state.turn;
  const head = side * 12;
  const sign = 1 - 2 * side;
  const occupiedOwnProgress: number[] = [];
  for (let progress = 0; progress < 24; progress += 1) {
    if (sign * state.points[(head + progress) % 24] > 0) {
      occupiedOwnProgress.push(progress);
    }
  }

  const uniqueDice = Array.from(new Set(state.dice));
  const candidateMoves: Move[] = [];
  for (const dieValue of uniqueDice) {
    for (const progress of occupiedOwnProgress) {
      if (progress === 0 && state.headUsed >= state.headLimit) {
        continue;
      }
      const fromPoint = (head + progress) % 24;
      const destinationProgress = progress + dieValue;
      if (destinationProgress >= 24) {
        if (
          occupiedOwnProgress[0] >= 18 &&
          (destinationProgress === 24 || progress === occupiedOwnProgress[0])
        ) {
          candidateMoves.push({ from: fromPoint, to: -1, die: dieValue });
        }
        continue;
      }
      const toPoint = (head + destinationProgress) % 24;
      if (sign * state.points[toPoint] < 0) {
        continue;
      }
      if (state.points[toPoint] === 0 && trapsAllOpponentCheckers(state, fromPoint, toPoint, sign)) {
        continue;
      }
      candidateMoves.push({ from: fromPoint, to: toPoint, die: dieValue });
    }
  }
  return candidateMoves;
}

function computeMaxPlayableDice(
  state: LocalNardeInternalState,
  memoCache: Map<string, number>,
): number {
  if (state.dice.length === 0) {
    return 0;
  }
  const sortedDice = [...state.dice].sort((left, right) => left - right);
  const cacheKey = `${state.points.join(',')}|${state.headUsed}|${sortedDice.join(',')}`;
  const cachedCount = memoCache.get(cacheKey);
  if (cachedCount !== undefined) {
    return cachedCount;
  }

  let bestCount = 0;
  const diceLimit = state.dice.length;
  for (const candidateMove of enumerateCandidateMoves(state)) {
    bestCount = Math.max(
      bestCount,
      1 + computeMaxPlayableDice(applySingleMove(state, candidateMove), memoCache),
    );
    if (bestCount === diceLimit) {
      break;
    }
  }
  memoCache.set(cacheKey, bestCount);
  return bestCount;
}

export function computeLocalLegalMoves(state: LocalNardeInternalState): Move[] {
  const memoCache = new Map<string, number>();
  let bestSequenceLength = 0;
  let bestSingleDie = 0;
  let legalOptions: Move[] = [];
  for (const candidateMove of enumerateCandidateMoves(state)) {
    const sequenceLength = 1 + computeMaxPlayableDice(applySingleMove(state, candidateMove), memoCache);
    const singleDieTiebreak = sequenceLength === 1 ? candidateMove.die : 0;
    if (
      sequenceLength > bestSequenceLength ||
      (sequenceLength === bestSequenceLength && singleDieTiebreak > bestSingleDie)
    ) {
      bestSequenceLength = sequenceLength;
      bestSingleDie = singleDieTiebreak;
      legalOptions = [];
    }
    if (sequenceLength === bestSequenceLength && singleDieTiebreak === bestSingleDie) {
      legalOptions.push(candidateMove);
    }
  }
  return legalOptions;
}

function advanceTurnIfNoMoves(state: LocalNardeInternalState): LocalNardeInternalState {
  if (enumerateCandidateMoves(state).length > 0) {
    return state;
  }
  const next = cloneState(state);
  next.first[next.turn] = false;
  next.turn = next.turn === 0 ? 1 : 0;
  next.dice = [];
  next.headUsed = 0;
  return next;
}

export function rollLocalNardeDice(
  state: LocalNardeInternalState,
  explicitDice?: [number, number],
): LocalNardeInternalState {
  const rolledPair: [number, number] = explicitDice ?? [randomDie(), randomDie()];
  const isDouble = rolledPair[0] === rolledPair[1];
  const next = cloneState(state);
  next.rolled = [...rolledPair];
  next.dice = isDouble
    ? [rolledPair[0], rolledPair[0], rolledPair[0], rolledPair[0]]
    : [...rolledPair];
  next.headLimit =
    next.first[next.turn] && isDouble && [3, 4, 6].includes(rolledPair[0]) ? 2 : 1;
  next.lastMoves = [];
  next.version += 1;
  return advanceTurnIfNoMoves(next);
}

export function applyLocalNardeMove(
  state: LocalNardeInternalState,
  selectedMove: Move,
): LocalNardeInternalState {
  const next = applySingleMove(state, selectedMove);
  next.lastMoves = [...state.lastMoves, selectedMove];
  next.version += 1;
  const activeSide = next.turn;
  if (next.off[activeSide] === 15) {
    next.winner = activeSide;
    next.reason = 'borne_off';
    next.pointsWon = next.off[activeSide === 0 ? 1 : 0] === 0 ? 2 : 1;
    next.dice = [];
    return next;
  }
  return advanceTurnIfNoMoves(next);
}

function evaluateBotPosition(state: LocalNardeInternalState): number {
  let score = 34 * state.off[1];
  let consecutiveRun = 0;
  let lowestProgress = 24;
  for (let progress = 0; progress < 24; progress += 1) {
    const boardIndex = (progress + 12) % 24;
    const botCount = -state.points[boardIndex];
    if (botCount > 0 && progress < lowestProgress) {
      lowestProgress = progress;
    }
    consecutiveRun = botCount > 0 ? consecutiveRun + 1 : 0;
    if (botCount > 0) {
      score += botCount * progress * 1.05;
      score += Math.min(5, consecutiveRun) * (progress < 18 ? 2.4 : 0.7);
      score -= Math.max(0, botCount - 3) * (progress === 0 ? 2.4 : progress >= 22 ? 1.4 : 0.65);
      for (let lookback = 1; lookback <= 6; lookback += 1) {
        const behindIndex = (boardIndex - lookback + 24) % 24;
        const playerBehind = state.points[behindIndex];
        if (playerBehind > 0 && behindIndex < 12) {
          score += Math.min(3, playerBehind) * 0.45;
        }
      }
    }
  }
  if (lowestProgress >= 18) {
    score += 14;
  }
  return score;
}

function searchBotValue(state: LocalNardeInternalState, depthRemaining: number): number {
  if (state.off[1] === 15) {
    return 10000;
  }
  if (depthRemaining <= 0 || state.dice.length === 0) {
    return evaluateBotPosition(state);
  }
  const candidates = enumerateCandidateMoves(state);
  if (candidates.length === 0) {
    return evaluateBotPosition(state);
  }
  let bestScore = -Infinity;
  for (const nextMove of candidates) {
    const branchScore = searchBotValue(applySingleMove(state, nextMove), depthRemaining - 1);
    if (branchScore > bestScore) {
      bestScore = branchScore;
    }
  }
  return bestScore;
}

export function runLocalComputerTurn(state: LocalNardeInternalState): LocalNardeInternalState {
  if (state.turn !== 1 || state.winner !== null) {
    return state;
  }
  let current = rollLocalNardeDice(state);
  const botRolled = [...current.rolled];
  const botMoves: Move[] = [];
  while (current.turn === 1 && current.winner === null) {
    const legalOptions = computeLocalLegalMoves(current);
    if (legalOptions.length === 0) {
      break;
    }
    let bestMove = legalOptions[0];
    let bestScore = -Infinity;
    for (const optionMove of legalOptions) {
      const optionScore = searchBotValue(applySingleMove(current, optionMove), 1);
      if (optionScore > bestScore) {
        bestScore = optionScore;
        bestMove = optionMove;
      }
    }
    botMoves.push(bestMove);
    current = applyLocalNardeMove(current, bestMove);
  }
  current.botRolled = botRolled;
  current.botMoves = botMoves;
  return current;
}

export function createLocalBotNardeState(startingSide?: Side): LocalNardeInternalState {
  const points = Array<number>(24).fill(0);
  points[0] = 15;
  points[12] = -15;
  const firstTurn: Side = startingSide ?? (randomDie() <= 3 ? 0 : 1);
  const initial: LocalNardeInternalState = {
    points,
    off: [0, 0],
    turn: firstTurn,
    dice: [],
    rolled: [],
    headUsed: 0,
    headLimit: 1,
    first: [true, true],
    winner: null,
    reason: null,
    pointsWon: null,
    lastMoves: [],
    botRolled: [],
    botMoves: [],
    version: 1,
  };
  return firstTurn === 1 ? runLocalComputerTurn(initial) : initial;
}

export function toLocalNardeMatchView(state: LocalNardeInternalState): NardeMatch {
  const isFinished = state.winner !== null;
  return {
    code: 'LOCALBOT',
    mode: 'bot',
    status: isFinished ? 'finished' : 'active',
    version: state.version,
    side: 0,
    opponent: 'Компьютер',
    turn: state.turn,
    points: state.points,
    off: state.off,
    dice: state.dice,
    rolled: state.rolled,
    legal: !isFinished && state.turn === 0 ? computeLocalLegalMoves(state) : [],
    lastMoves: state.lastMoves,
    botRolled: state.botRolled,
    botMoves: state.botMoves,
    winner: state.winner,
    reason: state.reason,
    pointsWon: state.pointsWon,
    ratingDelta: null,
    canClaim: false,
  };
}
