import { useCallback, useEffect, useRef, useState } from 'react';
import { isNumericVersion } from './releaseVersion.js';
import { BETA_PRODUCT, BETA_REPOSITORY, PACKAGES, RELEASE_REPOSITORY, isValidReleaseManifest } from './releasePackages.js';
import ReleasePages from './ReleasePages.jsx';
import bundledRelease from '../public/release.json';
import bundledBeta from '../public/beta.json';

const DETAIL_VIEWS = ['compatibility', 'ios', 'tvos', 'visionos', 'beta', 'team'];
const VIEWS = ['changelog', 'platforms', ...DETAIL_VIEWS];
const BETA_OPTS = { requiredIds: ['ipa'], product: BETA_PRODUCT };
export const initialView = () => {
  const page = typeof window !== 'undefined' ? window.location.hash.slice(1) : '';
  return VIEWS.includes(page) ? page : 'home';
};
const SPECS = [['product', 'relaxin - roothide'], ['type', 'roothide'], ['released', '2026-07-29']];
const SUPPORT_TITLE = 'iOS / tvOS / visionOS';
const VERSION_RANGE = '16.1–26.0.1*';
const SLOGANS = [
  'freedom needs no permission',
  'no one owns the jailbreak scene',
  'no idols no gatekeepers',
  'we build our own way',
  'you do not need their approval',
  'the first full sptm jailbreak',
];

const changelogCtx = import.meta.webpackContext('../changelog', { recursive: false, regExp: /\.md$/ });
const CHANGELOG = changelogCtx.keys()
  .flatMap((key) => {
    const version = key.split('/').pop().replace(/\.md$/, '');
    if (!isNumericVersion(version)) return [];
    const raw = changelogCtx(key);
    return [{
      version,
      released: /^Released:\s*(\S.*)$/m.exec(raw)?.[1].trim(),
      notes: Array.from(raw.matchAll(/^- +(\S.*)$/gm), (m) => m[1].trim()),
    }];
  })
  .sort((a, b) => {
    const l = a.version.split('.').map(Number), r = b.version.split('.').map(Number);
    for (let i = 0; i < l.length; i++) if (l[i] !== r[i]) return r[i] - l[i];
    return 0;
  });

function useTypewriter(active) {
  const [state, setState] = useState({ phrase: '', text: '' });
  useEffect(() => {
    if (!active) return setState({ phrase: '', text: '' });
    const phrase = SLOGANS[Math.floor(Math.random() * SLOGANS.length)];
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer, i = 0;
    setState({ phrase, text: motion.matches ? phrase : '' });
    const type = () => {
      setState({ phrase, text: phrase.slice(0, ++i) });
      if (i < phrase.length) timer = setTimeout(type, 70 + Math.random() * 60);
    };
    const finish = () => {
      if (!motion.matches) return;
      clearTimeout(timer);
      setState({ phrase, text: phrase });
    };
    if (!motion.matches) timer = setTimeout(type, 700);
    motion.addEventListener('change', finish);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener('change', finish);
    };
  }, [active]);
  return state;
}

function menuFor(release, view) {
  if (view === 'changelog' || DETAIL_VIEWS.includes(view)) return [{ kind: 'back', title: 'Back' }];
  const packages = release?.packages;
  if (view === 'platforms') {
    return [
      ...['tvos', 'visionos'].map((id) => ({
        kind: 'download',
        extension: id,
        disabled: !packages?.[id],
        heading: id === 'tvos' ? 'Apple TV 4K' : 'Apple Vision Pro',
        title: packages?.[id]
          ? `Download ${release.releaseVersion}.ipa`
          : release === undefined ? 'Loading releases...' : 'Download unavailable',
      })),
      { kind: 'compatibility', title: 'Compatibility' },
      { kind: 'back', title: 'Back' },
    ];
  }
  return [
    { kind: 'compatibility', title: `Support: ${SUPPORT_TITLE}` },
    ...['ipa', 'tipa'].filter((id) => packages?.[id]).map((id) => ({
      kind: 'download',
      extension: id,
      title: `Download ${release.releaseVersion}.${id}`,
      note: id === 'tipa' ? '(17.0)' : undefined,
    })),
    { kind: 'platforms', title: 'Other Platforms' },
    { kind: 'changelog', title: 'View Changelog' },
    { kind: 'link', title: 'Join Discord', url: 'https://discord.gg/vqhDEep2mN' },
  ];
}

