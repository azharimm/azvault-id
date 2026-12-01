/**
 * Per-session brute-force backoff: 2s, 4s, 8s, 16s, then capped at 30s.
 * Purely client-side defence in depth (a local `.vault` can always be attacked
 * offline); it slows casual repeated guessing in this browser session.
 */
export const BASE_DELAY_MS = 2_000;
export const MAX_DELAY_MS = 30_000;

export class AttemptCooldown {
  private attempts = 0;
  private lockedUntil = 0;

  registerFailure(now = Date.now()): number {
    this.attempts += 1;
    const delay = Math.min(
      BASE_DELAY_MS * 2 ** (this.attempts - 1),
      MAX_DELAY_MS,
    );
    this.lockedUntil = now + delay;
    return delay;
  }

  registerSuccess(): void {
    this.attempts = 0;
    this.lockedUntil = 0;
  }

  remainingMs(now = Date.now()): number {
    return Math.max(0, this.lockedUntil - now);
  }

  isLocked(now = Date.now()): boolean {
    return this.remainingMs(now) > 0;
  }

  getAttempts(): number {
    return this.attempts;
  }
}