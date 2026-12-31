import {
  ALL_CHAPTER_1_SCENES,
  LIN_FINAL_NODE,
  boot,
  buildProgressSeed,
  continueFromMenu,
  driveReplayToEnd,
  encodeSeed,
  expect,
  expectToast,
  linFinalState,
  makeMeta,
  makeSnapshot,
  readAutosave,
  test,
} from './helpers';
import { STORAGE_KEYS } from '../../src/engine/storage';
import type { GameState, MetaProgress } from '../../src/engine/types';

async function readStorage<T>(page: import('@playwright/test').Page, key: string): Promise<T | null> {
  return page.evaluate((k) => {
    const raw = window.localStorage.getItem(k);
    return raw ? JSON.parse(raw) : null;
  }, key);
}

test.describe('结局与收藏', () => {
  test('真结局路线：新结局解锁动画 → 结局收藏 → 未解锁提示 → 结局回放 → 结束回放回到收藏 → 返回结局', async ({ page }) => {
    const endingState = linFinalState();
    const startingMeta = makeMeta({
      unlockedEndings: ['su_good', 'gu_bad'],
      unlockedScenes: ['c6_s1', 'c8_lin_s1', 'c8_lin_s2', 'c8_lin_s3'],
      collectedClues: ['offer', 'cassette', 'zhou_note'],
      sceneSnapshots: { c8_lin_s3: makeSnapshot(endingState) },
    });
    await boot(page, encodeSeed([{ slot: 'auto', state: endingState }], startingMeta));
    await continueFromMenu(page);

    const game = page.getByTestId('game-screen');
    await expect(game).toHaveAttribute('data-node-id', LIN_FINAL_NODE);
    await page.locator('[data-choice-id="c8l_04_a"]').click();
    await expect(game).toHaveAttribute('data-node-id', 'c8_lin_s3_05a');
    await expect(page.getByTestId('delta-notice')).toContainText('林知夏');

    const ending = page.getByTestId('ending-screen');
    for (let i = 0; i < 8; i++) {
      if (await ending.isVisible().catch(() => false)) break;
      const cont = page.getByTestId('continue-btn');
      if (await cont.isVisible().catch(() => false)) await cont.click();
      await page.waitForTimeout(220);
    }

    // 新结局画面
    await expect(ending).toBeVisible();
    await expect(ending).toHaveAttribute('data-ending-id', 'lin_true');
    await expect(page.getByTestId('ending-title')).toHaveText('灯火可亲');
    const banner = page.getByTestId('ending-banner');
    await expect(banner).toContainText('新结局解锁');
    await expect(page.locator('.ending-confetti span')).toHaveCount(36);
    await expect(page.locator('.ending-meta-card')).toContainText('3/17');
    await expect(page.locator('.ending-hero')).toContainText('林知夏');

    const metaAfterEnding = await readStorage<MetaProgress>(page, STORAGE_KEYS.meta);
    expect(metaAfterEnding?.unlockedEndings).toEqual(['su_good', 'gu_bad', 'lin_true']);
    expect(metaAfterEnding?.completedRoutes).toContain('lin');
    expect(metaAfterEnding?.completedRuns).toBe(1);
    expect(metaAfterEnding?.endingSnapshots?.lin_true).toBeDefined();
    const autoAfterEnding = await readAutosave(page);
    expect(autoAfterEnding?.state.status).toBe('ended');
    expect(autoAfterEnding?.state.endingId).toBe('lin_true');

    // 从结局画面进入结局收藏
    await page.locator('.ending-actions').getByRole('button', { name: /结局收藏/ }).click();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'collection');
    await expect(page.getByTestId('collection-screen')).toHaveAttribute('data-tab', 'endings');
    await expect(page.getByTestId('collection-back')).toContainText('返回结局');
    await expect(page.getByTestId('ending-card-lin_true')).toHaveAttribute('data-unlocked', 'true');
    await expect(page.getByTestId('ending-card-lin_good')).toHaveAttribute('data-unlocked', 'false');
    await expect(page.locator('.endings-progress')).toContainText('3');

    // 未解锁结局只给出方向，不能回放
    await page.getByTestId('ending-card-lin_good').click();
    const lockedDialog = page.getByRole('dialog', { name: '尚未抵达的结局' });
    await expect(lockedDialog).toBeVisible();
    await expect(lockedDialog).toContainText('未解锁');
    await expect(lockedDialog.getByTestId('replay-ending')).toHaveCount(0);
    await lockedDialog.getByRole('button', { name: '知道了' }).click();
    await expect(lockedDialog).toBeHidden();

    // 已解锁结局详情
    await page.getByTestId('ending-card-lin_true').click();
    const detailDialog = page.getByRole('dialog', { name: '灯火可亲' });
    await expect(detailDialog).toBeVisible();
    await expect(detailDialog).toContainText('爱是替对方把雨挡好');
    await expect(detailDialog).toContainText('如何抵达');
    const replayBtn = detailDialog.getByTestId('replay-ending');
    await expect(replayBtn).toBeEnabled();

    const autoBeforeReplay = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEYS.autosave);
    const metaBeforeReplay = await readStorage<MetaProgress>(page, STORAGE_KEYS.meta);

    await replayBtn.click();

    // 结局回放：横幅、“结局回放”提示、无彩带、不是新解锁
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'game');
    const replayEnding = page.getByTestId('ending-screen');
    await expect(replayEnding).toHaveAttribute('data-ending-id', 'lin_true');
    await expect(replayEnding).toHaveClass(/is-replay/);
    await expect(page.getByTestId('ending-banner')).toContainText('结局回放');
    await expect(page.getByTestId('ending-banner')).not.toContainText('新结局解锁');
    await expect(page.getByTestId('ending-title')).toHaveText('灯火可亲');
    await expect(page.locator('.ending-confetti span')).toHaveCount(0);
    await expect(page.locator('.ending-actions').getByRole('button', { name: /结束回放/ })).toBeVisible();
    await expect(page.locator('.ending-actions').getByRole('button', { name: /返回主菜单/ })).toHaveCount(0);
    expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEYS.autosave)).toBe(autoBeforeReplay);

    // 结束回放：回到结局收藏，自动存档与收藏进度不变
    await page.locator('.ending-actions').getByRole('button', { name: /结束回放/ }).click();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'collection');
    await expect(page.getByTestId('collection-screen')).toHaveAttribute('data-tab', 'endings');
    await expectToast(page, '回放结束，已回到回忆收藏馆');
    await expect(page.getByTestId('collection-back')).toContainText('返回结局');
    expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEYS.autosave)).toBe(autoBeforeReplay);
    const metaAfterReplay = await readStorage<MetaProgress>(page, STORAGE_KEYS.meta);
    expect(metaAfterReplay?.unlockedEndings).toEqual(metaBeforeReplay?.unlockedEndings);
    expect(metaAfterReplay?.completedRuns).toBe(metaBeforeReplay?.completedRuns);
    expect(metaAfterReplay?.endingSnapshots?.lin_true?.stats).toEqual(metaBeforeReplay?.endingSnapshots?.lin_true?.stats);

    // 返回结局画面：不再显示“新结局解锁”，而是普通的“结局达成”
    await page.getByTestId('collection-back').click();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'game');
    const restoredEnding = page.getByTestId('ending-screen');
    await expect(restoredEnding).toHaveAttribute('data-ending-id', 'lin_true');
    await expect(restoredEnding).not.toHaveClass(/is-replay/);
    await expect(page.getByTestId('ending-banner')).toContainText('结局达成');
    await expect(page.getByTestId('ending-banner')).not.toContainText('新结局解锁');
    await expect(page.locator('.ending-confetti span')).toHaveCount(0);
    await expect(page.locator('.ending-actions').getByRole('button', { name: /返回主菜单/ })).toBeVisible();
  });

  test('收藏馆：角色图鉴的秘密解锁/表情、剧情回顾与线索档案、场景回放并在离开场景时回到收藏馆', async ({ page }) => {
    const progress = buildProgressSeed({ excludeClues: ['contract'] });
    await boot(page, progress.seed);

    // 角色图鉴
    await page.locator('.menu-nav-card').filter({ hasText: '角色图鉴' }).click();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'collection');
    await expect(page.getByTestId('collection-screen')).toHaveAttribute('data-tab', 'characters');
    await expect(page.getByTestId('collection-tab-characters')).toHaveAttribute('aria-selected', 'true');

    // 默认林知夏：已通关路线 → 秘密解锁
    await expect(page.locator('.gallery-head')).toContainText('林知夏');
    await expect(page.locator('.secret-card.is-unlocked')).toHaveCount(1);
    await expect(page.locator('.secret-badge')).toBeVisible();

    // 唐可心：未收集“合同”线索、未通关、无结局 → 秘密锁定
    await page.getByTestId('hero-chip-tang').click();
    await expect(page.getByTestId('hero-chip-tang')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.gallery-head')).toContainText('唐可心');
    await expect(page.locator('.secret-card.is-locked')).toHaveCount(1);
    await expect(page.locator('.secret-card')).toContainText('尚未解锁的秘密');
    await expect(page.locator('.secret-badge')).toHaveCount(0);

    // 顾清歌：通过线索“收购意向书”解锁秘密
    await page.getByTestId('hero-chip-gu').click();
    await expect(page.locator('.gallery-head')).toContainText('顾清歌');
    await expect(page.locator('.secret-card.is-unlocked')).toHaveCount(1);
    await expect(page.locator('.secret-badge')).toBeVisible();

    // 表情预览切换
    const determined = page.getByRole('radio', { name: '坚定' });
    await determined.click();
    await expect(determined).toHaveAttribute('aria-checked', 'true');

    // 剧情回顾
    await page.getByTestId('collection-tab-review').click();
    await expect(page.getByTestId('collection-screen')).toHaveAttribute('data-tab', 'review');
    await expect(page.getByTestId('review-screen')).toBeVisible();
    await expect(page.getByTestId('chapter-pill-8')).toHaveAttribute('aria-selected', 'true');

    // 第五章：全部未解锁
    await page.getByTestId('chapter-pill-5').click();
    await expect(page.getByTestId('chapter-pill-5')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.scene-row.is-locked').first()).toContainText('尚未解锁');
    await expect(page.locator('.scene-row.is-unlocked')).toHaveCount(0);

    // 第一章：已解锁且有回放按钮
    await page.getByTestId('chapter-pill-1').click();
    await expect(page.locator('.scene-row.is-unlocked')).toHaveCount(ALL_CHAPTER_1_SCENES.length);
    await expect(page.getByTestId('review-replay-c1_s1')).toBeVisible();

    // 线索档案：12 张卡，未收集的合同锁定
    await page.getByRole('tab', { name: /线索档案/ }).click();
    await expect(page.locator('.clue-card')).toHaveCount(12);
    await expect(page.locator('.clue-card[data-clue-id="offer"]')).toHaveClass(/is-unlocked/);
    const lockedClue = page.locator('.clue-card[data-clue-id="contract"]');
    await expect(lockedClue).toHaveClass(/is-locked/);
    await expect(lockedClue).toContainText('未发现的线索');

    // 回到场景回放
    await page.getByRole('tab', { name: /场景回放/ }).click();
    await expect(page.getByTestId('review-replay-c1_s1')).toBeVisible();

    const autoBefore = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEYS.autosave);
    const metaBefore = await readStorage<MetaProgress>(page, STORAGE_KEYS.meta);

    await page.getByTestId('review-replay-c1_s1').click();

    // 回放模式：横幅、存档按钮禁用、场景从头开始
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'game');
    const game = page.getByTestId('game-screen');
    await expect(game).toHaveAttribute('data-node-id', 'c1_s1_01');
    await expect(game).toHaveAttribute('data-scene-id', 'c1_s1');
    await expect(page.getByTestId('replay-banner')).toContainText('回放模式 · 暴雨来客');
    await expect(page.locator('.hud-btn').filter({ hasText: '存档' })).toBeDisabled();

    // 走完整个场景（在场景边界自动结束回放）
    await driveReplayToEnd(page);

    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'collection');
    await expect(page.getByTestId('collection-screen')).toHaveAttribute('data-tab', 'review');
    await expect(page.getByTestId('collection-back')).toContainText('返回主菜单');
    await expectToast(page, '回放结束，已回到回忆收藏馆');

    // 回放不写自动档、不改变收藏/已读记录
    expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEYS.autosave)).toBe(autoBefore);
    const metaAfter = await readStorage<MetaProgress>(page, STORAGE_KEYS.meta);
    const strip = (m: MetaProgress | null) => {
      if (!m) return null;
      const { lastPlayedAt: _ignored, ...rest } = m;
      return rest;
    };
    expect(strip(metaAfter)).toEqual(strip(metaBefore));
    const autoAfter = await readAutosave(page);
    expect(autoAfter?.state.nodeId).toBe(LIN_FINAL_NODE);
    expect(autoAfter?.state.status).toBe('playing');

    // 返回主菜单
    await page.getByTestId('collection-back').click();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'menu');
    await expect(page.locator('.menu-screen')).toBeVisible();
  });
});
