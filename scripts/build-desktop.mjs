import { spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir, readdir, cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { parseHTML } from 'linkedom';
import { preferredDesktopLocale } from '../src/lib/runtime.ts';
import { createHash } from 'node:crypto';
import { nativeLicenses } from './native-licenses.mjs';
import { simplifyDesktop, prepareDesktopLinks } from './desktop-layout.mjs';
const root = path.resolve(import.meta.dirname, '..');
const work = path.join(root, 'work');
const output = path.join(work, 'desktop-dist');
const webOutput = path.join(work, 'desktop-web-dist');
if (!output.startsWith(work + path.sep)) throw new Error('Desktop output must stay inside work');
const notices = await nativeLicenses(root);
for (const args of [
  ['scripts/astro.mjs', 'build', '--outDir', webOutput],
  ['scripts/finalize.mjs'],
]) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', TOOLSIANO_DIST: webOutput },
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await writeFile(path.join(output, 'native-licenses.txt'), notices);
for (const name of [
  'en',
  'ru',
  '_astro',
  'icons',
  'pdfjs',
  'favicon.svg',
  'theme.js',
  'desktop.css',
  'desktop-preferences.js',
  'toolsiano-source.zip',
  'third-party-licenses.txt',
  'build-info.json',
])
  await cp(path.join(webOutput, name), path.join(output, name), { recursive: true });

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(file);
      continue;
    }
    if (!entry.name.endsWith('.html')) continue;
    const { document } = parseHTML(await readFile(file, 'utf8'));
    const en = document.documentElement.lang === 'en';
    document.documentElement.dataset.runtime = 'desktop';
    const page = path.basename(path.dirname(file));
    simplifyDesktop(document, process.env.TOOLSIANO_DESKTOP_ARCH || 'x64', page);
    for (const node of document.querySelectorAll(
      'meta[property^="og:"],meta[name="twitter:card"],link[rel="manifest"],link[rel="canonical"],link[hreflang],#offline-dialog,#offline-install,a[href$="/download/"]:not([data-updates-download])',
    ))
      node.remove();
    const local = document.querySelector('.local-pill');
    if (local) local.textContent = en ? 'Offline desktop app' : 'Офлайн-приложение';
    const footnote = document.querySelector('.footnote');
    if (footnote)
      footnote.textContent = en
        ? 'All tools and libraries are included. No internet connection is needed to process files.'
        : 'Все инструменты и библиотеки включены. Для обработки файлов интернет не нужен.';
    if (page === 'libraries') {
      const paragraph = document.createElement('p');
      const link = document.createElement('a');
      link.href = '/native-licenses.txt';
      link.setAttribute('download', 'toolsiano-native-licenses.txt');
      link.textContent = en
        ? 'Native dependency licenses (Rust / Tauri)'
        : 'Лицензии нативных зависимостей (Rust / Tauri)';
      paragraph.append(link);
      document.querySelector('main article').append(paragraph);
    }
    prepareDesktopLinks(document);
    await writeFile(file, '<!doctype html>\n' + document.documentElement.outerHTML);
  }
}
await walk(output);
const choose = preferredDesktopLocale.toString();
await writeFile(
  path.join(output, 'desktop-start.js'),
  `let saved=null;try{saved=localStorage.getItem('toolsiano-language')}catch{};const choose=${choose};const lang=choose(saved,navigator.language,window.__TOOLSIANO_INSTALLER_LANGUAGE__||null);location.replace('/'+lang+'/index.html');`,
);
await writeFile(
  path.join(output, 'index.html'),
  '<!doctype html><html lang="en" data-runtime="desktop"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Toolsiano</title><script src="/desktop-start.js" defer></script></head><body><a href="/en/index.html">English</a> · <a href="/ru/index.html">Русский</a></body></html>',
);
const files = {};
async function hashFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await hashFiles(file);
    else if (entry.name !== 'build-info.json')
      files[path.relative(output, file).replaceAll('\\', '/')] = createHash('sha256')
        .update(await readFile(file))
        .digest('hex');
  }
}
await hashFiles(output);
const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
await writeFile(
  path.join(output, 'build-info.json'),
  JSON.stringify(
    {
      version,
      runtime: 'desktop',
      release: createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 16),
      files,
    },
    null,
    2,
  ),
);
console.log(
  'Desktop frontend ready: work/desktop-dist (both languages, no service worker or web download UI).',
);
