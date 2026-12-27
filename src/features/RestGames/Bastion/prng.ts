export class DeterministicRandom {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  getState(): number {
    return this.state >>> 0;
  }

  setState(nextState: number): void {
    this.state = (nextState >>> 0) || 0x9e3779b9;
  }

  nextFloat(): number {
    let value = (this.state + 0x6d2b79f5) | 0;
    this.state = value >>> 0;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  nextRange(minInclusive: number, maxExclusive: number): number {
    return minInclusive + this.nextFloat() * (maxExclusive - minInclusive);
  }

  nextInt(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive <= minInclusive) {
      return minInclusive;
    }
    return minInclusive + Math.floor(this.nextFloat() * (maxInclusive - minInclusive + 1));
  }

  pickOne<T>(items: readonly T[]): T {
    return items[this.nextInt(0, items.length - 1)];
  }
}

export function deriveSeed(baseSeed: number, salt: number): number {
  let mixed = (baseSeed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x85ebca6b) >>> 0;
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35) >>> 0;
  return (mixed ^ (mixed >>> 16)) >>> 0;
}

export function roundFixed(value: number, precision = 100): number {
  return Math.round(value * precision) / precision;
}
