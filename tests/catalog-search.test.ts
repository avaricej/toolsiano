import test from 'node:test';
import assert from 'node:assert/strict';
import { tools } from '../src/data/tools.ts';
import { catalogSearchIndex } from '../src/data/search.ts';
import { translate, type Locale } from '../src/lib/i18n.ts';
import { matchesSearch } from '../src/lib/search.ts';

function find(query: string, locale: Locale = 'ru') {
  return tools
    .filter((tool) => {
      const card = [tool.name, tool.description, tool.tag]
        .map((value) => translate(value, locale))
        .join(' ');
      return matchesSearch(catalogSearchIndex(tool.slug, locale, card), query, tool.slug);
    })
    .map((tool) => tool.slug);
}

test('catalog task aliases, case, punctuation, word order and word forms', () => {
  for (const [query, slug] of [
    ['СЖАТЬ     PDF', 'file-compressor'],
    ['архив', 'file-compressor'],
    ['пдф — объединить', 'page-replacer'],
    ['конвертер фото', 'image-tools'],
    ['метаданные', 'meta-remover'],
    ['надёжный пароль', 'password'],
    ['парол', 'password'],
    ['создать QR-код', 'qr'],
    ['прочитать куар', 'qr-reader'],
    ['выровнять скан', 'scan-tools'],
    ['штамп в PDF', 'pdf-watermark'],
  ]) assert.deepEqual(find(query), [slug], query);
  assert.ok(find('JPEG').includes('image-tools'));
  assert.ok(find('фото').includes('image-tools'));
  assert.ok(find('converter', 'en').includes('image-tools'));
  assert.deepEqual(find('merge pdf', 'en'), ['page-replacer']);
  assert.deepEqual(find('wi-fi QR', 'en'), ['qr']);
  assert.deepEqual(find('compress PDF', 'en'), ['file-compressor']);
  assert.deepEqual(find('photo converter', 'en'), ['image-tools']);
  assert.deepEqual(find('ZIP archive', 'en'), ['file-compressor']);
  assert.deepEqual(find('remove metadata', 'en'), ['meta-remover']);
  assert.equal(find('  ').length, tools.length);
  assert.deepEqual(find('OCR PDF'), []);
  assert.deepEqual(find('HEIC converter', 'en'), []);
  assert.deepEqual(find('удалить пароль PDF'), []);
});

test('explicit conversions respect input and output formats', () => {
  assert.deepEqual(find('фото в пдф'), ['pdf']);
  assert.deepEqual(find('PDF в JPEG'), ['pdf-export']);
  assert.deepEqual(find('PNG в JPEG'), ['image-tools']);
  assert.deepEqual(find('Jpeg to pdf', 'en'), ['pdf']);
  assert.deepEqual(find('PDF to JPG', 'en'), ['pdf-export']);
  assert.deepEqual(find('JPEG to PNG', 'en'), ['image-tools']);
  assert.deepEqual(find('AVIF to PDF', 'en'), []);
  assert.deepEqual(find('PDF to WEBP', 'en'), []);
});
