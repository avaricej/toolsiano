// Use the same normalization for the static catalog and the local search field.
function words(text: string) {
  const normalized = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/wi[- ]fi/g, 'wifi');
  return (normalized.match(/[\p{L}\p{N}]+/gu) || []).map((word) => {
    if (word === 'jpeg' || word === 'джипег') return 'jpg';
    if (word === 'пдф') return 'pdf';
    if (word === 'куар' || word === 'кьюар') return 'qr';
    return word;
  });
}

export function searchIndex(text: string) {
  return [...new Set(words(text))].join(' ');
}

const connectors = new Set([
  'в', 'из', 'с', 'на', 'для', 'и', 'to', 'from', 'in', 'a', 'the', 'of', 'and',
]);
const imageFormats = new Set(['jpg', 'png', 'webp', 'avif', 'svg']);
export function matchesSearch(index: string, query: string, slug?: string) {
  if (!query.trim()) return true;
  const terms = words(query);
  const available = words(index);
  // The image editor, PDF import and PDF export mention overlapping formats.
  // Respect an explicit conversion direction without hiding e.g. «штамп в PDF».
  const to = terms.findIndex((term) => term === 'в' || term === 'to');
  if (to > 0 && to < terms.length - 1) {
    const source = terms[to - 1];
    const target = terms[to + 1];
    const image = (term: string) =>
      imageFormats.has(term) || /^(фото|изображени|картин|photo|image|picture)/.test(term);
    if (image(source) && target === 'pdf' && slug !== 'pdf') return false;
    if (
      source === 'pdf' &&
      (image(target) || /^(текст|text|txt)$/.test(target)) &&
      slug !== 'pdf-export'
    ) return false;
    if (imageFormats.has(source) && imageFormats.has(target) && slug !== 'image-tools')
      return false;
  }
  const required = terms.filter((term) => !connectors.has(term));
  return (
    required.length > 0 &&
    required.every((term) => available.some((word) => word.startsWith(term)))
  );
}
