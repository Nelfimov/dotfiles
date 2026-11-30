import { writeFile, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function releaseMetadata(release) {
  const version = release.tag_name;
  if (release.draft || release.prerelease || !/^\d+(?:\.\d+){3}(?:-\d+)?$/.test(version)) {
    throw new Error('Некорректная версия стабильного выпуска Chromium-Gost');
  }
  const name = `chromium-gost-${version}-macos-arm64.tar.bz2`;
  const assets = release.assets.filter((asset) => asset.name === name);
  const url = `https://github.com/deemru/Chromium-Gost/releases/download/${version}/${name}`;
  if (assets.length !== 1 || assets[0].browser_download_url !== url ||
      !/^sha256:[a-f0-9]{64}$/.test(assets[0].digest)) {
    throw new Error('Не найден однозначный архив arm64 с SHA-256');
  }
  return { version, url, sha256: assets[0].digest.slice(7) };
}

async function update() {
  const response = await fetch('https://api.github.com/repos/deemru/Chromium-Gost/releases/latest', {
    headers: { Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`GitHub API: HTTP ${response.status}`);
  const metadata = releaseMetadata(await response.json());
  const target = new URL('../packages/chromium-gost/release.json', import.meta.url);
  const temporary = new URL(`${target.href}.${process.pid}.tmp`);
  await writeFile(temporary, `${JSON.stringify(metadata, null, 2)}\n`, { flag: 'wx' });
  await rename(temporary, target);
  console.log(`Chromium-Gost: ${metadata.version}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  update().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
