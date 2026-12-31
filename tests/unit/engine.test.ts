import { describe, expect, it } from 'vitest';
import { CHARACTERS, HERO_IDS } from '../../src/data/characters';
import { CLUES } from '../../src/data/clues';
import { ENDINGS, ENDINGS_BY_ROUTE, ENDING_MAP } from '../../src/data/endings';
import { SCENES, SCENE_MAP } from '../../src/data/scenes';
import { ENTRY_NODE_ID, STORY_NODES, STORY_NODE_MAP } from '../../src/data/story';
import { evaluateCondition, type ConditionContext } from '../../src/engine/conditions';
import {
  GameEngine,
  applyEffects,
  clone,
  createInitialState,
  isChoiceAvailable,
  makeSnapshot,
  resolveEndingForState,
  type SlotKey,
} from '../../src/engine/engine';
import { MemoryStorage, STORAGE_KEYS, safeParse } from '../../src/engine/storage';
import type { Effects, GameState, HeroId, MetaProgress } from '../../src/engine/types';

// ── Helpers ──────────────────────────────────────────────────────────────────

function ctx(overrides: Partial<ConditionContext> = {}): ConditionContext {
  const base = createInitialState();
  return {
    stats: base.stats,
    flags: base.flags,
    clues: base.clues,
    route: base.route,
    bonds: base.bonds,
    ...overrides,
  };
}

function freshEngine() {
  const storage = new MemoryStorage();
  const engine = new GameEngine(storage);
  return { engine, storage };
}

function setStats(state: GameState, hero: HeroId, patch: Partial<GameState['stats'][HeroId]>) {
  Object.assign(state.stats[hero], patch);
}

/** Place an engine's state at a node (simulating a loaded save) and refresh its autosave. */
function placeAt(engine: GameEngine, nodeId: string, patch: Partial<GameState> = {}) {
  engine.state.nodeId = nodeId;
  engine.state.status = 'playing';
  engine.state.endingId = null;
  engine.state.pendingSummary = null;
  Object.assign(engine.state, patch);
}

function endingState(route: 'lin' | 'su' | 'gu' | 'shen' | 'tang' | 'solo', kind: 'true' | 'good' | 'bad' | 'ensemble'): GameState {
  const state = createInitialState('测试员');
  state.route = route;
  if (route !== 'solo') {
    if (kind === 'true') {
      state.stats[route] = { favor: 30, trust: 20, intimacy: 10 };
      state.flags[`${route}_true_ready`] = true;
    } else if (kind === 'good') {
      state.stats[route] = { favor: 22, trust: 14, intimacy: 4 };
    } else {
      state.stats[route] = { favor: 8, trust: 4, intimacy: 1 };
    }
  } else if (kind === 'ensemble') {
    for (const id of HERO_IDS) state.stats[id] = { favor: 10, trust: 8, intimacy: 0 };
    state.clues = CLUES.slice(0, 4).map((c) => c.id);
    state.flags.solo_ensemble_invite = true;
    state.flags.solo_ensemble_ready = true;
    state.flags.solo_finale_together = true;
  } else {
    state.clues = CLUES.slice(0, 2).map((c) => c.id);
  }
  return state;
}

function metaWithoutTimestamp(meta: MetaProgress) {
  const { lastPlayedAt: _ignored, ...rest } = meta;
  return clone(rest);
}

const LIN_FINAL_NODE = 'c8_lin_s3_choice_04';

function reachLinTrue(engine: GameEngine): void {
  placeAt(engine, LIN_FINAL_NODE, {
    route: 'lin',
    stats: {
      lin: { favor: 34, trust: 22, intimacy: 13 },
      su: { favor: 0, trust: 0, intimacy: 0 },
      gu: { favor: 0, trust: 0, intimacy: 0 },
      shen: { favor: 0, trust: 0, intimacy: 0 },
      tang: { favor: 0, trust: 0, intimacy: 0 },
    },
    flags: { lin_route_key: true, route_lin: true },
  });
  const chosen = engine.choose('c8l_04_a');
  expect(chosen.some((e) => e.type === 'choice')).toBe(true);
  // c8_lin_s3_05a → c8_lin_s3_06 → c8_lin_s3_gate (ending resolution)
  let endingEvents: ReturnType<GameEngine['advance']> = [];
  for (let i = 0; i < 5 && engine.state.status !== 'ended'; i++) {
    endingEvents = engine.advance();
  }
  expect(endingEvents.some((e) => e.type === 'ending')).toBe(true);
}

/** Drives a replay until it ends, choosing the first available option at choices. */
function driveReplay(engine: GameEngine) {
  const encountered: string[] = [];
  let guard = 0;
  while (engine.state.isReplay && guard++ < 200) {
    const node = engine.getCurrentNode();
    encountered.push(node.id);
    if (node.choices?.length) {
      const pick = node.choices.find((c) => isChoiceAvailable(engine.state, c));
      if (!pick) throw new Error(`Replay stuck at choice node ${node.id}`);
      engine.choose(pick.id);
    } else {
      engine.advance();
    }
  }
  return encountered;
}

// ── Conditions ───────────────────────────────────────────────────────────────

