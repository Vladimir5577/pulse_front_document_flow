export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive <= minInclusive) {
      return minInclusive;
    }
    return minInclusive + Math.floor(this.next() * (maxInclusive - minInclusive + 1));
  }

  pick<T>(candidates: readonly T[]): T {
    return candidates[Math.floor(this.next() * candidates.length) % candidates.length];
  }
}

export function computeTurnWind(seed: number, turnNumber: number): number {
  const mixed = ((seed ^ Math.imul(turnNumber, 2654435761)) & 0x7fffffff);
  const normalized = ((mixed % 2001) - 1000) / 1000;
  return Math.round(normalized * 1000) / 1000;
}
