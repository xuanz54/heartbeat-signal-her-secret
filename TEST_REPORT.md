# 测试报告 · 《心动信号：她的秘密》

> 验证日期：2026-12-31
> 环境：Windows 11 · Node.js v20.19.0 · npm 10.8.2 · Chromium（Playwright）· 开发服务器 `http://127.0.0.1:5173` · 预览服务器 `http://127.0.0.1:4173`

## 1. 结论总览

| # | 验证项 | 命令 | 结果 |
| --- | --- | --- | --- |
| 1 | 剧情图校验与可达性模拟 | `npm run validate` | ✅ 通过（0 错误；17/17 结局可达；60 局随机模拟 0 卡住） |
| 2 | 单元测试（Vitest） | `npm test` | ✅ **38 / 38 通过** |
| 3 | TypeScript 类型检查 | `npx tsc -b` | ✅ 通过（0 错误） |
| 4 | 端到端测试（Playwright） | `npm run test:e2e` | ✅ **11 / 11 通过**（Chromium，2.6 分钟） |
| 5 | 视觉 QA 截图与布局断言 | `npx tsx scripts/visual-check.ts` | ✅ **25 / 25 场景通过** |
| 6 | 生产构建 | `npm run build` | ✅ 通过（`dist/` 26 个文件，约 16.1 MB，并同步发布到仓库根目录） |
| 7 | 生产构建冒烟测试 | `npx tsx scripts/smoke-preview.ts` | ✅ 通过（`dist/` 预览与仓库根目录静态托管两种方式，无 4xx/5xx、无控制台错误） |

所有 E2E 用例都挂载了自动 fixture：监听 `pageerror` 与 `console.error`，任何未捕获异常或控制台错误都会直接判定用例失败。本轮全部用例均未产生错误。

---

## 2. 剧情图校验（`npm run validate`）

脚本：`scripts/validate-story.ts`

```
节点总数：1030
选择节点：139，选项总数：422
场景总数：66，章节：8
角色：5，结局：17，线索：12
剧本文本量：约 4.2 万字
条件选项：9，隐藏选项：2，倒计时节点：1
随机模拟：60 局成功，0 局卡住
已达成结局：17/17
```

校验内容：

- 所有 `next` / 选项 `next` 目标存在；无孤立节点、无死路；非选择节点必有后继或结局。
- 每个场景在 `scenes.ts` 中有定义，每章场景数量与章节表一致。
- 结局 ID、线索 ID、旗帜命名规范、角色档案字段完整。
- 使用随机策略模拟 60 局完整通关，验证不会卡死；再针对 17 个结局分别规划策略，全部实际抵达并打印了达成时的数值快照。

---

## 3. 单元测试（`npm test`，38 例）

文件：`tests/unit/engine.test.ts`（Vitest 2，纯内存存储 `MemoryStorage`，不依赖浏览器）

| 测试组 | 用例数 | 覆盖点 |
| --- | --- | --- |
| `evaluateCondition` | 5 | 空条件；五种数值比较；`all / any / not` 递归；旗标、线索、路线、`routeIn`、羁绊、线索数量、全员下限 |
| `applyEffects` | 8 | 空效果；数值增量仅报告真实变化；0–100 夹紧并按夹紧后数量报告；旗标去重；线索去重与未知线索丢弃；羁绊 −100..100 夹紧；路线切换仅在变化时报告 |
| `GameEngine choices` | 7 | 选择可用选项并跳转；拒绝未知 / 锁定选项；第六章 6 项中 5 项锁定、独行恒可选；隐藏选项未满足条件时 `visible=false` 且不可选、满足后出现；路线选项写入路线并提示；超时选择默认项并警告；线索与 `*_true_ready` 提示 |
| `GameEngine flow and saves` | 6 | 线性推进、标记已读、在选择 / 结局节点拒绝推进；章末总结只出现一次并等待确认；手动槽位往返与「继续游戏」优先自动档；新引擎恢复自动档并清洗回放字段；设置更新与重置全部数据；场景快照、线索与游玩时长统计 |
| `ending resolution` | 8 | 6 条路线共 17 个结局且都有兜底；五位女主各自解析真 / 温柔 / 遗憾结局；缺任一条件或 `*_true_ready` 时由真降为温柔；独行线两个结局及群像隐藏条件；强制结局 ID；解锁仅记录一次并保存回放快照；`isNew` 仅首次解锁为真；多周目只继承收藏进度 |
| `scene and ending replays` | 4 | 场景回放离开场景时自动结束、恢复原状态、不触碰自动档与 `meta`；拒绝回放未解锁或无快照的场景 / 结局；结局回放标记为回放并在退出时恢复；新引擎回放已解锁结局不会产生新解锁 |
| `bundled story data` | 2 | 五位女主档案完整（性格 / 价值观 / 秘密旗标等）；内容规模达标且所有链接有效 |
| **合计** | **38** | 全部通过（约 0.8 秒） |

