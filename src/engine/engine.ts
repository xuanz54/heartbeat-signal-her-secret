import { CHARACTERS, HERO_IDS, RELATION_EDGES } from '../data/characters';
import { CHAPTER_MAP } from '../data/chapters';
import { CLUE_MAP } from '../data/clues';
import { ENDINGS_BY_ROUTE, ENDING_MAP } from '../data/endings';
import { SCENES, SCENE_MAP } from '../data/scenes';
import { ENTRY_NODE_ID, STORY_NODES, STORY_NODE_MAP, getNode } from '../data/story';
import { evaluateCondition, type ConditionContext } from './conditions';
import { STORAGE_KEYS, MemoryStorage, createBrowserStorage, safeParse, type StorageAdapter } from './storage';
import type {
  BondId,
  ChapterProgress,
  ChapterSummaryData,
  CharState,
  Choice,
  ChoiceRecord,
  Effects,
  EndingDef,
  GameEvent,
  GameState,
  HeroId,
  MetaProgress,
  ReplaySnapshot,
  RouteId,
  SaveMetadata,
  SaveSlot,
  Settings,
  StatKey,
  StoryNode,
} from './types';

export const SAVE_VERSION = 1;
export const MAX_SLOTS = 3;
export const STAT_KEYS: StatKey[] = ['favor', 'trust', 'intimacy'];
export const STAT_LABELS: Record<StatKey, string> = { favor: '好感', trust: '信任', intimacy: '亲密' };

export type SlotKey = 'auto' | 'slot1' | 'slot2' | 'slot3';
export const SLOT_KEYS: SlotKey[] = ['auto', 'slot1', 'slot2', 'slot3'];

export function slotDisplayName(key: SlotKey): string {
  if (key === 'auto') return '自动存档';
  return `存档 ${key.replace('slot', '')}`;
}

export function clone<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      // fall through to JSON clone
    }
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createInitialStats(): Record<HeroId, CharState> {
  return HERO_IDS.reduce(
    (acc, id) => {
      acc[id] = { favor: 0, trust: 0, intimacy: 0 };
      return acc;
    },
    {} as Record<HeroId, CharState>,
  );
}

export function createInitialBonds(): Record<BondId, number> {
  const bonds = {} as Record<BondId, number>;
  for (const edge of RELATION_EDGES) bonds[edge.id] = edge.initial;
  return bonds;
}

export function createInitialState(playerName = '顾言'): GameState {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    runId: `run_${now.toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`,
    playerName,
    nodeId: ENTRY_NODE_ID,
    route: null,
    stats: createInitialStats(),
    bonds: createInitialBonds(),
    flags: {},
    clues: [],
    history: [],
    choicesTaken: {},
    chapterProgress: {},
    unlockedScenes: [],
    seenScenes: [],
    endingId: null,
    status: 'playing',
    pendingSummary: null,
    startedAt: now,
    updatedAt: now,
    playTimeMs: 0,
    totalChoices: 0,
    isReplay: false,
    replaySceneId: null,
    replayEnded: false,
    replaySource: null,
    seenInterludes: [],
    seenTitles: [],
  };
}

export function createInitialMeta(): MetaProgress {
  return {
    unlockedEndings: [],
    unlockedScenes: [],
    collectedClues: [],
    readNodes: {},
    sceneSnapshots: {},
    endingSnapshots: {},
    completedRoutes: [],
    playthroughs: 0,
    completedRuns: 0,
    bestEndingId: null,
    lastPlayedAt: 0,
  };
}

export function createDefaultSettings(): Settings {
  return {
    textSpeed: 'normal',
    autoDelay: 1800,
    musicVolume: 0.6,
    sfxVolume: 0.75,
    muted: false,
    skipUnread: false,
    reduceMotion: false,
    showHints: true,
    typewriter: true,
  };
}

export function getConditionContext(state: GameState): ConditionContext {
  return {
    stats: state.stats,
    flags: state.flags,
    clues: state.clues,
    route: state.route,
    bonds: state.bonds,
  };
}

export function isChoiceAvailable(state: GameState, choice: Choice): boolean {
  return evaluateCondition(choice.condition, getConditionContext(state));
}

