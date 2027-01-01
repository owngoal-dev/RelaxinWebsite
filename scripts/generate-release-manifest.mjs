import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isReleaseVersion } from '../src/releaseVersion.js';
import {
  BETA_PRODUCT, BETA_REPOSITORY, PACKAGES, PACKAGE_IDS, RELEASE_REPOSITORY,
  isValidReleaseManifest, packageDownloadURL, packageFilename, releaseTagURL,
} from '../src/releasePackages.js';

const opts = parseArgs(process.argv.slice(2));
const releaseData = opts.input
  ? JSON.parse(await readFile(path.resolve(opts.input), 'utf8'))
  : await fetchRelease(opts.repo, opts.tag);

const manifest = buildManifest(releaseData, opts);
const outputPath = path.resolve(opts.output);
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Generated ${path.relative(process.cwd(), outputPath)} for ${manifest.releaseVersion} (${Object.keys(manifest.packages).join(', ')})`);

function parseArgs(argv) {
  const flags = { '--repo': 'repo', '--tag': 'tag', '--input': 'input', '--output': 'output' };
  const parsed = { repo: RELEASE_REPOSITORY, tag: '', input: '', output: 'public/release.json' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--') continue;
    if (argv[i] === '--beta') {
      parsed.repo = BETA_REPOSITORY;
      parsed.output = 'public/beta.json';
      parsed.requiredIds = ['ipa'];
      parsed.product = BETA_PRODUCT;
      parsed.allowPrerelease = true;
      continue;
    }
    const key = flags[argv[i]];
    if (!key) throw new Error(`unknown argument: ${argv[i]}`);
    const val = argv[++i];
    if (!val || val.startsWith('--')) throw new Error(`missing value for ${argv[i - 1]}`);
    parsed[key] = val;
  }
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(parsed.repo)) throw new Error(`invalid repository name: ${parsed.repo}`);
  if (parsed.tag && !isReleaseVersion(parsed.tag)) throw new Error(`release tag must match vMAJOR.MINOR.PATCH: ${parsed.tag}`);
  return parsed;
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
  const res = await fetch(endpoint, { headers, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`GitHub API request to ${endpoint} failed with ${res.status}`);
  return res.json();
}

function buildManifest(release, { repo, requiredIds, product, allowPrerelease }) {
  if (!release || typeof release !== 'object') throw new Error('release payload is invalid');
  if (release.draft || (release.prerelease && !allowPrerelease)) throw new Error('refusing to publish draft or prerelease');
  const ver = release.tag_name;
  if (!isReleaseVersion(ver)) throw new Error(`release tag is not a stable semantic version: ${ver}`);
  if (!Array.isArray(release.assets)) throw new Error('release payload is missing assets array');

  const assets = new Map(release.assets.map((a) => [a.name, a]));
  const packages = {};
  for (const id of product ? requiredIds : PACKAGE_IDS) {
    const filename = packageFilename(id, ver, product);
    const asset = assets.get(filename);
    const req = requiredIds ? requiredIds.includes(id) : PACKAGES[id].required;
    if (!asset) {
      if (req) throw new Error(`required release asset is missing: ${filename}`);
      continue;
    }
    const sha256 = /^sha256:([a-f0-9]{64})$/.exec(asset.digest)?.[1];
    if (!sha256) throw new Error(`release asset ${filename} has invalid digest: ${asset.digest}`);
    const url = packageDownloadURL(id, ver, repo, product);
    if (asset.browser_download_url && asset.browser_download_url !== url) {
      throw new Error(`unexpected download URL for ${filename}: ${asset.browser_download_url}`);
    }
    packages[id] = { filename, url, size: asset.size, sha256 };
  }

  const manifest = { version: 1, releaseVersion: ver, repository: repo, releaseUrl: releaseTagURL(ver, repo), packages };
  if (!isValidReleaseManifest(manifest, repo, { requiredIds, product })) {
    throw new Error('generated release manifest failed validation');
  }
  return manifest;
}
