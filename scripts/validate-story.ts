/**
 * Story graph validator + balance simulator.
 * Run with: npm run validate
 */
import { CHAPTERS, ROUTE_META } from '../src/data/chapters';
import { CHARACTERS, HERO_IDS, RELATION_EDGES } from '../src/data/characters';
import { CLUES } from '../src/data/clues';
import { ENDINGS, ENDINGS_BY_ROUTE } from '../src/data/endings';
import { SCENES, SCENE_IDS, SCENE_MAP } from '../src/data/scenes';
import { ENTRY_NODE_ID, STORY_GROUPS, STORY_NODES, STORY_NODE_MAP } from '../src/data/story';
import { GameEngine, createInitialState, resolveEndingForState } from '../src/engine/engine';
import { evaluateCondition } from '../src/engine/conditions';
import { MemoryStorage } from '../src/engine/storage';
import type { Choice, GameEvent, GameState, StoryNode } from '../src/engine/types';

const errors: string[] = [];
const warnings: string[] = [];
const info: string[] = [];

function err(msg: string) {
  errors.push(msg);
}
function warn(msg: string) {
  warnings.push(msg);
}

// ── 1. Uniqueness & references ─────────────────────────────────────────────
const seenNodeIds = new Set<string>();
const seenChoiceIds = new Set<string>();
for (const node of STORY_NODES) {
  if (seenNodeIds.has(node.id)) err(`重复节点 ID：${node.id}`);
  seenNodeIds.add(node.id);
  if (!SCENE_MAP[node.scene]) err(`节点 ${node.id} 引用了不存在的场景：${node.scene}`);
  if (!node.text && !node.choices && !node.endingResolve && !node.endingId) err(`节点 ${node.id} 没有文本、选项或结局`);
  if (node.text && node.choices) warn(`节点 ${node.id} 同时包含文本与选项（引擎会显示文本并等待选择）`);
  if (node.choices) {
    if (node.choices.length < 2) err(`选择节点 ${node.id} 选项少于 2 个`);
    // The chapter-6 route-lock node intentionally lists all six possible paths (5 heroines + solo).
    const maxOptions = node.id === 'c6_s1_choice_01' ? 6 : 4;
    if (node.choices.length > maxOptions) err(`选择节点 ${node.id} 选项超过 ${maxOptions} 个（${node.choices.length}）`);
    for (const choice of node.choices) {
      if (seenChoiceIds.has(choice.id)) err(`重复选项 ID：${choice.id}`);
      seenChoiceIds.add(choice.id);
      if (!STORY_NODE_MAP[choice.next]) err(`选项 ${choice.id} 指向不存在的节点：${choice.next}`);
      if (choice.condition && !choice.hint) warn(`选项 ${choice.id} 带条件但没有 hint`);
      if (choice.condition && choice.effects?.info) {
        for (const clue of choice.effects.info) if (!CLUES.some((c) => c.id === clue)) err(`选项 ${choice.id} 引用了不存在的线索：${clue}`);
      }
    }
    if (node.timeLimit !== undefined && !node.timeoutChoice) err(`倒计时节点 ${node.id} 没有 timeoutChoice`);
    if (node.timeoutChoice && !node.choices.some((c) => c.id === node.timeoutChoice)) err(`节点 ${node.id} 的 timeoutChoice 不存在：${node.timeoutChoice}`);
  }
  if (node.next && !STORY_NODE_MAP[node.next]) err(`节点 ${node.id} 的 next 不存在：${node.next}`);
  if (!node.next && !node.choices && !node.endingResolve && !node.endingId) err(`节点 ${node.id} 是死路（没有 next / choices / ending）`);
  if (node.endingResolve && node.next) err(`结局节点 ${node.id} 不应同时拥有 next`);
  if (node.endingResolve && !ENDINGS_BY_ROUTE[node.endingResolve]) err(`节点 ${node.id} 的 endingResolve 路线无效：${node.endingResolve}`);
  if (node.endingId && !ENDINGS.some((e) => e.id === node.endingId)) err(`节点 ${node.id} 的 endingId 无效：${node.endingId}`);
  if (node.choices && node.next) err(`选择节点 ${node.id} 不应同时拥有 next`);
}
for (const clue of CLUES) {
  if (!SCENES.some((s) => s.chapter <= clue.chapter)) warn(`线索 ${clue.id} 的章节异常`);
}
for (const ending of ENDINGS) {
  if (!ENDINGS_BY_ROUTE[ending.route]) err(`结局 ${ending.id} 路线无效`);
  if (!SCENE_IDS.includes(SCENES.find((s) => s.world === ending.world)?.id ?? '')) warn(`结局 ${ending.id} 的 world 没有对应场景：${ending.world}`);
}
for (const edge of RELATION_EDGES) {
  if (!CHARACTERS[edge.from] || !CHARACTERS[edge.to]) err(`关系边 ${edge.id} 引用了不存在的角色`);
}

