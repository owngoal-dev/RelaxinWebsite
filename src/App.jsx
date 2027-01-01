//
//  App.jsx
//  Relaxin Website
//
//  Created by Lakr233 on 7/29/26.
//  Copyright © 2026 OwnGoal Studio.
//  SPDX-License-Identifier: MIT
//

import { useState } from 'react';
import AppleSnack from './AppleSnack.jsx';
import ShaderBackground from './ShaderBackground.jsx';
import TerminalPane, { BANNER } from './TerminalPane.jsx';

const STUDIO_URL = 'https://owngoal.dev';

const CREDITS = [
  {
    prefix: 'Developer',
    people: [
      { handle: '@82Flex', role: 'RootHide, PPL/TXM' },
      { handle: '@roothideDev', role: 'RootHide, TXM' },
    ],
  },
  {
    prefix: 'Design',
    people: [{ handle: '@Fayezheng_', role: 'Web Design' }],
  },
  {
    prefix: 'Security Research',
    people: [
      { handle: '@0x88FFA357', role: 'SPTM/PPL, CI' },
      { handle: '@Lakr233', role: 'SPTM, GPU Magic, UI' },
      { handle: '@pattern_F_', role: 'Exploits' },
    ],
  },
];

export default function App() {
  // Only home includes the logo and apple above the terminal.
  const [view, setView] = useState('home');
  const home = view === 'home';

  return (
    <>
      <ShaderBackground />

      <div
        className="relative z-10 flex min-h-dvh flex-col items-center p-4 sm:p-6"
        style={{ fontSize: 'var(--ui-font-size, 14px)' }}
      >
        {/* min-w-0: without it the terminal's intrinsic width would widen the
            card, and the width the font size is solved from becomes circular. */}
        <main className="flex w-full max-w-[22rem] min-w-0 flex-1 items-center">
          {/* Every view shares one portrait frame; long content scrolls inside. */}
          <div className="metal-window metal-window-portrait w-full">
            <div className="metal-titlebar" aria-hidden="true">
              <span className="metal-lights" />
              <span className="metal-title">relaxin</span>
            </div>
            {/* Tight at the sides, where every pixel is terminal width and so
                type size — but generous top and bottom, or the banner reads as
                if it were falling out of the frame. */}
            <div className="metal-screen overflow-hidden px-2 py-4 sm:px-3 sm:py-5">
              {/* Home and platform downloads share a bottom prompt baseline. */}
              <div className={[
                'flex min-h-0 flex-1 flex-col justify-center pt-[0.45em]',
                home ? 'screen-content-home gap-[2.2em]' : 'gap-[1.5em]',
                view === 'platforms' ? 'screen-content-platforms' : '',
              ].join(' ')}>
                {home && (
                  <>
                    {/* Centred with the apple below it, so the two read as one
                        lockup instead of a stray left-aligned block. */}
                    <pre className="text-center leading-none text-ink" aria-hidden="true">
                      {BANNER}
                    </pre>
                    <AppleSnack />
                  </>
                )}
                <TerminalPane onViewChange={setView} />
              </div>
            </div>
          </div>
        </main>

        <footer className="mt-6 text-center text-[0.86em] text-muted">
          <p>
            An{' '}
            <a href={STUDIO_URL} className="text-ink/70 no-underline hover:text-accent">
              OwnGoal Studio
            </a>{' '}
            Project with AI
          </p>
          <p className="mt-1">
            {CREDITS.map((group, groupIndex) => (
              <span key={group.prefix} className="inline-block max-w-full align-baseline">
                <span className="whitespace-nowrap font-bold text-ink">
                  {group.prefix}
                </span>{' '}
                {group.people.map((person, personIndex) => (
                  <span key={person.handle}>
                    {personIndex > 0 ? ' ' : null}
                    <a
                      href={`https://x.com/${person.handle.slice(1)}`}
                      title={person.role}
                      className="text-muted no-underline hover:text-accent"
                    >
                      {person.handle}
                    </a>
                  </span>
                ))}
                {groupIndex < CREDITS.length - 1 ? (
                  <>
                    <span aria-hidden="true">&nbsp;/&nbsp;</span>{' '}
                  </>
                ) : null}
              </span>
            ))}
          </p>
          <p className="mt-1">
            Based on opa334&apos;s Dopamine and all of its contributors
          </p>
        </footer>
      </div>
    </>
  );
}
