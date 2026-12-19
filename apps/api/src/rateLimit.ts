/** Sliding-window limiter, in memory, per key. Returns true when the key is over the limit. */
export function createRateLimiter(limit: number, windowMs = 60_000): (key: string) => boolean {
  const hits = new Map<string, number[]>();
  return (key) => {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    recent.push(now);
    hits.set(key, recent);
    return recent.length > limit;
  };
}
