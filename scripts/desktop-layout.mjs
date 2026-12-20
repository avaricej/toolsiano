import { siteOrigin } from './site.mjs';

export function prepareDesktopLinks(document) {
  const lang = document.documentElement.lang;
  for (const anchor of document.querySelectorAll('a[href]')) {
    const href = anchor.getAttribute('href');
    if (anchor.hasAttribute('data-updates-download')) {
      anchor.setAttribute('href', new URL(`/${lang}/download/`, siteOrigin).href);
    } else if (href.startsWith('/') && !href.startsWith('//')) {
      const url = new URL(href, 'https://tauri.localhost');
      if (url.pathname.endsWith('/')) url.pathname += 'index.html';
      if (url.pathname === '/build-info.json') anchor.setAttribute('download', 'build-info.json');
      anchor.setAttribute('href', url.pathname + url.search + url.hash);
    }
  }
}

function desktopHelp(document, page, architecture) {
  const lang = document.documentElement.lang;
  const en = lang === 'en';
  const security = en ? 'Data protection and limits' : 'Защита данных и ограничения';
  const privacy = en ? 'Privacy' : 'Приватность';
  for (const anchor of document.querySelectorAll('.sidebar a, footer a')) {
    if (anchor.getAttribute('href') !== `/${lang}/security/`) continue;
    anchor.setAttribute('href', `/${lang}/privacy/`);
    if (page === 'privacy' && anchor.classList.contains('nav-link')) {
      anchor.setAttribute('aria-current', 'page');
      anchor.classList.add('selected');
    }
  }
  if (page === 'changelog') {
    // Keep the contextual download link, which will open in the system browser.
    document.querySelector('main a[href$="/download/"]')?.setAttribute('data-updates-download', '');
  }
  if (page !== 'security' && page !== 'privacy') return;
  const breadcrumb = document.querySelector('.breadcrumb strong');
  if (breadcrumb) breadcrumb.textContent = page === 'privacy' ? privacy : security;
  const article = document.querySelector('main article');
  const contact = article.querySelector('a[href^="mailto:"]');
  article.replaceChildren();
  const add = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    article.append(node);
    return node;
  };
  const link = (slug, label) => {
    const anchor = document.createElement('a');
    anchor.setAttribute('href', `/${lang}/${slug}/`);
    anchor.textContent = label;
    add('p', '').append(anchor);
  };
  if (page === 'privacy') {
    add('h1', en ? 'Desktop app privacy' : 'Приватность приложения');
    add(
      'p',
      en
        ? 'Toolsiano processes files and text on this device. The app does not upload your data, collect usage statistics or assign an installation ID.'
        : 'Toolsiano обрабатывает файлы и текст на этом устройстве. Приложение не отправляет ваши данные на сервер, не собирает статистику использования и не создаёт идентификатор установки.',
    );
    add('h2', en ? 'Local storage' : 'Локальное хранение');
    add(
      'p',
      en
        ? 'The app remembers your theme and language on this device. The navigation layout lasts for the current session. Save your results before leaving a tool, changing language or closing the app.'
        : 'Тема и язык сохраняются на устройстве. Приложение запоминает вид бокового меню до конца сеанса. Сохраните результат перед сменой языка, переходом в другой инструмент или закрытием приложения.',
    );
    add('h2', en ? 'File access' : 'Доступ к файлам');
    add(
      'p',
      en
        ? 'Choose files in the system dialog or drag them into the app. The app has no general permission to read your file system. You choose where to save each result.'
        : 'Вы выбираете файлы в системном окне или перетаскиваете их в приложение. У приложения нет общего разрешения на чтение файловой системы. Вы сами выбираете место сохранения каждого результата.',
    );
    add('h2', en ? 'External services' : 'Внешние сервисы');
    add(
      'p',
      en
        ? 'There are no background update checks. External links open in your default browser and email links open a draft in your email app. Each service has its own privacy policy. GitHub counts installer downloads. These figures do not indicate how many people install or use the app.'
        : 'Приложение не проверяет обновления в фоне. Внешние ссылки открываются в системном браузере, а ссылки на почту создают черновик письма. У каждого сервиса своя политика приватности. GitHub учитывает скачивания установщиков. По этим данным нельзя определить число установок или пользователей.',
    );
    link('security', security);
    if (contact) {
      add('h2', en ? 'Contact' : 'Контакты');
      add('p', '').append(contact);
    }
  } else {
    add('h1', security);
    add(
      'p',
      en
        ? 'All tools and libraries are included in the app. File processing, password generation and QR tools work without an internet connection.'
        : 'Все инструменты и библиотеки входят в состав приложения. Обработка файлов, создание паролей и работа с QR-кодами доступны без интернета.',
    );
    add('h2', en ? 'Processing limits' : 'Ограничения обработки');
    add('p', desktopLimits(en, architecture));
    add(
      'p',
      en
        ? 'Large jobs may still exceed available memory. Files are processed one at a time. PDF thumbnails load as you scroll.'
        : 'Даже в этих пределах устройству может не хватить памяти. Файлы обрабатываются по очереди. Миниатюры страниц PDF загружаются при прокрутке.',
    );
    add('h2', en ? 'What local processing protects' : 'Границы защиты');
    add(
      'p',
      en
        ? 'Local processing cannot protect against malware on your device. The operating system manages the clipboard and saved files. Removing metadata leaves visible information in an image. A watermark does not erase PDF text or act as a digital signature.'
        : 'Локальная обработка не защищает от вредоносных программ на устройстве. Буфер обмена и сохранённые файлы находятся под управлением операционной системы. Удаление метаданных не скрывает видимые сведения на изображении. Водяной знак не удаляет текст PDF и не является электронной подписью.',
    );
    add('h2', en ? 'Clearing results' : 'Очистка результатов');
    add(
      'p',
      en
        ? 'Clear results to remove processed files from the list. Closing the app stops processing. Files saved to disk remain until you delete them.'
        : 'Очистка результатов убирает обработанные файлы из списка. Закрытие приложения останавливает обработку. Сохранённые на диске файлы остаются на месте, пока вы их не удалите.',
    );
    link('privacy', privacy);
  }
  link(
    'libraries',
    en ? 'Libraries, licenses and source code' : 'Библиотеки, лицензии и исходный код',
  );
}