describe('evaluateCondition', () => {
  it('treats an undefined condition as always true', () => {
    expect(evaluateCondition(undefined, ctx())).toBe(true);
  });

  it('evaluates stat comparisons with all five operators', () => {
    const c = ctx();
    c.stats.lin = { favor: 12, trust: 7, intimacy: 3 };
    expect(evaluateCondition({ stat: ['lin', 'favor'], op: 'gte', value: 12 }, c)).toBe(true);
    expect(evaluateCondition({ stat: ['lin', 'favor'], op: 'gt', value: 12 }, c)).toBe(false);
    expect(evaluateCondition({ stat: ['lin', 'trust'], op: 'lte', value: 7 }, c)).toBe(true);
    expect(evaluateCondition({ stat: ['lin', 'trust'], op: 'lt', value: 7 }, c)).toBe(false);
    expect(evaluateCondition({ stat: ['lin', 'intimacy'], op: 'eq', value: 3 }, c)).toBe(true);
    // Missing hero/stat falls back to 0.
    expect(evaluateCondition({ stat: ['tang', 'favor'], op: 'eq', value: 0 }, c)).toBe(true);
    expect(evaluateCondition({ stat: ['tang', 'favor'], op: 'gt', value: 0 }, c)).toBe(false);
  });

  it('combines all / any / not recursively', () => {
    const c = ctx({ flags: { route_lin: true }, clues: ['offer'], route: 'lin' });
    const yes = { flag: 'route_lin' } as const;
    const no = { info: 'buyout' } as const;
    const hasOffer = { info: 'offer' } as const;
    expect(evaluateCondition({ all: [yes, hasOffer] }, c)).toBe(true);
    expect(evaluateCondition({ all: [yes, no] }, c)).toBe(false);
    expect(evaluateCondition({ any: [no, hasOffer] }, c)).toBe(true);
    expect(evaluateCondition({ any: [no, { flag: 'nope' }] }, c)).toBe(false);
    expect(evaluateCondition({ not: no }, c)).toBe(true);
    expect(evaluateCondition({ not: { all: [yes, hasOffer] } }, c)).toBe(false);
    expect(evaluateCondition({ any: [] }, c)).toBe(false);
    expect(evaluateCondition({ all: [] }, c)).toBe(true);
  });

  it('checks flags, clues, route, routeIn, bonds, clue count and every-hero minimums', () => {
    const c = ctx({
      flags: { route_lin: true, lin_route_key: true },
      clues: ['offer', 'cassette', 'score'],
      route: 'lin',
      bonds: { lin_gu: -4, su_tang: 12 },
      stats: {
        lin: { favor: 10, trust: 8, intimacy: 2 },
        su: { favor: 10, trust: 8, intimacy: 0 },
        gu: { favor: 11, trust: 9, intimacy: 0 },
        shen: { favor: 10, trust: 8, intimacy: 0 },
        tang: { favor: 10, trust: 8, intimacy: 0 },
      },
    });
    expect(evaluateCondition({ flag: 'route_lin' }, c)).toBe(true);
    expect(evaluateCondition({ flag: 'missing' }, c)).toBe(false);
    expect(evaluateCondition({ info: 'offer' }, c)).toBe(true);
    expect(evaluateCondition({ info: 'contract' }, c)).toBe(false);
    expect(evaluateCondition({ route: 'lin' }, c)).toBe(true);
    expect(evaluateCondition({ route: 'su' }, c)).toBe(false);
    expect(evaluateCondition({ routeIn: ['su', 'lin'] }, c)).toBe(true);
    expect(evaluateCondition({ routeIn: ['su', 'gu'] }, c)).toBe(false);
    expect(evaluateCondition({ routeIn: ['lin'] }, ctx({ route: null }))).toBe(false);
    expect(evaluateCondition({ bondAtLeast: ['su_tang', 10] }, c)).toBe(true);
    expect(evaluateCondition({ bondAtLeast: ['lin_gu', 0] }, c)).toBe(false);
    expect(evaluateCondition({ bondAtLeast: ['missing', 0] }, c)).toBe(true);
    expect(evaluateCondition({ clueCountAtLeast: 3 }, c)).toBe(true);
    expect(evaluateCondition({ clueCountAtLeast: 4 }, c)).toBe(false);
    expect(evaluateCondition({ everyHeroAtLeast: { favor: 10, trust: 8 } }, c)).toBe(true);
    c.stats.tang.trust = 7;
    expect(evaluateCondition({ everyHeroAtLeast: { favor: 10, trust: 8 } }, c)).toBe(false);
    // Only specified keys are required.
    expect(evaluateCondition({ everyHeroAtLeast: { favor: 10 } }, c)).toBe(true);
    c.stats.su.favor = 9;
    expect(evaluateCondition({ everyHeroAtLeast: { favor: 10 } }, c)).toBe(false);
  });
});

// ── Effects ──────────────────────────────────────────────────────────────────

