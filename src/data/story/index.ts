import type { StoryNode } from '../../engine/types';
import { CH1_NODES } from './ch1';
import { CH2_NODES } from './ch2';
import { CH3_NODES } from './ch3';
import { CH4_NODES } from './ch4';
import { CH5_NODES } from './ch5';
import { CH6_LOCK_NODES } from './ch6_lock';
import { LIN_ROUTE_NODES } from './route_lin';
import { SU_ROUTE_NODES } from './route_su';
import { GU_ROUTE_NODES } from './route_gu';
import { SHEN_ROUTE_NODES } from './route_shen';
import { TANG_ROUTE_NODES } from './route_tang';
import { SOLO_ROUTE_NODES } from './route_solo';

export const ENTRY_NODE_ID = 'c1_s1_01';

export const STORY_GROUPS: { key: string; label: string; nodes: StoryNode[] }[] = [
  { key: 'ch1', label: '第一章 · 雨夜同路人', nodes: CH1_NODES },
  { key: 'ch2', label: '第二章 · 雾岸的取景框', nodes: CH2_NODES },
  { key: 'ch3', label: '第三章 · 失控的演示日', nodes: CH3_NODES },
  { key: 'ch4', label: '第四章 · 没有观众的演奏', nodes: CH4_NODES },
  { key: 'ch5', label: '第五章 · 屏幕那端的糖', nodes: CH5_NODES },
  { key: 'ch6_lock', label: '第六章 · 心动的岔路', nodes: CH6_LOCK_NODES },
  { key: 'route_lin', label: '林知夏线', nodes: LIN_ROUTE_NODES },
  { key: 'route_su', label: '苏晚晴线', nodes: SU_ROUTE_NODES },
  { key: 'route_gu', label: '顾清歌线', nodes: GU_ROUTE_NODES },
  { key: 'route_shen', label: '沈月白线', nodes: SHEN_ROUTE_NODES },
  { key: 'route_tang', label: '唐可心线', nodes: TANG_ROUTE_NODES },
  { key: 'route_solo', label: '独行线', nodes: SOLO_ROUTE_NODES },
];

export const STORY_NODES: StoryNode[] = STORY_GROUPS.flatMap((g) => g.nodes);

export const STORY_NODE_MAP: Record<string, StoryNode> = Object.fromEntries(STORY_NODES.map((node) => [node.id, node]));

export const STORY_STATS = {
  nodes: STORY_NODES.length,
  choiceNodes: STORY_NODES.filter((n) => !!n.choices?.length).length,
  choices: STORY_NODES.reduce((sum, n) => sum + (n.choices?.length ?? 0), 0),
  endingGates: STORY_NODES.filter((n) => !!n.endingResolve).length,
  maxDepth: 0,
};

export function getNode(nodeId: string): StoryNode {
  const node = STORY_NODE_MAP[nodeId];
  if (!node) throw new Error(`Story node not found: ${nodeId}`);
  return node;
}

export function getFirstNodeOfScene(sceneId: string): StoryNode | undefined {
  return STORY_NODES.find((n) => n.scene === sceneId) ?? (STORY_NODES.find((n) => n.endingId || n.endingResolve) ? findEndingGatewayByScene(sceneId) : undefined);
}

function findEndingGatewayByScene(sceneId: string): StoryNode | undefined {
  return STORY_NODES.find((n) => n.scene === sceneId && !!n.endingResolve);
}

export function getEndingGateway(route: string): StoryNode | undefined {
  return STORY_NODES.find((n) => n.endingResolve === route);
}