// ── 2. Reachability from the entry node ────────────────────────────────────
const reachable = new Set<string>();
const stack = [ENTRY_NODE_ID];
while (stack.length) {
  const id = stack.pop()!;
  if (reachable.has(id)) continue;
  const node = STORY_NODE_MAP[id];
  if (!node) continue;
  reachable.add(id);
  const targets: string[] = [];
  if (node.next) targets.push(node.next);
  for (const c of node.choices ?? []) targets.push(c.next);
  for (const t of targets) if (!reachable.has(t)) stack.push(t);
}
for (const node of STORY_NODES) {
  if (!reachable.has(node.id)) err(`节点不可从开头到达：${node.id} (${node.scene})`);
}

// ── 3. Reverse reachability: every reachable node can reach an ending ───────
const canReachEnding = new Set<string>();
let changed = true;
while (changed) {
  changed = false;
  for (const node of STORY_NODES) {
    if (canReachEnding.has(node.id)) continue;
    const targets: string[] = [];
    if (node.endingResolve || node.endingId) {
      canReachEnding.add(node.id);
      changed = true;
      continue;
    }
    if (node.next) targets.push(node.next);
    for (const c of node.choices ?? []) targets.push(c.next);
    if (targets.length && targets.every((t) => canReachEnding.has(t))) {
      canReachEnding.add(node.id);
      changed = true;
    }
  }
}
for (const node of STORY_NODES) {
  if (reachable.has(node.id) && !canReachEnding.has(node.id)) err(`节点无法到达任何结局：${node.id}`);
}

// ── 4. Scene coverage & chapter sanity ──────────────────────────────────────
const scenesUsedByNodes = new Set(STORY_NODES.map((n) => n.scene));
for (const scene of SCENES) {
  if (!scenesUsedByNodes.has(scene.id)) warn(`场景 ${scene.id}（${scene.title}）没有任何剧情节点`);
}
for (const ch of CHAPTERS) {
  if (ch.scenes.length === 0) err(`章节 ${ch.number} 没有任何场景`);
}
for (const route of Object.values(ROUTE_META)) {
  if (!SCENE_MAP[route.chapter6]) err(`路线 ${route.id} 的 chapter6 场景不存在`);
  if (!SCENE_MAP[route.chapter7]) err(`路线 ${route.id} 的 chapter7 场景不存在`);
  if (!SCENE_MAP[route.chapter8]) err(`路线 ${route.id} 的 chapter8 场景不存在`);
  if (!STORY_NODES.some((n) => n.endingResolve === route.id)) err(`路线 ${route.id} 没有结局网关节点`);
}

// Chapter starts: every chapter must have at least one chapterStart and no duplicate first-entry issues.
for (let ch = 1; ch <= 8; ch++) {
  const starts = STORY_NODES.filter((n) => n.chapterStart === ch);
  if (starts.length === 0) err(`章节 ${ch} 缺少 chapterStart 节点`);
}
for (const group of STORY_GROUPS) {
  if (group.nodes.length === 0) err(`剧情分组 ${group.key} 为空`);
}

// chapterEnd nodes should be followed by a node in a later chapter (within a route) or a route gate.
for (const node of STORY_NODES) {
  if (!node.chapterEnd || !node.next) continue;
  const nextNode = STORY_NODE_MAP[node.next];
  if (!nextNode) continue;
  const curCh = SCENE_MAP[node.scene].chapter;
  const nextCh = SCENE_MAP[nextNode.scene].chapter;
  if (nextCh < curCh) err(`chapterEnd 节点 ${node.id} 的下一章倒退：${curCh} → ${nextCh}`);
}

// ── 5. Route lock conditions sanity ─────────────────────────────────────────
const lockNode = STORY_NODE_MAP['c6_s1_choice_01'];
if (!lockNode) err('缺少第六章路线锁定节点 c6_s1_choice_01');
else {
  const ids = lockNode.choices!.map((c) => c.id);
  for (const hero of HERO_IDS) {
    if (!ids.some((id) => id.startsWith(`c6_01_`))) err(`路线锁定节点缺少 ${hero} 的选项`);
  }
  if (!lockNode.timeLimit) warn('路线锁定节点没有倒计时');
}

