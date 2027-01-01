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

// Secondary screens use real text and controls so a range is never split
// across terminal cells and only the selected platform needs to be shown.
export default function ReleasePages({ view, onNavigate }) {
  const [platform, setPlatform] = useState(SUPPORT[view] ? view : 'ios');
  const titleRef = useRef(null);
  const support = SUPPORT[platform];

  useEffect(() => {
    if (SUPPORT[view]) setPlatform(view);
    titleRef.current?.focus({ preventScroll: true });
  }, [view]);

  return (
    <section
      className="release-page"
      aria-labelledby="release-page-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onNavigate('home');
      }}
    >
      <header className="release-page-header">
        <h1 id="release-page-title" ref={titleRef} tabIndex={-1}>
          Compatibility
        </h1>
        <p>Find your device and system version.</p>
      </header>

      <div className="platform-switch" role="group" aria-label="Platform">
        {Object.entries(SUPPORT).map(([id, item]) => (
          <button
            type="button"
            key={id}
            aria-pressed={platform === id}
            onClick={() => setPlatform(id)}
          >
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
                <td>{versions.map((version) => <div key={version}>{version}</div>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="compatibility-note">{support.note}</p>
      </div>
    </section>
  );
}
