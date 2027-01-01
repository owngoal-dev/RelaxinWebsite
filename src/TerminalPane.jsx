//
//  TerminalPane.jsx
//  Relaxin Website
//
//  Created by Lakr233 on 7/29/26.
//  Copyright © 2026 OwnGoal Studio.
//  SPDX-License-Identifier: MIT
//

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { isNumericVersion } from './releaseVersion.js';
import {
  PACKAGES,
  PACKAGE_IDS,
  RELEASE_REPOSITORY,
  isValidReleaseManifest,
} from './releasePackages.js';
import ReleasePages from './ReleasePages.jsx';
import useTypewriter from './useTypewriter.js';

// The banner's glyphs are built across two rows, so it only reads right at
// leading-none — it stays in the DOM instead of fighting the terminal's
// line height.
export const BANNER = `█▀█ █▀▀ █   ▄▀█ ▀▄▀ █ █▄ █
█▀▄ ██▄ █▄▄ █▀█ █ █ █ █ ▀█`;

const DETAIL_VIEWS = ['compatibility', 'ios', 'tvos', 'visionos'];
const VIEWS = ['changelog', 'platforms', ...DETAIL_VIEWS];
const SPECS = [
  ['product', 'relaxin'],
  ['type', 'roothide'],
  ['released', '2026-07-29'],
];
const STATUS = 'public beta';
const SUPPORT_TITLE = 'iOS / tvOS / visionOS';
const VERSION_RANGE = '16.1–26.0.1*';

const RELEASE_MANIFEST_URL = `${import.meta.env.BASE_URL}release.json`;
const ALLOWED_DOWNLOAD_PREFIX = `https://github.com/${RELEASE_REPOSITORY}/releases/download/`;

