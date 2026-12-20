import { test, expect } from '@playwright/test';

test('the catalog searches local aliases and compound tasks in either language', async ({ page }) => {
  const queries = {
    ru: [
      ['сжать PDF', 'file-compressor'],
      ['архив', 'file-compressor'],
      ['объединить ПДФ', 'page-replacer'],
      ['метаданные', 'meta-remover'],
      ['конвертер фото', 'image-tools'],
      ['фото в PDF', 'pdf'],
      ['PDF в JPEG', 'pdf-export'],
    ],
    en: [
      ['Compress PDF', 'file-compressor'],
      ['zip archive', 'file-compressor'],
      ['merge pdf', 'page-replacer'],
      ['remove metadata', 'meta-remover'],
      ['photo converter', 'image-tools'],
      ['JPEG to PDF', 'pdf'],
      ['PDF to JPG', 'pdf-export'],
    ],
  };
  for (const [locale, pairs] of Object.entries(queries)) {
    await page.goto('/' + locale + '/');
    const search = page.getByRole('searchbox');
    const visible = page.locator('.tool-card:visible');
    for (const [query, slug] of pairs) {
      await search.fill(query);
      await expect(visible, query).toHaveCount(1);
      await expect(visible).toHaveAttribute('href', '/' + locale + '/' + slug + '/');
    }
    await search.fill('JPEG');
    await expect(page.locator('.tool-card[href$="/image-tools/"]')).toBeVisible();
    await search.fill('OCR PDF');
    await expect(visible).toHaveCount(0);
    await expect(page.locator('#empty-search')).toBeVisible();
    await search.clear();
    await expect(visible).toHaveCount(11);
  }
});

test('offline copy opens the root, bookmarks with query strings and legacy URLs', async ({
  page,
  context,
}) => {
  await page.goto('/en/');
  await page.locator('#offline-install').click();
  await page.locator('#offline-save').click();
  await expect(page.locator('#offline-state')).toContainText('saved in this browser', {
    timeout: 60000,
  });
  await page.locator('#offline-close').click();
  await context.setOffline(true);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await page.getByRole('searchbox').fill('объединить PDF');
  await expect(page.locator('.tool-card:visible')).toHaveAttribute('href', '/ru/page-replacer/');
  for (const [path, lang, slug] of [
    ['/en/qr?ref=bookmark', 'en', 'qr'],
    ['/ru/image-tools/?ref=portfolio', 'ru', 'image-tools'],
    ['/tools/compressor/', 'ru', 'file-compressor'],
  ]) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('[data-tool]')).toHaveAttribute('data-tool', slug);
    await expect(page.locator('[data-tool]')).toHaveAttribute('data-ready', 'true');
  }
  await context.setOffline(false);
});