// ── 6. Simulation helpers ───────────────────────────────────────────────────
interface SimResult {
  endingId: string;
  choices: number;
  clues: number;
  state: GameState;
}

function simulate(pick: (node: StoryNode, choices: Choice[], state: GameState) => Choice | null, playerName = '测试员'): SimResult {
  const engine = new GameEngine(new MemoryStorage());
  engine.startNewGame(playerName);
  let guard = 0;
  while (engine.state.status !== 'ended' && guard++ < 3000) {
    const node = engine.getCurrentNode();
    if (engine.state.pendingSummary) {
      engine.advance();
      continue;
    }
    if (node.choices) {
      const available = node.choices.filter((c) => evaluateCondition(c.condition, {
        stats: engine.state.stats,
        flags: engine.state.flags,
        clues: engine.state.clues,
        route: engine.state.route,
        bonds: engine.state.bonds,
      }));
      const choice = pick(node, available, engine.state);
      if (!choice) throw new Error(`No available choice at ${node.id}`);
      engine.choose(choice.id);
      continue;
    }
    engine.advance();
  }
  if (engine.state.status !== 'ended') throw new Error(`Simulation did not reach an ending (stuck at ${engine.state.nodeId})`);
  return {
    endingId: engine.state.endingId!,
    choices: engine.state.totalChoices,
    clues: engine.state.clues.length,
    state: engine.state,
  };
}

/** deterministic PRNG so simulations are repeatable */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Strategy: favour one hero while keeping route keys, choosing best available option for that hero. */
function makeFocusedStrategy(focus: keyof typeof CHARACTERS, rng: () => number, preferOther = false) {
  return (node: StoryNode, choices: Choice[], state: GameState): Choice => {
    if (node.id === 'c6_s1_choice_01') {
      const routeChoice = choices.find((c) => c.effects?.route === focus);
      if (routeChoice) return routeChoice;
      // fall back to solo if route is locked
      return choices.find((c) => c.effects?.route === 'solo') ?? choices[0];
    }
    const scored = choices.map((choice) => {
      const stats = choice.effects?.stats ?? {};
      const focusStats = stats[focus as keyof typeof stats] as Record<string, number> | undefined;
      let score = 0;
      if (focusStats) score += (focusStats.favor ?? 0) * 3 + (focusStats.trust ?? 0) * 3 + (focusStats.intimacy ?? 0) * 2;
      if (preferOther) {
        for (const [hero, s] of Object.entries(stats)) {
          if (hero === focus) continue;
          const h = s as Record<string, number>;
          score += ((h.favor ?? 0) + (h.trust ?? 0)) * 1.1;
        }
        if (choice.effects?.info?.length) score += 2;
      }
      if (choice.effects?.flags?.includes(`${focus}_route_key`)) score += 100;
      // penalise negative focus stats
      if (focusStats) {
        const neg = (focusStats.favor ?? 0) + (focusStats.trust ?? 0) + (focusStats.intimacy ?? 0);
        if (neg < 0) score -= 10;
      }
      // when route is solo, avoid any hero-specific scoring
      if (state.route === 'solo') {
        score = 0;
        if (choice.effects?.info?.length) score += 2;
        for (const h of Object.values(stats)) {
          const s = h as Record<string, number>;
          score += ((s.favor ?? 0) + (s.trust ?? 0)) * 1.2;
        }
        if (choice.effects?.flags?.includes('solo_ensemble_invite') || choice.effects?.flags?.includes('solo_ensemble_ready') || choice.effects?.flags?.includes('solo_finale_together')) score += 50;
      }
      return { choice, score };
    });
    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];
    const tied = scored.filter((s) => s.score === best.score);
    // small random tie-break to explore different combinations
    return tied[Math.floor(rng() * tied.length)].choice;
  };
}

const achievedEndings = new Map<string, SimResult>();
function record(result: SimResult) {
  const prev = achievedEndings.get(result.endingId);
  if (!prev || result.choices > 0) achievedEndings.set(result.endingId, result);
}

// 6a. Random play (pure random among available options) — should never get stuck.
const randomRng = mulberry32(20260722);
let randomRuns = 0;
let randomStuck = 0;
for (let i = 0; i < 60; i++) {
  try {
    const result = simulate((_node, choices) => choices[Math.floor(randomRng() * choices.length)]);
    randomRuns++;
    if (result.endingId) achievedEndings.set(result.endingId, result);
  } catch (e) {
    randomStuck++;
    err(`随机模拟卡住：${(e as Error).message}`);
  }
}