function desktopLimits(en, architecture) {
  const x86 = architecture === 'x86';
  const { count, mb, mp, pages } = x86
    ? { count: 15, mb: 50, mp: 12, pages: 50 }
    : { count: 30, mb: 100, mp: 24, pages: 100 };
  const prefix = x86 ? 'Windows x86 · ' : '';
  return (
    prefix +
    (en
      ? `Up to 25 MB per file, ${count} files and ${mb} MB of input per task. Up to ${mp} MP per image, ${pages} PDF pages and ${mb} MB of results.`
      : `До 25 МБ на файл, ${count} файлов и ${mb} МБ исходных данных на задание. До ${mp} Мп на изображение, ${pages} страниц PDF и ${mb} МБ результатов.`)
  );
}

// Keep web-specific terminology out of the desktop instructions. Leave the
// history of releases and references to browser tests in the source docs intact.
function desktopInstructions(node, en) {
  if (node.nodeType === 3) {
    const text = node.textContent;
    node.textContent = en
      ? text
          .replaceAll('Local in your browser', 'Local on your device')
          .replaceAll('in your browser', 'in the app')
          .replaceAll('in the browser', 'in the app')
          .replaceAll("your browser's Web Crypto API", 'the Web Crypto API')
          .replaceAll('If the browser cannot open AVIF', 'If the app cannot open AVIF')
          .replaceAll('your browser, device memory', 'available memory')
          .replaceAll('built-in browser capabilities', 'built-in features')
          .replaceAll('browser format support', 'supported formats')
          .replaceAll(
            'Code and libraries are served from this same site.',
            'Code and libraries are included in the app.',
          )
          .replaceAll('in this tab’s memory', 'in app memory')
          .replaceAll('Close the tab', 'Close the app')
          .replaceAll('Works offline*', 'Works offline')
      : text
          .replaceAll('Локально в браузере', 'Локально на устройстве')
          .replaceAll('в браузере', 'в приложении')
          .replaceAll('Web Crypto вашего браузера', 'Web Crypto')
          .replaceAll('Если браузер не открывает AVIF', 'Если приложение не открывает AVIF')
          .replaceAll('от браузера, памяти устройства', 'от доступной памяти')
          .replaceAll('встроенные возможности браузера', 'встроенные возможности приложения')
          .replaceAll('поддержка форматов браузером', 'поддержка форматов')
          .replaceAll(
            'Исполняемый код и библиотеки загружаются с этого же сайта.',
            'Код и библиотеки входят в состав приложения.',
          )
          .replaceAll('в памяти этой вкладки', 'в памяти приложения')
          .replaceAll('Закройте вкладку', 'Закройте приложение')
          .replaceAll('Работает офлайн*', 'Работает офлайн');
  } else if (!['SCRIPT', 'STYLE'].includes(node.nodeName)) {
    for (const child of [...node.childNodes]) desktopInstructions(child, en);
  }
}

