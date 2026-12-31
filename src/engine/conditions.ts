import { HERO_IDS } from '../data/characters';
import type { Condition, StatKey } from './types';

export interface ConditionContext {
  stats: Record<string, Record<StatKey, number>>;
  flags: Record<string, boolean>;
  clues: string[];
  route: string | null;
  bonds: Record<string, number>;
}

const OPS = {
  gte: (a: number, b: number) => a >= b,
  gt: (a: number, b: number) => a > b,
  lte: (a: number, b: number) => a <= b,
  lt: (a: number, b: number) => a < b,
  eq: (a: number, b: number) => a === b,
};

export function describeCondition(condition: Condition): string {
  if ('all' in condition) return condition.all.map(describeCondition).filter(Boolean).join(' · ');
  if ('any' in condition) return condition.any.map(describeCondition).filter(Boolean).join(' 或 ');
  if ('not' in condition) return `非（${describeCondition(condition.not)}）`;
  if ('stat' in condition) {
    const [char, key] = condition.stat;
    const labels = { favor: '好感', trust: '信任', intimacy: '亲密' };
    const opLabels = { gte: '≥', gt: '>', lte: '≤', lt: '<', eq: '=' };
    return `${char}.${labels[key]} ${opLabels[condition.op]} ${condition.value}`;
  }
  if ('flag' in condition) return `flag:${condition.flag}`;
  if ('info' in condition) return `线索:${condition.info}`;
  if ('route' in condition) return `路线:${condition.route}`;
  if ('routeIn' in condition) return `路线∈[${condition.routeIn.join(',')}]`;
  if ('bondAtLeast' in condition) return `${condition.bondAtLeast[0]} ≥ ${condition.bondAtLeast[1]}`;
  if ('clueCountAtLeast' in condition) return `线索数 ≥ ${condition.clueCountAtLeast}`;
  if ('everyHeroAtLeast' in condition) return `所有角色达到 ${JSON.stringify(condition.everyHeroAtLeast)}`;
  return '';
}

export function evaluateCondition(condition: Condition | undefined, ctx: ConditionContext): boolean {
  if (!condition) return true;
  if ('all' in condition) return condition.all.every((c) => evaluateCondition(c, ctx));
  if ('any' in condition) return condition.any.some((c) => evaluateCondition(c, ctx));
  if ('not' in condition) return !evaluateCondition(condition.not, ctx);
  if ('stat' in condition) {
    const [char, key] = condition.stat;
    const value = ctx.stats[char]?.[key] ?? 0;
    return OPS[condition.op](value, condition.value);
  }
  if ('flag' in condition) return ctx.flags[condition.flag] === true;
  if ('info' in condition) return ctx.clues.includes(condition.info);
  if ('route' in condition) return ctx.route === condition.route;
  if ('routeIn' in condition) return ctx.route !== null && condition.routeIn.includes(ctx.route as never);
  if ('bondAtLeast' in condition) return (ctx.bonds[condition.bondAtLeast[0]] ?? 0) >= condition.bondAtLeast[1];
  if ('clueCountAtLeast' in condition) return ctx.clues.length >= condition.clueCountAtLeast;
  if ('everyHeroAtLeast' in condition) {
    return HERO_IDS.every((id) => {
      const st = ctx.stats[id];
      if (!st) return false;
      const req = condition.everyHeroAtLeast;
      return (
        (req.favor === undefined || st.favor >= req.favor) &&
        (req.trust === undefined || st.trust >= req.trust) &&
        (req.intimacy === undefined || st.intimacy >= req.intimacy)
      );
    });
  }
  return false;
}
