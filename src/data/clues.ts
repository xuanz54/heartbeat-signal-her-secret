import type { ClueDef } from '../engine/types';

export const CLUES: ClueDef[] = [
  {
    id: 'cassette',
    title: '旧磁带：「给回声」',
    summary: '货梯检修口里掉出的磁带，标签上写着《心跳信号》和一个陌生女声的留言。',
    detail:
      '磁带外壳已经泛黄，标签上是清秀的钢笔字：「心跳信号 · 给回声」。录音里的女声说：“如果你听见这段声音，说明有些话终于赶上了时间。请替我把《心跳信号》弹完。”',
    source: '第一章 · 货梯检修口',
    chapter: 1,
    icon: 'tape',
  },
  {
    id: 'zhou_note',
    title: '周启明的便签',
    summary: '贴在磁带盒背面的一行字：「月白，等你准备好了，再弹给世界听。」',
    detail:
      '磁带盒的夹层里藏着一张对折的便签，字迹苍劲。周启明似乎早就知道这盘磁带会被谁找到，也知道它最终应该交到谁手里。',
    source: '第一章 · 隐藏线索',
    chapter: 1,
    icon: 'letter',
  },
  {
    id: 'postcard',
    title: '没有地址的明信片',
    summary: '苏晚晴包里有一沓写满字、却从没寄出的明信片，收件人一栏永远空着。',
    detail:
      '每一张明信片都来自不同的地方，背面写满细碎的见闻和想念，却没有一张写下地址。她说：“寄给谁呢？我连自己下一站住哪都不知道。”',
    source: '第二章 · 雾屿岛邮局',
    chapter: 2,
    icon: 'photo',
  },
  {
    id: 'residency',
    title: '北境之光 · 录取邮件',
    summary: '全球仅十二席的青年摄影驻留，为期一年，三个月后出发。苏晚晴把它设成了免打扰。',
    detail:
      '邮件标题是英文的「Congratulations」。苏晚晴投了三年，终于入选，却连室友唐可心都没有告诉。她不是不心动，只是还没想好怎么面对“离开”这两个字。',
    source: '第二章 · 隐藏线索',
    chapter: 2,
    icon: 'letter',
  },
  {
    id: 'clause',
    title: '演示方案 · 附加条款',
    summary: '远岚资本的合作框架里藏着一条：重新开放后，白塔主剧场可被改建为商业院线。',
    detail:
      '顾清歌交给林知夏审阅的《心跳信号数字展陈方案》第 9 页，用极小的字号写着场地用途变更条款。这不仅是商业分歧，也关乎白塔还能不能是“白塔”。',
    source: '第三章 · 星潮会议室',
    chapter: 3,
    icon: 'contract',
  },
  {
    id: 'guarantee',
    title: '个人连带担保函',
    summary: '星潮的贷款由顾清歌个人承担连带责任。公司一旦清算，她将一无所有。',
    detail:
      '顾清歌从不在人前示弱，却在凌晨的服务器机房里，对着银行催款短信沉默了很久。她把所有退路都押在了白塔这个项目上。',
    source: '第三章 · 隐藏线索',
    chapter: 3,
    icon: 'contract',
  },
  {
    id: 'score',
    title: '《心跳信号》残谱',
    summary: '沈静怡留下的手稿，三个乐章已经完成，终章只写到第十六小节。',
    detail:
      '谱纸边缘有一个小太阳涂鸦，旁边写着：“给月白——不用弹得完美，弹完就好。”这是沈静怡留给女儿的话，也是整场重新开放演出的灵魂。',
    source: '第四章 · 旧琴行',
    chapter: 4,
    icon: 'score',
  },
  {
    id: 'melody',
    title: '磁带 B 面的摇篮曲',
    summary: '磁带翻到 B 面，是一段沈静怡哼唱的摇篮曲，和一声很轻的“月白，晚安”。',
    detail:
      '那是只属于母女二人的旋律。沈月白听见第一个音就认了出来。她终于知道，母亲写下《心跳信号》时，想的不是舞台，而是她。',
    source: '第四章 · 隐藏线索',
    chapter: 4,
    icon: 'tape',
  },
  {
    id: 'contract',
    title: '鲸跃合约 · 第十二页',
    summary: '「糖可可」的账号归属公司，违约金三百万，原创程序的知识产权也归公司所有。',
    detail:
      '唐可心用「小满」为白塔写的「心跳弹幕」系统，按合约第十二页的表述，版权归鲸跃传媒所有。吴经理正打算把它和整个直播间打包卖给远岚资本。',
    source: '第五章 · 公寓',
    chapter: 5,
    icon: 'contract',
  },
  {
    id: 'guild',
    title: '五年前的公会频道',
    summary: '「糖可可」就是当年那个总在凌晨等他上线的「小满」。',
    detail:
      '五年前，玩家用「回声」这个 ID 打游戏时，固定队友叫「小满」。她总说：“等以后有钱了，我们做一款自己的游戏。”后来玩家换了城市、丢了旧账号，这段约定却一直留在她的置顶收藏里。',
    source: '第五章 · 隐藏线索',
    chapter: 5,
    icon: 'ticket',
  },
  {
    id: 'offer',
    title: '新加坡 · 调任书',
    summary: '林知夏早已拿到海外总部的调任邀请，只等白塔重新开放后交接。',
    detail:
      '调任书生效日期是重新开放演出后的第二天。她一直没交辞呈，也没告诉任何人。她怕自己一说出口，就再也走不了；更怕留下来，是因为不敢为自己活一次。',
    source: '第七章 · 她的秘密',
    chapter: 7,
    icon: 'letter',
  },
  {
    id: 'buyout',
    title: '远岚资本 · 收购意向书',
    summary: '星潮只剩余四十天现金流。收购的前提，是白塔项目完成商业院线改造。',
    detail:
      '意向书末尾，顾清歌的签名只差最后一笔。她曾以为只要自己签下名字，就能保住公司和白塔；但远岚真正想要的，从来不是一家创业公司，而是白塔脚下的那块地。',
    source: '第七章 · 她的秘密',
    chapter: 7,
    icon: 'contract',
  },
];

export const CLUE_MAP: Record<string, ClueDef> = Object.fromEntries(CLUES.map((c) => [c.id, c]));

export const CHARACTER_CLUE_IDS = ['cassette', 'postcard', 'clause', 'score', 'contract'] as const;