---

## 4. 端到端测试（`npm run test:e2e`，11 例）

配置：`playwright.config.ts`（Chromium，`workers: 1`，`fullyParallel: false`，失败时保留 trace 与截图，HTML 报告输出到 `playwright-report/`）。测试通过 `page.addInitScript` 注入可控的 `localStorage` 存档，实现确定性、可重复的端到端场景。

### 4.1 结果明细

| # | 文件 | 用例 | 耗时 |
| --- | --- | --- | --- |
| 1 | `ending-collection.spec.ts` | 真结局路线：新结局解锁动画 → 结局收藏 → 未解锁提示 → 结局回放 → 结束回放回到收藏 → 返回结局 | 16.4s |
| 2 | `ending-collection.spec.ts` | 收藏馆：角色图鉴的秘密解锁 / 表情、剧情回顾与线索档案、场景回放并在离开场景时回到收藏馆 | 25.1s |
| 3 | `gameplay.spec.ts` | 新游戏 → 改名 → 标题卡 → 对话 / 选择 / 关系变化 → 历史 / 关系 → 存档 → 刷新继续 → 读档 | 18.1s |
| 4 | `gameplay.spec.ts` | 键盘操作：A 自动播放、S 快进 / 未读拦截、H 历史、Esc 暂停与关闭、数字键选择 | 9.3s |
| 5 | `gameplay.spec.ts` | 第六章路线锁定：6 选项两列、锁定提示、倒计时暂停与 45 秒超时进入独行线 | 50.2s |
| 6 | `gameplay.spec.ts` | 条件满足时解锁对应路线：选择林知夏线、关系面板标记当前路线、从游戏内打开图鉴再返回 | 7.2s |
| 7 | `gameplay.spec.ts` | 隐藏选项：集齐「附加条款」与「收购意向书」后才出现并可选择 | 3.9s |
| 8 | `mobile.spec.ts` | 移动端 390×844：收藏馆各页无横向溢出，结局详情可打开并回放 | 6.8s |
| 9 | `mobile.spec.ts` | 移动端 390×844：第六章六选项不溢出、锁定提示浮层不遮挡 HUD、可直接点选独行线 | 3.4s |
| 10 | `settings.spec.ts` | 设置即时生效并持久化：静音、文字速度、音量滑块、逐字 / 快进未读 / 减少动态 / 选项提示 → 刷新后保留 | 10.5s |
| 11 | `settings.spec.ts` | 重置全部数据：清空自动 / 手动存档、收藏与设置，回到最初的雨夜 | 4.0s |

**结果：11 passed (2.6m)。**（这是点击对话框修复后的最终完整运行；核心流程用例由修复前的 38.4s 缩短为 18.1s，因为点击对白现在会立即补全逐字文本。）

### 4.2 关键断言摘录

