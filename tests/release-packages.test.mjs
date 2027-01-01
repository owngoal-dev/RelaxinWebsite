import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import {
  PACKAGE_IDS,
  RELEASE_REPOSITORY,
  isValidReleaseManifest,
  packageDownloadURL,
  packageFilename,
  releaseTagURL,
} from '../src/releasePackages.js';

const scripts = fileURLToPath(new URL('../scripts/', import.meta.url));
const HASH = 'a'.repeat(64);

function makeGitHubRelease(tag = 'v0.5.7', ids = PACKAGE_IDS, overrides = {}) {
  return {
    tag_name: tag,
    draft: false,
    prerelease: false,
    assets: ids.map((id, index) => ({
      name: packageFilename(id, tag),
      size: 1024 + index,
      digest: `sha256:${HASH}`,
      browser_download_url: packageDownloadURL(id, tag, RELEASE_REPOSITORY),
    })),
    ...overrides,
  };
}

test('isValidReleaseManifest accepts valid four-package and iOS-only manifests and rejects tampering', () => {
  const valid = {
    version: 1,
    releaseVersion: 'v0.5.7',
    repository: RELEASE_REPOSITORY,
    releaseUrl: releaseTagURL('v0.5.7'),
    packages: Object.fromEntries(
      PACKAGE_IDS.map((id, index) => [
        id,
        {
          filename: packageFilename(id, 'v0.5.7'),
          url: packageDownloadURL(id, 'v0.5.7'),
          size: 1024 + index,
          sha256: HASH,
        },
      ])
    ),
  };
  assert.equal(isValidReleaseManifest(valid), true);

  const iosOnly = structuredClone(valid);
  delete iosOnly.packages.tvos;
  delete iosOnly.packages.visionos;
  assert.equal(isValidReleaseManifest(iosOnly), true);

  const missingIpa = structuredClone(valid);
  delete missingIpa.packages.ipa;
  assert.equal(isValidReleaseManifest(missingIpa), false);

  const wrongHost = structuredClone(valid);
  wrongHost.packages.ipa.url = 'https://evil.example/Relaxin-0.5.7.ipa';
  assert.equal(isValidReleaseManifest(wrongHost), false);

  const nonHttps = structuredClone(valid);
  nonHttps.packages.ipa.url = valid.packages.ipa.url.replace('https://', 'http://');
  assert.equal(isValidReleaseManifest(nonHttps), false);

  const badHash = structuredClone(valid);
  badHash.packages.tipa.sha256 = 'not-a-sha256';
  assert.equal(isValidReleaseManifest(badHash), false);

  const extraPackage = structuredClone(valid);
  extraPackage.packages.unknown = valid.packages.ipa;
  assert.equal(isValidReleaseManifest(extraPackage), false);
});

test('generate-release-manifest builds verified public/release.json and rejects invalid releases', async () => {
  const temp = await mkdtemp(path.join(tmpdir(), 'relaxin-manifest-test-'));
  try {
    const inputPath = path.join(temp, 'release.json');
    const outputPath = path.join(temp, 'out/release.json');

    await writeFile(inputPath, JSON.stringify(makeGitHubRelease('v0.5.7')));
    execFileSync(
      process.execPath,
      [
        path.join(scripts, 'generate-release-manifest.mjs'),
        '--input',
        inputPath,
        '--output',
        outputPath,
      ],
      { stdio: 'pipe' }
    );
    const manifest = JSON.parse(await readFile(outputPath, 'utf8'));
    assert.equal(isValidReleaseManifest(manifest), true);
    assert.equal(manifest.releaseVersion, 'v0.5.7');
    assert.equal(manifest.packages.ipa.filename, 'Relaxin-0.5.7.ipa');
    assert.equal(manifest.packages.tvos.filename, 'RelaxinTV-0.5.7.ipa');
    assert.equal(manifest.packages.visionos.filename, 'RelaxinVision-0.5.7.ipa');

    await writeFile(
      inputPath,
      JSON.stringify(makeGitHubRelease('v0.5.8-beta.1', PACKAGE_IDS, { prerelease: true }))
    );
    assert.throws(() => {
      execFileSync(
        process.execPath,
        [path.join(scripts, 'generate-release-manifest.mjs'), '--input', inputPath, '--output', outputPath],
        { stdio: 'pipe' }
      );
    }, /prerelease/);

    await writeFile(inputPath, JSON.stringify(makeGitHubRelease('v0.5.7', ['ipa'])));
    assert.throws(() => {
      execFileSync(
        process.execPath,
        [path.join(scripts, 'generate-release-manifest.mjs'), '--input', inputPath, '--output', outputPath],
        { stdio: 'pipe' }
      );
    }, /required release asset is missing/);

    const badUrlRelease = makeGitHubRelease('v0.5.7');
    badUrlRelease.assets[0].browser_download_url = 'https://evil.example/Relaxin-0.5.7.ipa';
    await writeFile(inputPath, JSON.stringify(badUrlRelease));
    assert.throws(() => {
      execFileSync(
        process.execPath,
        [path.join(scripts, 'generate-release-manifest.mjs'), '--input', inputPath, '--output', outputPath],
        { stdio: 'pipe' }
      );
    }, /unexpected download URL/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