describe('applyEffects', () => {
  it('returns an empty outcome when there are no effects', () => {
    const state = createInitialState();
    const out = applyEffects(state, undefined);
    expect(out).toEqual({ deltas: {}, newFlags: [], newClues: [], bondDeltas: {}, routeChanged: null });
  });

  it('applies stat changes and reports only the real delta', () => {
    const state = createInitialState();
    const out = applyEffects(state, { stats: { lin: { favor: 5, trust: 3, intimacy: 2 } } });
    expect(state.stats.lin).toEqual({ favor: 5, trust: 3, intimacy: 2 });
    expect(out.deltas).toEqual({ lin: { favor: 5, trust: 3, intimacy: 2 } });
    // Zero changes are ignored.
    const zero = applyEffects(state, { stats: { lin: { favor: 0 } } });
    expect(zero.deltas).toEqual({});
  });

  it('clamps stats to 0–100 and reports the clamped amount', () => {
    const state = createInitialState();
    setStats(state, 'su', { favor: 98, trust: 1, intimacy: 100 });
    const out = applyEffects(state, { stats: { su: { favor: 10, trust: -5, intimacy: 5 }, gu: { favor: 7 } } });
    expect(state.stats.su).toEqual({ favor: 100, trust: 0, intimacy: 100 });
    expect(out.deltas).toEqual({ su: { favor: 2, trust: -1 }, gu: { favor: 7 } });
    // A delta that clamps to zero is not reported, but the hero still got a real change.
    expect(state.stats.gu.favor).toBe(7);
    // Pushing beyond a boundary reports no delta at all.
    const saturated = applyEffects(state, { stats: { su: { favor: 5, trust: -3, intimacy: 1 } } });
    expect(saturated.deltas).toEqual({});
  });

  it('records new flags once and ignores repeats', () => {
    const state = createInitialState();
    const first = applyEffects(state, { flags: ['lin_route_key', 'route_lin'] });
    expect(first.newFlags).toEqual(['lin_route_key', 'route_lin']);
    expect(state.flags.lin_route_key).toBe(true);
    const second = applyEffects(state, { flags: ['lin_route_key', 'lin_true_ready'] });
    expect(second.newFlags).toEqual(['lin_true_ready']);
  });

  it('collects valid clues once and silently drops unknown clue ids', () => {
    const state = createInitialState();
    const first = applyEffects(state, { info: ['offer', 'not-a-clue', 'cassette', 'offer'] });
    expect(first.newClues).toEqual(['offer', 'cassette']);
    expect(state.clues).toEqual(['offer', 'cassette']);
    const second = applyEffects(state, { info: ['offer', 'residency'] });
    expect(second.newClues).toEqual(['residency']);
  });

  it('clamps bonds to −100..100 and reports real changes', () => {
    const state = createInitialState();
    state.bonds.lin_gu = 5;
    state.bonds.su_tang = 0;
    state.bonds.gu_shen = 0;
    const out = applyEffects(state, { bonds: { lin_gu: -9, su_tang: 200, gu_shen: -500 } });
    expect(state.bonds.lin_gu).toBe(-4);
    expect(state.bonds.su_tang).toBe(100);
    expect(state.bonds.gu_shen).toBe(-100);
    expect(out.bondDeltas).toEqual({ lin_gu: -9, su_tang: 100, gu_shen: -100 });
    const again = applyEffects(state, { bonds: { su_tang: 10, gu_shen: -10 } });
    expect(again.bondDeltas).toEqual({});
  });

  it('changes the route and reports routeChanged only when different', () => {
    const state = createInitialState();
    const first = applyEffects(state, { route: 'lin' });
    expect(first.routeChanged).toBe('lin');
    expect(state.route).toBe('lin');
    const same = applyEffects(state, { route: 'lin' });
    expect(same.routeChanged).toBeNull();
    const next = applyEffects(state, { route: 'solo' });
    expect(next.routeChanged).toBe('solo');
    expect(state.route).toBe('solo');
  });
});

// ── Engine: choices & timeouts ───────────────────────────────────────────────

