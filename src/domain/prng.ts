function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export class SeededPrng {
  private state: number;

  constructor(seed: string) {
    this.state = fnv1a32(seed) || 0x9e3779b9;
  }

  nextUint32(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }

  nextHex(length = 8): string {
    let out = "";
    while (out.length < length) {
      out += this.nextUint32().toString(16).padStart(8, "0");
    }
    return out.slice(0, length);
  }

  nextId(prefix: string): string {
    return `${prefix}-${this.nextHex(8)}`;
  }
}
