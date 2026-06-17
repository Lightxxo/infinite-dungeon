export class RngService {
  private state: number;

  constructor(seed = Date.now()) {
    this.state = seed >>> 0;
  }

  next() {
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 0xffffffff;
  }

  int(min: number, max: number) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  pick<T>(items: T[]): T {
    return items[this.int(0, items.length - 1)];
  }

  weighted<T extends { dropWeight: number }>(items: T[]): T {
    const total = items.reduce((sum, item) => sum + item.dropWeight, 0);
    let roll = this.next() * total;
    for (const item of items) {
      roll -= item.dropWeight;
      if (roll <= 0) {
        return item;
      }
    }
    return items[items.length - 1];
  }

  chance(probability: number) {
    return this.next() <= probability;
  }
}