describe('GameEngine choices', () => {
  it('chooses an available option, applies effects and moves to the next node', () => {
    const { engine, storage } = freshEngine();
    engine.startNewGame('测试员');
    placeAt(engine, 'c1_s1_choice_01');

    const events = engine.choose('c1_01_a');
    expect(events.some((e) => e.type === 'choice')).toBe(true);
    expect(events.some((e) => e.type === 'node')).toBe(true);
    expect(engine.state.nodeId).toBe('c1_s1_05a');
    expect(engine.state.stats.lin).toEqual({ favor: 2, trust: 2, intimacy: 0 });
    expect(engine.state.flags.lin_helped_poster).toBe(true);
    expect(engine.state.totalChoices).toBe(1);
    expect(engine.state.choicesTaken.c1_s1_choice_01.optionId).toBe('c1_01_a');
    expect(engine.state.history.some((h) => h.speaker === 'choice' && h.text.includes('先救人'))).toBe(true);
    expect(engine.state.chapterProgress[1].choices).toBe(1);
    expect(engine.state.chapterProgress[1].favorGained.lin).toBe(2);
    expect(engine.state.chapterProgress[1].trustGained.lin).toBe(2);
    // Autosave now holds the new node.
    const autosave = safeParse<{ state: GameState }>(storage.getItem(STORAGE_KEYS.autosave));
    expect(autosave?.state.nodeId).toBe('c1_s1_05a');
  });

  it('rejects unknown options and locked options without changing state', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    placeAt(engine, 'c6_s1_choice_01');
    const before = clone(engine.state);

    expect(engine.choose('does-not-exist')).toEqual([]);
    // All five heroine routes are locked without stats / key flags; only the solo path is open.
    expect(engine.choose('c6_01_a')).toEqual([]);
    expect(engine.state).toEqual(before);

    // Ending states and non-choice nodes also reject choices.
    engine.state.status = 'ended';
    expect(engine.choose('c6_01_f')).toEqual([]);
    engine.state.status = 'playing';
    engine.state.nodeId = 'c1_s1_01';
    expect(engine.choose('c6_01_f')).toEqual([]);
  });

  it('lists all six options at the route lock, locks five and keeps the solo option available', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    placeAt(engine, 'c6_s1_choice_01');
    const list = engine.getChoicePresentation();
    expect(list).toHaveLength(6);
    expect(list.every((p) => p.visible)).toBe(true);
    expect(list.filter((p) => p.available).map((p) => p.choice.id)).toEqual(['c6_01_f']);
    expect(list.find((p) => p.choice.id === 'c6_01_a')?.choice.hint).toContain('林知夏');

    // Give Lin exactly the required values + key flag.
    setStats(engine.state, 'lin', { favor: 10, trust: 7 });
    engine.state.flags.lin_route_key = true;
    expect(engine.getChoicePresentation().find((p) => p.choice.id === 'c6_01_a')?.available).toBe(true);
    expect(engine.getChoicePresentation().filter((p) => p.available)).toHaveLength(2);
  });

  it('only shows hidden options when their condition is satisfied', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    placeAt(engine, 'c7_gu_s3_choice_06');
    const locked = engine.getChoicePresentation().find((p) => p.choice.id === 'c7g_06_d');
    expect(locked).toBeDefined();
    expect(locked?.visible).toBe(false);
    expect(locked?.available).toBe(false);
    expect(engine.choose('c7g_06_d')).toEqual([]);

    engine.state.clues = ['clause', 'buyout'];
    const unlocked = engine.getChoicePresentation().find((p) => p.choice.id === 'c7g_06_d');
    expect(unlocked).toBeDefined();
    expect(unlocked?.visible).toBe(true);
    expect(unlocked?.available).toBe(true);
  });

  it('choosing a route option sets the route, emits a toast and enters the route scene', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    placeAt(engine, 'c6_s1_choice_01');
    const events = engine.choose('c6_01_f');
    const toasts = events.filter((e) => e.type === 'toast');
    expect(toasts.some((t) => t.type === 'toast' && t.tone === 'pink' && t.message.includes('留在白塔'))).toBe(true);
    expect(engine.state.route).toBe('solo');
    expect(engine.state.flags.route_solo).toBe(true);
    expect(SCENE_MAP[engine.getCurrentNode().scene].chapter).toBe(6);
    expect(engine.state.nodeId).toBe('c6_solo_s1_01');
  });

  it('timeout picks the timeout option and warns the player', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    placeAt(engine, 'c6_s1_choice_01');
    const events = engine.timeout();
    expect(events[0]).toMatchObject({ type: 'toast', message: expect.stringContaining('时间到') });
    expect(engine.state.choicesTaken.c6_s1_choice_01.optionId).toBe('c6_01_f');
    expect(engine.state.route).toBe('solo');
    expect(engine.getCurrentNode().id).toBe('c6_solo_s1_01');

    // If there is no timed choice on the node, timeout is a no-op.
    engine.state.nodeId = 'c1_s1_01';
    expect(engine.timeout()).toEqual([]);
  });

  it('emits clue and true-ready toasts for relevant choices', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    placeAt(engine, 'c1_s2_choice_04');
    const clueEvents = engine.choose('c1_04_a');
    expect(clueEvents.some((e) => e.type === 'toast' && e.message.includes('获得线索'))).toBe(true);
    expect(engine.state.clues).toContain('cassette');
    expect(engine.meta.collectedClues).toContain('cassette');

    placeAt(engine, LIN_FINAL_NODE);
    setStats(engine.state, 'lin', { favor: 28, trust: 18, intimacy: 8 });
    const readyEvents = engine.choose('c8l_04_a');
    expect(readyEvents.some((e) => e.type === 'toast' && e.message.includes('答案'))).toBe(true);
    expect(engine.state.flags.lin_true_ready).toBe(true);
  });
});

// ── Engine: flow, chapters & persistence ─────────────────────────────────────

