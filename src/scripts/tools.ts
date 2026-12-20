import { t } from '../lib/i18n.ts';
import { status, resultActions } from '../lib/ui.ts';
const slug = document.querySelector<HTMLElement>('[data-tool]')?.dataset.tool;
const language = document.querySelector<HTMLAnchorElement>('#language-switch')!;
const dialog = document.querySelector<HTMLDialogElement>('#language-dialog')!;

// Inspect only the current page. No copy of a file, password or field is kept for the switch.
function hasWork() {
  if (
    document.querySelector(
      '#files[data-loaded], .dropzone[aria-busy="true"], #file-list .file-row, #page-list .page-tile, #results a, #qr-preview canvas, #cancel-job:not([hidden])',
    )
  )
    return true;
  if (document.getElementById('wm-file-name')?.textContent) return true;
  return Array.from(
    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      '#tool-controls textarea, #tool-controls input:not([type]), #tool-controls input:is([type=text],[type=tel],[type=email],[type=password],[type=file])',
    ),
  ).some((field) => field.value !== '');
}
language.addEventListener('click', (event) => {
  if (
    event.defaultPrevented ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    !hasWork()
  )
    return;
  event.preventDefault();
  if (!dialog.open) dialog.showModal();
});
document.getElementById('language-stay')!.addEventListener('click', () => dialog.close());
document.getElementById('language-continue')!.addEventListener('click', () => {
  dialog.close();
  location.assign(language.href);
});

async function init() {
  switch (slug) {
    case 'image-tools':
    case 'meta-remover':
      return (await import('./tools/images.ts')).init(slug);
    case 'pdf':
    case 'page-replacer':
    case 'file-compressor':
      return (await import('./tools/pdf.ts')).init(slug);
    case 'password':
    case 'qr':
      return (await import('./tools/generators.ts')).init(slug);
    case 'qr-reader':
    case 'scan-tools':
    case 'pdf-export':
    case 'pdf-watermark':
      return (await import('./tools/extra.ts')).init(slug);
  }
}
init()
  .then(() => {
    resultActions();
    const controls = document.getElementById('tool-controls') as HTMLFieldSetElement;
    controls.disabled = false;
    document.getElementById('tool-loading')!.hidden = true;
    document.querySelector<HTMLElement>('[data-tool]')!.dataset.ready = 'true';
  })
  .catch((e) => {
    document.getElementById('tool-loading')!.hidden = true;
    status(t('Не удалось загрузить инструмент. ') + (e instanceof Error ? e.message : ''), true);
  });
