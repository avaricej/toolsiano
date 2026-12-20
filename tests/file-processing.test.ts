import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { stripJpeg } from '../src/lib/image-processing.ts';

test('progressive JPEG retains all scans but no inter-scan metadata or trailing data', () => {
  const original = readFileSync(new URL('fixtures/progressive.jpg', import.meta.url));
  const scan = Buffer.from([0xff, 0xda]);
  const second = original.indexOf(scan, original.indexOf(scan) + 2);
  assert.ok(second > 0);
  const annotated = Buffer.concat([
    original.subarray(0, second),
    Buffer.from([0xff, 0xe1, 0, 8]),
    Buffer.from('hidden'),
    original.subarray(second, -2),
    Buffer.from([0xff, 0xfe, 0, 9]),
    Buffer.from('private'),
    original.subarray(-2),
    Buffer.from('appended after EOI'),
  ]);
  // The original has only one APP segment, a JFIF header before the first table.
  assert.equal(original.readUInt16BE(2), 0xffe0);
  const expected = Buffer.concat([
    original.subarray(0, 2),
    original.subarray(4 + original.readUInt16BE(4)),
  ]);
  assert.deepEqual(Buffer.from(stripJpeg(annotated)), expected);
});

test('JPEG scan preserves escaped bytes and restart markers, rejects truncated input', () => {
  const scan = Buffer.from([
    0xff, 0xd8, 0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 0x14, 0xff, 0, 0xd9, 0xff, 0xd0, 0x27, 0xff,
    0xd7, 0x44,
  ]);
  const eoi = Buffer.from([0xff, 0xd9]);
  const comment = Buffer.from([0xff, 0xfe, 0, 5, 0x40, 0xff, 0xd9]);
  assert.deepEqual(
    Buffer.from(stripJpeg(Buffer.concat([scan, comment, eoi]))),
    Buffer.concat([scan, eoi]),
  );
  for (const suffix of [[], [0xff], [0xff, 0xfe, 0, 1], [0xff, 0xe1, 0, 8, 0xff, 0xd9]]) {
    assert.throws(() => stripJpeg(Buffer.concat([scan, Buffer.from(suffix)])), /JPEG/);
  }
});