describe('GameEngine flow and saves', () => {
  it('advance walks linear nodes, marks them read and refuses on choice/ended nodes', () => {
    const { engine } = freshEngine();
    engine.startNewGame('顾言');
    expect(engine.state.nodeId).toBe(ENTRY_NODE_ID);
    const firstId = engine.state.nodeId;

    let events = engine.advance();
    expect(events.some((e) => e.type === 'node')).toBe(true);
    expect(engine.state.nodeId).toBe('c1_s1_02');
    expect(engine.isNodeRead(firstId)).toBe(true);

    // Walking further reaches the first choice; advance is then a no-op.
    let guard = 0;
    while (!engine.getCurrentNode().choices && guard++ < 20) engine.advance();
    expect(engine.getCurrentNode().id).toBe('c1_s1_choice_01');
    const held = clone(engine.state);
    expect(engine.advance()).toEqual([]);
    expect(engine.state).toEqual(held);

    engine.state.status = 'ended';
    expect(engine.advance()).toEqual([]);
  });

  it('shows a chapter summary once at a chapter boundary and waits for confirmation', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    placeAt(engine, 'c1_s4_09');
    expect(STORY_NODE_MAP.c1_s4_09.chapterEnd).toBe(true);

    const events = engine.advance();
    const summaryEvent = events.find((e) => e.type === 'chapterSummary');
    expect(summaryEvent).toBeDefined();
    expect(engine.state.nodeId).toBe('c1_s4_09');
    expect(engine.state.pendingSummary?.chapter).toBe(1);
    expect(engine.state.pendingSummary?.nextNode).toBe('c2_s1_01');
    expect(engine.state.pendingSummary?.progress.completed).toBe(true);
    // While the summary is pending, advancing again consumes pendingSummary and enters chapter 2.
    const crossing = engine.advance();
    expect(crossing.some((e) => e.type === 'node')).toBe(true);
    expect(engine.state.nodeId).toBe('c2_s1_01');
    expect(engine.state.pendingSummary).toBeNull();

    // Once in chapter 2, advance no longer emits a chapter 1 summary.
    const nextEvents = engine.advance();
    expect(nextEvents.some((e) => e.type === 'chapterSummary')).toBe(false);
  });

  it('saves and loads manual slots round-trip, and continueGame prefers autosave', () => {
    const { engine, storage } = freshEngine();
    expect(engine.loadSlot('slot1')).toBeNull();
    expect(engine.continueGame()).toBeNull();
    expect(engine.getLatestSave()).toBeNull();

    engine.startNewGame('存档测试');
    placeAt(engine, 'c1_s1_choice_01');
    engine.choose('c1_01_b');
    const savedNode = engine.state.nodeId;
    const savedSnapshot = clone(engine.state);

    const events = engine.saveManual(2);
    expect(events).toEqual([{ type: 'saved', slot: 'slot2' }]);
    expect(engine.saveManual(0)).toEqual([]);
    expect(engine.saveManual(4)).toEqual([]);
    expect(engine.getSaveSlots().find((s) => s.key === 'slot2')?.save?.meta.chapter).toBe(1);

    // Diverge after saving.
    engine.state.nodeId = 'c4_s1_01';
    engine.state.stats.lin.favor = 99;
    engine.saveManual(1);
    expect(engine.getSaveSlots().find((s) => s.key === 'slot1')?.save?.meta.playerName).toBe('存档测试');

    const loaded = engine.loadSlot('slot2');
    expect(loaded?.some((e) => e.type === 'node')).toBe(true);
    expect(engine.state.nodeId).toBe(savedNode);
    expect(engine.state.stats).toEqual(savedSnapshot.stats);
    expect(engine.state.flags).toEqual(savedSnapshot.flags);
    expect(engine.state.choicesTaken).toEqual(savedSnapshot.choicesTaken);
    expect(engine.state.totalChoices).toBe(1);

    // Autosave is rewritten on load and now matches slot 2.
    expect(safeParse<{ state: GameState }>(storage.getItem(STORAGE_KEYS.autosave))?.state.nodeId).toBe(savedNode);

    const deleted = engine.deleteSlot('slot1');
    expect(deleted).toBeUndefined();
    expect(engine.getSlot('slot1')).toBeNull();
    expect(engine.loadSlot('slot1')).toBeNull();

    // A newer manual save without autosave can still be continued.
    storage.removeItem(STORAGE_KEYS.autosave);
    const cont = engine.continueGame();
    expect(cont?.some((e) => e.type === 'node')).toBe(true);
    expect(engine.hasAutosave()).toBe(true);
  });

  it('restores autosave on a fresh engine and sanitizes replay fields', () => {
    const storage = new MemoryStorage();
    const first = new GameEngine(storage);
    first.startNewGame('重启测试');
    placeAt(first, 'c1_s1_choice_01');
    first.choose('c1_01_c');
    first.saveManual(1);
    // Simulate a tampered/legacy save that still carries replay fields.
    const raw = safeParse<{ meta: MetaProgress; state: GameState }>(storage.getItem(STORAGE_KEYS.slot(1)));
    expect(raw).not.toBeNull();
    raw!.state.isReplay = true;
    raw!.state.replaySceneId = 'c1_s1';
    storage.setItem(STORAGE_KEYS.slot(1), JSON.stringify(raw));
    storage.removeItem(STORAGE_KEYS.autosave);
    expect(first.loadSlot('slot1')?.some((e) => e.type === 'node')).toBe(true);

    const second = new GameEngine(storage);
    expect(second.state.playerName).toBe('重启测试');
    expect(second.state.nodeId).toBe('c1_s1_05c');
    expect(second.state.isReplay).toBe(false);
    expect(second.state.replaySceneId).toBeNull();
    expect(second.state.flags.lin_checked_plan).toBeUndefined();
    expect(second.hasAnySave()).toBe(true);
    expect(second.hasAutosave()).toBe(true);
    const events = second.continueGame();
    expect(events?.some((e) => e.type === 'node' || e.type === 'ending')).toBe(true);
  });

  it('updates settings and resets all data', () => {
    const { engine, storage } = freshEngine();
    engine.updateSettings({ textSpeed: 'fast', muted: true, musicVolume: 0.2 });
    expect(engine.settings.textSpeed).toBe('fast');
    expect(engine.settings.muted).toBe(true);
    expect(safeParse<{ textSpeed: string }>(storage.getItem(STORAGE_KEYS.settings))?.textSpeed).toBe('fast');
    const reloaded = new GameEngine(storage);
    expect(reloaded.settings.musicVolume).toBe(0.2);

    engine.startNewGame('测试员');
    engine.saveManual(1);
    engine.resetEverything();
    expect(engine.hasAnySave()).toBe(false);
    expect(engine.settings.textSpeed).toBe('normal');
    expect(engine.meta.unlockedEndings).toEqual([]);
    expect(engine.meta.playthroughs).toBe(0);
    expect(engine.state.nodeId).toBe(ENTRY_NODE_ID);
  });

  it('tracks scene entry snapshots, clues and play time', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    expect(engine.meta.unlockedScenes).toContain('c1_s1');
    expect(engine.meta.sceneSnapshots.c1_s1).toBeDefined();
    expect(engine.canReplayScene('c1_s1')).toBe(true);
    expect(engine.canReplayScene('c8_lin_s1')).toBe(false);

    const before = engine.state.playTimeMs;
    engine.tick(1000);
    expect(engine.state.playTimeMs).toBe(before + 1000);
    engine.tick(0);
    engine.tick(-50);
    expect(engine.state.playTimeMs).toBe(before + 1000);

    // Entering a new scene records a new snapshot.
    placeAt(engine, 'c1_s1_10');
    engine.advance();
    expect(engine.state.nodeId).toBe('c1_s2_01');
    expect(engine.getCurrentScene().id).toBe('c1_s2');
    expect(engine.meta.unlockedScenes).toContain('c1_s2');
    expect(engine.meta.sceneSnapshots.c1_s2).toBeDefined();
  });
});

