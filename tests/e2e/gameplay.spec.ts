import {
  FAST_SETTINGS,
  boot,
  c6Seed,
  continueFromMenu,
  dismissTitleIfPresent,
  encodeSeed,
  expect,
  expectToast,
  makeMeta,
  readAutosave,
  stateAt,
  test,
} from './helpers';
import { STORAGE_KEYS } from '../../src/engine/storage';
import type { GameState } from '../../src/engine/types';

const SLOT1_KEY = STORAGE_KEYS.slot(1);

test.describe('核心流程', () => {
  test('新游戏 → 改名 → 标题卡 → 对话/选择/关系变化 → 历史/关系 → 存档 → 刷新继续 → 读档', async ({ page }) => {
    await boot(page);

    // 主菜单空档状态
    await expect(page.locator('.menu-screen')).toBeVisible();
    await expect(page.getByRole('button', { name: /开始新游戏/ })).toBeEnabled();
    await expect(page.getByRole('button', { name: /继续游戏/ })).toBeDisabled();
    await expect(page.locator('.menu-inline-actions').getByRole('button', { name: '读取存档' })).toBeDisabled();

    // 新游戏改名
    await page.getByRole('button', { name: /开始新游戏/ }).click();
    const newGameDialog = page.getByRole('dialog', { name: '开始新游戏' });
    await expect(newGameDialog).toBeVisible();
    await page.getByTestId('player-name-input').fill('沈听澜');
    await expect(newGameDialog).toContainText('沈听澜，展陈顾问');
    await page.getByTestId('start-story').click();

    const game = page.getByTestId('game-screen');
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'game');
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_01');
    await expect(game).toHaveAttribute('data-scene-id', 'c1_s1');

    // 章节标题卡（Enter 关闭）
    const titleCard = page.getByTestId('chapter-title-card');
    await expect(titleCard).toBeVisible();
    await expect(titleCard).toContainText('第 1 章');
    await page.keyboard.press('Enter');
    await expect(titleCard).toBeHidden();

    // 逐字显示：第一次点击补全文本，Enter 推进
    const text = page.getByTestId('dialogue-text');
    await expect(text).toHaveAttribute('data-done', 'false');
    await text.click();
    await expect(text).toHaveAttribute('data-done', 'true');
    await expect(text).toContainText('临江的雨');
    await page.keyboard.press('Enter');
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_02');

    // 推进至第一个选择（02 → 03 → 04 → choice_01）
    for (const nextId of ['c1_s1_03', 'c1_s1_04', 'c1_s1_choice_01']) {
      if ((await text.getAttribute('data-done')) === 'false') await text.click();
      await expect(text).toHaveAttribute('data-done', 'true');
      await page.keyboard.press('Enter');
      await expect(game).toHaveAttribute('data-node-id', nextId);
    }

    // 三个普通选项全部可用
    const choices = page.locator('.choice-btn');
    await expect(choices).toHaveCount(3);
    await expect(page.locator('.choice-btn[data-available="true"]')).toHaveCount(3);
    await expect(page.locator('.choice-panel')).toContainText('此刻，你会怎么做？');
    await expect(page.locator('.choice-panel')).toContainText('先救人，再谈项目');

    await page.locator('[data-choice-id="c1_01_a"]').click();
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_05a');

    // 关系变化提示
    const delta = page.getByTestId('delta-notice');
    await expect(delta).toBeVisible();
    await expect(delta).toContainText('林知夏');
    await expect(delta.locator('.delta-chip')).toHaveCount(2);
    await expect(delta).toContainText('好感 +2');
    await expect(delta).toContainText('信任 +2');

    // 历史回看（HUD 按钮）
    await page.locator('.hud-btn').filter({ hasText: '历史' }).click();
    const historyDialog = page.getByRole('dialog', { name: '历史回顾' });
    await expect(historyDialog).toBeVisible();
    await expect(page.getByTestId('history-list')).toContainText('临江的雨');
    await expect(page.getByTestId('history-list')).toContainText('先救人，再谈项目');
    await expect(page.getByTestId('history-list')).toContainText('你的选择');
    await page.keyboard.press('Escape');
    await expect(historyDialog).toBeHidden();

    // 关系图谱：数值为选择后的真实增量
    await page.locator('.hud-btn').filter({ hasText: '关系' }).click();
    const relationsDialog = page.getByRole('dialog', { name: '关系图谱' });
    await expect(relationsDialog).toBeVisible();
    const linRow = relationsDialog.locator('.relation-hero').filter({ hasText: '林知夏' });
    await expect(linRow.locator('.relation-stat em')).toHaveText(['2', '2', '0']);
    await expect(relationsDialog.locator('.bond-row')).toHaveCount(6);
    await page.keyboard.press('Escape');
    await expect(relationsDialog).toBeHidden();

    // 手动存档到 1 号位
    await page.locator('.hud-btn').filter({ hasText: '存档' }).click();
    const saveDialog = page.getByRole('dialog', { name: '存档' });
    await expect(saveDialog).toBeVisible();
    await expect(saveDialog.locator('[data-slot="auto"]')).toContainText('自动存档');
    await page.getByTestId('save-slot1').click();
    await expect(saveDialog).toBeHidden();
    await expectToast(page, '已保存到「存档 1」');

    const stored = await page.evaluate(
      ({ slotKey, autoKey }) => ({
        slot: JSON.parse(window.localStorage.getItem(slotKey) ?? 'null') as { meta: { playerName: string; chapter: number }; state: GameState } | null,
        auto: JSON.parse(window.localStorage.getItem(autoKey) ?? 'null') as { state: GameState } | null,
      }),
      { slotKey: SLOT1_KEY, autoKey: STORAGE_KEYS.autosave },
    );
    expect(stored.slot?.meta.playerName).toBe('沈听澜');
    expect(stored.slot?.meta.chapter).toBe(1);
    expect(stored.slot?.state.nodeId).toBe('c1_s1_05a');
    expect(stored.slot?.state.stats.lin).toEqual({ favor: 2, trust: 2, intimacy: 0 });
    expect(stored.auto?.state.nodeId).toBe('c1_s1_05a');

    // 再推进一步，然后刷新页面验证“继续游戏”
    if ((await text.getAttribute('data-done')) === 'false') await text.click();
    await page.getByTestId('continue-btn').click();
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_06');

    await page.reload();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'menu');
    await expect(page.locator('.menu-savecard')).toContainText('沈听澜');
    await expect(page.locator('.menu-savecard')).toContainText('第 1 章');
    const continueBtn = page.getByRole('button', { name: /继续游戏/ });
    await expect(continueBtn).toBeEnabled();
    await continueBtn.click();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'game');
    await expect(page.getByTestId('game-screen')).toHaveAttribute('data-node-id', 'c1_s1_06');
    await expectToast(page, '已回到上次离开的地方');

    // 从游戏内读档回 1 号位（回到存档时的节点与数值）
    await page.locator('.hud-btn').filter({ hasText: '存档' }).click();
    const loadDialog = page.getByRole('dialog', { name: '存档' });
    await loadDialog.getByRole('tab', { name: /读取存档/ }).click();
    await expect(page.getByRole('dialog', { name: '读取存档' })).toBeVisible();
    await page.getByTestId('load-slot1').click();
    await expect(page.getByRole('dialog', { name: '读取存档' })).toBeHidden();
    await expect(page.getByTestId('game-screen')).toHaveAttribute('data-node-id', 'c1_s1_05a');
    await expectToast(page, '读取存档成功');
    const afterLoad = await readAutosave(page);
    expect(afterLoad?.state.nodeId).toBe('c1_s1_05a');
    expect(afterLoad?.state.stats.lin).toEqual({ favor: 2, trust: 2, intimacy: 0 });
  });

  test('键盘操作：A 自动播放、S 快进/未读拦截、H 历史、Esc 暂停与关闭、数字键选择', async ({ page }) => {
    await boot(page, { [STORAGE_KEYS.settings]: JSON.stringify(FAST_SETTINGS) });
    await page.getByRole('button', { name: /开始新游戏/ }).click();
    await page.getByTestId('start-story').click();

    const game = page.getByTestId('game-screen');
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_01');
    const titleCard = page.getByTestId('chapter-title-card');
    await expect(titleCard).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(titleCard).toBeHidden();
    await expect(page.getByTestId('dialogue-text')).toHaveAttribute('data-done', 'true');

    const autoBtn = page.locator('.ctrl-btn').filter({ hasText: '自动' });
    const skipBtn = page.locator('.ctrl-btn').filter({ hasText: '快进' });

    // A：自动播放推进一行
    await page.keyboard.press('a');
    await expect(autoBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.status-pill.is-auto')).toContainText('自动播放中');
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_02', { timeout: 6_000 });
    await page.keyboard.press('a');
    await expect(autoBtn).toHaveAttribute('aria-pressed', 'false');

    // S：未读内容默认不可快进，并给出提示
    await page.keyboard.press('s');
    await expectToast(page, '前方是未读内容，已停止快进');
    await expect(skipBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_02');

    // H：历史回顾；Esc 关闭
    await page.keyboard.press('h');
    const historyDialog = page.getByRole('dialog', { name: '历史回顾' });
    await expect(historyDialog).toBeVisible();
    await expect(page.getByTestId('history-list')).toContainText('临江的雨');
    await page.keyboard.press('Escape');
    await expect(historyDialog).toBeHidden();

    // Esc：返回主菜单确认框；再按 Esc 取消
    await page.keyboard.press('Escape');
    const confirmDialog = page.getByRole('dialog', { name: '返回主菜单？' });
    await expect(confirmDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(confirmDialog).toBeHidden();
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_02');

    // 在设置中开启“快进未读内容”，即时生效
    await page.locator('.hud-btn').filter({ hasText: '设置' }).click();
    const settingsDialog = page.getByRole('dialog', { name: '系统设置' });
    await expect(settingsDialog).toBeVisible();
    const skipUnreadSwitch = settingsDialog.getByRole('switch', { name: '快进未读内容' });
    await expect(skipUnreadSwitch).toHaveAttribute('aria-checked', 'false');
    await skipUnreadSwitch.click();
    await expect(skipUnreadSwitch).toHaveAttribute('aria-checked', 'true');
    const savedSettings = await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? '{}') as { skipUnread?: boolean }, STORAGE_KEYS.settings);
    expect(savedSettings.skipUnread).toBe(true);
    await page.keyboard.press('Escape');
    await expect(settingsDialog).toBeHidden();

    // S：快进直到第一个选择，并在选择处自动停下
    await page.keyboard.press('s');
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_choice_01', { timeout: 8_000 });
    await expect(skipBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.choice-btn')).toHaveCount(3);

    // 数字键 1：选择第一个可用选项
    await page.keyboard.press('1');
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_05a');
    await expect(page.getByTestId('delta-notice')).toContainText('林知夏');
  });

  test('第六章路线锁定：6 选项两列、锁定提示、倒计时暂停与 45 秒超时进入独行线', async ({ page }) => {
    test.setTimeout(90_000);
    await boot(page, c6Seed());
    await continueFromMenu(page);

    const game = page.getByTestId('game-screen');
    await expect(game).toHaveAttribute('data-node-id', 'c6_s1_choice_01');
    await expect(page.locator('.choice-btn')).toHaveCount(6);
    await expect(page.locator('.choice-panel.is-dense .choice-grid .choice-btn')).toHaveCount(6);

    // 五位女主条件未满足 → 锁定；独行恒可选
    for (const id of ['c6_01_a', 'c6_01_b', 'c6_01_c', 'c6_01_d', 'c6_01_e']) {
      const btn = page.locator(`[data-choice-id="${id}"]`);
      await expect(btn).toHaveAttribute('data-available', 'false');
      await expect(btn).toHaveAttribute('aria-disabled', 'true');
    }
    await expect(page.locator('[data-choice-id="c6_01_f"]')).toHaveAttribute('data-available', 'true');

    const timerNum = page.locator('.choice-timer .timer-num');
    await expect(timerNum).toBeVisible();
    const initialSeconds = Number(await timerNum.textContent());
    expect(initialSeconds).toBeGreaterThanOrEqual(40);
    expect(initialSeconds).toBeLessThanOrEqual(45);

    // 点击锁定项：显示条件提示，不推进节点
    await page.locator('[data-choice-id="c6_01_a"]').click({ force: true });
    await expectToast(page, '条件尚未满足：林知夏');
    await expectToast(page, '需要好感 ≥ 10');
    await expect(game).toHaveAttribute('data-node-id', 'c6_s1_choice_01');

    // 键盘 2：没有第二个可用选项 → 提示未解锁
    await page.keyboard.press('2');
    await expectToast(page, '这个序号对应的选项尚未解锁');
    await expect(game).toHaveAttribute('data-node-id', 'c6_s1_choice_01');

    // 打开面板时倒计时暂停
    await page.locator('.hud-btn').filter({ hasText: '历史' }).click();
    const historyDialog = page.getByRole('dialog', { name: '历史回顾' });
    await expect(historyDialog).toBeVisible();
    const frozen = Number(await timerNum.textContent());
    await page.waitForTimeout(1_300);
    expect(Number(await timerNum.textContent())).toBe(frozen);
    await page.keyboard.press('Escape');
    await expect(historyDialog).toBeHidden();

    // 关闭面板后倒计时继续
    await expect
      .poll(async () => Number(await timerNum.textContent()), { timeout: 5_000 })
      .toBeLessThan(frozen);

    // 超时自动选择默认独行选项 c6_01_f
    await expect(game).toHaveAttribute('data-node-id', 'c6_solo_s1_01', { timeout: 55_000 });
    await expectToast(page, '时间到');
    const auto = await readAutosave(page);
    expect(auto?.state.nodeId).toBe('c6_solo_s1_01');
    expect(auto?.state.route).toBe('solo');
    expect(auto?.state.choicesTaken.c6_s1_choice_01?.optionId).toBe('c6_01_f');
  });

  test('条件满足时解锁对应路线：选择林知夏线、关系面板标记当前路线、从游戏内打开图鉴再返回', async ({ page }) => {
    await boot(page, c6Seed({ lin: { favor: 14, trust: 10, intimacy: 4, key: true } }));
    await continueFromMenu(page);

    const game = page.getByTestId('game-screen');
    await expect(game).toHaveAttribute('data-node-id', 'c6_s1_choice_01');
    await expect(page.locator('.choice-btn')).toHaveCount(6);
    await expect(page.locator('[data-choice-id="c6_01_a"]')).toHaveAttribute('data-available', 'true');
    await expect(page.locator('[data-choice-id="c6_01_b"]')).toHaveAttribute('data-available', 'false');
    await expect(page.locator('[data-choice-id="c6_01_f"]')).toHaveAttribute('data-available', 'true');

    await page.locator('[data-choice-id="c6_01_a"]').click();
    await dismissTitleIfPresent(page);
    await expect(game).toHaveAttribute('data-node-id', 'c6_lin_s1_01');
    await expectToast(page, '心动的方向已定：林知夏');

    const auto = await readAutosave(page);
    expect(auto?.state.route).toBe('lin');
    expect(auto?.state.flags.route_lin).toBe(true);

    await page.locator('.hud-btn').filter({ hasText: '关系' }).click();
    const relationsDialog = page.getByRole('dialog', { name: '关系图谱' });
    await expect(relationsDialog).toBeVisible();
    const routeCard = relationsDialog.locator('.route-status.is-set');
    await expect(routeCard).toContainText('林知夏线');
    await expect(relationsDialog.locator('.relation-hero.is-route')).toContainText('林知夏');
    await expect(relationsDialog.locator('.relation-hero.is-route')).toContainText('当前路线');
    await page.keyboard.press('Escape');
    await expect(relationsDialog).toBeHidden();

    // 游戏内打开图鉴：返回按钮文案为“返回剧情”，返回后节点不变
    await page.locator('.hud-btn').filter({ hasText: '图鉴' }).click();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'collection');
    await expect(page.getByTestId('collection-screen')).toHaveAttribute('data-tab', 'characters');
    await expect(page.getByTestId('collection-back')).toContainText('返回剧情');
    await page.getByTestId('collection-back').click();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'game');
    await dismissTitleIfPresent(page);
    await expect(page.getByTestId('game-screen')).toHaveAttribute('data-node-id', 'c6_lin_s1_01');
  });

  test('隐藏选项：集齐“附加条款”与“收购意向书”后才出现并可选择', async ({ page }) => {
    const seedState = {
      nodeId: 'c7_gu_s3_choice_06',
      clues: ['clause', 'buyout'],
      stats: { lin: { favor: 0, trust: 0, intimacy: 0 }, su: { favor: 0, trust: 0, intimacy: 0 }, gu: { favor: 14, trust: 11, intimacy: 5 }, shen: { favor: 0, trust: 0, intimacy: 0 }, tang: { favor: 0, trust: 0, intimacy: 0 } },
      flags: { gu_route_key: true, route_gu: true },
    };
    const seed = encodeSeed(
      [{ slot: 'auto', state: stateAt(seedState.nodeId, { clues: seedState.clues, stats: seedState.stats, flags: seedState.flags }) }],
      makeMeta({ unlockedScenes: ['c7_gu_s3'], collectedClues: ['clause', 'buyout'] }),
    );
    await boot(page, seed);
    await continueFromMenu(page);

    const game = page.getByTestId('game-screen');
    await expect(game).toHaveAttribute('data-node-id', 'c7_gu_s3_choice_06');
    const secret = page.locator('[data-choice-id="c7g_06_d"]');
    await expect(secret).toBeVisible();
    await expect(secret).toHaveClass(/is-secret/);
    await expect(secret).toHaveAttribute('data-available', 'true');
    await expect(page.locator('.choice-btn')).toHaveCount(4);

    await secret.click();
    await expect(game).toHaveAttribute('data-node-id', 'c7_gu_s3_05d');
    const delta = page.getByTestId('delta-notice');
    await expect(delta).toContainText('顾清歌');
    await expect(delta).toContainText('好感 +3');
    await expect(delta).toContainText('信任 +3');
    await expect(delta).toContainText('亲密 +1');
    const auto = await readAutosave(page) as { state: GameState } | null;
    expect(auto?.state.flags.gu_master_plan).toBe(true);
  });
});
