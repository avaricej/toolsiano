import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
const directory = path.resolve(process.argv[2] || 'work/desktop-packages');
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Expected a stable release version');
const history = JSON.parse(await readFile('src/data/changelog.json', 'utf8'));
const entry = history.find((item) => item.version === version);
if (!entry) throw new Error('Add release notes to the changelog before preparing a release');
const checksums = [];
for (const architecture of ['x64', 'x86']) {
  const name = `Toolsiano_${version}_windows_${architecture}.exe`;
  const hash = createHash('sha256')
    .update(await readFile(path.join(directory, name)))
    .digest('hex');
  const expected = (await readFile(path.join(directory, name + '.sha256'), 'utf8'))
    .trim()
    .split(/\s+/)[0];
  if (hash !== expected) throw new Error(`Checksum mismatch: ${name}`);
  checksums.push(`${hash}  ${name}`);
}
const sourceName = 'toolsiano-source.zip';
const sourceHash = createHash('sha256')
  .update(await readFile(path.join(directory, sourceName)))
  .digest('hex');
checksums.push(`${sourceHash}  ${sourceName}`);
await writeFile(path.join(directory, 'SHA256SUMS.txt'), checksums.join('\n') + '\n');
const notes = `# Toolsiano ${version}

## Русский

${entry.changes.map((item) => '- ' + item.ru).join('\n')}

Для Windows 10 и 11 доступна версия x64. Для 32-разрядной Windows 10 выберите x86. Установщики включают WebView2 для установки без интернета. Обновление выполняется вручную.

**Сборки не подписаны.** Суммы SHA-256 позволяют проверить целостность файлов и не заменяют цифровую подпись. Не отключайте защиту Windows.

## English

${entry.changes.map((item) => '- ' + item.en).join('\n')}

Use x64 for Windows 10 or 11. For 32-bit Windows 10, choose x86. Both installers include WebView2 for offline installation. Updates are manual.

**Unsigned builds.** SHA-256 checksums verify file integrity and do not replace a code signature. Keep Windows security features enabled.

## Source and licenses

Toolsiano is licensed under MIT. Third-party notices are bundled with the app. SHA256SUMS.txt covers both installers and the source archive.
`;
await writeFile(path.join(directory, 'RELEASE_NOTES.md'), notes);
console.log(
  'Before publishing, test installation, upgrade and uninstall on clean Windows systems.',
);
console.log(
  `Prepared ${version}: verified two installers, source checksum and bilingual draft notes. Nothing published.`,
);