// 6b. Thematic / random-weight strategies per hero, thousands of runs.
for (const hero of HERO_IDS) {
  for (let seed = 1; seed <= 24; seed++) {
    const rng = mulberry32(seed * 7919 + hero.length * 31);
    try {
      const result = simulate(makeFocusedStrategy(hero, rng));
      record(result);
      achievedEndings.set(`${result.endingId}`, result);
    } catch (e) {
      err(`策略模拟失败（${hero} / seed ${seed}）：${(e as Error).message}`);
    }
  }
  for (let seed = 1; seed <= 14; seed++) {
    const rng = mulberry32(seed * 104729 + hero.length * 17 + 5);
    try {
      const result = simulate(makeFocusedStrategy(hero, rng, true));
      achievedEndings.set(result.endingId, result);
    } catch (e) {
      err(`均衡策略模拟失败（${hero} / seed ${seed}）：${(e as Error).message}`);
    }
  }
}

// 6c. Solo-focused strategies: pick "multi-hero" options in ch1-5, then solo route.
for (let seed = 1; seed <= 60; seed++) {
  const rng = mulberry32(seed * 2654435761);
  try {
    const result = simulate((node, choices, state) => {
      if (node.id === 'c6_s1_choice_01') {
        return choices.find((c) => c.effects?.route === 'solo') ?? choices[0];
      }
      if (state.route === 'solo') {
        const ensemble = choices.filter((c) =>
          Boolean(c.effects?.flags?.some((f) => ['solo_ensemble_invite', 'solo_ensemble_ready', 'solo_finale_together'].includes(f))),
        );
        if (ensemble.length) return ensemble[0];
        if (seed % 3 === 0) return choices[choices.length - 1];
        if (seed % 3 === 1) return choices[0];
        return choices[Math.floor(rng() * choices.length)];
      }
      // spread stats across all heroes: maximise minimum normalised stat gain
      const scored = choices.map((choice) => {
        const stats = choice.effects?.stats ?? {};
        let total = 0;
        for (const s of Object.values(stats)) {
          const h = s as Record<string, number>;
          total += (h.favor ?? 0) * 1.6 + (h.trust ?? 0) * 1.8 + (h.intimacy ?? 0) * 0.2;
        }
        if (choice.effects?.info?.length) total += 1.5;
        // Avoid heavy negative effects
        for (const s of Object.values(stats)) {
          const h = s as Record<string, number>;
          if ((h.favor ?? 0) + (h.trust ?? 0) < 0) total -= 8;
        }
        return { choice, total };
      });
      scored.sort((a, b) => b.total - a.total);
      const best = scored[0];
      const tied = scored.filter((s) => s.total === best.total);
      return tied[Math.floor(rng() * tied.length)].choice;
    });
    achievedEndings.set(result.endingId, result);
  } catch (e) {
    err(`独行策略模拟失败（seed ${seed}）：${(e as Error).message}`);
  }
}

// ── 7. Ending coverage ──────────────────────────────────────────────────────
const missingEndings = ENDINGS.filter((e) => !achievedEndings.has(e.id)).map((e) => e.id);
if (missingEndings.length) {
  // Try a few explicit "worst" strategies to unlock bittersweet endings if simulation missed them.
  for (const hero of HERO_IDS) {
    for (let seed = 1; seed <= 14; seed++) {
      const rng = mulberry32(seed * 3571 + 11);
      try {
        const result = simulate((node, choices, state) => {
          if (node.id === 'c6_s1_choice_01') return choices.find((c) => c.effects?.route === hero) ?? choices.find((c) => c.effects?.route === 'solo') ?? choices[0];
          const afterLock = state.route === hero;
          // Before locking the route: treat the heroine well enough to unlock it.
          // After locking: deliberately pick the worst option for her.
          const scored = choices.map((choice) => {
            const s = (choice.effects?.stats?.[hero] ?? {}) as Record<string, number>;
            let score = (s.favor ?? 0) * 3 + (s.trust ?? 0) * 3 + (s.intimacy ?? 0) * 2;
            if (!afterLock && choice.effects?.flags?.includes(`${hero}_route_key`)) score += 100;
            score += rng() * 0.1;
            // first half of the seeds: best before lock, worst after; second half: worst in both phases
            const worstBefore = seed > 7;
            return { choice, score: afterLock || worstBefore ? -score : score };
          });
          scored.sort((a, b) => b.score - a.score);
          return scored[0].choice;
        });
        achievedEndings.set(result.endingId, result);
      } catch {
        /* ignore */
      }
    }
  }
}
for (const ending of ENDINGS) {
  if (!achievedEndings.has(ending.id)) err(`结局无法通过模拟到达：${ending.id}（${ending.title}）`);
}

