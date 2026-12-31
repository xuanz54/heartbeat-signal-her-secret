import { test as base, expect, type Page } from '@playwright/test';
import { CHAPTERS } from '../../src/data/chapters';
import { CLUES } from '../../src/data/clues';
import { SCENES } from '../../src/data/scenes';
import { STORY_NODE_MAP } from '../../src/data/story';
import {
  buildSaveMeta,
  clone,
  createInitialMeta,
  createInitialState,
  makeSnapshot,
  type SlotKey,
} from '../../src/engine/engine';
import { STORAGE_KEYS } from '../../src/engine/storage';
import type { GameState, HeroId, MetaProgress, Settings } from '../../src/engine/types';

export { makeSnapshot };

/**
 * Playwright test extended with an automatic browser-error collector. Any uncaught exception or
 * console.error fails the test, so regressions cannot hide behind a green assertion.
 */
export const test = base.extend<{ browserErrors: string[] }>({
  browserErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
      });
      await use(errors);
      expect(errors, 'browser console/page errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

// ── Fixtures ─────────────────────────────────────────────────────────────────

export type Seed = Record<string, string>;

export const FAST_SETTINGS: Settings = {
  textSpeed: 'instant',
  autoDelay: 800,
  musicVolume: 0.6,
  sfxVolume: 0.75,
  muted: true,
  skipUnread: false,
  reduceMotion: false,
  showHints: true,
  typewriter: false,
};

export const DEFAULT_SETTINGS: Settings = {
  ...FAST_SETTINGS,
  textSpeed: 'normal',
  autoDelay: 1800,
  muted: false,
  typewriter: true,
};

export const LIN_FINAL_NODE = 'c8_lin_s3_choice_04';
export const ALL_CHAPTER_1_SCENES = CHAPTERS[0].scenes;

export function stateAt(nodeId: string, patch: Partial<GameState> = {}, name = '顾言'): GameState {
  const state = createInitialState(name);
  state.nodeId = nodeId;
  const sceneId = STORY_NODE_MAP[nodeId]?.scene;
  const scene = SCENES.find((s) => s.id === sceneId);
  if (scene) {
    state.unlockedScenes = [scene.id];
    state.seenScenes = [scene.id];
  }
  Object.assign(state, patch);
  return state;
}

export function heroStats(
  overrides: Partial<Record<HeroId, Partial<GameState['stats'][HeroId]>>>,
): GameState['stats'] {
  const stats = createInitialState().stats;
  for (const id of Object.keys(overrides) as HeroId[]) {
    Object.assign(stats[id], overrides[id]);
  }
  return stats;
}

export function makeMeta(patch: Partial<MetaProgress> = {}): MetaProgress {
  return { ...createInitialMeta(), ...patch };
}

export function encode(slot: SlotKey, state: GameState): [string, string] {
  const key = slot === 'auto' ? STORAGE_KEYS.autosave : STORAGE_KEYS.slot(Number(slot.replace('slot', '')));
  return [key, JSON.stringify({ meta: buildSaveMeta(state, slot), state: clone(state) })];
}

export function encodeSeed(entries: { state: GameState; slot: SlotKey }[], meta: MetaProgress, settings: Settings = FAST_SETTINGS): Seed {
  return {
    ...Object.fromEntries(entries.map(({ state, slot }) => encode(slot, state))),
    [STORAGE_KEYS.meta]: JSON.stringify(meta),
    [STORAGE_KEYS.settings]: JSON.stringify(settings),
  };
}

/** A mid-game state used by the ending flow and the collection tests. */
export function linFinalState(): GameState {
  return stateAt(LIN_FINAL_NODE, {
    route: 'lin',
    stats: heroStats({
      lin: { favor: 34, trust: 22, intimacy: 13 },
      su: { favor: 12, trust: 9, intimacy: 3 },
      gu: { favor: 8, trust: 6, intimacy: 2 },
      shen: { favor: 11, trust: 8, intimacy: 4 },
      tang: { favor: 9, trust: 8, intimacy: 2 },
    }),
    flags: { lin_route_key: true, route_lin: true, lin_true_ready: true },
    clues: ['offer', 'cassette', 'zhou_note'],
    totalChoices: 41,
    playTimeMs: 2_645_000,
  });
}

/** A rich collection: four endings, 12 clues, ten playable scenes and snapshots for replay. */
export function buildProgressSeed(opts: { excludeClues?: string[] } = {}) {
  const endingState = linFinalState();
  const collectedClues = CLUES.map((c) => c.id).filter((id) => !opts.excludeClues?.includes(id));
  const unlockedScenes = [...ALL_CHAPTER_1_SCENES, 'c2_s1', 'c2_s2', 'c6_s1', 'c8_lin_s1', 'c8_lin_s2', 'c8_lin_s3'];
  const meta = makeMeta({
    unlockedEndings: ['lin_true', 'su_good', 'solo_ensemble', 'gu_bad'],
    unlockedScenes,
    collectedClues,
    completedRoutes: ['lin', 'su', 'solo'],
    playthroughs: 3,
    completedRuns: 4,
    bestEndingId: 'lin_true',
    sceneSnapshots: Object.fromEntries(
      [...ALL_CHAPTER_1_SCENES, 'c8_lin_s3'].map((id) => [
        id,
        makeSnapshot(
          stateAt(id === 'c8_lin_s3' ? 'c8_lin_s3_01' : `${id}_01`, {
            stats: endingState.stats,
            flags: { lin_route_key: true },
          }),
        ),
      ]),
    ),
    endingSnapshots: {
      lin_true: makeSnapshot(endingState),
      su_good: makeSnapshot(
        stateAt('c8_su_s1_01', { route: 'su', stats: heroStats({ su: { favor: 24, trust: 15, intimacy: 6 } }) }),
      ),
      solo_ensemble: makeSnapshot(
        stateAt('c8_solo_s1_01', {
          route: 'solo',
          stats: endingState.stats,
          clues: CLUES.slice(0, 6).map((c) => c.id),
        }),
      ),
    },
    readNodes: Object.fromEntries(Object.keys(STORY_NODE_MAP).slice(0, 40).map((id) => [id, true as const])),
  });

  const seed = encodeSeed(
    [
      { slot: 'auto', state: endingState },
      { slot: 'slot1', state: stateAt('c2_s1_01', { stats: endingState.stats, totalChoices: 12 }) },
      { slot: 'slot2', state: stateAt('c1_s3_04', { playerName: '顾言', route: null, totalChoices: 3 }) },
    ],
    meta,
  );

  return { seed, meta, state: endingState };
}

/** A c6 route-lock state with optional per-hero readiness. */
export function c6Seed(readiness: Partial<Record<HeroId, { favor: number; trust: number; intimacy: number; key: boolean }>> = {}) {
  const stats = heroStats(
    Object.fromEntries(
      (Object.keys(readiness) as HeroId[]).map((id) => [id, readiness[id]]),
    ) as Partial<Record<HeroId, Partial<GameState['stats'][HeroId]>>>,
  );
  const flags: Record<string, boolean> = {};
  for (const id of Object.keys(readiness) as HeroId[]) {
    if (readiness[id]?.key) flags[`${id}_route_key`] = true;
  }
  const state = stateAt('c6_s1_choice_01', { stats, flags, totalChoices: 28 });
  const meta = makeMeta({ collectedClues: [], unlockedScenes: ['c6_s1'] });
  return encodeSeed([{ slot: 'auto', state }], meta);
}

// ── Browser helpers ──────────────────────────────────────────────────────────

export async function boot(page: Page, seed?: Seed) {
  if (seed) {
    await page.addInitScript((entries) => {
      for (const [key, value] of Object.entries(entries)) window.localStorage.setItem(key, value);
    }, seed);
  }
  await page.goto('/');
  await expect(page.locator('.app')).toBeVisible();
}

export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.locator('.toast').filter({ hasText: text }).first()).toBeVisible();
}