- **核心流程**：空档时「继续游戏」「读取存档」禁用；新游戏可改名为「沈听澜」；标题卡按 Enter 关闭；点击对白补全逐字，再按 Enter 推进；三选项全部可用；选择「先救人，再谈项目」后出现「林知夏 好感 +2 / 信任 +2」浮层；历史面板包含对白与「你的选择」；关系面板显示真实增量 `[2, 2, 0]` 与 6 条羁绊；手动存档写入「存档 1」且 `localStorage` 中 `playerName`、`nodeId`、数值正确；再推进一步后刷新页面，主菜单存档卡显示「沈听澜 / 第 1 章」，「继续游戏」回到 `c1_s1_06`；从游戏内读档回到 `c1_s1_05a` 并恢复数值。
- **键盘**：`A` 开启自动并自动推进一行；`S` 遇未读内容被拦截并提示「前方是未读内容，已停止快进」；在设置中打开「快进未读内容」后 `S` 快进到第一个选择并自动停止；数字键 `1` 选中第一个可用选项。
- **第六章**：6 个选项渲染在两列网格；五个个人线 `data-available="false"` 且 `aria-disabled="true"`，独行线可用；点击锁定项提示「条件尚未满足：林知夏」且节点不变；数字键 `2`（当前无第二个可用项）提示「这个序号对应的选项尚未解锁」；打开历史面板 1.3 秒内倒计时数字不变（暂停），关闭后继续减少；最终在 45 秒后自动进入 `c6_solo_s1_01`，写入 `route: 'solo'` 与选择记录 `c6_01_f`，并提示「时间到」。
- **结局与回放**：解锁 `lin_true`（灯火可亲）时显示「新结局解锁」、36 片彩带、进度 3/17；`meta.unlockedEndings` 追加 `lin_true`，`endingSnapshots.lin_true` 被保存；从结局收藏回放时无彩带、横幅显示「结局回放」、无「新结局解锁」、显示「结束回放」而非「返回主菜单」；结束回放后自动存档字符串**逐字节不变**（`localStorage.getItem` 前后相等）；再次返回结局画面时横幅为「结局达成」而非新解锁。
- **收藏馆**：唐可心在缺少「合同」线索、未通关且无结局时秘密锁定；顾清歌通过线索「收购意向书」解锁；表情单选可切换；线索档案 12 张卡中未收集的「合同」置灰；回放 `c1_s1` 时横幅显示「回放模式 · 暴雨来客」、HUD 存档按钮禁用，走完整个场景后自动结束并回到收藏馆，`autosave` 字符串不变、`meta` 除 `lastPlayedAt` 外完全相等、自动档仍停在 `c8_lin_s3_choice_04` 的 `playing` 状态。
- **设置**：全部开关与滑块修改后即时写入 `localStorage`；`reduce-motion` 立即作用于根节点并在刷新后保留；关闭逐字显示后新游戏对白首帧即为完整文本；重置后清空 `autosave` / `slot1` / `slot2`，`meta` 归零，`settings` 恢复默认，界面回到 0/17 的空档状态。
- **移动端 390×844**：`document.documentElement.scrollWidth ≤ innerWidth + 1`；6 个选项按钮左右边界均在视口内且宽度 > 120px；toast 浮层与 HUD 元素矩形无重叠。

---

## 5. 视觉 QA（`npx tsx scripts/visual-check.ts`）

脚本启动无头 Chromium，对每个场景注入合适的存档种子、执行交互后截图，并对移动端场景断言无横向溢出、toast 不遮挡 HUD。

| # | 场景 | # | 场景 | # | 场景 |
| --- | --- | --- | --- | --- | --- |
| 01 | 主菜单（空档） | 10 | 章节总结 | 19 | 移动端 · 游戏界面 |
| 02 | 主菜单（有进度） | 11 | 设置面板 | 20 | 移动端 · 第六章六选项 |
| 03 | 新游戏弹窗 | 12 | 读档面板 | 21 | 移动端 · 结局收藏 |
| 04 | 章节标题卡 | 13 | 收藏馆 · 角色图鉴 | 22 | 移动端 · 角色图鉴 |
| 05 | 游戏 · 旁白 | 14 | 收藏馆 · 剧情回顾 | 23 | 移动端 · 剧情回顾 |
| 06 | 游戏 · 角色对白 | 15 | 收藏馆 · 结局收藏 | 24 | 移动端 · 结局画面 |
| 07 | 游戏 · 普通选择 | 16 | 结局 · 新解锁 | 25 | 移动端 · 锁定提示 toast |
| 08 | 游戏 · 数值变化浮层 | 17 | 结局 · 回放模式 | | |
| 09 | 第六章 · 倒计时选择 | 18 | 移动端 · 主菜单 | | |

**结果：25/25 scenarios clean。** 本轮重点复查了移动端 390×844 下角色图鉴、剧情回顾、结局画面、锁定提示 toast 的布局。

---

## 6. 生产构建与冒烟

