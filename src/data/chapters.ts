import type { ChapterDef, HeroId, RouteId } from '../engine/types';
import { SCENES } from './scenes';

const sceneIdsByChapter = (chapter: number) => SCENES.filter((s) => s.chapter === chapter).map((s) => s.id);

const BASE_CHAPTERS: Omit<ChapterDef, 'scenes'>[] = [
  {
    number: 1,
    title: '雨夜同路人',
    en: 'CHAPTER 01 · THE STRANGER IN THE RAIN',
    tagline: '一场暴雨，把两个习惯独处的人困在了同一部货梯里。',
    summary:
      '回到临江的第一夜，顾言在白塔艺术中心遇见运营总监林知夏。停电、旧货梯和一盘写着《心跳信号》的磁带，让这场本只是工作的会面有了别的意义。',
    lead: 'lin',
    accent: '#F2B66F',
    quote: '“有些相遇，是暴雨替城市做的决定。”',
  },
  {
    number: 2,
    title: '雾岸的取景框',
    en: 'CHAPTER 02 · THE VIEWFINDER BY THE FOGGY SHORE',
    tagline: '她拍下所有人的远方，却从不给自己留回程票。',
    summary:
      '苏晚晴以拍摄白塔主题影像为由，把顾言带到了雾屿岛。断崖、日落、没有地址的明信片，还有一封被她反扣在岩石上的邮件。',
    lead: 'su',
    accent: '#73D5D1',
    quote: '“如果一张明信片寄不出去，还算是明信片吗？”',
  },
  {
    number: 3,
    title: '失控的演示日',
    en: 'CHAPTER 03 · THE DEMO THAT FELL APART',
    tagline: '两个都不肯低头的女人，把最难的问题递给了他。',
    summary:
      '星潮互动的创始人顾清歌带着投资方强势入场，演示却当场翻车。顾言被卷进她的创业项目，在凌晨三点的服务器机房里，看见了她从不肯示人的那一面。',
    lead: 'gu',
    accent: '#F07187',
    quote: '“我不需要谁替我挡风。我需要一个人，敢站在我身边一起算清代价。”',
  },
  {
    number: 4,
    title: '没有观众的演奏',
    en: 'CHAPTER 04 · A RECITAL WITH NO AUDIENCE',
    tagline: '她教所有孩子勇敢登台，自己却五年没有弹完一首曲子。',
    summary:
      '青少年宫的琴房里，沈月白总在黄昏后独自弹一段没有结尾的旋律。当顾言把旧磁带带到她面前，一段被小心藏起的过去开始发出声音。',
    lead: 'shen',
    accent: '#B9ADFF',
    quote: '“有些声音没有消失。它们只是躲进了还没写完的小节里。”',
  },
  {
    number: 5,
    title: '屏幕那端的糖',
    en: 'CHAPTER 05 · SUGAR ON THE OTHER SIDE OF THE SCREEN',
    tagline: '几百万人看她笑，只有一个人问她累不累。',
    summary:
      '人气主播「糖可可」在直播里认出了顾言五年前的 ID「回声」。从连麦到深夜便利店，从一份合约到掉线的三分钟，顾言第一次看清“糖可可”和“唐可心”之间的距离。',
    lead: 'tang',
    accent: '#FF95B9',
    quote: '“如果我不是糖可可，你还会来找我吗？”',
  },
  {
    number: 6,
    title: '心动的岔路',
    en: 'CHAPTER 06 · THE CROSSROADS OF THE HEART',
    tagline: '一个人的心只有一间房。今晚，谁在敲门？',
    summary:
      '重新开放前七十二小时，远岚资本步步紧逼，五个人各自发来消息。顾言必须决定，今晚要赴谁的约。',
    lead: null,
    accent: '#F5E8D0',
    quote: '“喜欢不是把每一条路都走一遍，而是选一条，认真走到底。”',
  },
  {
    number: 7,
    title: '她的秘密',
    en: 'CHAPTER 07 · HER SECRET',
    tagline: '走近一个人，不是拆穿她的秘密，而是接住她藏起秘密的原因。',
    summary:
      '每一份心动背后，都有一个不敢说出口的秘密。顾言必须决定，是替她做决定，还是陪她自己选。',
    lead: null,
    accent: '#D8C3FF',
    quote: '“秘密之所以是秘密，往往不是因为羞耻，而是因为太在乎。”',
  },
  {
    number: 8,
    title: '回声之后',
    en: 'CHAPTER 08 · AFTER THE ECHO',
    tagline: '灯亮起来之后，留下来的那个人，才是答案。',
    summary:
      '白塔重新开放之夜终于到来。过去、梦想、公司与舞台，都将在这一夜得到回应。',
    lead: null,
    accent: '#F3D6A2',
    quote: '“心跳不会说谎。它只是等你，终于肯听。”',
  },
];

