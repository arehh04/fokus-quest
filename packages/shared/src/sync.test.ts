import { describe, expect, it } from 'vitest';
import {
  BACKOFF_MAX_MS,
  BACKOFF_MIN_MS,
  backoffDelayMs,
  canonicalJson,
  legacyPayloadHash,
  legacyPayloadSchema,
  mergeServerSnapshot,
  sanitizeLegacyProgress,
  snapshotMatchesLegacy,
  syncStatus,
  SYNC_STATUS_TEXT,
  type ServerSnapshot,
} from './sync';
import { ALL_LEVELS, LEVELS } from './data/content';
import { WORLDS } from './data/worlds';

describe('Property 13: backoff stays within bounds', () => {
  it('is at least 2 s, at most 5 min, and never decreases', () => {
    let prev = 0;
    for (let failures = 1; failures <= 200; failures++) {
      const d = backoffDelayMs(failures);
      expect(d).toBeGreaterThanOrEqual(BACKOFF_MIN_MS);
      expect(d).toBeLessThanOrEqual(BACKOFF_MAX_MS);
      expect(d).toBeGreaterThanOrEqual(prev);
      prev = d;
    }
    expect(backoffDelayMs(1)).toBe(2000);
    expect(backoffDelayMs(2)).toBe(4000);
    expect(backoffDelayMs(200)).toBe(300_000);
  });

  it('clamps nonsense inputs into range', () => {
    for (const n of [0, -5, 0.4, Number.NaN]) {
      const d = backoffDelayMs(n);
      expect(d).toBeGreaterThanOrEqual(BACKOFF_MIN_MS);
      expect(d).toBeLessThanOrEqual(BACKOFF_MAX_MS);
    }
  });
});

describe('Property 14: sync status is truthful', () => {
  it('shows "Progress saved to server" iff nothing is queued or rejected, no attempt runs and the last one succeeded', () => {
    for (const queued of [0, 1, 7]) {
      for (const rejected of [0, 2]) {
        for (const syncing of [false, true]) {
          for (const lastSyncOk of [null, false, true]) {
            const key = syncStatus({ queued, rejected, syncing, lastSyncOk });
            const expected = queued === 0 && rejected === 0 && !syncing && lastSyncOk === true;
            expect(key === 'saved_server').toBe(expected);
            if (rejected > 0) expect(key).toBe('rejected');
            else if (syncing) expect(key).toBe('pending');
            else if (queued > 0) expect(key).toBe('saved_local');
          }
        }
      }
    }
  });

  it('uses the exact wording from the requirements', () => {
    expect(SYNC_STATUS_TEXT).toEqual({
      saved_local: 'Saved on this device',
      pending: 'Sync pending',
      saved_server: 'Progress saved to server',
      rejected: 'Some progress could not be synced',
    });
  });
});

describe('Property 15: legacy import', () => {
  const lv = LEVELS[0]!.id;
  const lv2 = LEVELS[1]!.id;
  const world = WORLDS[WORLDS.length - 1]!.id;

  it('keeps only known levels and worlds, stars 0 to 3 and non-negative XP', () => {
    const out = sanitizeLegacyProgress({
      version: 1,
      xp: 120,
      stars: { [lv]: 3, [lv2]: 9, ghost: 1, neg: -1, frac: 1.5 },
      completed: [lv, 'ghost', 5, lv],
      revealed: [world, 'nowhere'],
      pendingReveal: 'x',
      settings: { sound: true },
    });
    expect(out).toEqual({ xp: 120, stars: { [lv]: 3 }, completed: [lv], revealed: [world] });
    expect(legacyPayloadSchema.safeParse(out).success).toBe(true);
  });

  it('turns every malformed input into an empty, valid payload', () => {
    for (const bad of [null, 'x', 7, [], {}, { version: 2, xp: 5 }, { version: 1, xp: -3, stars: 'no' }]) {
      const out = sanitizeLegacyProgress(bad);
      expect(out.xp).toBe(0);
      expect(out.completed).toEqual([]);
      expect(legacyPayloadSchema.safeParse(out).success).toBe(true);
    }
  });

  it('is stable: sanitising a sanitised payload changes nothing, and its hash ignores key order', async () => {
    const once = sanitizeLegacyProgress({ version: 1, xp: 40, stars: { [lv]: 2 }, completed: [lv], revealed: [] });
    const twice = sanitizeLegacyProgress({ version: 1, ...once });
    expect(twice).toEqual(once);
    const reordered = { revealed: once.revealed, completed: once.completed, stars: once.stars, xp: once.xp };
    expect(await legacyPayloadHash(reordered)).toBe(await legacyPayloadHash(once));
    expect(await legacyPayloadHash(once)).toMatch(/^[0-9a-f]{64}$/);
    expect(canonicalJson({ b: [1], a: 1 })).toBe('{"a":1,"b":[1]}');
  });

  it('matches a snapshot only when every valid field is present', () => {
    const payload = { xp: 40, stars: { [lv]: 2 }, completed: [lv, lv2], revealed: [world] };
    const snap: ServerSnapshot = {
      playerId: 'p',
      asOfSeq: 0,
      xpTotal: 40,
      levels: [
        { levelId: lv, unlocked: true, bestStars: 2, completions: 1 },
        { levelId: lv2, unlocked: true, bestStars: 0, completions: 1 },
      ],
      worlds: [{ worldId: world, state: 'preview', pendingReveal: false }],
    };
    expect(snapshotMatchesLegacy(snap, payload)).toBe(true);
    expect(snapshotMatchesLegacy({ ...snap, xpTotal: 39 }, payload)).toBe(false);
    expect(snapshotMatchesLegacy({ ...snap, levels: snap.levels.slice(1) }, payload)).toBe(false);
    expect(snapshotMatchesLegacy({ ...snap, levels: [{ ...snap.levels[0]!, bestStars: 1 }, snap.levels[1]!] }, payload)).toBe(false);
    expect(snapshotMatchesLegacy({ ...snap, worlds: [{ ...snap.worlds[0]!, state: 'hidden' }] }, payload)).toBe(false);
    // More on the server than imported is fine: rewards never shrink.
    expect(snapshotMatchesLegacy({ ...snap, xpTotal: 500 }, payload)).toBe(true);
  });
});