// ── 8. Report ───────────────────────────────────────────────────────────────
const choiceNodes = STORY_NODES.filter((n) => n.choices?.length);
const totalChoices = STORY_NODES.reduce((sum, n) => sum + (n.choices?.length ?? 0), 0);
const totalText = STORY_NODES.reduce((sum, n) => sum + (n.text?.length ?? 0), 0);
info.push(`节点总数：${STORY_NODES.length}`);
info.push(`选择节点：${choiceNodes.length}，选项总数：${totalChoices}`);
info.push(`场景总数：${SCENES.length}，章节：${CHAPTERS.length}`);
info.push(`角色：${HERO_IDS.length}，结局：${ENDINGS.length}，线索：${CLUES.length}`);
info.push(`剧本文本量：约 ${(totalText / 10000).toFixed(1)} 万字`);
info.push(`条件选项：${STORY_NODES.flatMap((n) => n.choices ?? []).filter((c) => c.condition).length}，隐藏选项：${STORY_NODES.flatMap((n) => n.choices ?? []).filter((c) => c.hidden).length}，倒计时节点：${STORY_NODES.filter((n) => n.timeLimit).length}`);
info.push(`随机模拟：${randomRuns} 局成功，${randomStuck} 局卡住`);
info.push(`已达成结局：${achievedEndings.size}/${ENDINGS.length}`);
for (const ending of ENDINGS) {
  const r = achievedEndings.get(ending.id);
  info.push(`  ${r ? '✓' : '✗'} ${ending.id.padEnd(14)} ${ending.title}  ${r ? `(路线 ${r.state.route ?? '-'} · 选择 ${r.choices} · 线索 ${r.clues} · 好感 ${Object.entries(r.state.stats).map(([k, v]) => `${k}:${v.favor}/${v.trust}/${v.intimacy}`).join(' ')})` : ''}`);
}

// Ending priority: every route's fallback must be reachable too — ensure thresholds make sense.
for (const [route, list] of Object.entries(ENDINGS_BY_ROUTE)) {
  const fallback = list[list.length - 1];
  if (fallback.condition && !('all' in fallback.condition && fallback.condition.all.length === 0)) {
    warn(`路线 ${route} 可能没有兜底结局（最后一个结局 ${fallback.id} 带条件）`);
  }
}

// Check chapter progress / stats sanity: print unused flags? (flags written but never read)
const readFlags = new Set<string>();
for (const node of STORY_NODES) {
  for (const c of node.choices ?? []) {
    const cond = c.condition as { flag?: string; all?: unknown[] } | undefined;
    if (cond && typeof cond === 'object') {
      JSON.stringify(cond, (key, value) => {
        if (key === 'flag' && typeof value === 'string') readFlags.add(value);
        return value;
      });
    }
  }
}
for (const ending of ENDINGS) {
  JSON.stringify(ending.condition, (key, value) => {
    if (key === 'flag' && typeof value === 'string') readFlags.add(value);
    return value;
  });
}
const writtenFlags = new Set<string>();
for (const node of STORY_NODES) {
  for (const c of node.choices ?? []) for (const f of c.effects?.flags ?? []) writtenFlags.add(f);
}
const unreadKeyFlags = [...writtenFlags].filter((f) => !readFlags.has(f) && (f.endsWith('_key') || f.endsWith('_true_ready')));
for (const f of unreadKeyFlags) warn(`关键 flag 写入后从未被条件读取：${f}`);

// ── Output ──────────────────────────────────────────────────────────────────
console.log(info.join('\n'));
if (warnings.length) {
  console.log(`\n⚠ 警告（${warnings.length}）：`);
  for (const w of warnings) console.log('  - ' + w);
}
if (errors.length) {
  console.error(`\n✗ 校验失败（${errors.length} 个错误）：`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
} else {
  console.log('\n✓ 剧情图校验通过，无错误。');
}

// keep imports used for type-checkers
export type _Unused = [GameEvent, StoryNode, ReturnType<typeof createInitialState>, ReturnType<typeof resolveEndingForState>];
