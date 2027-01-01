import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import {
  BETA_PRODUCT, BETA_REPOSITORY, PACKAGE_IDS, RELEASE_REPOSITORY,
  isValidReleaseManifest, packageDownloadURL, packageFilename, releaseTagURL,
} from '../src/releasePackages.js';

const script = fileURLToPath(new URL('../scripts/generate-release-manifest.mjs', import.meta.url));
const HASH = 'a'.repeat(64);

const makeRelease = (tag = 'v0.5.7', ids = PACKAGE_IDS, overrides = {}) => ({
  tag_name: tag,
  draft: false,
  prerelease: false,
  assets: ids.map((id, i) => ({
    name: packageFilename(id, tag),
    size: 1024 + i,
    digest: `sha256:${HASH}`,
    browser_download_url: packageDownloadURL(id, tag, RELEASE_REPOSITORY),
  })),
  ...overrides,
});

test('isValidReleaseManifest accepts valid four-package and iOS-only manifests and rejects tampering', () => {
  const valid = {
    version: 1,
    releaseVersion: 'v0.5.7',
    repository: RELEASE_REPOSITORY,
    releaseUrl: releaseTagURL('v0.5.7'),
    packages: Object.fromEntries(
      PACKAGE_IDS.map((id, i) => [id, {
        filename: packageFilename(id, 'v0.5.7'),
        url: packageDownloadURL(id, 'v0.5.7'),
        size: 1024 + i,
        sha256: HASH,
      }])
    ),
  };
  assert.equal(isValidReleaseManifest(valid), true);

  const mutate = (fn) => { const copy = structuredClone(valid); fn(copy); return copy; };
  assert.equal(isValidReleaseManifest(mutate((m) => { delete m.packages.tvos; delete m.packages.visionos; })), true);
  assert.equal(isValidReleaseManifest(mutate((m) => { delete m.packages.ipa; })), false);
  assert.equal(isValidReleaseManifest(mutate((m) => { m.packages.ipa.url = 'https://evil.example/Relaxin-0.5.7.ipa'; })), false);
  assert.equal(isValidReleaseManifest(mutate((m) => { m.packages.ipa.url = m.packages.ipa.url.replace('https://', 'http://'); })), false);
  assert.equal(isValidReleaseManifest(mutate((m) => { m.packages.tipa.sha256 = 'not-a-sha256'; })), false);
  assert.equal(isValidReleaseManifest(mutate((m) => { m.packages.unknown = m.packages.ipa; })), false);
});

test('generate-release-manifest builds verified public/release.json and rejects invalid releases', async () => {
  const temp = await mkdtemp(path.join(tmpdir(), 'relaxin-manifest-test-'));
  const inputPath = path.join(temp, 'release.json');
  const outputPath = path.join(temp, 'out/release.json');
  const run = async (payload) => {
    await writeFile(inputPath, JSON.stringify(payload));
    execFileSync(process.execPath, [script, '--input', inputPath, '--output', outputPath], { stdio: 'pipe' });
  };
  try {
    await run(makeRelease('v0.5.7'));
    const manifest = JSON.parse(await readFile(outputPath, 'utf8'));
    assert.equal(isValidReleaseManifest(manifest), true);
    assert.equal(manifest.releaseVersion, 'v0.5.7');
    assert.equal(manifest.packages.ipa.filename, 'Relaxin-0.5.7.ipa');
    assert.equal(manifest.packages.tvos.filename, 'RelaxinTV-0.5.7.ipa');
    assert.equal(manifest.packages.visionos.filename, 'RelaxinVision-0.5.7.ipa');

    await assert.rejects(() => run(makeRelease('v0.5.8-beta.1', PACKAGE_IDS, { prerelease: true })), /prerelease/);
    await assert.rejects(() => run(makeRelease('v0.5.7', ['ipa'])), /required release asset is missing/);
    const badUrl = makeRelease('v0.5.7');
    badUrl.assets[0].browser_download_url = 'https://evil.example/Relaxin-0.5.7.ipa';
    await assert.rejects(() => run(badUrl), /unexpected download URL/);

    const betaInput = {
      tag_name: 'v0.1.3',
      draft: false,
      prerelease: true,
      assets: [{
        name: 'Relaxin27-0.1.3.ipa',
        size: 97233861,
        digest: `sha256:${HASH}`,
        browser_download_url: packageDownloadURL('ipa', 'v0.1.3', BETA_REPOSITORY, BETA_PRODUCT),
      }],
    };
    await writeFile(inputPath, JSON.stringify(betaInput));
    execFileSync(process.execPath, [script, '--beta', '--input', inputPath, '--output', outputPath], { stdio: 'pipe' });
    const betaManifest = JSON.parse(await readFile(outputPath, 'utf8'));
    assert.equal(isValidReleaseManifest(betaManifest, BETA_REPOSITORY, { requiredIds: ['ipa'], product: BETA_PRODUCT }), true);
    assert.equal(betaManifest.packages.ipa.filename, 'Relaxin27-0.1.3.ipa');
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
