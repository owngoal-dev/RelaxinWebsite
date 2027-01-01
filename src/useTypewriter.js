import { useEffect, useState } from 'react';

const SLOGANS = [
  'freedom needs no permission',
  'no one owns the jailbreak scene',
  'no idols no gatekeepers',
  'we build our own way',
  'you do not need their approval',
  'the first full sptm jailbreak',
];

// Type one phrase per visit, then leave it beside the blinking cursor.
export default function useTypewriter(active) {
  const [phrase, setPhrase] = useState('');
  const [text, setText] = useState('');

  useEffect(() => {
    if (!active) {
      setText('');
      return;
    }

    const next = SLOGANS[Math.floor(Math.random() * SLOGANS.length)];
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer;
    let index = 0;
    setPhrase(next);
    setText(motion.matches ? next : '');

    const type = () => {
      index += 1;
      setText(next.slice(0, index));
      if (index < next.length) {
        timer = window.setTimeout(type, 70 + Math.random() * 60);
      }
    };
    const finish = () => {
      if (!motion.matches) return;
      window.clearTimeout(timer);
      setText(next);
    };

    if (!motion.matches) timer = window.setTimeout(type, 700);
    motion.addEventListener('change', finish);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener('change', finish);
    };
  }, [active]);

  return { text, phrase };
}
