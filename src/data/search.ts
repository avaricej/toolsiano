import type { Tool } from './tools.ts';
import type { Locale } from '../lib/i18n.ts';
import { searchIndex } from '../lib/search.ts';

// Build-time aliases supplement each translated card. Keep the browser independent
// of the source dictionary, and avoid indexing mentions of unsupported features.
const aliases: Record<Tool['slug'], Record<Locale, string>> = {
  'image-tools': {
    ru: 'фото фотографии фотографию изображение картинка картинки картинку конвертер конвертировать конвертация преобразовать изменить размер разрешение поменять формат обрезать обрезка повернуть поворот фильтры фон логотип водяной знак',
    en: 'photo photos picture pictures converter conversion convert format resolution resize rotate crop filters background logo watermark',
  },
  pdf: {
    ru: 'фото фотографию изображение изображений картинки картинку скан создать сделать сохранить конвертировать преобразовать webp',
    en: 'photo picture pictures create make convert conversion webp',
  },
  'page-replacer': {
    ru: 'объединить соединить склеить склейка слияние разделить разбить разрезать удалить извлечь повернуть поворот переставить страницы страницу файлы документов',
    en: 'combine join concatenate separate extract remove delete reorder rotate files documents',
  },
  'file-compressor': {
    ru: 'сжать сжимать сжатый уменьшить уменьшение размер вес оптимизировать оптимизация упаковать архив архиватор заархивировать фото фотографию изображение картинку jpg png webp',
    en: 'compress compression compressor shrink reduce optimize size zip archive photos pictures jpg png webp',
  },
  'meta-remover': {
    ru: 'удалить убрать стереть очистить посмотреть проверить метаданные геометки геолокация координаты данные фото фотографии',
    en: 'remove strip delete clean clear check view metadata tags location geotags coordinates photos',
  },
  password: {
    ru: 'создать сделать сгенерировать надежный сложный безопасный пароли пароль',
    en: 'generate create make strong secure random passwords',
  },
  qr: {
    ru: 'создать сделать сгенерировать код ссылка ссылку визитка контакт вайфай qrcode',
    en: 'generate create make link contact qrcode',
  },
  'pdf-export': {
    ru: 'извлечь получить сохранить конвертер конвертировать преобразовать изображение картинка картинки картинку экспорт текста страницы',
    en: 'convert converter conversion extract export image picture pictures pages',
  },
  'scan-tools': {
    ru: 'скан сканы выровнять обрезать улучшить документ фото фотография изображение',
    en: 'scans straighten deskew rotate enhance improve document photo image',
  },
  'qr-reader': {
    ru: 'сканер сканировать считать распознать расшифровать чтение прочитать фото скриншот qrcode',
    en: 'read scan scanner decode reader screenshot photo qrcode',
  },
  'pdf-watermark': {
    ru: 'добавить поставить нанести водяные знаки нумерация пронумеровать номера страниц штамп',
    en: 'add logo stamp watermark numbering page numbers',
  },
};

export function catalogSearchIndex(slug: string, locale: Locale, cardText: string) {
  const extra = aliases[slug as Tool['slug']];
  if (!extra) throw new Error('Missing search keywords for ' + slug);
  return searchIndex(cardText + ' ' + extra[locale]);
}
