import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';
import { prepareDesktopLinks, simplifyDesktop } from '../scripts/desktop-layout.mjs';
import { safeFilename } from '../src/lib/runtime.ts';
import { initDesktop } from '../src/scripts/desktop.ts';

test('desktop result names keep the extension, operation and valid Unicode within 200 UTF-16 units', () => {
  for (const suffix of [
    '-edited.png',
    '-clean.jpg',
    '-compressed.jpg',
    '-optimized.pdf',
    '.AVIF',
  ]) {
    const name = 'я'.repeat(192) + suffix;
    const result = safeFilename(name);
    assert.ok(result.endsWith(suffix));
    assert.equal(result.length, Math.min(200, name.length));
  }
  const emoji = safeFilename('x'.repeat(188) + '🖼️-edited.png');
  assert.equal(emoji, 'x'.repeat(188) + '-edited.png');
  assert.equal(safeFilename('C:\\folder\\test?.pdf'), 'test_.pdf');
  assert.equal(safeFilename('... '), 'toolsiano-result');
  assert.equal(safeFilename('a'.repeat(250)), 'a'.repeat(200));
});

function desktopPage(lang: string, architecture: string, page: string) {
  const { document } = parseHTML(
    '<html lang="' +
      lang +
      '"><head></head><body>' +
      '<aside class="sidebar" id="sidebar"><a class="nav-link" href="/' +
      lang +
      '/security/">Privacy</a></aside>' +
      '<span class="breadcrumb"><strong>All tools</strong></span>' +
      '<a id="language-switch" lang="en" href="/en/privacy/">EN</a>' +
      '<main><article><p>Web only</p><a href="mailto:contact@example.com">Contact</a>' +
      '<a href="/' +
      lang +
      '/download/">Download</a><a href="/build-info.json">Hashes</a>' +
      '<a href="/' +
      lang +
      '/about/#app-updates">Updates</a></article></main>' +
      '<footer><a href="/' +
      lang +
      '/security/">Privacy</a></footer></body></html>',
  );
  simplifyDesktop(document, architecture, page);
  prepareDesktopLinks(document);
  return document;
}

test('native Privacy routes to the local policy and links to the limits for this architecture', () => {
  for (const lang of ['ru', 'en']) {
    const privacy = desktopPage(lang, 'x86', 'privacy');
    for (const selector of ['.sidebar a', 'footer a'])
      assert.equal(
        privacy.querySelector(selector)?.getAttribute('href'),
        '/' + lang + '/privacy/index.html',
      );
    assert.equal(privacy.querySelector('.sidebar a')?.getAttribute('aria-current'), 'page');
    assert.ok(privacy.querySelector('main a[href="/' + lang + '/security/index.html"]'));
    assert.ok(privacy.querySelector('main a[href="mailto:contact@example.com"]'));
    assert.doesNotMatch(privacy.querySelector('main')!.textContent!, /Web only/);
    const small = desktopPage(lang, 'x86', 'security');
    const full = desktopPage(lang, 'x64', 'security');
    const text = small.querySelector('main')!.textContent!;
    assert.match(text, /15 (files|файлов).*50 (MB|МБ).*12 (MP|Мп).*50 (PDF pages|страниц PDF)/);
    assert.doesNotMatch(text, /100|30 |24 |Web only|браузер|вкладк|browser|tab\b/i);
    assert.match(
      full.querySelector('main')!.textContent!,
      /30 (files|файлов).*100 (MB|МБ).*24 (MP|Мп).*100 (PDF pages|страниц PDF)/,
    );
    assert.ok(small.querySelector('main a[href="/' + lang + '/privacy/index.html"]'));
    const history = desktopPage(lang, 'x64', 'changelog');
    assert.ok(history.querySelector('main a[href="https://toolsiano.ru/' + lang + '/download/"]'));
    assert.ok(history.querySelector('main a[href="/' + lang + '/about/index.html#app-updates"]'));
    assert.ok(history.querySelector('main a[download="build-info.json"]'));
  }
});

test('cancelling a desktop language switch keeps the last opened language', () => {
  const originals = ['document', 'localStorage'].map(
    (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
  );
  const saved = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { setItem: (key: string, value: string) => saved.set(key, value) },
  });
  try {
    for (const lang of ['ru', 'en']) {
      const document = desktopPage(lang, 'x64', 'privacy');
      Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
      initDesktop(() => {});
      assert.equal(saved.get('toolsiano-language'), lang);
      const toggle = document.querySelector('#language-switch')!;
      toggle.addEventListener('click', (event) => event.preventDefault());
      toggle.dispatchEvent(
        new document.defaultView!.Event('click', { cancelable: true, bubbles: true }),
      );
      assert.equal(saved.get('toolsiano-language'), lang);
    }
  } finally {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});

test('the package, desktop manifests and first bilingual changelog entry agree on the version', async () => {
  const read = (path: string) => readFile(new URL('../' + path, import.meta.url), 'utf8');
  const { version } = JSON.parse(await read('package.json'));
  const lock = JSON.parse(await read('package-lock.json'));
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
  assert.equal(JSON.parse(await read('src-tauri/tauri.conf.json')).version, version);
  for (const path of ['src-tauri/Cargo.toml', 'src-tauri/Cargo.lock']) {
    const manifest = await read(path);
    assert.equal(manifest.match(/name = "toolsiano-desktop"\s+version = "([^"]+)"/)?.[1], version);
  }
  const [entry] = JSON.parse(await read('src/data/changelog.json'));
  assert.equal(entry.version, version);
  assert.ok(entry.changes.length);
  for (const change of entry.changes) assert.ok(change.ru && change.en);
});
