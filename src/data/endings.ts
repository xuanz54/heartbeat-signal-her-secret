import type { EndingDef } from '../engine/types';

export const ENDINGS: EndingDef[] = [
  // ───────────── 林知夏 ─────────────
  {
    id: 'lin_true',
    route: 'lin',
    charId: 'lin',
    category: 'true',
    priority: 40,
    title: '灯火可亲',
    en: 'A LIGHT TO COME HOME TO',
    kicker: '林知夏 · 真结局',
    quote: '“我以前以为，爱是替对方把雨挡好。现在才知道，是两个人一起站在雨里，也不觉得冷。”',
    description:
      '签约仪式上，林知夏没有签下补充协议，也没有独自辞职。她把所有账目、担保函与自己的去留，一并放到了桌面上。白塔以公益信托的方式保住了主剧场，债务被重新分期；她接受了海外总部的短期交流邀请——十三个月，不是永别。',
    epilogue: [
      '半年后，白塔艺术中心的屋顶花园重新开放。林知夏在临江和新加坡之间往返，每周五夜里落地，周一清晨离开。她不再把每一件事都揽在自己身上，学会在航班起飞前发来一句：“今天有点累，想听你说说话。”',
      '顾言为她做了一只木质信箱，挂在两人公寓的门后。里面常常躺着一张从樟宜机场寄出的明信片，收件人写着“顾言”，地址后面认真地补了一句：“这里离你，是五个小时的航程，不是一辈子。”',
      '白塔重新开放一周年那天，林知夏站在侧台，没有躲进阴影里。她朝台下的顾言伸出手，眼睛亮得像整座城市的夜灯。',
    ],
    world: 'dawn',
    bgm: 'ending',
    accent: '#F2B66F',
    condition: {
      all: [
        { stat: ['lin', 'favor'], op: 'gte', value: 30 },
        { stat: ['lin', 'trust'], op: 'gte', value: 20 },
        { stat: ['lin', 'intimacy'], op: 'gte', value: 10 },
        { flag: 'lin_true_ready' },
      ],
    },
  },
  {
    id: 'lin_good',
    route: 'lin',
    charId: 'lin',
    category: 'good',
    priority: 30,
    title: '并肩的灯火',
    en: 'STANDING IN THE SAME LIGHT',
    kicker: '林知夏 · 温柔结局',
    quote: '“谢谢你没有替我决定。但这一次，我想听听你的意见。”',
    description:
      '林知夏最终选择留在临江，和白塔一起面对债务重组。她没有去新加坡，也没有再一个人扛下所有事。她开始学着把“我需要帮忙”说出口，而顾言学会了在她想独自待一会儿时，只是把咖啡放在门口。',
    epilogue: [
      '白塔活了下来，只是重新开放推迟了两个月。林知夏依旧很忙，却会在周五晚上空出两小时，和顾言去雾岸咖啡坐一坐。',
      '她还没有想清楚未来具体要去哪里，但第一次，她在填表格时把“紧急联系人”那一栏写上了顾言的名字。',
      '有些关系不必一夜之间抵达终点。灯亮着，人还在，就已经很好。',
    ],
    world: 'rooftop',
    bgm: 'ending',
    accent: '#F2B66F',
    condition: {
      all: [
        { stat: ['lin', 'favor'], op: 'gte', value: 20 },
        { stat: ['lin', 'trust'], op: 'gte', value: 13 },
      ],
    },
  },
  {
    id: 'lin_bad',
    route: 'lin',
    charId: 'lin',
    category: 'bittersweet',
    priority: 10,
    title: '未寄出的辞呈',
    en: 'THE RESIGNATION NEVER SENT',
    kicker: '林知夏 · 遗憾结局',
    quote: '“我没事。你回去吧，明天还要忙。”',
    description:
      '签约仪式前夜，林知夏还是独自做了决定。她签下补充协议，换来了白塔三年的缓冲期，也换来了飞往新加坡的机票。她把辞呈留在抽屉里，没有告别，只给顾言发了一句“谢谢这段时间的照顾”。',
    epilogue: [
      '白塔重新开放了，主剧场的舞台却被压缩了一半。林知夏的办公室换了新主人，窗台上那盆她养了三年的绿萝不知被搬去了哪里。',
      '三个月后，顾言收到一封没有寄件人地址的邮件。附件是白塔重新开放当晚的观众席照片，拍摄角度来自侧台——全场只有那一个位置，能看见台下的顾言。',
      '邮件正文只有四个字：“灯还亮着。”',
    ],
    world: 'cityRain',
    bgm: 'ending',
    accent: '#F2B66F',
    condition: { all: [] },
  },

  // ───────────── 苏晚晴 ─────────────
  {
    id: 'su_true',
    route: 'su',
    charId: 'su',
    category: 'true',
    priority: 40,
    title: '归航的取景框',
    en: 'THE VIEWFINDER THAT CAME HOME',
    kicker: '苏晚晴 · 真结局',
    quote: '“以前我以为，照片是为了记住去过哪里。现在我想拍的是——不管走多远，都有人等我回来。”',
    description:
      '苏晚晴没有放弃「北境之光」。她带着顾言替她拍的那张照片去了北欧，也带着一只写好了回程日期的信封。白塔开幕展上，那只空白相框里放的是雾屿岛日出：画面里没有太阳，只有两个并肩坐在礁石上的背影。',
    epilogue: [
      '十一个月的驻留期里，她每周寄回一张明信片。和从前不同，每一张都写着清清楚楚的收件人、地址，以及一句“等我”。',
      '顾言把那些明信片按时间贴在书桌前的墙上，从极夜的蓝，贴到初春的绿。最后一张背面写着：“航班号记得存好。这次换我来找你。”',
      '机场到达口，苏晚晴推着行李车跑出来，第一件事不是拥抱，而是举起相机。取景框里，顾言正朝她走来。快门声响起，她终于也站进了自己的照片里。',
    ],
    world: 'island',
    bgm: 'ending',
    accent: '#73D5D1',
    condition: {
      all: [
        { stat: ['su', 'favor'], op: 'gte', value: 30 },
        { stat: ['su', 'trust'], op: 'gte', value: 19 },
        { stat: ['su', 'intimacy'], op: 'gte', value: 10 },
        { flag: 'su_true_ready' },
      ],
    },
  },
  {
    id: 'su_good',
    route: 'su',
    charId: 'su',
    category: 'good',
    priority: 30,
    title: '下一站晴天',
    en: 'NEXT STOP, CLEAR SKIES',
    kicker: '苏晚晴 · 温柔结局',
    quote: '“我不知道一年后会在哪里。但我想把下一站，先告诉你。”',
    description:
      '苏晚晴把驻留延期到了明年春天，决定先陪白塔走完重新开放。她和顾言约定：不拿“以后”当借口，也不拿“现在”绑住彼此。每个月的第一天，他们会一起去一个没去过的地方，拍一张合照。',
    epilogue: [
      '她的相机包侧袋里多了一本小册子，封面写着《临江周边拍摄计划》，里面用不同颜色的笔标着两个人一起走过的地点。',
      '「北境之光」的录取信还贴在冰箱上，旁边多了一张便签：“明年三月出发——双人签证办理中。”',
      '没有人知道一年后会怎样。但他们已经学会，不把远方当成逃跑，也不把当下当成将就。',
    ],
    world: 'dawn',
    bgm: 'ending',
    accent: '#73D5D1',
    condition: {
      all: [
        { stat: ['su', 'favor'], op: 'gte', value: 20 },
        { stat: ['su', 'trust'], op: 'gte', value: 12 },
      ],
    },
  },
  {
    id: 'su_bad',
    route: 'su',
    charId: 'su',
    category: 'bittersweet',
    priority: 10,
    title: '没有地址的明信片',
    en: 'A POSTCARD WITHOUT AN ADDRESS',
    kicker: '苏晚晴 · 遗憾结局',
    quote: '“替我高兴吧。我可是要去追极光的人啊。”',
    description:
      '苏晚晴还是走了。她没有告诉任何人航班号，只在白塔重新开放那天寄回一张雾屿岛的明信片。收件人一栏依旧空着，邮戳上的日期，是她离开临江的第二天。',
    epilogue: [
      '白塔展厅的正中央，那只空白相框最终放进了一张逆光的海。照片拍得很美，只是看久了会让人分不清，那究竟是日出，还是日落。',
      '一年后，苏晚晴的个展在奥斯陆开幕。展厅入口的第一张作品叫《回声》——画面里是一个年轻男人在咖啡馆低头看磁带的侧脸。',
      '作品说明只有一行字：“我拍过很多人，只有这一张，我始终没舍得删。”',
    ],
    world: 'island',
    bgm: 'ending',
    accent: '#73D5D1',
    condition: { all: [] },
  },

  // ───────────── 顾清歌 ─────────────
  {
    id: 'gu_true',
    route: 'gu',
    charId: 'gu',
    category: 'true',
    priority: 40,
    title: '并肩的星辰',
    en: 'STARS SIDE BY SIDE',
    kicker: '顾清歌 · 真结局',
    quote: '“我算过很多次回报率。只有你，是我明知道会输，也愿意再押一次的变量。”',
    description:
      '顾清歌在签约仪式上撕掉了收购意向书。她向所有员工公开了公司真实的现金流，把期权与债务一并摊在桌面上；顾言以联合创始人的身份，和她一起完成了白塔项目的公益转型。星潮没有一夜暴富，却凭「心跳信号」拿下了城市文化更新计划，活了下来。',
    epilogue: [
      '新的合伙协议真的只有一页：顾清歌负责她最擅长的战略与谈判，顾言负责产品与叙事；重大决策，一人一票，不许独自硬扛。',
      '她依然嘴硬，会在凌晨三点发来“睡了没，帮我看看这个方案”，也会在顾言加班时把冰美式换成热牛奶，然后面无表情地说：“顺手买的。”',
      '白塔重新开放那晚，顾清歌站在天台上，第一次没有计算下一季度的营收。她只是靠着顾言的肩，看了一会儿星星。',
    ],
    world: 'rooftop',
    bgm: 'ending',
    accent: '#F07187',
    condition: {
      all: [
        { stat: ['gu', 'favor'], op: 'gte', value: 30 },
        { stat: ['gu', 'trust'], op: 'gte', value: 20 },
        { stat: ['gu', 'intimacy'], op: 'gte', value: 10 },
        { flag: 'gu_true_ready' },
      ],
    },
  },
  {
    id: 'gu_good',
    route: 'gu',
    charId: 'gu',
    category: 'good',
    priority: 30,
    title: '同一片战场',
    en: 'ON THE SAME BATTLEFIELD',
    kicker: '顾清歌 · 温柔结局',
    quote: '“谈恋爱可以。但先说好，开会的时候不许对我心软。”',
    description:
      '顾清歌拒绝了远岚的收购，转而接受了白塔的债务重组方案。星潮裁掉了两条烧钱的产品线，搬进白塔旁边一栋更小的办公楼。她和顾言成了并肩作战的伙伴，也开始学着在会议之外，好好吃一顿饭。',
    epilogue: [
      '公司茶水间多了一台顾清歌嘴上说“浪费钱”的手冲咖啡机。她的办公桌抽屉里，第一次出现了除胃药和能量棒以外的东西——顾言塞进去的润喉糖。',
      '他们偶尔还是会吵得不可开交，但吵完以后，总有人会先把外卖点好，然后问一句：“辣度要微辣还是中辣？”',
      '星潮还没有成为独角兽。不过没关系，来日方长。',
    ],
    world: 'techLab',
    bgm: 'ending',
    accent: '#F07187',
    condition: {
      all: [
        { stat: ['gu', 'favor'], op: 'gte', value: 20 },
        { stat: ['gu', 'trust'], op: 'gte', value: 13 },
      ],
    },
  },
  {
    id: 'gu_bad',
    route: 'gu',
    charId: 'gu',
    category: 'bittersweet',
    priority: 10,
    title: '最体面的输家',
    en: 'THE MOST GRACIOUS LOSER',
    kicker: '顾清歌 · 遗憾结局',
    quote: '“这是我自己的选择。你没有义务陪我一起输。”',
    description:
      '顾清歌签下了收购协议。星潮的三十七名员工拿到了补偿，白塔主剧场则在半年后被围上了施工挡板。她用最体面的方式输掉了这场仗，也把顾言推到了安全的地方。',
    epilogue: [
      '收购完成那天，顾清歌照常开完了最后一个会，照常把办公室收拾得一尘不染。只有顾言知道，她抽屉里那盒润喉糖没有带走。',
      '一年后，星潮的新产品发布会上，已经出任远岚高管的顾清歌站在台上，PPT 最后一页写着：“献给我们没能守住的东西。”',
      '台下有人轻轻鼓了一下掌。她看过去，灯光太亮，什么也看不清。',
    ],
    world: 'techLab',
    bgm: 'ending',
    accent: '#F07187',
    condition: { all: [] },
  },

  // ───────────── 沈月白 ─────────────
  {
    id: 'shen_true',
    route: 'shen',
    charId: 'shen',
    category: 'true',
    priority: 40,
    title: '月白风清',
    en: 'CLEAR MOONLIGHT, GENTLE WIND',
    kicker: '沈月白 · 真结局',
    quote: '“妈妈把最后一小节留给了我。现在我想把它接着写下去——和你一起。”',
    description:
      '沈月白在白塔重新开放之夜弹完了《心跳信号》。最后一个音落下，她没有哭，也没有逃。后来，她以本名发表了续写的第十七小节——只有八个音符，题献写着“给妈妈，也给那个一直坐在台下的人”。',
    epilogue: [
      '她开始在青少年宫之外带一个小小的作曲班，学生不多，却每个都被她记得怕弹错哪一个音。她仍然安静，仍然喜欢雨天，只是不再需要把琴房的门反锁。',
      '顾言的工作台上多了一台旧录音机，里面循环播放着一盘重新翻录的磁带。B 面最后，多了一段新的录音：沈月白弹的《心跳信号》，完整版。',
      '曲终之后，有很轻的一声笑。她说：“顾言，这次我没有停。”',
    ],
    world: 'dawn',
    bgm: 'ending',
    accent: '#B9ADFF',
    condition: {
      all: [
        { stat: ['shen', 'favor'], op: 'gte', value: 30 },
        { stat: ['shen', 'trust'], op: 'gte', value: 20 },
        { stat: ['shen', 'intimacy'], op: 'gte', value: 10 },
        { flag: 'shen_true_ready' },
      ],
    },
  },
  {
    id: 'shen_good',
    route: 'shen',
    charId: 'shen',
    category: 'good',
    priority: 30,
    title: '迟到的安可',
    en: 'A LATE-BUT-NEVER-TOO-LATE ENCORE',
    kicker: '沈月白 · 温柔结局',
    quote: '“今天只弹给一个人听，可以吗？”',
    description:
      '重新开放之夜，沈月白没有坐进主舞台的追光里。她在侧台的小钢琴上弹完了母亲的前三个乐章，把最后一个音留给了自己。演出结束后，她在空琴房里为顾言一个人补上了一场安可。',
    epilogue: [
      '她还没有准备好面对成千上万的观众，但她已经可以在顾言面前完整地弹完一首曲子，不再因为弹错一个音而道歉。',
      '沈月白把母亲的手稿重新装订好，在最后一页的空白处写下日期，旁边画了一个小太阳——和母亲当年画的一模一样。',
      '有些伤口不会一夜愈合。但琴声重新响起来的时候，光就进来了。',
    ],
    world: 'musicRoom',
    bgm: 'ending',
    accent: '#B9ADFF',
    condition: {
      all: [
        { stat: ['shen', 'favor'], op: 'gte', value: 20 },
        { stat: ['shen', 'trust'], op: 'gte', value: 13 },
      ],
    },
  },
  {
    id: 'shen_bad',
    route: 'shen',
    charId: 'shen',
    category: 'bittersweet',
    priority: 10,
    title: '无人知晓的琴声',
    en: 'A MELODY NO ONE HEARD',
    kicker: '沈月白 · 遗憾结局',
    quote: '“对不起……我还是没有办法弹完它。”',
    description:
      '彩排那天，沈月白在追光下停住了。她没能弹到第十六小节，也没有再回到舞台。白塔的重新开放演出照常举行，那首《心跳信号》被换成了一段预录的钢琴曲。',
    epilogue: [
      '沈月白辞去了青少年宫的教职，搬去了一个靠海的小城。她偶尔还会在黄昏弹琴，只是再也没有写过新的曲子。',
      '顾言整理旧琴房时，在琴凳夹层里发现了那张手稿。最后一页的空白处，多了一行很轻的铅笔字：“如果那天我没有停下来，现在会怎样？”',
      '没有人能回答。琴房窗外，桂花落了一地。',
    ],
    world: 'musicRoom',
    bgm: 'ending',
    accent: '#B9ADFF',
    condition: { all: [] },
  },

  // ───────────── 唐可心 ─────────────
  {
    id: 'tang_true',
    route: 'tang',
    charId: 'tang',
    category: 'true',
    priority: 40,
    title: '置顶的偏爱',
    en: 'PINNED WITH ALL MY HEART',
    kicker: '唐可心 · 真结局',
    quote: '“我以前怕关掉直播就没人记得我。现在不怕了——因为你会提醒我吃饭，还会嫌我菜。”',
    description:
      '唐可心在鲸跃传媒的谈判桌上公开了合约第十二页和全部原创代码证据。苏晚晴拍下的签约现场视频冲上热搜，星潮法务介入，合约被裁定解除；「糖可可」这个 ID 虽然没能带走，但唐可心带走了自己的名字和「心跳弹幕」。她以本名加入白塔，成了一名互动叙事设计师。',
    epilogue: [
      '新工作室开张那天，唐可心把直播设备搬进了储物间，只在周五晚上偶尔开播。在线人数从几百万变成几千，她却第一次觉得轻松。弹幕里有人问：“可可，那个总陪你打游戏的人是谁？”她笑着把镜头转向旁边：“我男朋友，技术很菜，但人还行。”',
      '她的新游戏《小满》上线那天，顾言用「回声」的 ID 第一个通关。制作人名单里写着一行小字：“给五年前那个总在凌晨等我上线的笨蛋。”',
      '唐可心不再需要几百万人同时在线来证明自己值得被喜欢。她只需要一个人，永远把她置顶。',
    ],
    world: 'dawn',
    bgm: 'ending',
    accent: '#FF95B9',
    condition: {
      all: [
        { stat: ['tang', 'favor'], op: 'gte', value: 30 },
        { stat: ['tang', 'trust'], op: 'gte', value: 19 },
        { stat: ['tang', 'intimacy'], op: 'gte', value: 10 },
        { flag: 'tang_true_ready' },
      ],
    },
  },
  {
    id: 'tang_good',
    route: 'tang',
    charId: 'tang',
    category: 'good',
    priority: 30,
    title: '不落幕的直播间',
    en: 'THE STREAM THAT NEVER GOES DARK',
    kicker: '唐可心 · 温柔结局',
    quote: '“今天不播游戏。今天播——唐可心的普通周三。”',
    description:
      '合约纠纷还在走法律程序，唐可心却不再躲了。她停播两周，第一次以真名出现在白塔的志愿者名单上；复播那天，她没有开美颜，也没有冲榜，只是坐在镜头前，认认真真地读完了每一句“欢迎回来”。',
    epilogue: [
      '直播间的人数比以前少了一些，留下来的却都是会提醒她按时吃饭的人。她还是会讲笑话，只是不再用玩笑把真正想说的话藏起来。',
      '顾言成了她直播间的固定房管， ID 叫「回声」。有粉丝问这两个字是什么意思，唐可心想了想，说：“就是不管我说什么，他都会回我。”',
      '官司还没结束，未来也还看不清。但每天下播之后，都有人陪她去楼下便利店，买两盒草莓牛奶。',
    ],
    world: 'neonRoom',
    bgm: 'ending',
    accent: '#FF95B9',
    condition: {
      all: [
        { stat: ['tang', 'favor'], op: 'gte', value: 20 },
        { stat: ['tang', 'trust'], op: 'gte', value: 12 },
      ],
    },
  },
  {
    id: 'tang_bad',
    route: 'tang',
    charId: 'tang',
    category: 'bittersweet',
    priority: 10,
    title: '屏幕熄灭之后',
    en: 'AFTER THE SCREEN WENT DARK',
    kicker: '唐可心 · 遗憾结局',
    quote: '“别担心啦，我可是糖可可啊。明天开播，记得来看。”',
    description:
      '唐可心最终签下了鲸跃传媒的新合约，以保留「糖可可」的账号。她照常开播、照常讲笑话，仿佛什么都没有发生。只是那个叫「小满」的 ID，再也没有在凌晨亮起过。',
    epilogue: [
      '白塔重新开放之夜，直播间的在线人数突破了三百万。唐可心在镜头前笑着比心，镜头外，她把顾言的消息设成了免打扰。',
      '很久以后，顾言在旧的游戏服务器里收到一封系统邮件：“您的好友「小满」已注销账号。”',
      '同一时间，热搜上挂着一条新动态：“糖可可宣布休息一段时间。”配图是一盒草莓牛奶，和一张看不清目的地的车票。',
    ],
    world: 'neonRoom',
    bgm: 'ending',
    accent: '#FF95B9',
    condition: { all: [] },
  },

  // ───────────── 独行线 ─────────────
  {
    id: 'solo_ensemble',
    route: 'solo',
    charId: null,
    category: 'ensemble',
    priority: 30,
    title: '回声不息',
    en: 'THE ECHO NEVER ENDS',
    kicker: '群像 · 隐藏结局',
    quote: '“有些故事不关于谁牵了谁的手，而关于一群原本各自淋雨的人，决定一起搭一个屋檐。”',
    description:
      '顾言没有赴任何一个人的单独邀约，却在重新开放前夜，把五个人都请回了白塔的排练厅。所有秘密被摊在灯下：林知夏的调任书、苏晚晴的录取信、顾清歌的收购意向、沈月白的手稿、唐可心的合约。没有谁替谁牺牲，他们一条一条地拆解，一关一关地闯。',
    epilogue: [
      '白塔以“城市记忆信托”的方式保住了主剧场。星潮拿下长期数字运营合约，苏晚晴的「北境之光」由白塔与星潮联合赞助，条件是每年寄回一组作品；沈月白的《心跳信号》完整版首演；唐可心成立了独立工作室，第一件作品叫《小满》。',
      '重新开放之夜，五个人站在舞台上，谁也没有站在谁的身后。顾言站在侧台，看着灯一盏盏亮起来，忽然觉得，回到临江是他做过最正确的决定。',
      '后来有人问起他们的关系。林知夏笑了笑，苏晚晴举起相机，顾清歌低头看表，沈月白轻轻按住琴键，唐可心抢着回答：“很难解释。反正，谁也没掉线。”',
    ],
    world: 'gala',
    bgm: 'ending',
    accent: '#F3D6A2',
    condition: {
      all: [
        { everyHeroAtLeast: { favor: 10, trust: 8 } },
        { clueCountAtLeast: 4 },
        { flag: 'solo_ensemble_invite' },
        { flag: 'solo_ensemble_ready' },
        { flag: 'solo_finale_together' },
      ],
    },
  },
  {
    id: 'solo_last',
    route: 'solo',
    charId: null,
    category: 'solo',
    priority: 10,
    title: '白塔的最后一场放映',
    en: 'THE LAST SCREENING AT WHITE TOWER',
    kicker: '独行 · 遗憾结局',
    quote: '“我把每一盏灯都点亮了。只是没有一盏，是为我留的。”',
    description:
      '顾言独自完成了白塔的重新开放展。演出很成功，媒体评价很高，远岚资本的收购照常推进。五个人都来了，又都在散场后各自离开。他站在中庭，看着雨落下来，忽然意识到，自己这几个月一直在替别人搭舞台，却从没问过自己想和谁站在一起。',
    epilogue: [
      '三个月后，白塔主剧场开始改造施工。顾言收到尾款，搬离了临江。',
      '他的行李箱里只有一台旧录音机和那盘《心跳信号》。磁带已经听了很多遍，每次放到第十六小节，都会传来沙沙的空白。',
      '火车开动时，手机亮了一下。五条消息同时弹出来，又同时停在了输入框里。',
    ],
    world: 'gallery',
    bgm: 'ending',
    accent: '#D9C7A3',
    condition: { all: [] },
  },
];

export const ENDING_MAP: Record<string, EndingDef> = Object.fromEntries(ENDINGS.map((e) => [e.id, e]));
export const ENDINGS_BY_ROUTE: Record<string, EndingDef[]> = ENDINGS.reduce(
  (acc, ending) => {
    (acc[ending.route] ??= []).push(ending);
    return acc;
  },
  {} as Record<string, EndingDef[]>,
);

for (const list of Object.values(ENDINGS_BY_ROUTE)) {
  list.sort((a, b) => b.priority - a.priority);
}

export const ENDING_CATEGORY_LABEL: Record<EndingDef['category'], string> = {
  true: '真结局',
  good: '温柔结局',
  bittersweet: '遗憾结局',
  ensemble: '隐藏结局',
  solo: '独行结局',
};