// Entries live as one markdown file per version in ../changelog and are baked
// in at build time, so publishing an entry is just committing the file.
const changelogSources = import.meta.glob('../changelog/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const CHANGELOG = Object.entries(changelogSources)
  .flatMap(([path, raw]) => {
    const version = path.split('/').pop().replace(/\.md$/, '');
    if (!isNumericVersion(version)) return [];
    const released = /^Released:\s*(\S.*)$/m.exec(raw)?.[1].trim();
    const notes = Array.from(raw.matchAll(/^- +(\S.*)$/gm), (m) => m[1].trim());
    return [{ version, released, notes }];
  })
  .sort((a, b) => {
    const left = a.version.split('.').map(Number);
    const right = b.version.split('.').map(Number);
    for (let i = 0; i < left.length; i += 1) {
      if (left[i] !== right[i]) return right[i] - left[i];
    }
    return 0;
  });

async function loadReleaseManifest() {
  const response = await fetch(
    new URL(RELEASE_MANIFEST_URL, window.location.href),
    { cache: 'no-store' }
  );
  if (!response.ok) {
    throw new Error(`release manifest request failed with ${response.status}`);
  }
  const manifest = await response.json();
  if (!isValidReleaseManifest(manifest)) {
    throw new Error('release manifest is invalid');
  }
  return manifest;
}

function triggerDownload(pkg) {
  if (!pkg?.url?.startsWith(ALLOWED_DOWNLOAD_PREFIX)) {
    throw new Error('unexpected release download URL');
  }
  const link = document.createElement('a');
  link.href = pkg.url;
  link.rel = 'noopener noreferrer';
  document.body.append(link);
  link.click();
  link.remove();
}

function menuFor(release, view = 'home') {
  if (view === 'changelog' || DETAIL_VIEWS.includes(view)) {
    return [{ kind: 'back', title: 'Back' }];
  }
  const packages = release?.packages;
  if (view === 'platforms') {
    return [
      ...['tvos', 'visionos'].map((id) => ({
        kind: 'download',
        extension: id,
        disabled: !packages?.[id],
        title: packages?.[id]
          ? `Download ${release.releaseVersion}.ipa`
          : release === undefined
            ? 'Loading releases...'
            : 'Download unavailable',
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

// SGR attributes — the colors themselves come from the terminal theme,
// which is read from the page's CSS variables, so light/dark lives in one place.
const R = '\x1b[0m'; // reset
const B = '\x1b[1m'; // bold
const G = '\x1b[32m'; // accent
const D = '\x1b[90m'; // muted

const LINE_HEIGHT = 1.5; // matches the page's body line height
// Keep the same font size across all views of the portrait card.
const MAX_FONT_SIZE = 12;
const MIN_FONT_SIZE = 8;
// Long enough for the fade in styles.css to reach zero before the screens are
// exchanged behind it; the two have to be read together.
const SWAP_MS = 110;

// Keep a readable minimum column count; detailed ranges wrap on their own page.
const CONTENT_COLS = 38;
function wrapText(text, width) {
  const wrapped = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (!line) line = word;
    else if (line.length + 1 + word.length <= width) line += ` ${word}`;
    else {
      wrapped.push(line);
      line = word;
    }
  }
  if (line) wrapped.push(line);
  return wrapped;
}

function changelogBody(cols) {
  const width = Math.max(20, cols - 5);
  return CHANGELOG.flatMap((entry) => {
    const released = entry.released ? ` ${D}(${entry.released})${R}` : '';
    return [
      '',
      `  ${B}v${entry.version}${R}${released}`,
      ...entry.notes.flatMap((note) => {
        const [first, ...rest] = wrapText(note, width);
        return [`  ${D}-${R} ${first}`, ...rest.map((line) => `    ${line}`)];
      }),
    ];
  });
}

// The full list every time: the host is a fixed-height native scroll
// container, so wheel, touch and scrollbar all come for free and the card
// keeps one size however long the list grows. Back is pinned outside the
// terminal, so it stays reachable without scrolling to the bottom.
function composeChangelog(cols) {
  return {
    lines: [`${G}$${R} ${B}relaxin --changelog${R}`, ...changelogBody(cols)],
    menuRows: new Map(),
  };
}

function menuLine(item, active) {
  const row = `${active ? '>' : ' '} ${item.title}`;
  const note = item.note ? `${D} ${item.note}${R}` : '';
  if (item.disabled) return `${D}${row}${R}`;
  return active ? `${G}${B}${row}${note}${R}` : `${row}${note}`;
}

function composeDownloads(selected, release) {
  const lines = [`${G}$${R} ${B}relaxin --platforms${R}`];
  const menuRows = new Map();
  const menu = menuFor(release, 'platforms');
  menu.forEach((item, index) => {
    if (item.kind === 'download') {
      lines.push(
        '',
        '',
        `  ${B}${item.extension === 'tvos' ? 'Apple TV 4K' : 'Apple Vision Pro'}${R}`
      );
    } else if (index === 2) lines.push('', '');
    menuRows.set(lines.length, index);
    lines.push(menuLine(item, index === selected));
  });
  lines.push('', `${G}$${R} `);
  return { lines, menuRows };
}

/** Builds the whole screen; returns the lines plus where the menu landed. */
function compose(selected, release, view = 'home', cols = CONTENT_COLS, prompt = '') {
  if (view === 'changelog') return composeChangelog(cols);
  if (view === 'platforms') return composeDownloads(selected, release);
  if (DETAIL_VIEWS.includes(view)) return { lines: [''], menuRows: new Map() };

  const lines = [
    `${G}$${R} ${B}relaxin --info${R}`,
    ...SPECS.map(([key, value]) => `  ${D}${key.padEnd(9)}${R}${value}`),
  ];
  const menuRows = new Map();
  const menu = menuFor(release, view);
  const supportIndex = menu.findIndex((item) => item.kind === 'compatibility');
  menuRows.set(lines.length, supportIndex);
  lines.push(
    `${selected === supportIndex ? `${G}>` : ' '} ${D}${'support'.padEnd(9)}${R}${G}${SUPPORT_TITLE}${R}`
  );
  menuRows.set(lines.length, supportIndex);
  lines.push(`  ${D}${'range'.padEnd(9)}${R}${G}${VERSION_RANGE}${R}`);
  lines.push(`  ${D}${'status'.padEnd(9)}${R}${G}${STATUS}${R}`, '');

  if (!release) {
    lines.push(
      release === undefined
        ? `${D}  loading releases...${R}`
        : `${D}  releases unavailable${R}`
    );
    lines.push('');
  }

  menu.forEach((item, i) => {
    // Support is an interactive info row above the downloads.
    if (item.kind === 'compatibility') return;
    // Secondary pages sit apart from the downloads.
    if (i > 0 && item.kind !== 'download' && menu[i - 1].kind === 'download') {
      lines.push('');
    }
    menuRows.set(lines.length, i);
    lines.push(menuLine(item, i === selected));
  });
  lines.push('', `${G}$${R} ${prompt.slice(0, cols - 3)}`);
  return { lines, menuRows };
}

// The download rows only exist once the manifest loads, so the terminal is
// sized for that taller screen and the menu never scrolls into view.
const LOADED_SHAPE = {
  releaseVersion: '',
  packages: Object.fromEntries(PACKAGE_IDS.map((id) => [id, {}])),
};
const HOME_ROWS = compose(0, LOADED_SHAPE).lines.length;

function readTheme() {
  const cs = getComputedStyle(document.documentElement);
  const v = (name) => cs.getPropertyValue(name).trim();
  const accent = v('--accent');
  return {
    background: 'rgba(0, 0, 0, 0)',
    foreground: v('--ink'),
    cursor: accent,
    cursorAccent: v('--paper'),
    green: accent,
    brightGreen: accent,
    brightBlack: v('--muted'),
    selectionBackground: v('--selection'),
    selectionForeground: v('--paper'),
  };
}

export default function TerminalPane({ onViewChange }) {
  const hostRef = useRef(null);
  const termRef = useRef(null);
  const menuRowsRef = useRef(new Map());
  const selectedRef = useRef(0);
  const releaseRef = useRef(undefined);
  const viewRef = useRef('home');
  const fitRef = useRef(null);
  const promptRef = useRef('');
  const swapTimer = useRef(0);
  const [selected, setSelected] = useState(0);
  const [release, setRelease] = useState(undefined);
  const [view, setView] = useState(() => {
    const page = window.location.hash.slice(1);
    return VIEWS.includes(page) ? page : 'home';
  });
  const { text: promptText, phrase: slogan } = useTypewriter(view === 'home');

  const paint = useCallback(() => {
    const term = termRef.current;
    if (!term) return;
    const { lines, menuRows } = compose(
      selectedRef.current,
      releaseRef.current,
      viewRef.current,
      term.cols,
      promptRef.current
    );
    menuRowsRef.current = menuRows;
    // The changelog screen is taller than the home screen, so the row count
    // follows whatever is on screen.
    if (term.rows !== lines.length) term.resize(term.cols, lines.length);
    const showPrompt = ['home', 'platforms'].includes(viewRef.current);
    term.write(`\x1b[?25l\x1b[H\x1b[2J${lines.join('\r\n')}${showPrompt ? '\x1b[?25h' : ''}`);
  }, []);

  /* Both screens are exchanged while the card is faded out, because the pieces
     cannot land in one frame: the chrome around the terminal is React's to
     commit, the canvas inside it is xterm's, and xterm only draws on its own
     next frame. Fading first means the mismatched frame is never on screen. */
  const swapView = useCallback((next) => {
    if (next === viewRef.current) return;
    document.documentElement.classList.add('screen-swapping');
    window.clearTimeout(swapTimer.current);
    swapTimer.current = window.setTimeout(() => {
      setView(next);
      setSelected(0);
    }, SWAP_MS);
  }, []);

  const activateMenuItem = useCallback(
    (item) => {
      if (item.disabled) return;
      if (item.kind === 'download') {
        const pkg = releaseRef.current?.packages?.[item.extension];
        if (pkg) triggerDownload(pkg);
        return;
      }
      if (item.kind !== 'link') {
        swapView(item.kind === 'back' ? 'home' : item.kind);
        return;
      }
      window.open(item.url, '_blank', 'noopener,noreferrer');
    },
    [swapView]
  );

  useEffect(() => {
    const navigate = () => {
      const next = window.location.hash.slice(1);
      setView(VIEWS.includes(next) ? next : 'home');
      setSelected(0);
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(swapTimer.current);
      document.documentElement.classList.remove('screen-swapping');
    },
    []
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const term = new Terminal({
      cols: CONTENT_COLS,
      rows: HOME_ROWS,
      fontFamily: getComputedStyle(host).fontFamily,
      fontSize: MAX_FONT_SIZE,
      lineHeight: LINE_HEIGHT,
      allowTransparency: true,
      cursorBlink: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      cursorStyle: 'block',
      cursorInactiveStyle: 'block',
      disableStdin: true,
      scrollback: 0,
      theme: readTheme(),
    });
    term.open(host);
    termRef.current = term;

    // With no scrollback, xterm swallows wheel events and replays them as
    // arrow keys. Declining them here lets the wheel fall through to whatever
    // actually scrolls — the changelog's host container, or the page.
    term.attachCustomWheelEventHandler(() => false);

    // Measure the font itself, not a rounded column count at the initial
    // viewport width. The same width must produce the same size after resize
    // or reload, including when the terminal starts hidden on a details page.
    const metrics = document.createElement('canvas').getContext('2d');
    metrics.font = `${MAX_FONT_SIZE}px ${getComputedStyle(host).fontFamily}`;
    const cellRatio = metrics.measureText('W').width / MAX_FONT_SIZE;
    const container = host.parentElement;

    const fit = () => {
      const width = host.hidden ? container.clientWidth : host.clientWidth;
      if (!width) return;
      const size = Math.min(
        MAX_FONT_SIZE,
        Math.max(MIN_FONT_SIZE, Math.floor(width / (CONTENT_COLS * cellRatio)))
      );
      const cols = Math.max(CONTENT_COLS, Math.floor(width / (size * cellRatio)));
      if (term.options.fontSize !== size) term.options.fontSize = size;
      // paint() owns the row count, since it varies by screen.
      if (term.cols !== cols) term.resize(cols, term.rows);
      // The card's chrome tracks the terminal so every glyph on screen matches.
      document.documentElement.style.setProperty('--ui-font-size', `${size}px`);
      paint();
    };
    fitRef.current = fit;

    // Menu rows double as actions: click to activate, hover to select.
    const links = term.registerLinkProvider({
      provideLinks(y, callback) {
        const index = menuRowsRef.current.get(y - 1);
        if (index === undefined) return callback(undefined);
        const item = menuFor(releaseRef.current, viewRef.current)[index];
        if (item.disabled) return callback(undefined);
        callback([
          {
            range: { start: { x: 1, y }, end: { x: term.cols, y } },
            text: item.title,
            decorations: { pointerCursor: true, underline: false },
            activate: () => {
              activateMenuItem(item);
            },
            hover: () => setSelected(index),
          },
        ]);
      },
    });

    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (DETAIL_VIEWS.includes(viewRef.current)) return;
      if (e.target.closest('a, button')) return;
      const menu = menuFor(releaseRef.current, viewRef.current);
      if (menu.length === 0) return;
      const down = e.key === 'ArrowDown' || e.key === 'j';
      const up = e.key === 'ArrowUp' || e.key === 'k';
      if (e.key === 'Escape' && viewRef.current !== 'home') {
        setView('home');
        setSelected(0);
        e.preventDefault();
      } else if (viewRef.current === 'changelog' && (down || up)) {
        // Back is the only item here, so the arrows scroll the entries instead.
        const line = term.options.fontSize * LINE_HEIGHT;
        host.scrollBy({ top: (down ? 1 : -1) * line * 3 });
        e.preventDefault();
      } else if (down) {
        setSelected((i) => (i + 1) % menu.length);
        e.preventDefault();
      } else if (up) {
        setSelected((i) => (i - 1 + menu.length) % menu.length);
        e.preventDefault();
      } else if (e.key === 'Enter') {
        activateMenuItem(menu[selectedRef.current]);
        e.preventDefault();
      }
    };

    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      term.options.theme = readTheme();
    };

    const observer = new ResizeObserver(fit);
    observer.observe(host);
    observer.observe(container);
    // Capture phase: the focused xterm textarea stops keydown propagation, so
    // a bubble listener on document would never hear the menu keys.
    document.addEventListener('keydown', onKey, true);
    darkQuery.addEventListener('change', applyTheme);
    fit();
    if (!host.hidden) term.focus();

    return () => {
      observer.disconnect();
      document.removeEventListener('keydown', onKey, true);
      darkQuery.removeEventListener('change', applyTheme);
      links.dispose();
      term.dispose();
      termRef.current = null;
    };
  }, [activateMenuItem, paint]);

  useEffect(() => {
    selectedRef.current = selected;
    paint();
  }, [selected, paint]);

  useEffect(() => {
    promptRef.current = promptText;
    paint();
  }, [promptText, paint]);

  useEffect(() => {
    let active = true;
    loadReleaseManifest()
      .then((loaded) => {
        if (active) setRelease(loaded);
      })
      .catch((error) => {
        console.error('Release manifest could not be loaded', error);
        if (active) setRelease(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    releaseRef.current = release;
    paint();
  }, [release, paint]);

  // Layout, not passive: the resize and the repaint have to be in place before
  // the browser paints the commit that changed the chrome around them.
  useLayoutEffect(() => {
    viewRef.current = view;
    // App owns the card's chrome and swaps what shares the screen.
    onViewChange?.(view);
    window.history.replaceState(null, '', view === 'home' ? window.location.pathname : `#${view}`);
    // A fresh screen starts at its top, not wherever the last one left off.
    if (hostRef.current) hostRef.current.scrollTop = 0;
    // The host's box changes with the view, so re-fit before the first paint
    // rather than settling over a few frames.
    (fitRef.current ?? paint)();
    if (['home', 'platforms'].includes(view)) termRef.current?.focus();
    // Two frames to show the card again: one for xterm to take the write off
    // its buffer, one for it to put the result on the canvas.
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        document.documentElement.classList.remove('screen-swapping');
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [view, paint, onViewChange]);

  const menu = menuFor(release, view);
  const details = DETAIL_VIEWS.includes(view);

  return (
    <>
      {/* Details pin Back below their scroll area; downloads keep it in the menu. */}
      <div
        ref={hostRef}
        hidden={details}
        className={`terminal-pane${
          view !== 'home' ? ' terminal-pane-scroll min-h-0 flex-1' : ''
        }${view === 'platforms' ? ' terminal-pane-downloads' : ''}`}
        aria-hidden="true"
      />
      {details && (
        <ReleasePages
          view={view}
          onNavigate={swapView}
        />
      )}
      {view !== 'home' && view !== 'platforms' && (
        <button
          type="button"
          className="terminal-back"
          onClick={() => activateMenuItem({ kind: 'back' })}
        >
          {'> Back'}
        </button>
      )}
      {/* The terminal is an opaque grid of text to assistive tech, so mirror it. */}
      <div className="sr-only" hidden={details}>
        <h1>Relaxin</h1>
        {view === 'home' && <p>{slogan}</p>}
        {view === 'home' && <ul>
          {SPECS.map(([key, value]) => <li key={key}>{key}: {value}</li>)}
          <li>range: {VERSION_RANGE}. Not all devices or versions in this range are supported. See the compatibility list.</li>
          <li>status: {STATUS}</li>
        </ul>}
        <ul>
          {menu.filter((item) => item.kind !== 'back' || view === 'platforms').map((item) => (
            <li key={item.extension ?? item.kind}>
              <button
                type="button"
                aria-label={view === 'platforms' && item.extension ? `${PACKAGES[item.extension].title}, ${item.title}` : undefined}
                disabled={item.disabled}
                onClick={() => activateMenuItem(item)}
              >
                {item.kind === 'back' ? '> Back' : item.note ? `${item.title} ${item.note}` : item.title}
              </button>
            </li>
          ))}
        </ul>
        {view === 'changelog' && (
          <section>
            <h2>Changelog</h2>
            {CHANGELOG.map((entry) => (
              <div key={entry.version}>
                <h3>
                  v{entry.version}
                  {entry.released ? ` (${entry.released})` : ''}
                </h3>
                <ul>
                  {entry.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        )}
      </div>
    </>
  );
}