export function makeSnapshot(state: GameState): ReplaySnapshot {
  return clone({
    stats: state.stats,
    bonds: state.bonds,
    flags: state.flags,
    clues: state.clues,
    choicesTaken: state.choicesTaken,
    route: state.route,
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const ALL_CLUE_COUNT = Object.keys(CLUE_MAP).length;

export interface EffectOutcome {
  deltas: Partial<Record<HeroId, Partial<CharState>>>;
  newFlags: string[];
  newClues: string[];
  bondDeltas: Partial<Record<BondId, number>>;
  routeChanged: RouteId | null;
}

/** Applies an effect bundle to the given state in place and reports what actually changed. */
export function applyEffects(state: GameState, effects?: Effects): EffectOutcome {
  const outcome: EffectOutcome = { deltas: {}, newFlags: [], newClues: [], bondDeltas: {}, routeChanged: null };
  if (!effects) return outcome;

  if (effects.stats) {
    for (const hero of Object.keys(effects.stats) as HeroId[]) {
      const changes = effects.stats[hero];
      if (!changes) continue;
      const current = state.stats[hero];
      if (!current) continue;
      for (const key of STAT_KEYS) {
        const raw = changes[key];
        if (raw === undefined || raw === 0) continue;
        const before = current[key];
        const after = clamp(before + raw, 0, 100);
        current[key] = after;
        const actual = after - before;
        if (actual !== 0) {
          outcome.deltas[hero] ??= {};
          outcome.deltas[hero]![key] = (outcome.deltas[hero]![key] ?? 0) + actual;
        }
      }
    }
  }

  if (effects.flags) {
    for (const flag of effects.flags) {
      if (!state.flags[flag]) outcome.newFlags.push(flag);
      state.flags[flag] = true;
    }
  }

  if (effects.info) {
    for (const clue of effects.info) {
      if (!(clue in CLUE_MAP)) continue;
      if (!state.clues.includes(clue)) {
        state.clues.push(clue);
        outcome.newClues.push(clue);
      }
    }
  }

  if (effects.bonds) {
    for (const bond of Object.keys(effects.bonds) as BondId[]) {
      const delta = effects.bonds[bond];
      if (!delta) continue;
      const before = state.bonds[bond] ?? 0;
      const after = clamp(before + delta, -100, 100);
      state.bonds[bond] = after;
      if (after !== before) outcome.bondDeltas[bond] = after - before;
    }
  }

  if (effects.route) {
    if (state.route !== effects.route) outcome.routeChanged = effects.route;
    state.route = effects.route;
  }

  return outcome;
}

export function resolveEndingForState(state: GameState, forcedEndingId?: string | null): EndingDef {
  if (forcedEndingId && ENDING_MAP[forcedEndingId]) return ENDING_MAP[forcedEndingId];
  const route: RouteId = state.route ?? 'solo';
  const list = ENDINGS_BY_ROUTE[route] ?? ENDINGS_BY_ROUTE.solo;
  const ctx = getConditionContext(state);
  const found = list.find((ending) => evaluateCondition(ending.condition, ctx));
  return found ?? list[list.length - 1];
}

const ENDING_RANK: Record<string, number> = { true: 5, ensemble: 4, good: 3, solo: 2, bittersweet: 1 };

function betterEnding(current: string | null, candidate: string): string {
  if (!current) return candidate;
  const cur = ENDING_MAP[current];
  const next = ENDING_MAP[candidate];
  if (!cur) return candidate;
  if (!next) return current;
  return (ENDING_RANK[next.category] ?? 0) > (ENDING_RANK[cur.category] ?? 0) ? candidate : current;
}

export function chapterOfNode(node: StoryNode): number {
  return SCENE_MAP[node.scene]?.chapter ?? 1;
}

export function ensureChapterProgress(state: GameState, chapter: number): ChapterProgress {
  let progress = state.chapterProgress[chapter];
  if (!progress) {
    progress = { completed: false, choices: 0, favorGained: {}, trustGained: {}, intimacyGained: {}, clues: 0 };
    state.chapterProgress[chapter] = progress;
  }
  return progress;
}

export function buildSaveMeta(state: GameState, slot: string): SaveMetadata {
  const node = STORY_NODE_MAP[state.nodeId];
  const scene = node ? SCENE_MAP[node.scene] : undefined;
  const chapter = scene?.chapter ?? 1;
  let favorTop: SaveMetadata['favorTop'] = null;
  for (const hero of HERO_IDS) {
    const value = state.stats[hero]?.favor ?? 0;
    if (value > 0 && (!favorTop || value > favorTop.value)) favorTop = { char: hero, value };
  }
  return {
    slot,
    savedAt: Date.now(),
    updatedAt: state.updatedAt,
    playerName: state.playerName,
    chapter,
    chapterTitle: CHAPTER_MAP[chapter]?.title ?? '',
    sceneTitle: scene?.title ?? '',
    route: state.route,
    totalChoices: state.totalChoices,
    endingId: state.endingId,
    status: state.status,
    playTimeMs: state.playTimeMs,
    favorTop,
  };
}

export function stateFromSnapshot(
  snapshot: ReplaySnapshot,
  patch: Partial<GameState> & { playerName: string },
): GameState {
  const base = createInitialState(patch.playerName);
  return {
    ...base,
    ...patch,
    stats: clone(snapshot.stats),
    bonds: clone(snapshot.bonds),
    flags: clone(snapshot.flags),
    clues: [...snapshot.clues],
    choicesTaken: clone(snapshot.choicesTaken),
    route: snapshot.route,
  };
}

function sanitizeLoadedState(raw: GameState): GameState {
  const base = createInitialState(raw.playerName || '顾言');
  return {
    ...base,
    ...raw,
    stats: { ...base.stats, ...(raw.stats ?? {}) },
    bonds: { ...base.bonds, ...(raw.bonds ?? {}) },
    flags: raw.flags ?? {},
    clues: raw.clues ?? [],
    history: raw.history ?? [],
    choicesTaken: raw.choicesTaken ?? {},
    chapterProgress: raw.chapterProgress ?? {},
    unlockedScenes: raw.unlockedScenes ?? [],
    seenScenes: raw.seenScenes ?? [],
    pendingSummary: raw.pendingSummary ?? null,
    seenInterludes: raw.seenInterludes ?? [],
    seenTitles: raw.seenTitles ?? [],
    isReplay: false,
    replaySceneId: null,
    replayEnded: false,
    replaySource: null,
  };
}

export interface SaveSlotEntry {
  key: SlotKey;
  save: SaveSlot | null;
}

export interface ChoicePresentation {
  choice: Choice;
  available: boolean;
  visible: boolean;
}

/**
 * The whole game runs through this framework-agnostic store. React components subscribe for
 * re-renders and consume the events returned by each action (toasts, sound, ending animation...).
 */
export class GameEngine {
  state: GameState;
  meta: MetaProgress;
  settings: Settings;
  readonly storage: StorageAdapter;
  private listeners = new Set<() => void>();
  private version = 0;
  private preReplay: GameState | null = null;
  private replayForcedEnding: string | null = null;
  private tickAccumulator = 0;

  constructor(storage?: StorageAdapter) {
    this.storage = storage ?? createBrowserStorage();
    this.meta = this.loadMeta();
    this.settings = this.loadSettings();
    const auto = this.readSlotRaw('auto');
    this.state = auto ? sanitizeLoadedState(auto.state) : createInitialState('顾言');
  }

  // ── Subscription (useSyncExternalStore compatible) ─────────────────────────
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = (): number => this.version;

  private notify(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  private commit(opts: { autosave?: boolean; silent?: boolean } = {}): void {
    const { autosave = true, silent = false } = opts;
    if (autosave && !this.state.isReplay) this.writeAutosave();
    this.persistMeta();
    if (!silent) this.notify();
  }

  // ── Persistence ─────────────────────────────────────────────────────────────
  private loadMeta(): MetaProgress {
    const raw = safeParse<Partial<MetaProgress>>(this.storage.getItem(STORAGE_KEYS.meta));
    const base = createInitialMeta();
    if (!raw) return base;
    return {
      ...base,
      ...raw,
      unlockedEndings: raw.unlockedEndings ?? [],
      unlockedScenes: raw.unlockedScenes ?? [],
      collectedClues: raw.collectedClues ?? [],
      readNodes: raw.readNodes ?? {},
      sceneSnapshots: raw.sceneSnapshots ?? {},
      endingSnapshots: raw.endingSnapshots ?? {},
      completedRoutes: raw.completedRoutes ?? [],
    };
  }

  private loadSettings(): Settings {
    const raw = safeParse<Partial<Settings>>(this.storage.getItem(STORAGE_KEYS.settings));
    return { ...createDefaultSettings(), ...(raw ?? {}) };
  }

  private persistMeta(): void {
    this.meta.lastPlayedAt = Date.now();
    try {
      this.storage.setItem(STORAGE_KEYS.meta, JSON.stringify(this.meta));
    } catch {
      // storage full or blocked: keep running in memory
    }
  }

  private persistSettings(): void {
    try {
      this.storage.setItem(STORAGE_KEYS.settings, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
  }

  private writeAutosave(): void {
    try {
      const save: SaveSlot = { meta: buildSaveMeta(this.state, 'auto'), state: this.state };
      this.storage.setItem(STORAGE_KEYS.autosave, JSON.stringify(save));
    } catch {
      // ignore quota errors
    }
  }

  private readSlotRaw(key: SlotKey): SaveSlot | null {
    const storageKey = key === 'auto' ? STORAGE_KEYS.autosave : STORAGE_KEYS.slot(Number(key.replace('slot', '')));
    const raw = safeParse<SaveSlot>(this.storage.getItem(storageKey));
    if (!raw || !raw.state || !STORY_NODE_MAP[raw.state.nodeId]) return null;
    return raw;
  }

  getSaveSlots(): SaveSlotEntry[] {
    return SLOT_KEYS.map((key) => ({ key, save: this.readSlotRaw(key) }));
  }

  getSlot(key: SlotKey): SaveSlot | null {
    return this.readSlotRaw(key);
  }

  hasAnySave(): boolean {
    return SLOT_KEYS.some((key) => this.readSlotRaw(key) !== null);
  }

  hasAutosave(): boolean {
    return this.readSlotRaw('auto') !== null;
  }

  /** Returns the most recent save across all slots, preferring the autosave on ties. */
  getLatestSave(): SaveSlotEntry | null {
    let latest: SaveSlotEntry | null = null;
    for (const entry of this.getSaveSlots()) {
      if (!entry.save) continue;
      if (!latest || !latest.save || entry.save.meta.savedAt > latest.save.meta.savedAt) latest = entry;
    }
    return latest;
  }

  saveManual(slot: number): GameEvent[] {
    if (this.state.isReplay || slot < 1 || slot > MAX_SLOTS) return [];
    const key = `slot${slot}`;
    const save: SaveSlot = { meta: buildSaveMeta(this.state, key), state: this.state };
    try {
      this.storage.setItem(STORAGE_KEYS.slot(slot), JSON.stringify(save));
    } catch {
      return [];
    }
    this.commit({ autosave: false });
    return [{ type: 'saved', slot: key }];
  }

  deleteSlot(key: SlotKey): void {
    if (key === 'auto') this.storage.removeItem(STORAGE_KEYS.autosave);
    else this.storage.removeItem(STORAGE_KEYS.slot(Number(key.replace('slot', ''))));
    this.commit({ autosave: false });
  }

  loadSlot(key: SlotKey): GameEvent[] | null {
    const save = this.readSlotRaw(key);
    if (!save) return null;
    this.preReplay = null;
    this.replayForcedEnding = null;
    this.state = sanitizeLoadedState(save.state);
    this.commit();
    const ending = this.state.endingId ? ENDING_MAP[this.state.endingId] : null;
    if (ending && this.state.status === 'ended') {
      return [{ type: 'ending', endingId: ending.id, isNew: false }];
    }
    const node = STORY_NODE_MAP[this.state.nodeId];
    if (!node) return [];
    return [{ type: 'node', node, sceneChanged: true, chapterChanged: true }];
  }

  /** Continue from the autosave, or the most recent manual save. */
  continueGame(): GameEvent[] | null {
    const auto = this.getSlot('auto');
    if (auto) return this.loadSlot('auto');
    const latest = this.getLatestSave();
    return latest ? this.loadSlot(latest.key) : null;
  }

  // ── Settings ────────────────────────────────────────────────────────────────
  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    this.persistSettings();
    this.notify();
  }

  /** Wipes every save, collection record and setting. Main menu only. */
  resetEverything(): void {
    for (const key of [STORAGE_KEYS.autosave, STORAGE_KEYS.meta, STORAGE_KEYS.settings, ...SLOT_KEYS.filter((k) => k !== 'auto').map((k) => STORAGE_KEYS.slot(Number(k.replace('slot', ''))))]) {
      this.storage.removeItem(key);
    }
    this.meta = createInitialMeta();
    this.settings = createDefaultSettings();
    this.state = createInitialState('顾言');
    this.preReplay = null;
    this.persistSettings();
    this.persistMeta();
    this.notify();
  }

  // ── Game flow ───────────────────────────────────────────────────────────────
  getCurrentNode(): StoryNode {
    return STORY_NODE_MAP[this.state.nodeId] ?? getNode(ENTRY_NODE_ID);
  }

  getCurrentScene() {
    return SCENE_MAP[this.getCurrentNode().scene];
  }

  getChoicePresentation(): ChoicePresentation[] {
    const node = this.getCurrentNode();
    if (!node.choices) return [];
    return node.choices.map((choice) => {
      const available = isChoiceAvailable(this.state, choice);
      return {
        choice,
        available,
        // Hidden options stay invisible until their condition is satisfied.
        visible: !choice.hidden || available,
      };
    });
  }

  isNodeRead(nodeId: string): boolean {
    return this.meta.readNodes[nodeId] === true;
  }

  startNewGame(playerName: string): GameEvent[] {
    const cleanName = playerName.trim().slice(0, 12) || '顾言';
    const events: GameEvent[] = [];
    this.preReplay = null;
    this.replayForcedEnding = null;
    this.state = createInitialState(cleanName);
    this.meta.playthroughs += 1;
    this.meta.lastPlayedAt = Date.now();
    events.push({ type: 'started', playerName: cleanName });
    this.enterNodeInternal(ENTRY_NODE_ID, events, { initial: true });
    this.commit();
    return events;
  }

  private markRead(nodeId: string): void {
    if (!this.state.isReplay) this.meta.readNodes[nodeId] = true;
  }

  private recordSceneEntry(sceneId: string): void {
    const state = this.state;
    if (state.isReplay) return;
    if (!this.meta.unlockedScenes.includes(sceneId)) this.meta.unlockedScenes.push(sceneId);
    if (!state.unlockedScenes.includes(sceneId)) state.unlockedScenes.push(sceneId);
    if (!state.seenScenes.includes(sceneId)) state.seenScenes.push(sceneId);
    this.meta.sceneSnapshots[sceneId] = makeSnapshot(state);
  }

  /** Enters a node: bookkeeping, scene snapshot, history, then either emits a node event or resolves an ending. */
  private enterNodeInternal(
    nodeId: string,
    events: GameEvent[],
    opts: { initial?: boolean; replay?: boolean } = {},
  ): void {
    const node = STORY_NODE_MAP[nodeId];
    if (!node) throw new Error(`Unknown story node: ${nodeId}`);
    const scene = SCENE_MAP[node.scene];
    if (!scene) throw new Error(`Unknown scene: ${node.scene}`);

    const prevNode = opts.initial ? undefined : STORY_NODE_MAP[this.state.nodeId];
    const prevScene = prevNode ? SCENE_MAP[prevNode.scene] : undefined;
    const sceneChanged = !prevScene || prevScene.id !== node.scene;
    const chapterChanged = !prevScene || prevScene.chapter !== scene.chapter;

    // Snapshot the state as it was when the scene began (only for the real run).
    if (sceneChanged && !this.state.isReplay) {
      this.recordSceneEntry(node.scene);
    }

    this.state.nodeId = node.id;
    this.state.endingId = null;
    this.state.status = 'playing';
    this.state.pendingSummary = null;
    this.state.updatedAt = Date.now();

    if (!this.state.isReplay) {
      if (node.chapterStart && !this.state.seenTitles.includes(scene.chapter)) {
        this.state.seenTitles.push(scene.chapter);
      }
      for (const clue of this.state.clues) {
        if (!this.meta.collectedClues.includes(clue)) this.meta.collectedClues.push(clue);
      }
    }

    if (node.text) {
      const entry = {
        nodeId: node.id,
        sceneId: node.scene,
        chapter: scene.chapter,
        speaker: node.speaker ?? ('narrator' as const),
        text: node.text,
        emotion: node.emotion,
        at: Date.now(),
      };
      this.state.history.push(entry);
      if (this.state.history.length > 400) this.state.history.splice(0, this.state.history.length - 400);
    }

    if (node.endingResolve) {
      this.resolveEndingInternal(events);
      return;
    }
    if (node.endingId) {
      this.resolveEndingInternal(events, node.endingId);
      return;
    }

    events.push({ type: 'node', node, sceneChanged, chapterChanged });
  }

  private resolveEndingInternal(events: GameEvent[], forcedEndingId?: string | null): void {
    const ending = resolveEndingForState(this.state, forcedEndingId ?? this.replayForcedEnding);
    const isReplay = this.state.isReplay;
    this.state.endingId = ending.id;
    this.state.status = 'ended';
    this.state.updatedAt = Date.now();
    this.markRead(this.state.nodeId);

    if (isReplay) {
      events.push({ type: 'ending', endingId: ending.id, isNew: false });
      return;
    }

    const isNew = !this.meta.unlockedEndings.includes(ending.id);
    if (isNew) this.meta.unlockedEndings.push(ending.id);
    if (!this.meta.completedRoutes.includes(ending.route)) this.meta.completedRoutes.push(ending.route);
    this.meta.completedRuns += 1;
    this.meta.bestEndingId = betterEnding(this.meta.bestEndingId, ending.id);
    this.meta.endingSnapshots ??= {};
    this.meta.endingSnapshots[ending.id] = makeSnapshot(this.state);
    if (this.state.clues.length) {
      for (const clue of this.state.clues) {
        if (!this.meta.collectedClues.includes(clue)) this.meta.collectedClues.push(clue);
      }
    }
    events.push({ type: 'ending', endingId: ending.id, isNew });
  }

  private proceedTo(nextId: string, events: GameEvent[]): void {
    if (this.state.isReplay && this.state.replaySceneId) {
      const nextNode = STORY_NODE_MAP[nextId];
      const leavingReplayScene = !nextNode || nextNode.scene !== this.state.replaySceneId;
      // A replay of the final scene ends at the ending gate; otherwise stop when leaving the scene.
      if (leavingReplayScene) {
        this.finishReplay(events);
        return;
      }
    }
    this.enterNodeInternal(nextId, events);
  }

  private finishReplay(events: GameEvent[]): void {
    if (this.preReplay) {
      this.state = this.preReplay;
      this.preReplay = null;
    } else {
      this.state.isReplay = false;
      this.state.replaySceneId = null;
      this.state.replayEnded = true;
    }
    this.replayForcedEnding = null;
    this.commit({ autosave: false });
    events.push({ type: 'replayEnded' });
  }

  advance(): GameEvent[] {
    const events: GameEvent[] = [];
    const state = this.state;
    const wasReplay = state.isReplay;
    if (state.status === 'ended') return events;
    const node = STORY_NODE_MAP[state.nodeId];
    if (!node) return events;
    if (node.choices && node.choices.length > 0) return events;

    if (state.pendingSummary) {
      const next = state.pendingSummary.nextNode;
      state.pendingSummary = null;
      if (next) {
        this.proceedTo(next, events);
      } else {
        this.commit({ autosave: !wasReplay });
      }
      return events;
    }

    if (node.endingResolve || node.endingId) {
      this.resolveEndingInternal(events, node.endingId);
      this.commit({ autosave: !wasReplay });
      return events;
    }

    if (!node.next) return events;
    this.markRead(node.id);

    const curScene = SCENE_MAP[node.scene];
    const nextNode = STORY_NODE_MAP[node.next];
    const nextChapter = nextNode ? SCENE_MAP[nextNode.scene]?.chapter : undefined;
    const leavingChapter = Boolean(node.chapterEnd) && nextChapter !== undefined && nextChapter !== curScene?.chapter;

    if (leavingChapter && !state.isReplay) {
      const chapter = curScene.chapter;
      const progress = ensureChapterProgress(state, chapter);
      progress.completed = true;
      const summary: ChapterSummaryData = {
        chapter,
        nextNode: node.next,
        progress: clone(progress),
      };
      state.pendingSummary = summary;
      this.commit({ autosave: !wasReplay });
      events.push({ type: 'chapterSummary', summary });
      return events;
    }

    this.proceedTo(node.next, events);
    // If proceedTo just finished a replay, state is restored; never autosave that bookkeeping step.
    this.commit({ autosave: !wasReplay });
    return events;
  }

  choose(optionId: string): GameEvent[] {
    const events: GameEvent[] = [];
    const state = this.state;
    const node = STORY_NODE_MAP[state.nodeId];
    if (!node?.choices || state.status !== 'playing') return events;
    const choice = node.choices.find((c) => c.id === optionId);
    if (!choice) return events;
    if (!isChoiceAvailable(state, choice)) return events;
    this.applyChoice(node, choice, events);
    return events;
  }

  /** Applies the timeout option for a timed choice. */
  timeout(): GameEvent[] {
    const state = this.state;
    const node = STORY_NODE_MAP[state.nodeId];
    if (!node?.choices) return [];
    const fallbackId = node.timeoutChoice ?? node.choices[node.choices.length - 1].id;
    const fallback = node.choices.find((c) => c.id === fallbackId);
    let events: GameEvent[];
    if (fallback && isChoiceAvailable(state, fallback)) {
      events = [{ type: 'toast', message: '时间到——你下意识地做出了选择。', tone: 'info' }];
      events.push(...this.choose(fallback.id));
    } else {
      const first = node.choices.find((c) => isChoiceAvailable(state, c) && (!c.hidden || true));
      if (!first) return [];
      events = [{ type: 'toast', message: '时间到——你下意识地做出了选择。', tone: 'info' }];
      events.push(...this.choose(first.id));
    }
    return events;
  }

  private applyChoice(node: StoryNode, choice: Choice, events: GameEvent[]): void {
    const state = this.state;
    const wasReplay = state.isReplay;
    const chapter = SCENE_MAP[node.scene]?.chapter ?? 1;
    const outcome = applyEffects(state, choice.effects);
    const record: ChoiceRecord = {
      nodeId: node.id,
      optionId: choice.id,
      label: choice.text,
      chapter,
      at: Date.now(),
      deltas: outcome.deltas,
      flags: choice.effects?.flags ? [...choice.effects.flags] : [],
      info: choice.effects?.info ? [...choice.effects.info] : [],
    };
    state.choicesTaken[node.id] = record;
    state.totalChoices += 1;
    state.updatedAt = Date.now();
    state.history.push({
      nodeId: node.id,
      sceneId: node.scene,
      chapter,
      speaker: 'choice',
      text: choice.text,
      choiceLabel: choice.text,
      at: Date.now(),
    });

    if (!state.isReplay) {
      const progress = ensureChapterProgress(state, chapter);
      progress.choices += 1;
      progress.clues += outcome.newClues.length;
      for (const hero of Object.keys(outcome.deltas) as HeroId[]) {
        const d = outcome.deltas[hero]!;
        if (d.favor && d.favor > 0) progress.favorGained[hero] = (progress.favorGained[hero] ?? 0) + d.favor;
        if (d.trust && d.trust > 0) progress.trustGained[hero] = (progress.trustGained[hero] ?? 0) + d.trust;
        if (d.intimacy && d.intimacy > 0) progress.intimacyGained[hero] = (progress.intimacyGained[hero] ?? 0) + d.intimacy;
      }
      for (const clue of outcome.newClues) {
        if (!this.meta.collectedClues.includes(clue)) this.meta.collectedClues.push(clue);
        events.push({ type: 'toast', message: `获得线索：${CLUE_MAP[clue]?.title ?? clue}`, tone: 'gold' });
      }
      if (outcome.routeChanged) {
        const route = outcome.routeChanged;
        events.push({
          type: 'toast',
          message: route === 'solo' ? '你决定留在白塔，独自完成这场展览。' : `心动的方向已定：${CHARACTERS[route as HeroId]?.name ?? route}`,
          tone: 'pink',
        });
      }
      for (const flag of outcome.newFlags) {
        if (flag.endsWith('_true_ready')) {
          events.push({ type: 'toast', message: '你们之间的某个答案，正在变得清晰。', tone: 'pink' });
        }
      }
    }

    events.push({ type: 'choice', record });
    this.markRead(node.id);
    this.proceedTo(choice.next, events);
    this.commit({ autosave: !wasReplay });
  }

  /** Called periodically by the UI so play time is recorded and progress is persisted. */
  tick(deltaMs: number): void {
    if (this.state.isReplay || this.state.status !== 'playing') return;
    if (deltaMs <= 0) return;
    this.state.playTimeMs += deltaMs;
    this.state.updatedAt = Date.now();
    this.tickAccumulator += deltaMs;
    if (this.tickAccumulator >= 15000) {
      this.tickAccumulator = 0;
      this.writeAutosave();
      this.persistMeta();
    }
  }

  // ── Replays (from scene review or ending collection) ─────────────────────────
  isReplaying(): boolean {
    return this.state.isReplay;
  }

  canReplayScene(sceneId: string): boolean {
    return Boolean(this.meta.sceneSnapshots[sceneId]) && this.meta.unlockedScenes.includes(sceneId);
  }

  startSceneReplay(sceneId: string): GameEvent[] | null {
    const snapshot = this.meta.sceneSnapshots[sceneId];
    if (!snapshot || !this.meta.unlockedScenes.includes(sceneId)) return null;
    const first = STORY_NODES.find((n) => n.scene === sceneId);
    if (!first) return null;
    if (!this.preReplay) this.preReplay = clone(this.state);
    const playerName = this.preReplay?.playerName ?? this.state.playerName;
    const events: GameEvent[] = [];
    this.state = stateFromSnapshot(snapshot, {
      playerName,
      nodeId: first.id,
      isReplay: true,
      replaySceneId: sceneId,
      replayEnded: false,
      replaySource: clone(snapshot),
      startedAt: Date.now(),
      updatedAt: Date.now(),
      playTimeMs: 0,
    });
    this.replayForcedEnding = null;
    this.enterNodeInternal(first.id, events, { initial: true, replay: true });
    this.commit({ autosave: false });
    return events;
  }

  canReplayEnding(endingId: string): boolean {
    return Boolean(this.meta.unlockedEndings.includes(endingId) && this.meta.endingSnapshots?.[endingId]);
  }

  startEndingReplay(endingId: string): GameEvent[] | null {
    const ending = ENDING_MAP[endingId];
    if (!ending) return null;
    const snapshot = this.meta.endingSnapshots?.[endingId];
    if (!snapshot) return null;
    const gateway = STORY_NODES.find((n) => n.endingResolve === ending.route);
    if (!gateway) return null;
    if (!this.preReplay) this.preReplay = clone(this.state);
    const playerName = this.preReplay?.playerName ?? this.state.playerName;
    const events: GameEvent[] = [];
    this.state = stateFromSnapshot(snapshot, {
      playerName,
      nodeId: gateway.id,
      isReplay: true,
      replaySceneId: null,
      replayEnded: false,
      replaySource: clone(snapshot),
      startedAt: Date.now(),
      updatedAt: Date.now(),
      playTimeMs: 0,
    });
    this.state.route = ending.route;
    this.replayForcedEnding = endingId;
    this.enterNodeInternal(gateway.id, events, { initial: true, replay: true });
    this.commit({ autosave: false });
    return events;
  }

  /** Leaves replay mode and restores whatever the player was doing before. */
  exitReplay(): GameEvent[] {
    const events: GameEvent[] = [];
    if (!this.state.isReplay && !this.preReplay) return events;
    if (this.preReplay) {
      this.state = this.preReplay;
      this.preReplay = null;
    } else {
      this.state.isReplay = false;
      this.state.replaySceneId = null;
      this.state.replayEnded = true;
    }
    this.replayForcedEnding = null;
    this.commit({ autosave: false });
    events.push({ type: 'replayEnded' });
    return events;
  }

  // ── Read-only helpers for UI ─────────────────────────────────────────────────
  getSceneIdsInStoryOrder(): string[] {
    return SCENES.map((s) => s.id);
  }

  getTotalClues(): number {
    return ALL_CLUE_COUNT;
  }
}

/** Convenience singleton for the browser app (tests should create their own instances). */
let singleton: GameEngine | null = null;
export function getEngine(): GameEngine {
  if (!singleton) singleton = new GameEngine(typeof window !== 'undefined' ? createBrowserStorage() : new MemoryStorage());
  return singleton;
}
