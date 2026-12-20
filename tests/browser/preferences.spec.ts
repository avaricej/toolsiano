import { test, expect } from '@playwright/test';

test('switching language protects unsaved fields and files without persisting them', async ({
  page,
}) => {
  await page.goto('/ru/qr/');
  await expect(page.locator('[data-tool]')).toHaveAttribute('data-ready', 'true');
  const link = page.locator('#language-switch');
  const dialog = page.locator('#language-dialog');
  const example = 'TEST-PRIVATE-TEXT';
  await page.locator('#qr-text').fill(example);
  await link.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText(example);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('#qr-text')).toHaveValue(example);
  await link.click();
  await page.locator('#language-continue').click();
  await expect(page).toHaveURL(/\/en\/qr\/$/);
  await expect(page.locator('#qr-text')).toHaveValue('');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    example,
  );
  await page.goto('/en/pdf/');
  await expect(page.locator('[data-tool]')).toHaveAttribute('data-ready', 'true');
  await page.locator('#files').setInputFiles('tests/fixtures/progressive.jpg');
  await expect(page.locator('#file-list .file-row')).toHaveCount(1);
  await link.click();
  await page.locator('#language-stay').click();
  await expect(page.locator('#file-list .file-row')).toHaveCount(1);
  await page.locator('#file-list button').last().click();
  await link.click();
  await expect(page).toHaveURL(/\/ru\/pdf\/$/);
});

test('system theme updates live, explicit preference persists, and system mode can be restored', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/en/');
  const theme = page.getByRole('combobox', { name: 'Color theme' });
  await expect(theme).toHaveValue('system');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await theme.selectOption('light');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(theme).toHaveValue('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await theme.selectOption('system');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/ru/');
  await expect(page.getByRole('combobox', { name: 'Тема оформления' })).toHaveValue('system');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('system theme works when preference storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Storage blocked');
      },
    });
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/en/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('combobox', { name: 'Color theme' }).selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('#toast')).toContainText('browser blocked saving');
});
