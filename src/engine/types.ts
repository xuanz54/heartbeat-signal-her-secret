export type HeroId = 'lin' | 'su' | 'gu' | 'shen' | 'tang';
export type RouteId = HeroId | 'solo';
export type StatKey = 'favor' | 'trust' | 'intimacy';
export type BondId = 'lin_gu' | 'su_tang' | 'lin_shen' | 'gu_shen' | 'su_gu' | 'tang_gu';

export type SpeakerId =
  | HeroId
  | 'player'
  | 'narrator'
  | 'he'
  | 'zhou'
  | 'manager'
  | 'aunt'
  | 'voice'
  | 'netizen';

export type Emotion =
  | 'neutral'
  | 'smile'
  | 'soft'
  | 'sad'
  | 'surprised'
  | 'serious'
  | 'blush'
  | 'playful'
  | 'determined';

export type WorldId =
  | 'cityRain'
  | 'theater'
  | 'cafe'
  | 'office'
  | 'rooftop'
  | 'island'
  | 'techLab'
  | 'musicRoom'
  | 'neonRoom'
  | 'convenience'
  | 'gala'
  | 'dawn'
  | 'gallery'
  | 'menu'
  | 'ending';

export type MusicTheme =
  | 'main'
  | 'lin'
  | 'su'
  | 'gu'
  | 'shen'
  | 'tang'
  | 'tender'
  | 'conflict'
  | 'gala'
  | 'ending'
  | 'solo'
  | 'mystery'
  | 'fun'
  | 'dawn';

export type AmbienceId =
  | 'rain'
  | 'cafe'
  | 'city'
  | 'sea'
  | 'room'
  | 'night'
  | 'crowd'
  | 'theater'
  | 'silence';

export interface CharState {
  favor: number;
  trust: number;
  intimacy: number;
}

export interface Effects {
  stats?: Partial<Record<HeroId, Partial<CharState>>>;
  flags?: string[];
  info?: string[];
  bonds?: Partial<Record<BondId, number>>;
  route?: RouteId;
}

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { stat: [HeroId, StatKey]; op: 'gte' | 'gt' | 'lte' | 'lt' | 'eq'; value: number }
  | { flag: string }
  | { info: string }
  | { route: RouteId }
  | { routeIn: RouteId[] }
  | { bondAtLeast: [BondId, number] }
  | { clueCountAtLeast: number }
  | { everyHeroAtLeast: Partial<CharState> };

export interface Choice {
  id: string;
  text: string;
  next: string;
  effects?: Effects;
  condition?: Condition;
  hint?: string;
  hidden?: boolean;
}

export interface Interlude {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  quote?: string;
  variant?: 'reveal' | 'memory' | 'chapter' | 'letter';
  accent?: string;
}

export interface StoryNode {
  id: string;
  scene: string;
  speaker?: SpeakerId;
  text?: string;
  emotion?: Emotion;
  focus?: HeroId;
  next?: string;
  choices?: Choice[];
  /** Choice countdown in seconds. When it expires, the timeout option is used. */
  timeLimit?: number;
  timeoutChoice?: string;
  chapterEnd?: boolean;
  endingResolve?: RouteId;
  endingId?: string;
  interlude?: Interlude;
  /** Marks the first node of a chapter; the engine shows the chapter card only on first entry. */
  chapterStart?: number;
  /** A short camera instruction consumed by the Three.js stage. */
  shot?: 'wide' | 'close' | 'medium' | 'drift' | 'low' | 'top';
  /** Used by tests and UI to highlight a pivotal beat. */
  pivotal?: boolean;
}

export interface SceneDef {
  id: string;
  chapter: number;
  title: string;
  subtitle: string;
  location: string;
  time: string;
  summary: string;
  lead: HeroId | null;
  world: WorldId;
  bgm: MusicTheme;
  ambience: AmbienceId;
  accent: string;
  /** Used for synopsis in scene review. */
  order: number;
}

export interface ChapterDef {
  number: number;
  title: string;
  en: string;
  tagline: string;
  summary: string;
  lead: HeroId | null;
  accent: string;
  scenes: string[];
  quote: string;
}

export interface CharacterDef {
  id: HeroId;
  name: string;
  en: string;
  role: string;
  age: number;
  height: string;
  birthday: string;
  mbti: string;
  tagline: string;
  quote: string;
  bio: string;
  personality: string[];
  values: string[];
  secretTitle: string;
  secretSummary: string;
  secretDetail: string;
  secretFlag: string;
  secretClue?: string;
  routeUnlockHint: string;
  color: string;
  colorSoft: string;
  colorDeep: string;
  eyeColor: string;
  hairColor: string;
  musicTheme: MusicTheme;
  portraitLabel: string;
  likes: string[];
  dislikes: string[];
}

