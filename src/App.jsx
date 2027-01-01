import { useState } from 'react';
import AppleSnack from './AppleSnack.jsx';
import ShaderBackground from './ShaderBackground.jsx';
import TerminalPane, { initialView } from './TerminalPane.jsx';

export default function App() {
  const [view, setView] = useState(initialView);

  return (
    <>
      <ShaderBackground />
      <div className="app-shell relative z-10 flex min-h-dvh flex-col items-center p-4 sm:p-6">
        <main className={`flex w-full min-w-0 flex-1 items-center ${view === 'beta' ? 'max-w-[56rem]' : view === 'team' ? 'max-w-[26rem]' : 'max-w-[21.5rem]'}`}>
          <div className="metal-window w-full">
            <div className="metal-titlebar" aria-hidden="true">
              <span className="metal-lights" />
            </div>
            <div className="metal-screen overflow-hidden px-3.5 py-6 sm:px-4 sm:py-7">
              <div className={`flex min-h-0 flex-1 flex-col ${view === 'home' ? 'gap-[2.2em] pt-1' : 'gap-[1.5em]'}`}>
                {view === 'home' && <AppleSnack />}
                <TerminalPane onViewChange={setView} />
              </div>
            </div>
          </div>
        </main>

        <footer className="mt-6 text-center text-[0.86em] text-muted">
          <p>
            An{' '}
            <a href="https://owngoal.dev" className="text-ink/70 no-underline hover:text-accent">OwnGoal Studio</a>{' '}
            Project with AI{' '}
            <button type="button" className="term-inline text-muted hover:text-accent" onClick={() => { window.location.hash = 'team'; }}>(Team<svg className="ml-[0.15em] inline-block h-[0.85em] w-[0.85em] align-[-0.08em]" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 8.5 8.5 3.5M4.5 3.5h4v4" /></svg>)</button>
          </p>
          <p className="mt-1">
            Official Website:{' '}
            <a href="https://relaxin.owngoal.dev" className="text-ink/70 no-underline hover:text-accent">relaxin.owngoal.dev</a>
          </p>
        </footer>
      </div>
    </>
  );
}
