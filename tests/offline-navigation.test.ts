import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync('scripts/offline-worker.js', 'utf8');
const origin = 'https://toolsiano.ru';
const pages = ['/ru/', '/en/', '/ru/qr/', '/en/qr/', '/ru/file-compressor/'];
const assets = ['/theme.js', '/_astro/new.hash.js', '/build-info.json'];

type FetchEvent = {
  request: { url: string; method: string; mode: string };
  respondWith: (response: Promise<Response>) => void;
};

function worker() {
  const saved = new Map<string, string>([
    ['/__toolsiano_offline__', 'ready'],
    ['/_astro/previous.hash.js', 'old bundle'],
  ]);
  for (const path of [...pages, ...assets]) saved.set(path, 'copy ' + path);
  const requests: string[] = [];
  let network = 0;
  let handle!: (event: FetchEvent) => void;
  runInNewContext(script, {
    RELEASE: 'next',
    ASSETS: ['/', '/qr/', ...pages, ...assets],
    URL,
    Response,
    self: {
      location: { origin },
      addEventListener(name: string, fn: typeof handle) {
        if (name === 'fetch') handle = fn;
      },
    },
    caches: {
      keys: async () => ['toolsiano-previous'],
      open: async () => ({
        match: async (path: string) => saved.has(path) ? new Response(saved.get(path)) : undefined,
      }),
    },
    fetch: async (request: FetchEvent['request']) => {
      requests.push(request.url);
      if (!network) throw new Error('offline');
      return new Response('live ' + network, { status: network });
    },
  });
  function visit(path: string, mode = 'navigate', method = 'GET') {
    let result: Promise<Response> | undefined;
    handle({
      request: { url: new URL(path, origin).href, method, mode },
      respondWith: (response) => {
        result = response;
      },
    });
    return result;
  }
  return {
    visit,
    saved,
    requests,
    setStatus: (status: number) => { network = status; },
  };
}

test('offline URL matching only resolves real pages, preserving the explicit language', async () => {
  const { visit, saved, requests } = worker();
  for (const [url, page] of [
    ['/', '/ru/'],
    ['/?ref=bookmark', '/ru/'],
    ['/ru', '/ru/'],
    ['/en', '/en/'],
    ['/en/index.html', '/en/'],
    ['/qr?ref=bookmark', '/ru/qr/'],
    ['/en/qr/?ref=bookmark', '/en/qr/'],
    ['/en/qr', '/en/qr/'],
    ['/tools/', '/ru/'],
    ['/tools/qr', '/ru/qr/'],
    ['/tools/compressor/', '/ru/file-compressor/'],
  ]) {
    const response = await visit(url);
    assert.equal(await response?.text(), 'copy ' + page, url);
    assert.equal(requests.at(-1), origin + url);
  }
  assert.equal([...saved.keys()].some((path) => path.includes('?')), false);
  assert.equal(visit('/missing/'), undefined);
  assert.equal(visit('/en/missing?ref=bookmark'), undefined);
  assert.equal(visit('/ru/qr/', 'navigate', 'POST'), undefined);
  assert.equal(visit('https://example.org/en/qr/'), undefined);
  assert.equal(visit('/ru/qr/?param=1', 'cors'), undefined);
});

test('server failures use the last complete copy without concealing real 404 or 410 pages', async () => {
  const { visit, setStatus, saved } = worker();
  for (const status of [200, 403, 404, 410]) {
    setStatus(status);
    const response = await visit('/ru/qr/');
    assert.equal(response?.status, status);
    assert.equal(await response?.text(), 'live ' + status);
  }
  setStatus(503);
  assert.equal(await (await visit('/ru/qr/'))?.text(), 'copy /ru/qr/');
  saved.delete('/ru/qr/');
  assert.equal((await visit('/ru/qr/'))?.status, 503);
  saved.delete('/__toolsiano_offline__');
  saved.delete('/build-info.json');
  assert.equal((await visit('/en/'))?.status, 503);
});

test('stable asset URLs use current files online and a backup offline, hashed scripts stay cached', async () => {
  const { visit, requests, setStatus } = worker();
  setStatus(200);
  assert.equal(await (await visit('/_astro/previous.hash.js', 'cors'))?.text(), 'old bundle');
  assert.equal(requests.length, 0);
  for (const path of ['/theme.js', '/build-info.json']) {
    setStatus(200);
    assert.equal(await (await visit(path, 'cors'))?.text(), 'live 200');
    for (const status of [0, 502]) {
      setStatus(status);
      assert.equal(await (await visit(path, 'cors'))?.text(), 'copy ' + path);
    }
  }
  assert.equal(visit('/theme.js?extra=1', 'cors'), undefined);
});
