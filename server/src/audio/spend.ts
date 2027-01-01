const TTS_CNY_PER_MILLION_CHARACTERS = 95;
const ASR_MAX_CNY_PER_HOUR = 7.5;

export function billableCharacters(text: string): number {
  let total = 0;
  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    if ((codePoint >= 0x4e00 && codePoint <= 0x9fff) || (codePoint >= 0x3400 && codePoint <= 0x4dbf)) {
      total += 3;
    } else if (
      (codePoint >= 0x3040 && codePoint <= 0x30ff) ||
      (codePoint >= 0x31f0 && codePoint <= 0x31ff)
    ) {
      total += 2.5;
    } else {
      total += 1;
    }
  }
  return total;
}

export function estimateTtsCostCny(text: string): number {
  return (billableCharacters(text) * TTS_CNY_PER_MILLION_CHARACTERS) / 1_000_000;
}

export function estimateGenCostCny(text: string): number {
  return estimateTtsCostCny(text);
}

export function estimateAsrCostCny(durationMs: number): number {
  return (Math.max(0, durationMs) / 3_600_000) * ASR_MAX_CNY_PER_HOUR;
}

export class SpendGuard {
  private spentCny = 0;
  private reservedCny = 0;

  constructor(
    private readonly maxRequestCny: number,
    private readonly maxTotalCny: number,
  ) {}

  reserve(estimatedCny: number): { commit(): void; release(): void } {
    if (estimatedCny > this.maxRequestCny) {
      throw new Error('Audio request exceeds the per-request spending limit.');
    }
    if (this.spentCny + this.reservedCny + estimatedCny > this.maxTotalCny) {
      throw new Error('Audio request exceeds the total spending limit.');
    }

    this.reservedCny += estimatedCny;
    let settled = false;
    const settle = (commit: boolean) => {
      if (settled) return;
      settled = true;
      this.reservedCny = Math.max(0, this.reservedCny - estimatedCny);
      if (commit) this.spentCny += estimatedCny;
    };
    return {
      commit: () => settle(true),
      release: () => settle(false),
    };
  }

  snapshot(): { spentCny: number; reservedCny: number; maxRequestCny: number; maxTotalCny: number } {
    return {
      spentCny: this.spentCny,
      reservedCny: this.reservedCny,
      maxRequestCny: this.maxRequestCny,
      maxTotalCny: this.maxTotalCny,
    };
  }
}
