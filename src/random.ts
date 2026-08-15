export class SeededRandom {
  private state: number;
  constructor(seed: number) { this.state = seed >>> 0 || 0x6d2b79f5; }
  next(): number { let t = (this.state += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  int(max: number): number { return Math.floor(this.next() * max); }
  pick<T>(items: readonly T[]): T { return items[this.int(items.length)]!; }
  shuffle<T>(items: readonly T[]): T[] { const copy = [...items]; for (let i = copy.length - 1; i > 0; i--) { const j = this.int(i + 1); [copy[i], copy[j]] = [copy[j]!, copy[i]!]; } return copy; }
}
