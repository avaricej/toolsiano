export function isDesktop() {
  return typeof document !== 'undefined' && document.documentElement.dataset.runtime === 'desktop';
}

export function preferredDesktopLocale(
  saved: string | null,
  language: string,
  installer: string | null = null,
) {
  if (saved === 'ru' || saved === 'en') return saved;
  if (installer === 'ru' || installer === 'en') return installer;
  return /^ru(?:-|$)/i.test(language) ? 'ru' : 'en';
}

export function safeFilename(name: string) {
  const filename = name
    .split(/[/\\]/)
    .pop()!
    .replace(/[<>:"|?*\x00-\x1f]/g, '_')
    .replace(/[. ]+$/, '');
  if (filename.length <= 200) return filename || 'toolsiano-result';
  // Leave room for both the operation suffix and extension in the Windows save dialog.
  const ending =
    filename.match(/(?:-(?:edited|clean|compressed|optimized))?\.[a-z0-9]{1,16}$/i)?.[0] || '';
  const stem = filename
    .slice(0, filename.length - ending.length)
    .slice(0, 200 - ending.length)
    .replace(/[\ud800-\udbff]$/, '')
    .replace(/[. ]+$/, '');
  return (stem || 'toolsiano-result') + ending;
}
