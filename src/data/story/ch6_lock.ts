import type { StoryNode } from '../../engine/types';

export const CH6_LOCK_NODES: StoryNode[] = [
  {
    id: 'c6_s1_01',
    scene: 'c6_s1',
    chapterStart: 6,
    speaker: 'narrator',
    text: '距离白塔重新开放，只剩七十二小时。晚上九点半，你独自站在白塔中庭。脚手架已经拆完，灯一盏盏调过色温，剧场像一头刚刚睡醒的巨兽。',
    next: 'c6_s1_02',
    shot: 'wide',
  },
  {
    id: 'c6_s1_02',
    scene: 'c6_s1',
    speaker: 'narrator',
    text: '手机同时震了五下。贺川的律师函躺在邮箱最上面：远岚资本要求把签约仪式提前到周一，补充协议必须有人签字。而在那封邮件下面，是五条来自不同人的未读消息。',
    next: 'c6_s1_03',
  },
  {
    id: 'c6_s1_03',
    scene: 'c6_s1',
    speaker: 'lin',
    emotion: 'neutral',
    text: '【林知夏】中心出了点事。如果你今晚有空……能来天台一趟吗？不聊工作也可以。',
    next: 'c6_s1_04',
  },
  {
    id: 'c6_s1_04',
    scene: 'c6_s1',
    speaker: 'su',
    emotion: 'soft',
    text: '【苏晚晴】暗房的红灯还亮着。刚洗出一张底片，我想让你第一个看到。来不来？',
    next: 'c6_s1_05',
  },
  {
    id: 'c6_s1_05',
    scene: 'c6_s1',
    speaker: 'gu',
    emotion: 'serious',
    text: '【顾清歌】来星潮。最后一版，我需要你。……不是以顾问的身份。',
    next: 'c6_s1_06',
  },
  {
    id: 'c6_s1_06',
    scene: 'c6_s1',
    speaker: 'shen',
    emotion: 'soft',
    text: '【沈月白】琴房的灯我留着。如果你不忙的话……可不可以来听我弹完它？',
    next: 'c6_s1_07',
  },
  {
    id: 'c6_s1_07',
    scene: 'c6_s1',
    speaker: 'tang',
    emotion: 'playful',
    text: '【糖可可】今晚八点——啊不对，已经九点半了。算了，你来不来？只给你一个人留了位置。',
    next: 'c6_s1_08',
  },
  {
    id: 'c6_s1_08',
    scene: 'c6_s1',
    speaker: 'narrator',
    text: '五条消息，五个方向。城市在你身后亮成一片海，每一条路尽头，都有一盏灯在等。可你只有一个人，只有一个今晚。',
    next: 'c6_s1_choice_01',
  },
  {
    id: 'c6_s1_choice_01',
    scene: 'c6_s1',
    timeLimit: 45,
    timeoutChoice: 'c6_01_f',
    choices: [
      {
        id: 'c6_01_a',
        text: '去白塔天台。有些雨，不该再让她一个人等。',
        next: 'c6_lin_s1_01',
        effects: { route: 'lin', flags: ['route_lin'] },
        condition: {
          all: [
            { stat: ['lin', 'favor'], op: 'gte', value: 10 },
            { stat: ['lin', 'trust'], op: 'gte', value: 7 },
            { flag: 'lin_route_key' },
          ],
        },
        hint: '林知夏 · 需要好感 ≥ 10、信任 ≥ 7，并曾真正尊重过她的脆弱',
      },
      {
        id: 'c6_01_b',
        text: '去旧城暗房。红灯之下，有些话只适合在显影液里说。',
        next: 'c6_su_s1_01',
        effects: { route: 'su', flags: ['route_su'] },
        condition: {
          all: [
            { stat: ['su', 'favor'], op: 'gte', value: 10 },
            { stat: ['su', 'trust'], op: 'gte', value: 7 },
            { flag: 'su_route_key' },
          ],
        },
        hint: '苏晚晴 · 需要好感 ≥ 10、信任 ≥ 7，并认真对待过她的远方',
      },
      {
        id: 'c6_01_c',
        text: '去星潮互动。她说了“不是以顾问的身份”——那就把话说明白。',
        next: 'c6_gu_s1_01',
        effects: { route: 'gu', flags: ['route_gu'] },
        condition: {
          all: [
            { stat: ['gu', 'favor'], op: 'gte', value: 10 },
            { stat: ['gu', 'trust'], op: 'gte', value: 8 },
            { flag: 'gu_route_key' },
          ],
        },
        hint: '顾清歌 · 需要好感 ≥ 10、信任 ≥ 8，并曾与她平等地面对过难题',
      },
      {
        id: 'c6_01_d',
        text: '去青少年宫。三楼那盏灯亮着，琴声还没有结束。',
        next: 'c6_shen_s1_01',
        effects: { route: 'shen', flags: ['route_shen'] },
        condition: {
          all: [
            { stat: ['shen', 'favor'], op: 'gte', value: 10 },
            { stat: ['shen', 'trust'], op: 'gte', value: 8 },
            { flag: 'shen_route_key' },
          ],
        },
        hint: '沈月白 · 需要好感 ≥ 10、信任 ≥ 8，并给过她不被催促的陪伴',
      },
      {
        id: 'c6_01_e',
        text: '去她的公寓。今晚不冲榜，只做唐可心一个人的观众。',
        next: 'c6_tang_s1_01',
        effects: { route: 'tang', flags: ['route_tang'] },
        condition: {
          all: [
            { stat: ['tang', 'favor'], op: 'gte', value: 10 },
            { stat: ['tang', 'trust'], op: 'gte', value: 7 },
            { flag: 'tang_route_key' },
          ],
        },
        hint: '唐可心 · 需要好感 ≥ 10、信任 ≥ 7，并在她掉线时去找过她',
      },
      {
        id: 'c6_01_f',
        text: '哪也不去，留在白塔。把展览做完，是所有事情里最确定的一件。',
        next: 'c6_solo_s1_01',
        effects: { route: 'solo', flags: ['route_solo'] },
      },
    ],
  },
];
