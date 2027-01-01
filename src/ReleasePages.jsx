import { useEffect, useRef, useState } from 'react';

const SUPPORT = {
  ios: {
    label: 'iOS',
    title: 'iPhone & iPad',
    system: 'iOS / iPadOS',
    rows: [
      ['A10 / A10X', ['16.1–18.7.1']],
      ['A11', ['16.1–16.7.16']],
      ['A12 / A13', ['16.1–18.7.1', '26.0–26.0.1']],
      ['A14–A16 / M1–M2', ['16.1–17.3.1']],
      ['A17', ['17.0–17.3.1']],
    ],
    note: '16.1–16.4.1 support is experimental.',
  },
  tvos: {
    label: 'tvOS',
    title: 'Apple TV 4K',
    system: 'tvOS',
    rows: [
      ['1st generation', ['16.0–18.6']],
      ['2nd generation', ['16.0–26.0.1']],
      ['3rd generation', ['16.1–17.3.1']],
    ],
    note: 'Experimental semi-untethered jailbreak.',
  },
  visionos: {
    label: 'visionOS',
    title: 'Apple Vision Pro',
    system: 'visionOS',
    rows: [['M2', ['1.0–1.0.3']]],
    note: 'Experimental support. Runs as an iPad app.',
  },
};

const BETA_ROWS = [
  ['iPad Pro 11" (2nd, iPad8,9 / iPad8,10)', 'A12Z', true, '27.0–27.0.1', 'Available'],
  ['iPad Pro 12.9" (4th, iPad8,11 / iPad8,12)', 'A12Z', true, '27.0–27.0.1', 'Available'],
  ['iPhone 11 (iPhone12,1)', 'A13', false, '27.0–27.0.1', 'Finalizing'],
  ['iPhone 11 Pro / Pro Max / SE (2nd)', 'A13', false, '27.0–27.0.1', 'Planned'],
  ['iPad (9th)', 'A13', false, '27.0–27.0.1', 'Planned'],
  ['iPhone 12–14, iPad Air / Pro', 'A14–A16 / M1–M2', false, '26–27', 'Planned'],
  ['iPhone 15 Pro / Pro Max', 'A17', false, '26–27', 'Planned'],
];

const TEAM_ROWS = [
  ['@82Flex', 'RootHide, PPL/TXM'],
  ['@roothideDev', 'RootHide, TXM'],
  ['@Fayezheng_', 'Web Design'],
  ['@0x88FFA357', 'SPTM/PPL, CI'],
  ['@Lakr233', 'SPTM, GPU Magic, UI'],
  ['@pattern_F_', 'Exploits'],
  ['@MikuNotFoundException', 'Exploits', 'https://github.com/Officeyutong'],
];

export default function ReleasePages({ view, betaRelease, onDownloadBeta }) {
  const [platform, setPlatform] = useState(SUPPORT[view] ? view : 'ios');
  const titleRef = useRef(null);
  const support = SUPPORT[platform];

  useEffect(() => {
    if (SUPPORT[view]) setPlatform(view);
    titleRef.current?.focus({ preventScroll: true });
  }, [view]);

  if (view === 'team') {
    return (
      <section className="release-page" aria-labelledby="release-page-title">
        <header className="release-page-header">
          <h1 id="release-page-title" ref={titleRef} tabIndex={-1}>Team</h1>
          <p>OwnGoal Studio contributors.</p>
        </header>
        <div className="release-page-body">
          <table className="compatibility-table">
            <caption className="sr-only">OwnGoal Studio team</caption>
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col">Role</th>
              </tr>
            </thead>
            <tbody>
              {TEAM_ROWS.map(([handle, role, href]) => (
                <tr key={handle}>
                  <td>
                    <a
                      href={href ?? `https://x.com/${handle.slice(1)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-ink no-underline hover:text-accent"
                    >
                      {handle}
                    </a>
                  </td>
                  <td className="text-muted">{role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (view === 'beta') {
    const pkg = betaRelease?.packages?.ipa;
    const ver = betaRelease?.releaseVersion;
    return (
      <section className="release-page" aria-labelledby="release-page-title">
        <header className="release-page-header">
          <h1 id="release-page-title" ref={titleRef} tabIndex={-1}>Beta</h1>
          <p>v26–27 builds{ver ? ` (${ver})` : ''}. Click <span className="font-bold text-accent">✓</span> to download.</p>
        </header>
        <div className="release-page-body">
          <table className="compatibility-table beta-table">
            <caption className="sr-only">Beta compatibility and downloads</caption>
            <thead>
              <tr>
                <th scope="col">Device</th>
                <th scope="col">Chip</th>
                <th scope="col" className="text-center">Build</th>
                <th scope="col">iOS / iPadOS</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {BETA_ROWS.map(([device, chip, ready, range, status]) => (
                <tr key={device}>
                  <td>{device}</td>
                  <td className="whitespace-nowrap text-muted">{chip}</td>
                  <td>
                    {ready ? (
                      <button
                        type="button"
                        disabled={!pkg}
                        title={pkg ? `Download ${pkg.filename}` : 'Download unavailable'}
                        aria-label={pkg ? `Download ${pkg.filename} for ${device}` : `Download unavailable for ${device}`}
                        className="inline-flex h-[1.4em] w-[1.4em] items-center justify-center font-bold leading-none text-accent hover:underline"
                        onClick={() => pkg && onDownloadBeta?.(pkg)}
                      >
                        ✓
                      </button>
                    ) : (
                      <span aria-label="Coming soon" className="inline-flex h-[1.4em] w-[1.4em] items-center justify-center leading-none">
                        ⏳
                      </span>
                    )}
                  </td>
                  <td className={`whitespace-nowrap${ready ? '' : ' text-muted'}`}>{range}</td>
                  <td className={ready ? 'text-accent' : 'text-muted'}>{status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  return (
    <section className="release-page" aria-labelledby="release-page-title">
      <header className="release-page-header">
        <h1 id="release-page-title" ref={titleRef} tabIndex={-1}>Compatibility</h1>
        <p>Find your device and system version.</p>
      </header>
      <div className="platform-switch" role="group" aria-label="Platform">
        {Object.entries(SUPPORT).map(([id, item]) => (
          <button key={id} type="button" aria-pressed={platform === id} onClick={() => setPlatform(id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="release-page-body">
        <table className="compatibility-table">
          <caption className="sr-only">{support.title} compatibility</caption>
          <thead>
            <tr>
              <th scope="col">{platform === 'tvos' ? 'Apple TV 4K' : 'Chip'}</th>
              <th scope="col">{support.system}</th>
            </tr>
          </thead>
          <tbody>
            {support.rows.map(([device, versions]) => (
              <tr key={device}>
                <td>{device}</td>
                <td>{versions.map((v) => <div key={v}>{v}</div>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="compatibility-note">{support.note}</p>
      </div>
    </section>
  );
}