- `npm run build` = `tsc -b && vite build && node scripts/publish-root.mjs`：类型检查 0 错误，Vite 构建成功（约 2.6 秒）。
  - 开发入口为 `game.html`（根目录 `index.html` 让给构建产物）；Vite 以 `game.html` 为入口，输出 `dist/game.html`。
  - `scripts/publish-root.mjs` 把 `dist/game.html` 改名为 `dist/index.html`，并把 `dist/` 的顶层产物（`index.html`、`favicon.ico`、`assets/`）镜像到仓库根目录（每次先删除旧的带 hash 文件），同时写入空的 `.nojekyll`。脚本会校验 `index.html` 引用的每个 `./...` 本地文件都存在于仓库根目录。
- 产物：`dist/` 共 26 个文件，约 16.13 MB：
  - `index.html` + `favicon.ico`（站点与浏览器标签页图标，取自作者博客 `https://xuanz54.github.io/favicon.ico`，含 16/32/48 三种尺寸）
  - `assets/game-*.js` ≈ 776 KB（gzip ≈ 242 KB）
  - `assets/three-*.js` ≈ 549 KB（gzip ≈ 136 KB）
  - `assets/react-*.js` ≈ 12 KB（gzip ≈ 4 KB）
  - `assets/game-*.css` ≈ 95 KB（gzip ≈ 18 KB）
  - 其余约 15 MB 为本地打包的 Noto Sans SC / Noto Serif SC 中文字体（woff2 / woff，离线可用，无外部字体请求）。
  - 仓库根目录中的 `index.html`、`favicon.ico`、`assets/`（24 个文件）与 `dist/` 完全一致，`.nojekyll` 存在。
- 资源全部使用相对路径（`./assets/...`），可部署在域名根路径或任意子路径。
- `npx tsx scripts/smoke-preview.ts` 分别针对两种托管方式执行，均通过：
  1. `npm run preview`（`http://127.0.0.1:4173/`，`dist/`）；
  2. Python 静态服务器直接托管仓库根目录（`http://127.0.0.1:4180/`，模拟 GitHub Pages `main` / `(root)`）：`index.html` 及其引用的 5 个本地文件（`favicon.ico`、1 个 JS 入口、3 个预加载 chunk/CSS）全部返回 200。
  - 主菜单渲染；无 4xx/5xx 响应；无 `pageerror` / `console.error`。
  - 开始新游戏进入 `c1_s1_01`，开场白包含「临江的雨」。
  - **点击对白文本**后逐字效果立即补全（`data-done="true"`），第二次点击推进到 `c1_s1_02`。
  - 页面存在 Three.js 的 WebGL `<canvas>`。
  - 备注：首次运行冒烟测试时曾在「读取开场白」一步偶发失败（对白框已可见但逐字机尚未输出任何字符）；已把该断言从一次性读取改为轮询至文本出现「临江的雨」。
- 开发服务器验证：`GET /` 与 `GET /index.html` 经 Vite 中间件重写后均返回开发入口（引用 `/src/main.tsx`），`GET /game.html` 同样返回 200；完整 11 个 E2E 与 25 个视觉 QA 场景均在此状态下通过。

---

## 7. 本轮发现并修复的缺陷

