import assert from 'node:assert/strict';
import test from 'node:test';
import { releaseMetadata } from './update-chromium-gost.mjs';

const version = '156.0.8078.114';
const name = `chromium-gost-${version}-macos-arm64.tar.bz2`;
const url = `https://github.com/deemru/Chromium-Gost/releases/download/${version}/${name}`;
const asset = { name, browser_download_url: url, digest: `sha256:${'a'.repeat(64)}` };
const release = { tag_name: version, assets: [asset] };

test('выбирает архив arm64 и возвращает метаданные Nix', () => {
  assert.deepEqual(releaseMetadata({ ...release, assets: [{ name: 'other' }, asset] }), {
    version, url, sha256: 'a'.repeat(64),
  });
});

test('отклоняет неполные и недостоверные данные выпуска', () => {
  for (const invalid of [
    { ...release, draft: true },
    { ...release, prerelease: true },
    { ...release, tag_name: '../invalid' },
    { ...release, assets: [] },
    { ...release, assets: [asset, asset] },
    { ...release, assets: [{ ...asset, digest: null }] },
    { ...release, assets: [{ ...asset, browser_download_url: 'https://example.com/archive' }] },
  ]) {
    assert.throws(() => releaseMetadata(invalid));
  }
});
