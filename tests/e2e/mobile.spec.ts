import {
  boot,
  buildProgressSeed,
  c6Seed,
  continueFromMenu,
  dismissTitleIfPresent,
  expect,
  expectToast,
  test,
} from './helpers';

test.use({ viewport: { width: 390, height: 844 } });

async function expectNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

test.describe('移动端 390×844', () => {
  test('收藏馆各页无横向溢出，结局详情可打开并回放', async ({ page }) => {
    const progress = buildProgressSeed();
    await boot(page, progress.seed);

    await page.locator('.menu-nav-card').filter({ hasText: '结局收藏' }).click();
    await expect(page.getByTestId('collection-screen')).toHaveAttribute('data-tab', 'endings');
    await expectNoHorizontalOverflow(page);

    await page.getByTestId('ending-card-lin_true').click();
    const dialog = page.getByRole('dialog', { name: '灯火可亲' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('replay-ending')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.getByTestId('collection-tab-review').click();
    await expect(page.getByTestId('review-screen')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByRole('tab', { name: /线索档案/ }).click();
    await expect(page.getByRole('tab', { name: /线索档案/ })).toHaveAttribute('aria-selected', 'true');
    await expectNoHorizontalOverflow(page);
    await expect(page.locator('.clue-card')).toHaveCount(12);

    await page.getByTestId('collection-tab-characters').click();
    await expect(page.getByTestId('character-gallery')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('hero-chip-tang').click();
    await expect(page.locator('.gallery-head')).toContainText('唐可心');
    await expectNoHorizontalOverflow(page);
  });

  test('第六章六选项不溢出、锁定提示浮层不遮挡 HUD、可直接点选独行线', async ({ page }) => {
    await boot(page, c6Seed());
    await continueFromMenu(page);

    const game = page.getByTestId('game-screen');
    await expect(game).toHaveAttribute('data-node-id', 'c6_s1_choice_01');
    await expect(page.locator('.choice-btn')).toHaveCount(6);
    await expectNoHorizontalOverflow(page);

    // 所有选项按钮都在视口宽度内
    const boxes = await page.locator('.choice-btn').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, width: r.width };
      }),
    );
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(391);
      expect(box.width).toBeGreaterThan(120);
    }

    await page.locator('[data-choice-id="c6_01_a"]').click({ force: true });
    await expectToast(page, '条件尚未满足：林知夏');

    // 提示浮层位于 HUD 下方，不与顶部场景牌/按钮重叠
    const overlap = await page.evaluate(() => {
      const rects = (selector: string) =>
        Array.from(document.querySelectorAll(selector), (el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
        });
      const toasts = rects('.toast');
      const hud = rects('.hud-btn, .hud-scene');
      let hit = false;
      for (const t of toasts) {
        for (const h of hud) {
          if (t.left < h.right && t.right > h.left && t.top < h.bottom && t.bottom > h.top) hit = true;
        }
      }
      return { count: toasts.length, hit };
    });
    expect(overlap.count).toBeGreaterThan(0);
    expect(overlap.hit).toBe(false);

    await page.locator('[data-choice-id="c6_01_f"]').click();
    await dismissTitleIfPresent(page);
    await expect(game).toHaveAttribute('data-node-id', 'c6_solo_s1_01');
    await expectNoHorizontalOverflow(page);
  });
});