// ── Ending resolution ────────────────────────────────────────────────────────

describe('ending resolution', () => {
  it('has exactly 17 endings across 6 routes, each with a fallback', () => {
    expect(ENDINGS).toHaveLength(17);
    expect(Object.keys(ENDINGS_BY_ROUTE)).toHaveLength(6);
    for (const list of Object.values(ENDINGS_BY_ROUTE)) {
      const last = list[list.length - 1];
      expect(last.condition).toEqual({ all: [] });
    }
    for (const e of ENDINGS) expect(ENDING_MAP[e.id]).toBe(e);
  });

  it('resolves every heroine route to its true, good and bittersweet ending', () => {
    for (const hero of HERO_IDS) {
      expect(resolveEndingForState(endingState(hero, 'true')).id).toBe(`${hero}_true`);
      expect(resolveEndingForState(endingState(hero, 'good')).id).toBe(`${hero}_good`);
      expect(resolveEndingForState(endingState(hero, 'bad')).id).toBe(`${hero}_bad`);
    }
  });

  it('falls back from true to good when one requirement or the readiness flag is missing', () => {
    for (const hero of HERO_IDS) {
      const noFlag = endingState(hero, 'true');
      delete noFlag.flags[`${hero}_true_ready`];
      expect(resolveEndingForState(noFlag).id).toBe(`${hero}_good`);

      const lowTrust = endingState(hero, 'true');
      lowTrust.stats[hero].trust = 18;
      expect(resolveEndingForState(lowTrust).id).toBe(`${hero}_good`);

      const lowFavor = endingState(hero, 'true');
      lowFavor.stats[hero].favor = 29;
      expect(resolveEndingForState(lowFavor).id).toBe(`${hero}_good`);
    }
  });

  it('resolves both solo endings, including the hidden ensemble requirements', () => {
    expect(resolveEndingForState(endingState('solo', 'ensemble')).id).toBe('solo_ensemble');
    expect(resolveEndingForState(endingState('solo', 'bad')).id).toBe('solo_last');

    const noTogether = endingState('solo', 'ensemble');
    delete noTogether.flags.solo_finale_together;
    expect(resolveEndingForState(noTogether).id).toBe('solo_last');

    const fewClues = endingState('solo', 'ensemble');
    fewClues.clues = fewClues.clues.slice(0, 3);
    expect(resolveEndingForState(fewClues).id).toBe('solo_last');

    const lowTang = endingState('solo', 'ensemble');
    lowTang.stats.tang.favor = 9;
    expect(resolveEndingForState(lowTang).id).toBe('solo_last');

    const lowTrust = endingState('solo', 'ensemble');
    lowTrust.stats.su.trust = 7;
    expect(resolveEndingForState(lowTrust).id).toBe('solo_last');
  });

  it('honours a forced ending id when it exists', () => {
    const state = endingState('lin', 'bad');
    expect(resolveEndingForState(state, 'solo_ensemble').id).toBe('solo_ensemble');
    expect(resolveEndingForState(state, 'not-real').id).toBe('lin_bad');
  });

  it('unlocks endings only once, tracks completed routes and stores a replay snapshot', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    reachLinTrue(engine);
    expect(engine.state.status).toBe('ended');
    expect(engine.state.endingId).toBe('lin_true');
    expect(engine.meta.unlockedEndings).toEqual(['lin_true']);
    expect(engine.meta.completedRoutes).toEqual(['lin']);
    expect(engine.meta.completedRuns).toBe(1);
    expect(engine.meta.bestEndingId).toBe('lin_true');
    expect(engine.meta.endingSnapshots?.lin_true?.stats.lin.favor).toBe(36);
    expect(engine.canReplayEnding('lin_true')).toBe(true);
    expect(engine.canReplayEnding('su_true')).toBe(false);

    // Second playthrough: completing the same ending is not "new" any more.
    engine.startNewGame('二周目');
    expect(engine.state.nodeId).toBe(ENTRY_NODE_ID);
    expect(engine.state.status).toBe('playing');
    expect(engine.state.endingId).toBeNull();
    expect(engine.state.stats.lin.favor).toBe(0);
    expect(engine.meta.unlockedEndings).toEqual(['lin_true']);
    reachLinTrue(engine);
    expect(engine.meta.unlockedEndings).toEqual(['lin_true']);
    expect(engine.meta.completedRuns).toBe(2);
    expect(engine.meta.playthroughs).toBe(2);
    expect(engine.meta.endingSnapshots?.lin_true).toBeDefined();
  });

  it('emits isNew=true only on first unlock', () => {
    const { engine } = freshEngine();
    engine.startNewGame('首通');
    placeAt(engine, LIN_FINAL_NODE, {
      route: 'lin',
      stats: {
        lin: { favor: 34, trust: 22, intimacy: 13 },
        su: { favor: 0, trust: 0, intimacy: 0 },
        gu: { favor: 0, trust: 0, intimacy: 0 },
        shen: { favor: 0, trust: 0, intimacy: 0 },
        tang: { favor: 0, trust: 0, intimacy: 0 },
      },
      flags: { route_lin: true },
    });
    engine.choose('c8l_04_a');
    let endingEvent: { type: string; endingId?: string; isNew?: boolean } | undefined;
    for (let i = 0; i < 5 && engine.state.status !== 'ended'; i++) {
      endingEvent = engine.advance().find((e) => e.type === 'ending') ?? endingEvent;
    }
    expect(endingEvent).toMatchObject({ type: 'ending', endingId: 'lin_true', isNew: true });
  });

  it('preserves collection progress across New Game+ while resetting the run state', () => {
    const { engine } = freshEngine();
    engine.startNewGame('一周目');
    engine.choose('c1_01_a');
    engine.saveManual(1);
    reachLinTrue(engine);
    const metaBefore = metaWithoutTimestamp(engine.meta);
    const readBefore = Object.keys(engine.meta.readNodes);
    const unlockedBefore = [...engine.meta.unlockedEndings];
    const cluesBefore = [...engine.meta.collectedClues];

    engine.startNewGame('二周目');
    expect(engine.state.playerName).toBe('二周目');
    expect(engine.state.route).toBeNull();
    expect(engine.state.history).toHaveLength(1);
    expect(engine.state.history[0].nodeId).toBe(ENTRY_NODE_ID);
    expect(engine.state.choicesTaken).toEqual({});
    expect(engine.state.chapterProgress).toEqual({});
    expect(engine.state.clues).toEqual([]);
    expect(engine.state.flags).toEqual({});
    expect(engine.state.endingId).toBeNull();
    expect(engine.state.runId).not.toBe('');
    // Collection survives.
    expect(engine.meta.unlockedEndings).toEqual(unlockedBefore);
    expect(engine.meta.collectedClues).toEqual(cluesBefore);
    expect(engine.meta.completedRoutes).toContain('lin');
    for (const id of readBefore) expect(engine.meta.readNodes[id]).toBe(true);
    expect(engine.meta.playthroughs).toBe(metaBefore.playthroughs + 1);
    // Manual saves survive New Game+.
    expect(engine.getSlot('slot1')).not.toBeNull();
  });
});