| 缺陷 | 发现方式 | 根因 | 修复 |
| --- | --- | --- | --- |
| 回放结束 / 离开场景时自动存档的 `savedAt` 被重写 | 单元测试断言「回放不改自动档」失败 | `advance()` / `applyChoice()` 在 `proceedTo()` 内部完成回放恢复后，收尾的 `commit()` 仍按当前（已恢复的非回放）状态写自动档 | 两个方法入口先捕获 `wasReplay`，收尾统一 `commit({ autosave: !wasReplay })` |
| 移动端第六章 6 个选项底部被隐藏的对话框拦截点击 | E2E 移动端用例 | `.dialogue-shell.is-hidden` 只对自身设 `pointer-events: none`，内部 `.dialogue-box` 的 `pointer-events: auto` 仍然生效；且 `opacity: 0` 的元素依然可命中 | 隐藏态增加 `visibility: hidden`（延迟过渡）并显式关闭 `.dialogue-box` 的指针事件 |
| 点击对话框 / 对白文本本身没有任何反应，与提示「点击文字可立即显示全文」不符 | 编写生产构建冒烟测试时发现 | `.dialogue-box` 的 `onClick` 只做了 `stopPropagation()`，没有调用推进逻辑，只有点击背景舞台才生效 | 对话框点击改为停止冒泡后调用与舞台一致的 `handleStageClick()`：先补全逐字，再推进；按钮自身仍各自 `stopPropagation` |
| GitHub Pages 以 `main` 分支根目录直出时会打开白屏 / 无法加载模块 | 按用户提供的 Pages 配置（`Deploy from a branch` → `main` / `(root)`，与 `pelican-on-wheels` 相同）核对仓库根目录 | 根目录 `index.html` 原为 Vite 开发入口，只用 `<script src="/src/main.tsx">`，浏览器无法直接执行 TypeScript/JSX，也不存在 `/src/main.tsx` 静态文件 | 开发入口迁至 `game.html`（Vite `rollupOptions.input` + 开发服务器把 `/`、`/index.html` 重写到它）；`npm run build` 末尾运行 `scripts/publish-root.mjs`，把构建产物（根 `index.html`、`assets/`、`favicon.ico`、`.nojekyll`）同步到仓库根目录；删除无法自动启用 Pages 的 Actions 工作流 |
| 浏览器标签页图标与博客不一致（显示为自绘 SVG 图标） | 用户反馈（对比博客与 `pelican-on-wheels` 的标签页） | 项目自带 `public/favicon.svg` 自绘图标并优先声明；博客实际使用 `https://xuanz54.github.io/favicon.ico`（16/32/48 多尺寸 ICO） | 用博客同款 `favicon.ico`（SHA-256 `A0A931FF…3E30C64`）替换 `favicon.svg`，`game.html` 改为 `<link rel="icon" href="./favicon.ico" sizes="any" />`，重新构建并同步到根目录 |
| 带图标的开关（全部静音、逐字显示等）可访问名退化为「切换」 | 设置 E2E 用例 | `Toggle` 的 label 是包含图标与文字的 ReactNode，`aria-label` 只能拿到非字符串兜底值 | 使用 `useId()` + `aria-labelledby` 关联可见标签文字 |
| 移动端 toast 遮挡顶部 HUD；锁定选项提示与场景牌重叠 | 视觉 QA | 顶部安全区与 toast 起始位置不足 | 移动端 `.toast-stack` 下移到 `max(62px, env(safe-area-inset-top) + 56px)`，压缩 HUD 并调整场景牌位置 |
| 回放结束进入收藏馆时背景 Three canvas 过亮干扰文字；继续按钮动画与点击区域不一致 | 视觉 QA | 样式问题 | 收藏馆下压暗 / 模糊背景；动画移至内部 `svg`；数值浮层展示时隐藏场景牌 |
| 单元测试自身的若干断言与实现不一致（隐藏选项表现为 `visible:false`、章末二次推进、秘密旗标为 `*_secret_known`、回放测试未模拟真实回放状态等） | 单测首轮运行 | 测试编写时基于错误假设 | 修正测试断言使其与设计一致，并加强对真实行为的约束 |

---

## 8. 未覆盖范围与已知限制

- **真实音频输出**无法在无头浏览器中人工听审；已验证音频引擎不抛错、不阻塞交互，未对音色做自动化断言。
- **真实移动设备**（iOS Safari / Android Chrome）未实机验证；移动端仅通过 390×844 视口的 Chromium 模拟做了布局与交互验证。
- 其他视口尺寸（平板、超宽屏）做了响应式 CSS 设计，但未逐一截图断言。
- **GitHub Pages 线上地址未做端到端验证**：仓库已推送并包含 `main` 分支根目录直出所需的全部构建产物，但截至验证时 GitHub API 的 Pages 接口仍返回 404、`https://xuanz54.github.io/heartbeat-signal-her-secret/` 仍为 404（Pages 需仓库所有者在 `Settings → Pages` 中启用：`Deploy from a branch` → `main` / `(root)`，与鹈鹕游戏一致）。已用普通静态服务器直接托管仓库根目录完成等价冒烟验证（见第 6 节）；线上启用后的首屏加载与子路径资源仍建议实际打开确认一次。
- Vercel / Netlify 配置文件保留为备选托管方案，未实际部署。
- `npm audit` 报告的 6 个依赖漏洞来自开发工具链（构建 / 测试依赖），未在本次交付范围内处理。