export interface EndingDef {
  id: string;
  route: RouteId;
  charId: HeroId | null;
  category: 'true' | 'good' | 'bittersweet' | 'ensemble' | 'solo';
  priority: number;
  title: string;
  en: string;
  kicker: string;
  quote: string;
  description: string;
  epilogue: string[];
  world: WorldId;
  bgm: MusicTheme;
  accent: string;
  condition: Condition;
}

export interface ClueDef {
  id: string;
  title: string;
  summary: string;
  detail: string;
  source: string;
  chapter: number;
  icon: 'tape' | 'letter' | 'ticket' | 'score' | 'contract' | 'photo';
  hero?: HeroId;
}

export interface HistoryEntry {
  nodeId: string;
  sceneId: string;
  chapter: number;
  speaker: SpeakerId | 'choice';
  text: string;
  emotion?: Emotion;
  choiceLabel?: string;
  at: number;
}

export interface ChoiceRecord {
  nodeId: string;
  optionId: string;
  label: string;
  chapter: number;
  at: number;
  deltas: Partial<Record<HeroId, Partial<CharState>>>;
  flags: string[];
  info: string[];
}

export interface ChapterProgress {
  completed: boolean;
  choices: number;
  favorGained: Partial<Record<HeroId, number>>;
  trustGained: Partial<Record<HeroId, number>>;
  intimacyGained: Partial<Record<HeroId, number>>;
  clues: number;
}

export interface ChapterSummaryData {
  chapter: number;
  nextNode: string | null;
  progress: ChapterProgress;
}

export interface ReplaySnapshot {
  stats: Record<HeroId, CharState>;
  bonds: Record<BondId, number>;
  flags: Record<string, boolean>;
  clues: string[];
  choicesTaken: Record<string, ChoiceRecord>;
  route: RouteId | null;
}

export interface GameState {
  version: number;
  runId: string;
  playerName: string;
  nodeId: string;
  route: RouteId | null;
  stats: Record<HeroId, CharState>;
  bonds: Record<BondId, number>;
  flags: Record<string, boolean>;
  clues: string[];
  history: HistoryEntry[];
  choicesTaken: Record<string, ChoiceRecord>;
  chapterProgress: Record<number, ChapterProgress>;
  unlockedScenes: string[];
  seenScenes: string[];
  endingId: string | null;
  status: 'playing' | 'ended';
  pendingSummary: ChapterSummaryData | null;
  startedAt: number;
  updatedAt: number;
  playTimeMs: number;
  totalChoices: number;
  isReplay: boolean;
  replaySceneId: string | null;
  replayEnded: boolean;
  /** Scene snapshot that started the replay, used to restart a replay from the review screen. */
  replaySource?: ReplaySnapshot | null;
  seenInterludes: string[];
  seenTitles: number[];
}

export interface MetaProgress {
  unlockedEndings: string[];
  unlockedScenes: string[];
  collectedClues: string[];
  readNodes: Record<string, true>;
  sceneSnapshots: Record<string, ReplaySnapshot>;
  /** Snapshot captured at the moment each ending was unlocked, used to relive endings from the collection. */
  endingSnapshots?: Record<string, ReplaySnapshot>;
  completedRoutes: RouteId[];
  playthroughs: number;
  completedRuns: number;
  bestEndingId: string | null;
  lastPlayedAt: number;
}

export interface Settings {
  textSpeed: 'slow' | 'normal' | 'fast' | 'instant';
  autoDelay: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  skipUnread: boolean;
  reduceMotion: boolean;
  showHints: boolean;
  typewriter: boolean;
}

export interface SaveMetadata {
  slot: string;
  savedAt: number;
  updatedAt: number;
  playerName: string;
  chapter: number;
  chapterTitle: string;
  sceneTitle: string;
  route: RouteId | null;
  totalChoices: number;
  endingId: string | null;
  status: 'playing' | 'ended';
  playTimeMs: number;
  favorTop: { char: HeroId; value: number } | null;
}

export interface SaveSlot {
  meta: SaveMetadata;
  state: GameState;
}

export type GameEvent =
  | { type: 'started'; playerName: string }
  | { type: 'node'; node: StoryNode; sceneChanged: boolean; chapterChanged: boolean }
  | { type: 'choice'; record: ChoiceRecord }
  | { type: 'chapterSummary'; summary: ChapterSummaryData }
  | { type: 'ending'; endingId: string; isNew: boolean }
  | { type: 'replayEnded' }
  | { type: 'saved'; slot: string }
  | { type: 'toast'; message: string; tone?: 'info' | 'gold' | 'pink' };
