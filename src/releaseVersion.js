const VER = '(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)';
const numericRe = new RegExp(`^${VER}$`);
const releaseRe = new RegExp(`^v${VER}$`);

export const isNumericVersion = (v) => typeof v === 'string' && numericRe.test(v);
export const isReleaseVersion = (v) => typeof v === 'string' && releaseRe.test(v);