// ── Replays ──────────────────────────────────────────────────────────────────

describe('scene and ending replays', () => {
  it('replays a scene, stops when leaving it, restores the previous state and never touches saves/meta', () => {
    const { engine, storage } = freshEngine();
    engine.startNewGame('回放测试');
    engine.choose('c1_01_a'); // at c1_s1_05a
    engine.advance(); // c1_s1_06
    const original = clone(engine.state);
    const beforeAuto = storage.getItem(STORAGE_KEYS.autosave);
    const beforeMeta = metaWithoutTimestamp(engine.meta);

    const events = engine.startSceneReplay('c1_s1');
    expect(events?.some((e) => e.type === 'node')).toBe(true);
    expect(engine.isReplaying()).toBe(true);
    expect(engine.state.isReplay).toBe(true);
    expect(engine.state.replaySceneId).toBe('c1_s1');
    expect(engine.state.nodeId).toBe('c1_s1_01');
    expect(engine.state.playerName).toBe('回放测试');
    // Replay does not write an autosave.
    expect(storage.getItem(STORAGE_KEYS.autosave)).toBe(beforeAuto);

    // saveManual is rejected while replaying.
    expect(engine.saveManual(1)).toEqual([]);

    const visited = driveReplay(engine);
    expect(visited.length).toBeGreaterThan(3);
    expect(visited[0]).toBe('c1_s1_01');
    expect(engine.isReplaying()).toBe(false);
    expect(engine.state.isReplay).toBe(false);
    // Pre-replay state restored exactly.
    expect(engine.state.nodeId).toBe(original.nodeId);
    expect(engine.state.choicesTaken).toEqual(original.choicesTaken);
    expect(engine.state.stats).toEqual(original.stats);
    expect(storage.getItem(STORAGE_KEYS.autosave)).toBe(beforeAuto);
    expect(metaWithoutTimestamp(engine.meta)).toEqual(beforeMeta);
    // replay-specific read marks are rolled back with the restored meta.
    expect(engine.meta.readNodes).toEqual(beforeMeta.readNodes);
  });

  it('rejects replaying locked scenes and endings without snapshots', () => {
    const { engine } = freshEngine();
    engine.startNewGame('测试员');
    expect(engine.startSceneReplay('c8_lin_s1')).toBeNull();
    expect(engine.startSceneReplay('unknown')).toBeNull();
    expect(engine.startEndingReplay('lin_true')).toBeNull();
    expect(engine.exitReplay()).toEqual([]);
  });

  it('replays an unlocked ending, marks it as a replay and restores on exit', () => {
    const { engine, storage } = freshEngine();
    engine.startNewGame('测试员');
    reachLinTrue(engine);
    const original = clone(engine.state);
    const beforeAuto = storage.getItem(STORAGE_KEYS.autosave);
    const beforeMeta = metaWithoutTimestamp(engine.meta);
    const unlockedBefore = [...engine.meta.unlockedEndings];

    const events = engine.startEndingReplay('lin_true');
    expect(events).toEqual([{ type: 'ending', endingId: 'lin_true', isNew: false }]);
    expect(engine.state.isReplay).toBe(true);
    expect(engine.state.replaySceneId).toBeNull();
    expect(engine.state.status).toBe('ended');
    expect(engine.state.endingId).toBe('lin_true');
    expect(engine.meta.unlockedEndings).toEqual(unlockedBefore);
    expect(storage.getItem(STORAGE_KEYS.autosave)).toBe(beforeAuto);

    // Advancing at an ended replay is a no-op.
    expect(engine.advance()).toEqual([]);

    const exitEvents = engine.exitReplay();
    expect(exitEvents).toEqual([{ type: 'replayEnded' }]);
    expect(engine.isReplaying()).toBe(false);
    expect(engine.state.isReplay).toBe(false);
    expect(engine.state.status).toBe('ended');
    expect(engine.state.endingId).toBe('lin_true');
    expect(engine.state.totalChoices).toBe(original.totalChoices);
    expect(engine.state.stats).toEqual(original.stats);
    expect(storage.getItem(STORAGE_KEYS.autosave)).toBe(beforeAuto);
    expect(metaWithoutTimestamp(engine.meta)).toEqual(beforeMeta);

    // A second ending replay still works after exiting.
    expect(engine.startEndingReplay('lin_true')).not.toBeNull();
    expect(engine.exitReplay()).toEqual([{ type: 'replayEnded' }]);
  });

  it('replaying an unlocked ending from a fresh engine does not grant new unlocks', () => {
    const storage = new MemoryStorage();
    const first = new GameEngine(storage);
    first.startNewGame('测试员');
    reachLinTrue(first);
    // Clear the active run and keep only collection meta, as a player returning to the menu would.
    storage.removeItem(STORAGE_KEYS.autosave);

    const second = new GameEngine(storage);
    expect(second.state.endingId).toBeNull();
    const unlockedBefore = [...second.meta.unlockedEndings];
    const completedBefore = second.meta.completedRuns;
    const events = second.startEndingReplay('lin_true');
    expect(events).toEqual([{ type: 'ending', endingId: 'lin_true', isNew: false }]);
    expect(second.state.isReplay).toBe(true);
    expect(second.state.endingId).toBe('lin_true');
    expect(second.meta.unlockedEndings).toEqual(unlockedBefore);
    expect(second.meta.completedRuns).toBe(completedBefore);

    second.exitReplay();
    expect(second.state.isReplay).toBe(false);
    expect(second.state.endingId).toBeNull();
    expect(second.state.nodeId).toBe(ENTRY_NODE_ID);
  });
});