function triggerDownload(pkg, repo = RELEASE_REPOSITORY) {
  if (!pkg?.url?.startsWith(`https://github.com/${repo}/releases/download/`)) {
    throw new Error('unexpected release download URL');
  }
  const link = document.createElement('a');
  link.href = pkg.url;
  link.rel = 'noopener noreferrer';
  document.body.append(link);
  link.click();
  link.remove();
}

export default function TerminalPane({ onViewChange }) {
  const hostRef = useRef(null);
  const [selected, setSelected] = useState(0);
  const [release, setRelease] = useState(() => (isValidReleaseManifest(bundledRelease) ? bundledRelease : undefined));
  const [betaRelease, setBetaRelease] = useState(() => (isValidReleaseManifest(bundledBeta, BETA_REPOSITORY, BETA_OPTS) ? bundledBeta : undefined));
  const [view, setView] = useState(initialView);
  const { text: promptText, phrase: slogan } = useTypewriter(view === 'home');
  const menu = menuFor(release, view);
  const details = DETAIL_VIEWS.includes(view);

  const navigate = useCallback((next) => {
    setView(next);
    setSelected(0);
  }, []);

  const activate = useCallback((item) => {
    if (!item || item.disabled) return;
    if (item.kind === 'download') {
      const pkg = release?.packages?.[item.extension];
      if (pkg) triggerDownload(pkg);
    } else if (item.kind === 'link') {
      window.open(item.url, '_blank', 'noopener,noreferrer');
    } else {
      navigate(item.kind === 'back' ? 'home' : item.kind);
    }
  }, [release, navigate]);

  useEffect(() => {
    let active = true;
    const load = (url, repo, req, setter) =>
      fetch(new URL(url, window.location.href), { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`status ${res.status}`))))
        .then((m) => (isValidReleaseManifest(m, repo, req) ? m : Promise.reject(new Error('invalid release manifest'))))
        .then((loaded) => active && setter(loaded))
        .catch((err) => {
          console.error(`${url} could not be loaded`, err);
          if (active) setter((prev) => prev ?? null);
        });
    load('/release.json', RELEASE_REPOSITORY, undefined, setRelease);
    load('/beta.json', BETA_REPOSITORY, BETA_OPTS, setBetaRelease);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onHash = () => {
      const next = window.location.hash.slice(1);
      navigate(VIEWS.includes(next) ? next : 'home');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [navigate]);

  useEffect(() => {
    onViewChange?.(view);
    window.history.replaceState(null, '', view === 'home' ? window.location.pathname : `#${view}`);
    if (hostRef.current) hostRef.current.scrollTop = 0;
  }, [view, onViewChange]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape' && view !== 'home') {
        navigate('home');
        return e.preventDefault();
      }
      if (details) return;
      const down = e.key === 'ArrowDown' || e.key === 'j';
      const up = e.key === 'ArrowUp' || e.key === 'k';
      if (view === 'changelog' && (down || up)) {
        hostRef.current?.scrollBy({ top: (down ? 1 : -1) * 54 });
        return e.preventDefault();
      }
      if (down || up) {
        if (hostRef.current?.contains(document.activeElement)) document.activeElement.blur();
        setSelected((i) => (i + (down ? 1 : -1) + menu.length) % menu.length);
        return e.preventDefault();
      }
      if (e.key === 'Enter' && !e.target.closest('a, button')) {
        activate(menu[selected]);
        e.preventDefault();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [view, details, menu, selected, activate, navigate]);

  const renderMenuButton = (item, i) => {
    const active = selected === i && !item.disabled;
    return (
      <button
        key={item.extension ?? item.kind}
        type="button"
        disabled={item.disabled}
        aria-label={view === 'platforms' && item.extension ? `${PACKAGES[item.extension].title}, ${item.title}` : undefined}
        className={`term-row${active ? ' term-row-active' : ''}`}
        onMouseEnter={() => !item.disabled && setSelected(i)}
        onClick={() => activate(item)}
      >
        <span className="whitespace-pre">{active ? '> ' : '  '}</span>
        <span>{item.title}</span>
        {item.note && <span className="font-normal text-muted"> {item.note}</span>}
      </button>
    );
  };

  return (
    <>
      {!details ? (
        <div
          ref={hostRef}
          className={`terminal-pane${view !== 'home' ? ' min-h-0 flex-1' : ''}`}
        >
          <div>
            <h1 className="sr-only">Relaxin</h1>

            {view === 'home' && (
              <>
                <div><span className="text-accent">$</span> <strong>relaxin --info</strong></div>
                {SPECS.map(([k, v]) => (
                  <div key={k} className="whitespace-pre">
                    <span className="text-muted">{`  ${k.padEnd(9)}`}</span>{v}
                  </div>
                ))}
                <button
                  type="button"
                  className="term-row"
                  onMouseEnter={() => setSelected(0)}
                  onClick={() => activate(menu[0])}
                >
                  <span className="whitespace-pre">
                    <span className={selected === 0 ? 'text-accent' : ''}>{selected === 0 ? '>' : ' '}</span>
                    <span className="text-muted">{` ${'support'.padEnd(9)}`}</span>
                    <span className="text-accent">{SUPPORT_TITLE}</span>
                  </span>
                </button>
                <div className="whitespace-pre">
                  <button
                    type="button"
                    className="term-inline"
                    onMouseEnter={() => setSelected(0)}
                    onClick={() => activate(menu[0])}
                  >
                    <span className="text-muted">{`  ${'range'.padEnd(9)}`}</span>
                    <span className="text-accent">{VERSION_RANGE}</span>
                    <span className="sr-only">. Not all devices or versions in this range are supported. See the compatibility list.</span>
                  </button>{' '}
                  <button
                    type="button"
                    className="term-inline text-muted hover:text-accent"
                    onClick={() => navigate('beta')}
                  >(v26–27<svg className="ml-[0.15em] inline-block h-[0.85em] w-[0.85em] align-[-0.08em]" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 8.5 8.5 3.5M4.5 3.5h4v4" /></svg>)</button>
                </div>

                {!release && (
                  <div className="mt-[1.5em] text-muted whitespace-pre">
                    {release === undefined ? '  loading releases...' : '  releases unavailable'}
                  </div>
                )}

                <div className="mt-[1.5em]">
                  {menu.map((item, i) => {
                    if (item.kind === 'compatibility') return null;
                    const gap = i > 0 && item.kind !== 'download' && menu[i - 1].kind === 'download';
                    return <div key={item.extension ?? item.kind} className={gap ? 'mt-[1.5em]' : ''}>{renderMenuButton(item, i)}</div>;
                  })}
                </div>

                <div className="mt-[1.5em] whitespace-pre" aria-label={slogan}>
                  <span className="text-accent">$</span> {promptText}<span className="term-cursor" aria-hidden="true" />
                </div>
              </>
            )}

            {view === 'platforms' && (
              <>
                <div><span className="text-accent">$</span> <strong>relaxin --platforms</strong></div>
                {menu.map((item, i) => (
                  <div key={item.extension ?? item.kind} className={item.heading || i === 2 ? 'mt-[3em]' : ''}>
                    {item.heading && <div className="whitespace-pre font-bold">{`  ${item.heading}`}</div>}
                    {renderMenuButton(item, i)}
                  </div>
                ))}
                <div className="mt-[1.5em] whitespace-pre">
                  <span className="text-accent">$</span> <span className="term-cursor" aria-hidden="true" />
                </div>
              </>
            )}

            {view === 'changelog' && (
              <section aria-label="Changelog">
                <div><span className="text-accent">$</span> <strong>relaxin --changelog</strong></div>
                {CHANGELOG.map((entry) => (
                  <div key={entry.version} className="mt-[1.5em]">
                    <div className="whitespace-pre">
                      {'  '}<strong>v{entry.version}</strong>
                      {entry.released && <span className="text-muted"> ({entry.released})</span>}
                    </div>
                    {entry.notes.map((note) => (
                      <div key={note} className="term-note">
                        <span className="text-muted">- </span>{note}
                      </div>
                    ))}
                  </div>
                ))}
              </section>
            )}
          </div>
        </div>
      ) : (
        <ReleasePages
          view={view}
          betaRelease={betaRelease}
          onDownloadBeta={(pkg) => triggerDownload(pkg, BETA_REPOSITORY)}
        />
      )}

      {view !== 'home' && view !== 'platforms' && (
        <div className="flex shrink-0 items-baseline justify-between gap-4">
          <button type="button" className="terminal-back" onClick={() => navigate('home')}>
            {'> Back'}
          </button>
          {view === 'beta' && (
            <span className="text-right text-[0.9em] text-muted">
              Early beta version, use at your own risk.
            </span>
          )}
        </div>
      )}
    </>
  );
}
