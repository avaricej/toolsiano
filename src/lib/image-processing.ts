import { t } from './i18n.ts';
import { toBlob } from './ui.ts';
import { yieldUI } from './resources.ts';
export async function encodeTarget(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
  targetKB: number,
) {
  let blob = await toBlob(canvas, type, quality);
  if (!targetKB || blob.size <= targetKB * 1024) return { blob, hit: true };
  if (type === 'image/png') return { blob, hit: false };
  let low = 0.08,
    high = quality,
    best: Blob | null = null;
  for (let i = 0; i < 6; i++) {
    const q = (low + high) / 2;
    const next = await toBlob(canvas, type, q);
    if (next.size <= targetKB * 1024) {
      best = next;
      low = q;
    } else {
      high = q;
      if (next.size < blob.size) blob = next;
    }
    await yieldUI();
  }
  return { blob: best || blob, hit: !!best };
}
export function stripJpeg(bytes: Uint8Array) {
  const invalid = () => new Error(t('Некорректный JPEG'));
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw invalid();
  const out = new Uint8Array(bytes.length);
  out.set(bytes.subarray(0, 2));
  let written = 2;
  let i = 2;
  let sawScan = false;
  while (i + 1 < bytes.length) {
    if (bytes[i++] !== 0xff) throw invalid();
    while (bytes[i] === 0xff) i++; // Marker padding.
    const start = i - 1;
    const marker = bytes[i++];
    if (marker === 0xd9) {
      if (!sawScan) throw invalid();
      out.set([0xff, 0xd9], written);
      return out.subarray(0, written + 2); // Discard anything following EOI.
    }
    if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd8) || i + 2 > bytes.length)
      throw invalid();
    const length = (bytes[i] << 8) | bytes[i + 1];
    if (length < 2 || i + length > bytes.length) throw invalid();
    i += length;
    if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) continue; // APPn, COM
    if (marker === 0xda) {
      sawScan = true;
      // A progressive JPEG has several scans. Keep compressed bytes, including
      // stuffed FF 00 and restart markers, then resume parsing the next segment.
      while (i < bytes.length) {
        i = bytes.indexOf(0xff, i);
        if (i < 0) throw invalid();
        while (bytes[i + 1] === 0xff) i++;
        const next = bytes[i + 1];
        if (next !== 0x00 && next !== 0x01 && !(next >= 0xd0 && next <= 0xd7)) break;
        i += 2;
      }
    }
    out.set(bytes.subarray(start, i), written);
    written += i - start;
  }
  throw invalid();
}
export function stripPng(bytes: Uint8Array) {
  const chunks = [bytes.subarray(0, 8)];
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let i = 8;
  const keep = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'sRGB', 'gAMA', 'cHRM']);
  while (i + 12 <= bytes.length) {
    const n = d.getUint32(i),
      end = i + n + 12;
    if (end > bytes.length) throw new Error(t('Некорректный PNG'));
    const type = String.fromCharCode(...bytes.subarray(i + 4, i + 8));
    if (type === 'acTL') throw new Error(t('Анимированный PNG: используйте обычное изображение'));
    if (keep.has(type)) chunks.push(bytes.subarray(i, end));
    i = end;
    if (type === 'IEND') return join(chunks);
  }
  throw new Error(t('Некорректный PNG'));
}
function join(chunks: Uint8Array[]) {
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}