describe('mergeServerSnapshot (Req 11.1, 12.3)', () => {
  const lv = LEVELS[0]!.id;
  const lv2 = LEVELS[1]!.id;
  const clouded = WORLDS.find((w) => w.initial === 'clouded')!.id;
  const base = {
    version: 1 as const,
    xp: 30,
    stars: { [lv]: 2 },
    completed: [lv],
    revealed: [],
    pendingReveal: null,
    settings: { reducedMotion: null, sound: false, avatar: 1 },
  };
  const snap = (over: Partial<ServerSnapshot> = {}): ServerSnapshot => ({ playerId: 'p', asOfSeq: 1, xpTotal: 0, levels: [], worlds: [], ...over });

  it('adds what the server knows and keeps settings', () => {
    const out = mergeServerSnapshot(base, snap({
      xpTotal: 80,
      levels: [
        { levelId: lv, unlocked: true, bestStars: 3, completions: 2 },
        { levelId: lv2, unlocked: true, bestStars: 1, completions: 1 },
      ],
      worlds: [{ worldId: clouded, state: 'preview', pendingReveal: true }],
    }));
    expect(out).toMatchObject({ xp: 80, stars: { [lv]: 3, [lv2]: 1 }, completed: [lv, lv2], revealed: [clouded], pendingReveal: null });
    expect(out.settings).toEqual(base.settings);
  });

  it('never takes anything away and returns the same object when nothing changes', () => {
    const behind = snap({ xpTotal: 5, levels: [{ levelId: lv, unlocked: true, bestStars: 1, completions: 0 }, { levelId: 'ghost', unlocked: true, bestStars: 3, completions: 1 }] });
    expect(mergeServerSnapshot(base, behind)).toBe(base);
    expect(mergeServerSnapshot(base, snap())).toBe(base);
  });
});

describe('mergeServerSnapshot with a level list', () => {
  const lv = (id: string) => ({ levelId: id, unlocked: true, bestStars: 2, completions: 1 });
  const snap: ServerSnapshot = {
    playerId: 'p',
    asOfSeq: 1,
    xpTotal: 100,
    levels: [lv('faith-village-1'), lv('faith-village-6'), lv('faith-village-10')],
    worlds: [],
  };
  const local = {
    version: 1 as const,
    xp: 0,
    stars: {},
    completed: [],
    revealed: [],
    pendingReveal: null,
    settings: { reducedMotion: null, sound: false, avatar: 0 },
  };

  it('drops levels 6 to 10 with the default list', () => {
    const out = mergeServerSnapshot(local, snap);
    expect(out.completed).toEqual(['faith-village-1']);
    expect(Object.keys(out.stars)).toEqual(['faith-village-1']);
  });

  it('keeps levels 6 to 10 with ALL_LEVELS', () => {
    const out = mergeServerSnapshot(local, snap, ALL_LEVELS);
    expect(out.completed).toEqual(['faith-village-1', 'faith-village-6', 'faith-village-10']);
    expect(out.stars['faith-village-6']).toBe(2);
  });
});
