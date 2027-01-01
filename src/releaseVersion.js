//
//  releaseVersion.js
//  Relaxin Website
//
//  Created by Lakr233 on 7/30/26.
//  Copyright © 2026 OwnGoal Studio.
//  SPDX-License-Identifier: MIT
//

const NUMERIC_IDENTIFIER = '(0|[1-9][0-9]*)';
const NUMERIC_VERSION = [
  NUMERIC_IDENTIFIER,
  NUMERIC_IDENTIFIER,
  NUMERIC_IDENTIFIER,
].join('[.]');

const numericVersionPattern = new RegExp(`^${NUMERIC_VERSION}$`);
const releaseVersionPattern = new RegExp(`^v${NUMERIC_VERSION}$`);
const stableTagPattern = new RegExp(`^v?${NUMERIC_VERSION}$`);

export function isNumericVersion(value) {
  return typeof value === 'string' && numericVersionPattern.test(value);
}

export function isReleaseVersion(value) {
  return typeof value === 'string' && releaseVersionPattern.test(value);
}

export function parseReleaseVersion(value) {
  if (typeof value !== 'string') return undefined;
  const match = releaseVersionPattern.exec(value);
  return match?.slice(1).map(BigInt);
}

export function parseStableTag(value) {
  if (typeof value !== 'string') return undefined;
  const match = stableTagPattern.exec(value);
  return match?.slice(1).map(BigInt);
}