// Applied only to the native package. Web templates and their SEO content stay intact.
export function simplifyDesktop(document, architecture = 'x64', page = '') {
  const en = document.documentElement.lang === 'en';
  document.documentElement.dataset.architecture = architecture;
  desktopHelp(document, page, architecture);
  if (!['changelog', 'privacy', 'security', 'libraries'].includes(page))
    desktopInstructions(document.body, en);
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/desktop.css';
  document.head.append(style);
  const preferences = document.createElement('script');
  preferences.src = '/desktop-preferences.js';
  document.head.prepend(preferences);
  function disclosure(nodes, label, settings = true) {
    nodes = nodes.filter(Boolean);
    if (!nodes.length) return;
    const details = document.createElement('details');
    details.className = settings ? 'desktop-details desktop-settings' : 'desktop-details';
    const summary = document.createElement('summary');
    summary.textContent = label;
    details.append(summary);
    nodes[0].before(details);
    nodes.forEach((node) => details.append(node));
    return details;
  }
  const field = (id) => document.getElementById(id)?.closest('.field');
  const slug = document.querySelector('[data-tool]')?.dataset.tool;
  if (slug === 'image-tools') {
    disclosure(
      [
        'image-rotate',
        'image-crop',
        'image-filter',
        'image-background',
        'image-background-color',
      ].map(field),
      en ? 'Rotate, crop, filters and background' : 'Поворот, обрезка, фильтры и фон',
    );
    const watermark = document.getElementById('watermark-controls');
    if (watermark) {
      watermark.querySelector('legend')?.classList.add('sr-only');
      disclosure([watermark], en ? 'Watermark' : 'Водяной знак');
    }
  }
  if (slug === 'pdf-watermark')
    disclosure(
      [document.getElementById('wm-settings')],
      en ? 'Position and appearance' : 'Положение и оформление',
    );
  if (slug === 'qr') disclosure([field('qr-level')], en ? 'Error correction' : 'Коррекция ошибок');

  const docs = document.querySelector('.tool-docs');
  if (docs)
    disclosure(
      [docs],
      en ? 'Help, limitations and libraries' : 'Справка, ограничения и библиотеки',
      false,
    );
  const controls = document.getElementById('tool-controls');
  if (controls) {
    const process = controls.querySelector('#process');
    if (process) {
      const actions = document.createElement('div');
      actions.className = 'desktop-primary-actions';
      const upload = controls.querySelector('.dropzone');
      if (upload) upload.after(actions);
      else controls.insertBefore(actions, controls.children[1] || null);
      actions.append(process);
    }
    // Keep warnings next to their controls and dynamic notes where tools update them.
    // Only move the long static introductory image note into help.
    const note = [...controls.children].find((node) => node.matches('p.note') && !node.id);
    if (note && slug === 'image-tools') {
      const help = docs?.closest('details');
      if (help) help.append(note);
    }
  }
  for (const link of document.querySelectorAll('.sidebar .nav-link')) {
    const label = link.textContent
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\s*11$/, '');
    link.setAttribute('aria-label', label);
    link.setAttribute('title', label);
    const span = document.createElement('span');
    span.className = 'desktop-nav-text';
    for (const child of [...link.childNodes]) if (child.nodeType === 3) span.append(child);
    link.insertBefore(span, link.querySelector('.count'));
  }
  const button = document.createElement('button');
  button.id = 'desktop-sidebar-toggle';
  button.type = 'button';
  button.className = 'icon-button desktop-sidebar-toggle';
  button.setAttribute('aria-controls', 'sidebar');
  button.setAttribute('aria-expanded', 'true');
  button.setAttribute('aria-label', en ? 'Collapse navigation' : 'Свернуть навигацию');
  button.innerHTML =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h16"/></svg>';
  document.querySelector('.topbar-left')?.prepend(button);
  document.querySelector('.back-link')?.remove();
  document.querySelector('.tool-heading .privacy-strip')?.remove();
  document.querySelector('.hero-art')?.remove();
  document.querySelector('.trust-panel')?.remove();
  const heroTitle = document.querySelector('.hero h1');
  if (heroTitle) heroTitle.textContent = en ? 'What would you like to do?' : 'Что нужно сделать?';
  const heroDescription = document.querySelector('.hero-description');
  if (heroDescription)
    heroDescription.textContent = en
      ? 'Choose a tool. Files are processed locally, without the internet.'
      : 'Выберите инструмент. Файлы обрабатываются локально, без интернета.';
  document.querySelector('.hero .eyebrow')?.remove();
  document.querySelector('.hero-features')?.remove();
  if (architecture === 'x86') {
    const note = document.createElement('p');
    note.className = 'desktop-limit-note';
    note.textContent = desktopLimits(en, architecture);
    document.querySelector('.tool-heading')?.append(note);
  }
}