// ── Data integrity ───────────────────────────────────────────────────────────

describe('bundled story data', () => {
  it('ships five heroines with complete profiles and secrets', () => {
    expect(HERO_IDS).toHaveLength(5);
    for (const id of HERO_IDS) {
      const hero = CHARACTERS[id];
      expect(hero.name.length).toBeGreaterThan(0);
      expect(hero.bio.length).toBeGreaterThan(40);
      expect(hero.secretTitle.length).toBeGreaterThan(0);
      expect(hero.secretDetail.length).toBeGreaterThan(30);
      expect(hero.secretFlag.endsWith('_secret_known')).toBe(true);
      expect(hero.personality.length).toBeGreaterThanOrEqual(3);
      expect(hero.values.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('meets the content targets and keeps every link valid', () => {
    expect(STORY_NODES.length).toBeGreaterThanOrEqual(1000);
    expect(SCENES.length).toBeGreaterThanOrEqual(30);
    const choiceNodes = STORY_NODES.filter((n) => n.choices?.length);
    expect(choiceNodes.length).toBeGreaterThanOrEqual(100);
    expect(STORY_NODES.reduce((n, node) => n + (node.choices?.length ?? 0), 0)).toBeGreaterThanOrEqual(400);
    expect(new Set(STORY_NODES.map((n) => n.id)).size).toBe(STORY_NODES.length);

    for (const node of STORY_NODES) {
      expect(SCENE_MAP[node.scene], `scene of ${node.id}`).toBeDefined();
      if (node.next) expect(STORY_NODE_MAP[node.next], `next of ${node.id}`).toBeDefined();
      for (const c of node.choices ?? []) {
        expect(STORY_NODE_MAP[c.next], `choice ${c.id} -> ${c.next}`).toBeDefined();
        if (c.condition) expect(c.hint, `hint for ${c.id}`).toBeTruthy();
      }
    }
    expect(CLUES).toHaveLength(12);
  });
});
