//
//  generate-release-manifest.mjs
//  Relaxin Website
//
//  Copyright © 2026 OwnGoal Studio.
//  SPDX-License-Identifier: MIT
//

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isReleaseVersion } from '../src/releaseVersion.js';
import {
  PACKAGES,
  PACKAGE_IDS,
  RELEASE_REPOSITORY,
  isValidReleaseManifest,
  packageDownloadURL,
  packageFilename,
  releaseTagURL,
} from '../src/releasePackages.js';

const options = parseArgs(process.argv.slice(2));
const releaseData = options.input
  ? JSON.parse(await readFile(path.resolve(options.input), 'utf8'))
  : await fetchRelease(options.repo, options.tag);

const manifest = buildReleaseManifest(releaseData, options.repo);
const outputPath = path.resolve(options.output);
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(
  `Generated ${path.relative(process.cwd(), outputPath)} for ${manifest.releaseVersion} (${Object.keys(manifest.packages).join(', ')})`
);

function parseArgs(argv) {
  const parsed = {
    repo: RELEASE_REPOSITORY,
    tag: '',
    input: '',
    output: 'public/release.json',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--repo') parsed.repo = requireValue(argv, ++i, arg);
    else if (arg === '--tag') parsed.tag = requireValue(argv, ++i, arg);
    else if (arg === '--input') parsed.input = requireValue(argv, ++i, arg);
    else if (arg === '--output') parsed.output = requireValue(argv, ++i, arg);
    else {
      throw new Error(
        `unknown argument: ${arg}\nusage: node scripts/generate-release-manifest.mjs [--repo owner/repo] [--tag vX.Y.Z] [--input release.json] [--output public/release.json]`
      );
    }
  }
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(parsed.repo)) {
    throw new Error(`invalid repository name: ${parsed.repo}`);
  }
  if (parsed.tag && !isReleaseVersion(parsed.tag)) {
    throw new Error(`release tag must match vMAJOR.MINOR.PATCH: ${parsed.tag}`);
  }
  return parsed;
}

function requireValue(argv, index, flag) {
  const value = argv[index];
  if (!value || value.startsWith('--')) {
    throw new Error(`missing value for ${flag}`);
  }
  return value;
}

async function fetchRelease(repo, tag) {
  const endpoint = tag
    ? `https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`
    : `https://api.github.com/repos/${repo}/releases/latest`;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'relaxin-website-manifest-generator',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(endpoint, {
    headers,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`GitHub API request to ${endpoint} failed with ${response.status}`);
  }
  return response.json();
}

function buildReleaseManifest(release, repo) {
  if (!release || typeof release !== 'object') {
    throw new Error('release payload is invalid');
  }
  if (release.draft || release.prerelease) {
    throw new Error('refusing to publish draft or prerelease');
  }
  const releaseVersion = release.tag_name;
  if (!isReleaseVersion(releaseVersion)) {
    throw new Error(`release tag is not a stable semantic version: ${releaseVersion}`);
  }
  if (!Array.isArray(release.assets)) {
    throw new Error('release payload is missing assets array');
  }

  const assetsByName = new Map(release.assets.map((asset) => [asset.name, asset]));
  const packages = {};

  for (const id of PACKAGE_IDS) {
    const filename = packageFilename(id, releaseVersion);
    const asset = assetsByName.get(filename);
    if (!asset) {
      if (PACKAGES[id].required) {
        throw new Error(`required release asset is missing: ${filename}`);
      }
      continue;
    }

    const digest = parseSha256Digest(asset.digest, filename);
    const url = packageDownloadURL(id, releaseVersion, repo);
    if (asset.browser_download_url && asset.browser_download_url !== url) {
      throw new Error(
        `unexpected download URL for ${filename}: ${asset.browser_download_url}`
      );
    }

    packages[id] = {
      filename,
      url,
      size: asset.size,
      sha256: digest,
    };
  }

  const manifest = {
    version: 1,
    releaseVersion,
    repository: repo,
    releaseUrl: releaseTagURL(releaseVersion, repo),
    packages,
  };

  if (!isValidReleaseManifest(manifest, repo)) {
    throw new Error('generated release manifest failed validation');
  }
  return manifest;
}

function parseSha256Digest(digest, filename) {
  if (typeof digest !== 'string') {
    throw new Error(`release asset ${filename} is missing sha256 digest`);
  }
  const match = /^sha256:([a-f0-9]{64})$/.exec(digest);
  if (!match) {
    throw new Error(`release asset ${filename} has invalid digest: ${digest}`);
  }
  return match[1];
}
