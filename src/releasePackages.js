import { isReleaseVersion } from './releaseVersion.js';

export const RELEASE_REPOSITORY = 'owngoal-dev/RelaxinWebsite';
export const BETA_REPOSITORY = RELEASE_REPOSITORY;
export const BETA_PRODUCT = 'Relaxin27';

export const PACKAGES = {
  ipa: { product: 'Relaxin', extension: 'ipa', title: 'Download IPA', platform: 'ios', required: true },
  tipa: { product: 'Relaxin', extension: 'tipa', title: 'Download TIPA', platform: 'ios', required: true },
  tvos: { product: 'RelaxinTV', extension: 'ipa', title: 'Download Apple TV IPA', platform: 'tvos', required: false },
  visionos: { product: 'RelaxinVision', extension: 'ipa', title: 'Download Vision Pro IPA', platform: 'visionos', required: false },
};

export const PACKAGE_IDS = Object.keys(PACKAGES);

export const packageFilename = (id, ver, product = PACKAGES[id].product) =>
  `${product}-${ver.replace(/^v/, '')}.${PACKAGES[id].extension}`;

export const packageDownloadURL = (id, ver, repo = RELEASE_REPOSITORY, product = PACKAGES[id].product) =>
  `https://github.com/${repo}/releases/download/${ver}/${packageFilename(id, ver, product)}`;

export const releaseTagURL = (ver, repo = RELEASE_REPOSITORY) =>
  `https://github.com/${repo}/releases/tag/${ver}`;

export function isValidPackageEntry(entry, id, ver, repo = RELEASE_REPOSITORY, product) {
  return (
    Object.hasOwn(PACKAGES, id) &&
    Boolean(entry) &&
    typeof entry === 'object' &&
    entry.filename === packageFilename(id, ver, product) &&
    entry.url === packageDownloadURL(id, ver, repo, product) &&
    Number.isSafeInteger(entry.size) &&
    entry.size > 0 &&
    typeof entry.sha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(entry.sha256)
  );
}

export function isValidReleaseManifest(manifest, repo = RELEASE_REPOSITORY, opts = {}) {
  if (
    !manifest ||
    typeof manifest !== 'object' ||
    manifest.version !== 1 ||
    !isReleaseVersion(manifest.releaseVersion) ||
    manifest.repository !== repo ||
    manifest.releaseUrl !== releaseTagURL(manifest.releaseVersion, repo) ||
    !manifest.packages ||
    typeof manifest.packages !== 'object' ||
    Array.isArray(manifest.packages)
  ) {
    return false;
  }
  if (Object.keys(manifest.packages).some((id) => !Object.hasOwn(PACKAGES, id))) return false;
  return PACKAGE_IDS.every((id) => {
    const entry = manifest.packages[id];
    const req = opts.requiredIds ? opts.requiredIds.includes(id) : PACKAGES[id].required;
    return entry === undefined
      ? !req
      : isValidPackageEntry(entry, id, manifest.releaseVersion, repo, opts.product);
  });
}
