//
//  releasePackages.js
//  Relaxin Website
//
//  Copyright © 2026 OwnGoal Studio.
//  SPDX-License-Identifier: MIT
//

import { isReleaseVersion } from './releaseVersion.js';

export const RELEASE_REPOSITORY = 'owngoal-dev/RelaxinWebsite';

export const PACKAGES = {
  ipa: {
    product: 'Relaxin',
    extension: 'ipa',
    title: 'Download IPA',
    platform: 'ios',
    required: true,
  },
  tipa: {
    product: 'Relaxin',
    extension: 'tipa',
    title: 'Download TIPA',
    platform: 'ios',
    required: true,
  },
  tvos: {
    product: 'RelaxinTV',
    extension: 'ipa',
    title: 'Download Apple TV IPA',
    platform: 'tvos',
    required: false,
  },
  visionos: {
    product: 'RelaxinVision',
    extension: 'ipa',
    title: 'Download Vision Pro IPA',
    platform: 'visionos',
    required: false,
  },
};

export const PACKAGE_IDS = Object.keys(PACKAGES);

export function packageFilename(id, releaseVersion) {
  const version = releaseVersion.replace(/^v/, '');
  return `${PACKAGES[id].product}-${version}.${PACKAGES[id].extension}`;
}

export function packageDownloadURL(
  id,
  releaseVersion,
  repository = RELEASE_REPOSITORY
) {
  return `https://github.com/${repository}/releases/download/${releaseVersion}/${packageFilename(id, releaseVersion)}`;
}

export function releaseTagURL(
  releaseVersion,
  repository = RELEASE_REPOSITORY
) {
  return `https://github.com/${repository}/releases/tag/${releaseVersion}`;
}

export function isValidPackageEntry(
  entry,
  id,
  releaseVersion,
  repository = RELEASE_REPOSITORY
) {
  if (!Object.hasOwn(PACKAGES, id) || !entry || typeof entry !== 'object') {
    return false;
  }
  return (
    entry.filename === packageFilename(id, releaseVersion) &&
    entry.url === packageDownloadURL(id, releaseVersion, repository) &&
    Number.isSafeInteger(entry.size) &&
    entry.size > 0 &&
    typeof entry.sha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(entry.sha256)
  );
}

export function isValidReleaseManifest(
  manifest,
  repository = RELEASE_REPOSITORY
) {
  if (
    !manifest ||
    typeof manifest !== 'object' ||
    manifest.version !== 1 ||
    !isReleaseVersion(manifest.releaseVersion) ||
    manifest.repository !== repository ||
    manifest.releaseUrl !== releaseTagURL(manifest.releaseVersion, repository) ||
    !manifest.packages ||
    typeof manifest.packages !== 'object' ||
    Array.isArray(manifest.packages)
  ) {
    return false;
  }

  for (const id of Object.keys(manifest.packages)) {
    if (!Object.hasOwn(PACKAGES, id)) return false;
  }

  for (const id of PACKAGE_IDS) {
    const entry = manifest.packages[id];
    if (entry === undefined) {
      if (PACKAGES[id].required) return false;
      continue;
    }
    if (!isValidPackageEntry(entry, id, manifest.releaseVersion, repository)) {
      return false;
    }
  }

  return true;
}