export async function dismissTitleIfPresent(page: Page) {
  const title = page.getByTestId('chapter-title-card');
  await page.waitForTimeout(120);
  if (await title.isVisible().catch(() => false)) {
    await title.click();
    await expect(title).toBeHidden();
  }
}

export async function continueFromMenu(page: Page) {
  await page.getByRole('button', { name: /继续游戏/ }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-screen', 'game');
}

export async function readAutosave(page: Page): Promise<{ meta: Record<string, unknown>; state: GameState } | null> {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  }, STORAGE_KEYS.autosave);
}

/** Drives a replay from start to finish by choosing the first available option and continuing. */
export async function driveReplayToEnd(page: Page, maxSteps = 60) {
  for (let i = 0; i < maxSteps; i++) {
    const inGame = await page
      .locator('.app[data-screen="game"]')
      .isVisible()
      .catch(() => false);
    if (!inGame) return;
    const replayBanner = page.getByTestId('replay-banner');
    if (!(await replayBanner.isVisible().catch(() => false))) return;

    const available = page.locator('.choice-btn[data-available="true"]');
    if ((await available.count()) > 0) {
      await available.first().click();
      await page.waitForTimeout(140);
      continue;
    }
    const cont = page.getByTestId('continue-btn');
    if (await cont.isVisible().catch(() => false)) {
      await cont.click();
      await page.waitForTimeout(140);
      continue;
    }
    const text = page.getByTestId('dialogue-text');
    if (await text.isVisible().catch(() => false)) {
      await text.click();
      await page.waitForTimeout(80);
      continue;
    }
    return;
  }
  throw new Error('driveReplayToEnd exceeded its step budget');
}
