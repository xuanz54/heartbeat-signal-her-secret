/**
 * Visual QA helper. Boots Playwright against the running dev server, seeds localStorage
 * fixtures, and captures screenshots for manual review.
 *
 * Usage: npx tsx scripts/visual-check.ts [outDir]
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { CHAPTERS } from '../src/data/chapters';
import { CLUES } from '../src/data/clues';
import { ENDINGS, ENDING_MAP } from '../src/data/endings';
import { SCENES as SCENE_DEFS } from '../src/data/scenes';
import { STORY_NODE_MAP } from '../src/data/story';
import {
  GameEngine,
  buildSaveMeta,
  clone,
  createInitialMeta,
  createInitialState,
  makeSnapshot,
  type SlotKey,
} from '../src/engine/engine';
import { MemoryStorage, STORAGE_KEYS } from '../src/engine/storage';
import type { GameState, HeroId, MetaProgress, Settings } from '../src/engine/types';

const OUT = process.argv[2] ?? 'C:/Users/xuanz/AppData/Local/Temp/opencode/shots';
const BASE = 'http://127.0.0.1:5173/';
fs.mkdirSync(OUT, { recursive: true });

const FAST_SETTINGS: Settings = {
  textSpeed: 'instant',
  autoDelay: 1800,
  musicVolume: 0.6,
  sfxVolume: 0.75,
  muted: true,
  skipUnread: false,
  reduceMotion: false,
  showHints: true,
  typewriter: false,
};

const DEFAULT_SETTINGS: Settings = { ...FAST_SETTINGS, textSpeed: 'normal', typewriter: true };

type Seed = Record<string, string>;

function stateAt(nodeId: string, patch: Partial<GameState> = {}, name = '顾言'): GameState {
  const state = createInitialState(name);
  state.nodeId = nodeId;
  const sceneId = STORY_NODE_MAP[nodeId]?.scene;
  const scene = SCENE_DEFS.find((s) => s.id === sceneId);
  if (scene) {
    state.unlockedScenes = [scene.id];
    state.seenScenes = [scene.id];
  }
  Object.assign(state, patch);
  return state;
}

function heroStats(overrides: Partial<Record<HeroId, Partial<GameState['stats'][HeroId]>>>): GameState['stats'] {
  const stats = createInitialState().stats;
  for (const id of Object.keys(overrides) as HeroId[]) {
    Object.assign(stats[id], overrides[id]);
  }
  return stats;
}

function makeMeta(patch: Partial<MetaProgress> = {}): MetaProgress {
  return { ...createInitialMeta(), ...patch };
}

function saveOf(state: GameState, slot: SlotKey) {
  return { meta: buildSaveMeta(state, slot), state: clone(state) };
}

function seedWith(entries: Record<string, string>): Seed {
  return entries;
}

function encode(slot: SlotKey, state: GameState): [string, string] {
  const key = slot === 'auto' ? STORAGE_KEYS.autosave : STORAGE_KEYS.slot(Number(slot.replace('slot', '')));
  return [key, JSON.stringify(saveOf(state, slot))];
}

const allChapter1Scenes = CHAPTERS[0].scenes;
const linFinalState = stateAt('c8_lin_s3_choice_04', {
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

const progressMeta = makeMeta({
  unlockedEndings: ['lin_true', 'su_good', 'solo_ensemble', 'gu_bad'],
  unlockedScenes: [...allChapter1Scenes, 'c2_s1', 'c2_s2', 'c6_s1', 'c8_lin_s1', 'c8_lin_s2', 'c8_lin_s3'],
  collectedClues: CLUES.map((c) => c.id),
  completedRoutes: ['lin', 'su', 'solo'],
  playthroughs: 3,
  completedRuns: 4,
  bestEndingId: 'lin_true',
  sceneSnapshots: Object.fromEntries(
    [...allChapter1Scenes, 'c8_lin_s3'].map((id) => [id, makeSnapshot(stateAt(id === 'c8_lin_s3' ? 'c8_lin_s3_01' : `${id}_01`, { stats: linFinalState.stats, flags: { lin_route_key: true } }))]),
  ),
  endingSnapshots: {
    lin_true: makeSnapshot(linFinalState),
    su_good: makeSnapshot(stateAt('c8_su_s1_01', { route: 'su', stats: heroStats({ su: { favor: 24, trust: 15, intimacy: 6 } }) })),
    solo_ensemble: makeSnapshot(stateAt('c8_solo_s1_01', { route: 'solo', stats: linFinalState.stats, clues: CLUES.slice(0, 6).map((c) => c.id) })),
  },
  readNodes: Object.fromEntries(Object.keys(STORY_NODE_MAP).slice(0, 40).map((id) => [id, true as const])),
});

const progressSeed: Seed = {
  ...Object.fromEntries([encode('auto', linFinalState), encode('slot1', stateAt('c2_s1_01', { stats: linFinalState.stats, totalChoices: 12 })), encode('slot2', stateAt('c1_s3_04', { playerName: '顾言', route: null, totalChoices: 3 }))]),
  [STORAGE_KEYS.meta]: JSON.stringify(progressMeta),
  [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
};

interface Scene {
  name: string;
  seed?: Seed;
  viewport?: { width: number; height: number };
  fullPage?: boolean;
  run: (page: Page, context: BrowserContext) => Promise<void>;
}

async function newPage(browser: Browser, seed: Seed | undefined, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'zh-CN' });
  if (seed) {
    await context.addInitScript((entries) => {
      for (const [k, v] of Object.entries(entries)) window.localStorage.setItem(k, v);
    }, seed);
  }
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  return { context, page };
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  if (scrollWidth > innerWidth + 1) {
    throw new Error(`${label}: horizontal overflow (${scrollWidth}px > ${innerWidth}px)`);
  }
}

async function assertToastsClearOfHud(page: Page) {
  const boxes = await page.evaluate(() => ({
    toasts: Array.from(document.querySelectorAll('.toast'), (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    }),
    hud: Array.from(document.querySelectorAll('.hud-btn, .hud-scene'), (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    }),
  }));
  if (!boxes.toasts.length) throw new Error('expected at least one visible toast');
  for (const t of boxes.toasts) {
    for (const h of boxes.hud) {
      const overlap = t.left < h.right && t.right > h.left && t.top < h.bottom && t.bottom > h.top;
      if (overlap) throw new Error(`toast overlaps HUD: toast=${JSON.stringify(t)} hud=${JSON.stringify(h)}`);
    }
  }
}

async function dismissTitle(page: Page) {
  const title = page.getByTestId('chapter-title-card');
  if (await title.isVisible().catch(() => false)) {
    await title.click();
    await page.waitForTimeout(350);
  }
}

async function continueFromMenu(page: Page) {
  await page.getByRole('button', { name: /继续游戏/ }).click();
  await page.waitForTimeout(500);
}

const SCENES: Scene[] = [
  {
    name: '01-menu-fresh',
    run: async (page) => {
      await page.screenshot({ path: path.join(OUT, '01-menu-fresh.png') });
    },
  },
  {
    name: '02-menu-progress',
    seed: progressSeed,
    run: async (page) => {
      await page.screenshot({ path: path.join(OUT, '02-menu-progress.png') });
    },
  },
  {
    name: '03-newgame-modal',
    seed: { [STORAGE_KEYS.settings]: JSON.stringify(DEFAULT_SETTINGS) },
    run: async (page) => {
      await page.getByRole('button', { name: /开始新游戏/ }).click();
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT, '03-newgame-modal.png') });
    },
  },
  {
    name: '04-chapter-title',
    seed: { [STORAGE_KEYS.settings]: JSON.stringify(DEFAULT_SETTINGS) },
    run: async (page) => {
      await page.getByRole('button', { name: /开始新游戏/ }).click();
      await page.getByTestId('start-story').click();
      await page.waitForTimeout(550);
      await page.screenshot({ path: path.join(OUT, '04-chapter-title.png') });
    },
  },
  {
    name: '05-game-narrator',
    seed: { [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS) },
    run: async (page) => {
      await page.getByRole('button', { name: /开始新游戏/ }).click();
      await page.getByTestId('start-story').click();
      await dismissTitle(page);
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, '05-game-narrator.png') });
    },
  },
  {
    name: '06-game-speaker',
    seed: {
      ...Object.fromEntries([encode('auto', stateAt('c1_s3_04'))]),
      [STORAGE_KEYS.meta]: JSON.stringify(makeMeta()),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    run: async (page) => {
      await continueFromMenu(page);
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, '06-game-speaker.png') });
    },
  },
  {
    name: '07-game-choices',
    seed: {
      ...Object.fromEntries([encode('auto', stateAt('c1_s1_choice_01'))]),
      [STORAGE_KEYS.meta]: JSON.stringify(makeMeta()),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    run: async (page) => {
      await continueFromMenu(page);
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, '07-game-choices.png') });
    },
  },
  {
    name: '08-game-delta',
    seed: {
      ...Object.fromEntries([encode('auto', stateAt('c1_s1_choice_01'))]),
      [STORAGE_KEYS.meta]: JSON.stringify(makeMeta()),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    run: async (page) => {
      await continueFromMenu(page);
      await page.locator('[data-choice-id="c1_01_a"]').click();
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, '08-game-delta.png') });
    },
  },
  {
    name: '09-c6-timed-choices',
    seed: {
      ...Object.fromEntries([
        encode(
          'auto',
          stateAt('c6_s1_choice_01', {
            stats: heroStats({
              lin: { favor: 14, trust: 10, intimacy: 4 },
              su: { favor: 12, trust: 9, intimacy: 3 },
              gu: { favor: 11, trust: 9, intimacy: 2 },
              shen: { favor: 13, trust: 10, intimacy: 4 },
              tang: { favor: 12, trust: 9, intimacy: 3 },
            }),
            flags: { lin_route_key: true, su_route_key: true, gu_route_key: true, shen_route_key: true, tang_route_key: true },
            clues: ['offer', 'residency', 'buyout', 'score', 'contract'],
            totalChoices: 28,
          }),
        ),
      ]),
      [STORAGE_KEYS.meta]: JSON.stringify(makeMeta({ collectedClues: ['offer', 'residency', 'buyout', 'score', 'contract'] })),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    run: async (page) => {
      await continueFromMenu(page);
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(OUT, '09-c6-timed-choices.png') });
    },
  },
  {
    name: '10-chapter-summary',
    seed: {
      ...Object.fromEntries([
        encode(
          'auto',
          stateAt('c1_s4_09', {
            pendingSummary: {
              chapter: 1,
              nextNode: 'c2_s1_01',
              progress: {
                completed: true,
                choices: 11,
                favorGained: { lin: 6, su: 4, shen: 1 },
                trustGained: { lin: 5, su: 2 },
                intimacyGained: { lin: 2 },
                clues: 2,
              },
            },
            stats: heroStats({ lin: { favor: 11, trust: 9, intimacy: 3 }, su: { favor: 7, trust: 4, intimacy: 1 } }),
            totalChoices: 11,
          }),
        ),
      ]),
      [STORAGE_KEYS.meta]: JSON.stringify(makeMeta()),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    run: async (page) => {
      await continueFromMenu(page);
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, '10-chapter-summary.png') });
    },
  },
  {
    name: '11-settings-modal',
    seed: { [STORAGE_KEYS.settings]: JSON.stringify(DEFAULT_SETTINGS) },
    run: async (page) => {
      await page.getByRole('button', { name: '系统设置' }).click();
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT, '11-settings-modal.png') });
    },
  },
  {
    name: '12-load-panel',
    seed: progressSeed,
    run: async (page) => {
      await page.getByRole('button', { name: /读取存档/ }).click();
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT, '12-load-panel.png') });
    },
  },
  {
    name: '13-collection-characters',
    seed: progressSeed,
    run: async (page) => {
      await page.locator('.menu-nav-card').filter({ hasText: '角色图鉴' }).click();
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, '13-collection-characters.png') });
      await page.screenshot({ path: path.join(OUT, '13b-collection-characters-full.png'), fullPage: true });
    },
  },
  {
    name: '14-collection-review',
    seed: progressSeed,
    run: async (page) => {
      await page.locator('.menu-nav-card').filter({ hasText: '剧情回顾' }).click();
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(OUT, '14-collection-review.png') });
      await page.getByRole('tab', { name: /线索档案/ }).click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, '14b-collection-clues.png') });
    },
  },
  {
    name: '15-collection-endings',
    seed: progressSeed,
    run: async (page) => {
      await page.locator('.menu-nav-card').filter({ hasText: '结局收藏' }).click();
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, '15-collection-endings.png') });
      await page.getByTestId('ending-card-lin_true').click();
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT, '15b-ending-detail.png') });
    },
  },
  {
    name: '16-ending-new',
    seed: {
      ...Object.fromEntries([encode('auto', linFinalState)]),
      [STORAGE_KEYS.meta]: JSON.stringify(
        makeMeta({
          unlockedEndings: ['su_good', 'gu_bad'],
          unlockedScenes: ['c6_s1', 'c8_lin_s1', 'c8_lin_s2', 'c8_lin_s3'],
          collectedClues: ['offer', 'cassette', 'zhou_note'],
          sceneSnapshots: { c8_lin_s3: makeSnapshot(linFinalState) },
        }),
      ),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    run: async (page) => {
      await continueFromMenu(page);
      await page.locator('[data-choice-id="c8l_04_a"]').click();
      // Advance through the final beat until the ending gate resolves.
      for (let i = 0; i < 12; i++) {
        if (await page.getByTestId('ending-screen').isVisible().catch(() => false)) break;
        const cont = page.getByTestId('continue-btn');
        if (await cont.isVisible().catch(() => false)) await cont.click();
        await page.waitForTimeout(250);
      }
      await page.waitForTimeout(1100);
      await page.screenshot({ path: path.join(OUT, '16-ending-new.png') });
    },
  },
  {
    name: '17-ending-replay',
    seed: progressSeed,
    run: async (page) => {
      await page.locator('.menu-nav-card').filter({ hasText: '结局收藏' }).click();
      await page.getByTestId('ending-card-lin_true').click();
      await page.getByTestId('replay-ending').click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(OUT, '17-ending-replay.png') });
    },
  },
  {
    name: '18-mobile-menu',
    seed: progressSeed,
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await page.screenshot({ path: path.join(OUT, '18-mobile-menu.png'), fullPage: true });
    },
  },
  {
    name: '19-mobile-game',
    seed: {
      ...Object.fromEntries([encode('auto', stateAt('c1_s3_04'))]),
      [STORAGE_KEYS.meta]: JSON.stringify(makeMeta()),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await continueFromMenu(page);
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, '19-mobile-game.png') });
    },
  },
  {
    name: '20-mobile-c6',
    seed: {
      ...Object.fromEntries([
        encode(
          'auto',
          stateAt('c6_s1_choice_01', {
            stats: heroStats({
              lin: { favor: 14, trust: 10, intimacy: 4 },
              su: { favor: 12, trust: 9, intimacy: 3 },
              gu: { favor: 11, trust: 9, intimacy: 2 },
              shen: { favor: 13, trust: 10, intimacy: 4 },
              tang: { favor: 12, trust: 9, intimacy: 3 },
            }),
            flags: { lin_route_key: true, su_route_key: true, gu_route_key: true, shen_route_key: true, tang_route_key: true },
            clues: ['offer', 'residency', 'buyout', 'score', 'contract'],
          }),
        ),
      ]),
      [STORAGE_KEYS.meta]: JSON.stringify(makeMeta({ collectedClues: ['offer', 'residency', 'buyout', 'score', 'contract'] })),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await continueFromMenu(page);
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(OUT, '20-mobile-c6.png') });
    },
  },
  {
    name: '21-mobile-collection',
    seed: progressSeed,
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await page.locator('.menu-nav-card').filter({ hasText: '结局收藏' }).click();
      await page.waitForTimeout(700);
      await assertNoHorizontalOverflow(page, 'mobile endings');
      await page.screenshot({ path: path.join(OUT, '21-mobile-collection.png') });
    },
  },
  {
    name: '22-mobile-gallery',
    seed: progressSeed,
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await page.locator('.menu-nav-card').filter({ hasText: '角色图鉴' }).click();
      await page.waitForTimeout(800);
      await assertNoHorizontalOverflow(page, 'mobile gallery');
      await page.screenshot({ path: path.join(OUT, '22-mobile-gallery.png') });
    },
  },
  {
    name: '23-mobile-review',
    seed: progressSeed,
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await page.locator('.menu-nav-card').filter({ hasText: '剧情回顾' }).click();
      await page.waitForTimeout(700);
      await assertNoHorizontalOverflow(page, 'mobile review');
      await page.screenshot({ path: path.join(OUT, '23-mobile-review.png') });
    },
  },
  {
    name: '24-mobile-ending',
    seed: {
      ...Object.fromEntries([encode('auto', linFinalState)]),
      [STORAGE_KEYS.meta]: JSON.stringify(
        makeMeta({
          unlockedEndings: ['su_good', 'gu_bad'],
          unlockedScenes: ['c6_s1', 'c8_lin_s1', 'c8_lin_s2', 'c8_lin_s3'],
          collectedClues: ['offer', 'cassette', 'zhou_note'],
          sceneSnapshots: { c8_lin_s3: makeSnapshot(linFinalState) },
        }),
      ),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await continueFromMenu(page);
      await page.locator('[data-choice-id="c8l_04_a"]').click();
      for (let i = 0; i < 12; i++) {
        if (await page.getByTestId('ending-screen').isVisible().catch(() => false)) break;
        const cont = page.getByTestId('continue-btn');
        if (await cont.isVisible().catch(() => false)) await cont.click();
        await page.waitForTimeout(250);
      }
      await page.waitForTimeout(1100);
      await assertNoHorizontalOverflow(page, 'mobile ending');
      await page.screenshot({ path: path.join(OUT, '24-mobile-ending.png') });
    },
  },
  {
    name: '25-mobile-toast',
    seed: {
      ...Object.fromEntries([encode('auto', stateAt('c6_s1_choice_01', { totalChoices: 28 }))]),
      [STORAGE_KEYS.meta]: JSON.stringify(makeMeta()),
      [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS),
    },
    viewport: { width: 390, height: 844 },
    run: async (page) => {
      await continueFromMenu(page);
      await page.waitForTimeout(500);
      // Locked options stay clickable for keyboard/touch players (aria-disabled, not disabled) to surface the hint.
      await page.locator('[data-choice-id="c6_01_a"]').click({ force: true });
      await page.waitForTimeout(300);
      await assertToastsClearOfHud(page);
      await page.screenshot({ path: path.join(OUT, '25-mobile-toast.png') });
    },
  },
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const only = process.env.ONLY?.split(',').map((s) => s.trim());
  const results: { name: string; ok: boolean; errors: string[] }[] = [];
  for (const scene of SCENES) {
    if (only && !only.some((o) => scene.name.includes(o))) continue;
    const { context, page } = await newPage(browser, scene.seed, scene.viewport);
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    let ok = true;
    try {
      await scene.run(page, context);
    } catch (err) {
      ok = false;
      errors.push(`scenario: ${(err as Error).message}`);
      await page.screenshot({ path: path.join(OUT, `${scene.name}-FAILED.png`) }).catch(() => {});
    }
    await context.close();
    results.push({ name: scene.name, ok, errors });
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${scene.name}${errors.length ? `\n     ${errors.join('\n     ')}` : ''}`);
  }
  await browser.close();
  const failed = results.filter((r) => !r.ok || r.errors.length > 0);
  console.log(`\n${results.length - failed.length}/${results.length} scenarios clean. Screenshots: ${OUT}`);
  if (failed.length) process.exitCode = 1;
}

void main();
