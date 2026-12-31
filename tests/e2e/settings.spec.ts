import { boot, buildProgressSeed, expect, expectToast, test } from './helpers';
import { STORAGE_KEYS } from '../../src/engine/storage';
import type { Settings } from '../../src/engine/types';

async function setRange(page: import('@playwright/test').Page, label: string, value: string) {
  await page.getByLabel(label, { exact: true }).evaluate((el, next) => {
    const input = el as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

async function openMenuSettings(page: import('@playwright/test').Page) {
  await page.locator('.menu-topbar-right .icon-btn').click();
  const dialog = page.getByRole('dialog', { name: '系统设置' });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('设置与数据管理', () => {
  test('设置即时生效并持久化：静音、文字速度、音量滑块、逐字/快进未读/减少动态/选项提示 → 刷新后保留', async ({ page }) => {
    await boot(page);
    let dialog = await openMenuSettings(page);

    // 默认值
    await expect(dialog.getByRole('switch', { name: '全部静音' })).toHaveAttribute('aria-checked', 'false');
    await expect(dialog.getByRole('radio', { name: '标准' })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog.getByRole('switch', { name: '逐字显示对白' })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog.getByRole('switch', { name: '快进未读内容' })).toHaveAttribute('aria-checked', 'false');
    await expect(dialog.getByRole('switch', { name: '减少动态效果' })).toHaveAttribute('aria-checked', 'false');
    await expect(dialog.getByRole('switch', { name: '显示选项提示' })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog.locator('.range-row').filter({ hasText: '自动播放停留时间' }).locator('.range-value')).toHaveText('1.8 秒');
    await expect(dialog.locator('.range-row').filter({ hasText: '配乐与环境音' }).locator('.range-value')).toHaveText('60%');

    // 修改设置
    await dialog.getByRole('switch', { name: '全部静音' }).click();
    await expect(dialog.getByRole('switch', { name: '全部静音' })).toHaveAttribute('aria-checked', 'true');
    await dialog.getByRole('radio', { name: '快' }).click();
    await expect(dialog.getByRole('radio', { name: '快' })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog.getByRole('radio', { name: '标准' })).toHaveAttribute('aria-checked', 'false');
    await setRange(page, '配乐与环境音', '0.25');
    await setRange(page, '自动播放停留时间', '1000');
    await expect(dialog.locator('.range-row').filter({ hasText: '配乐与环境音' }).locator('.range-value')).toHaveText('25%');
    await expect(dialog.locator('.range-row').filter({ hasText: '自动播放停留时间' }).locator('.range-value')).toHaveText('1.0 秒');
    await dialog.getByRole('switch', { name: '逐字显示对白' }).click();
    await dialog.getByRole('switch', { name: '快进未读内容' }).click();
    await dialog.getByRole('switch', { name: '减少动态效果' }).click();
    await dialog.getByRole('switch', { name: '显示选项提示' }).click();

    // 即时写入 localStorage
    const saved = await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? '{}') as Settings, STORAGE_KEYS.settings);
    expect(saved).toMatchObject({
      textSpeed: 'fast',
      autoDelay: 1000,
      musicVolume: 0.25,
      muted: true,
      typewriter: false,
      skipUnread: true,
      reduceMotion: true,
      showHints: false,
    });

    // 关闭后 reduce-motion 立即作用于根节点
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('.app')).toHaveClass(/reduce-motion/);

    // 刷新后设置仍然生效
    await page.reload();
    await expect(page.locator('.menu-screen')).toBeVisible();
    await expect(page.locator('.app')).toHaveClass(/reduce-motion/);

    dialog = await openMenuSettings(page);
    await expect(dialog.getByRole('switch', { name: '全部静音' })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog.getByRole('radio', { name: '快' })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog.getByRole('radio', { name: '标准' })).toHaveAttribute('aria-checked', 'false');
    await expect(dialog.getByRole('switch', { name: '逐字显示对白' })).toHaveAttribute('aria-checked', 'false');
    await expect(dialog.getByRole('switch', { name: '快进未读内容' })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog.getByRole('switch', { name: '减少动态效果' })).toHaveAttribute('aria-checked', 'true');
    await expect(dialog.getByRole('switch', { name: '显示选项提示' })).toHaveAttribute('aria-checked', 'false');
    await expect(dialog.locator('.range-row').filter({ hasText: '配乐与环境音' }).locator('.range-value')).toHaveText('25%');
    await expect(dialog.locator('.range-row').filter({ hasText: '自动播放停留时间' }).locator('.range-value')).toHaveText('1.0 秒');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // 关闭逐字显示后，新游戏对白直接完整出现
    await page.getByRole('button', { name: /开始新游戏/ }).click();
    await page.getByTestId('start-story').click();
    const titleCard = page.getByTestId('chapter-title-card');
    await expect(titleCard).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(titleCard).toBeHidden();
    await expect(page.getByTestId('dialogue-text')).toHaveAttribute('data-done', 'true');
    await expect(page.getByTestId('dialogue-text')).toContainText('临江的雨');
  });

  test('重置全部数据：清空自动/手动存档、收藏与设置，回到最初的雨夜', async ({ page }) => {
    const progress = buildProgressSeed();
    await boot(page, progress.seed);

    await expect(page.locator('.menu-progress')).toContainText('结局收集 4 / 17');
    await expect(page.getByRole('button', { name: /继续游戏/ })).toBeEnabled();
    await expect(page.locator('.menu-inline-actions').getByRole('button', { name: '读取存档' })).toBeEnabled();

    const dialog = await openMenuSettings(page);
    await dialog.getByTestId('reset-data').click();
    await expect(dialog.locator('.reset-confirm')).toContainText('此操作不可撤销');
    await dialog.getByTestId('confirm-reset').click();

    await expect(dialog).toBeHidden();
    await expect(page.locator('.app')).toHaveAttribute('data-screen', 'menu');
    await expectToast(page, '已清除全部存档、收藏与设置');
    await expect(page.locator('.menu-progress')).toContainText('结局收集 0 / 17');
    await expect(page.getByRole('button', { name: /继续游戏/ })).toBeDisabled();
    await expect(page.locator('.menu-inline-actions').getByRole('button', { name: '读取存档' })).toBeDisabled();

    const storage = await page.evaluate((entries) => {
      const out: Record<string, string | null> = {};
      for (const [name, key] of Object.entries(entries)) out[name] = window.localStorage.getItem(key);
      return out;
    }, {
      auto: STORAGE_KEYS.autosave,
      slot1: STORAGE_KEYS.slot(1),
      slot2: STORAGE_KEYS.slot(2),
      meta: STORAGE_KEYS.meta,
      settings: STORAGE_KEYS.settings,
    });
    expect(storage.auto).toBeNull();
    expect(storage.slot1).toBeNull();
    expect(storage.slot2).toBeNull();
    const meta = JSON.parse(storage.meta ?? '{}') as {
      unlockedEndings: string[];
      unlockedScenes: string[];
      collectedClues: string[];
      completedRoutes: string[];
      playthroughs: number;
      completedRuns: number;
      bestEndingId: string | null;
    };
    expect(meta.unlockedEndings).toEqual([]);
    expect(meta.unlockedScenes).toEqual([]);
    expect(meta.collectedClues).toEqual([]);
    expect(meta.completedRoutes).toEqual([]);
    expect(meta.playthroughs).toBe(0);
    expect(meta.completedRuns).toBe(0);
    expect(meta.bestEndingId).toBeNull();
    expect(JSON.parse(storage.settings ?? '{}')).toMatchObject({
      textSpeed: 'normal',
      autoDelay: 1800,
      muted: false,
      typewriter: true,
      skipUnread: false,
      reduceMotion: false,
      showHints: true,
    });

    // 重新打开设置：恢复默认值
    const reopened = await openMenuSettings(page);
    await expect(reopened.getByRole('switch', { name: '全部静音' })).toHaveAttribute('aria-checked', 'false');
    await expect(reopened.getByRole('radio', { name: '标准' })).toHaveAttribute('aria-checked', 'true');
    await expect(reopened.getByRole('switch', { name: '逐字显示对白' })).toHaveAttribute('aria-checked', 'true');
    await expect(reopened.getByRole('switch', { name: '减少动态效果' })).toHaveAttribute('aria-checked', 'false');
    await expect(reopened.getByRole('switch', { name: '显示选项提示' })).toHaveAttribute('aria-checked', 'true');
    await expect(reopened.locator('.range-row').filter({ hasText: '自动播放停留时间' }).locator('.range-value')).toHaveText('1.8 秒');
    await expect(reopened.locator('.range-row').filter({ hasText: '配乐与环境音' }).locator('.range-value')).toHaveText('60%');
  });
});