export const CHAPTERS: ChapterDef[] = BASE_CHAPTERS.map((chapter) => ({
  ...chapter,
  scenes: sceneIdsByChapter(chapter.number),
}));

export const CHAPTER_MAP: Record<number, ChapterDef> = Object.fromEntries(CHAPTERS.map((c) => [c.number, c]));

export const ROUTE_META: Record<
  RouteId,
  {
    id: RouteId;
    charId: HeroId | null;
    name: string;
    title: string;
    subtitle: string;
    accent: string;
    chapter6: string;
    chapter7: string;
    chapter8: string;
    endingGateway: string;
  }
> = {
  lin: {
    id: 'lin',
    charId: 'lin',
    name: '林知夏',
    title: '把雨挡在身后的人',
    subtitle: '诚实与并肩 · 在责任与自我之间，找到不必独自承担的爱。',
    accent: '#F2B66F',
    chapter6: 'c6_lin_s1',
    chapter7: 'c7_lin_s1',
    chapter8: 'c8_lin_s1',
    endingGateway: 'c8_lin_s3',
  },
  su: {
    id: 'su',
    charId: 'su',
    name: '苏晚晴',
    title: '追光的人',
    subtitle: '自由与归属 · 远方和家，可不可以同时出现在一张照片里？',
    accent: '#73D5D1',
    chapter6: 'c6_su_s1',
    chapter7: 'c7_su_s1',
    chapter8: 'c8_su_s1',
    endingGateway: 'c8_su_s3',
  },
  gu: {
    id: 'gu',
    charId: 'gu',
    name: '顾清歌',
    title: '永不熄火的引擎',
    subtitle: '锋芒与信任 · 她不需要骑士，她需要一个敢说“不”的合伙人。',
    accent: '#F07187',
    chapter6: 'c6_gu_s1',
    chapter7: 'c7_gu_s1',
    chapter8: 'c8_gu_s1',
    endingGateway: 'c8_gu_s3',
  },
  shen: {
    id: 'shen',
    charId: 'shen',
    name: '沈月白',
    title: '藏在琴键后的月光',
    subtitle: '理解与等待 · 有些曲子不是弹给世界听的，是弹给懂的人听的。',
    accent: '#B9ADFF',
    chapter6: 'c6_shen_s1',
    chapter7: 'c7_shen_s1',
    chapter8: 'c8_shen_s1',
    endingGateway: 'c8_shen_s3',
  },
  tang: {
    id: 'tang',
    charId: 'tang',
    name: '唐可心',
    title: '把孤单调成静音',
    subtitle: '真实与接纳 · 关掉直播之后，她还值得被谁置顶？',
    accent: '#FF95B9',
    chapter6: 'c6_tang_s1',
    chapter7: 'c7_tang_s1',
    chapter8: 'c8_tang_s1',
    endingGateway: 'c8_tang_s3',
  },
  solo: {
    id: 'solo',
    charId: null,
    name: '独行',
    title: '留在展厅里的人',
    subtitle: '五个人的故事，也可以有一个人的答案。',
    accent: '#D9C7A3',
    chapter6: 'c6_solo_s1',
    chapter7: 'c7_solo_s1',
    chapter8: 'c8_solo_s1',
    endingGateway: 'c8_solo_s2',
  },
};

export const HERO_ROUTES: HeroId[] = ['lin', 'su', 'gu', 'shen', 'tang'];
