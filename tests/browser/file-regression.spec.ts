import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import JSZip from 'jszip';
import QRCode from 'qrcode';

async function openTool(page: Page, slug: string) {
  await page.goto('/en/' + slug + '/');
  await expect(page.locator('[data-tool]')).toHaveAttribute('data-ready', 'true');
}

async function processAndDownload(page: Page) {
  await page.locator('#process').click();
  await expect(page.locator('#results a')).toHaveCount(1);
  const pending = page.waitForEvent('download');
  await page.locator('#results a').click();
  return readFile(await (await pending).path());
}

async function onePage(name: string, width: number) {
  const pdf = await PDFDocument.create();
  pdf.addPage([width, 400]);
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) };
}

test('a rejected PDF batch cannot add unseen pages to a saved document', async ({ page }) => {
  await openTool(page, 'page-replacer');
  const input = page.locator('#files');
  await input.setInputFiles(await onePage('previous.pdf', 200));
  await expect(page.locator('.page-tile')).toHaveCount(1);
  await input.setInputFiles([
    await onePage('private.pdf', 300),
    { name: 'invalid.pdf', mimeType: 'application/pdf', buffer: Buffer.from('bad PDF') },
  ]);
  await expect(page.locator('#tool-status')).toHaveClass(/error/);
  await expect(page.locator('.page-tile')).toHaveCount(1);
  const result = await PDFDocument.load(await processAndDownload(page));
  expect(result.getPages().map((p) => p.getWidth())).toEqual([200]);
});

test('scan replacements discard stale files after decode and validation errors', async ({
  page,
}) => {
  await openTool(page, 'scan-tools');
  const input = page.locator('#files');
  for (const kind of ['corrupt', 'oversized']) {
    await input.setInputFiles('tests/fixtures/progressive.jpg');
    await expect(page.locator('#scan-preview canvas')).toHaveCount(1);
    await expect(input).toHaveAttribute('data-loaded', '');
    await page.locator('#process').click();
    await expect(page.locator('#results a')).toHaveCount(1);
    if (kind === 'corrupt') {
      await input.setInputFiles({
        name: 'invalid.png',
        mimeType: 'image/png',
        buffer: Buffer.from('bad PNG'),
      });
    } else {
      await page.locator('.dropzone').evaluate((target) => {
        const transfer = new DataTransfer();
        transfer.items.add(
          new File([new Uint8Array(25 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }),
        );
        target.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer }));
      });
      await expect(page.locator('#tool-status')).toContainText('25 MB');
    }
    await expect(page.locator('#tool-status')).toHaveClass(/error/);
    await expect(input).not.toHaveAttribute('data-loaded', '');
    await expect(page.locator('#scan-preview canvas')).toHaveCount(0);
    await expect(page.locator('#results a')).toHaveCount(0);
    await page.locator('#process').click();
    await expect(page.locator('#tool-status')).toContainText('Choose a file first');
    await expect(page.locator('#results a')).toHaveCount(0);
  }
});

test('dark and light QR codes on transparent PNG are readable', async ({ page }) => {
  await openTool(page, 'qr-reader');
  for (const dark of ['#000000ff', '#ffffffff']) {
    const payload = 'transparent-QR-' + dark;
    const buffer = await QRCode.toBuffer(payload, {
      width: 300,
      color: { dark, light: '#ffffff00' },
    });
    await page.locator('#files').setInputFiles({ name: 'code.png', mimeType: 'image/png', buffer });
    await page.locator('#process').click();
    await expect(page.locator('#qr-decoded')).toHaveValue(payload);
    await expect(page.locator('#files')).toHaveAttribute('data-loaded', '');
    await page.locator('#qr-read-clear').click();
    await expect(page.locator('#files')).not.toHaveAttribute('data-loaded', '');
  }
});

test('transparent WebP pixels have a white background in PDF', async ({ page }) => {
  await openTool(page, 'pdf');
  await page.locator('#files').setInputFiles({
    name: 'transparent.webp',
    mimeType: 'image/webp',
    buffer: Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvB8ABEAcQERGIiP4HAA==', 'base64'),
  });
  const pdf = await PDFDocument.load(await processAndDownload(page));
  const images = pdf.context
    .enumerateIndirectObjects()
    .flatMap(([, stream]) =>
      stream instanceof PDFRawStream &&
      stream.dict.get(PDFName.of('Filter')) === PDFName.of('DCTDecode')
        ? [Buffer.from(stream.getContents()).toString('base64')]
        : [],
    );
  expect(images).toHaveLength(1);
  const rgb = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = 'data:image/jpeg;base64,' + source;
    await image.decode();
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }, images[0]);
  expect(Math.min(...rgb)).toBeGreaterThan(245);
});

test('ZIP mode compresses text and preserves the original bytes', async ({ page }) => {
  await openTool(page, 'file-compressor');
  await page.locator('#compress-mode').selectOption('zip');
  const buffer = Buffer.from('a line of compressible text\n'.repeat(500));
  await page.locator('#files').setInputFiles({ name: 'test.txt', mimeType: 'text/plain', buffer });
  const archive = await processAndDownload(page);
  expect(archive.length).toBeLessThan(buffer.length);
  const zip = await JSZip.loadAsync(archive);
  expect(await zip.file('01-test.txt')!.async('nodebuffer')).toEqual(buffer);
});
