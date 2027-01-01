import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const SHEET_URL = '/apple-frames.png';
const FRAMES = 7;
const SCRIPT = [
  ...[620, 600, 600, 580, 580, 560, 900].map((hold, frame) => ({ frame, hold })),
  { frame: 6, hold: 120, cls: 'toss' },
  { frame: 0, hold: 430, cls: 'spawn' },
];
const COARSE = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
const BOX_W = COARSE ? 116 : 64;
const BOX_H = COARSE ? 139 : 77;
const GRAVITY = 2200, REST = 0.34, FRICTION = 0.82, AIR = 0.995, SPIN_LOSS = 0.985;
const SHRINK_MS = 460, END_SCALE = 0.42, SLEEP_V = 8, SLEEP_VR = 10, SLEEP_FRAMES = 16;
const POOF_MS = 260, PUFF_MS = 560, SHARDS = 20, BLAST_R = 190, BLAST_FORCE = 1800;
const BURST_CHANCE = 0.2, BURST_COUNT = 5, MAX_CORES = 128;

const framePos = (f) => `${(f / (FRAMES - 1)) * 100}% 50%`;
const coreTransform = (c) =>
  `translate3d(${c.x - BOX_W / 2}px,${c.y - BOX_H / 2}px,0) rotate(${c.rot}deg) scale(${c.s})`;
const coreScale = (c, now) =>
  1 - (1 - END_SCALE) * Math.min(Math.max((now - c.born) / SHRINK_MS, 0), 1);
const makeShards = () =>
  Array.from({ length: SHARDS }, (_, k) => ({
    a: (360 / SHARDS) * k + (Math.random() - 0.5) * 26,
    d: 26 + Math.random() * 46,
    s: 0.3 + Math.random() * 0.75,
    delay: Math.random() * 40,
    dur: 320 + Math.random() * 240,
  }));

function evictOldest(list, now) {
  let over = list.filter((c) => !c.poof).length - MAX_CORES;
  for (const c of list) {
    if (over <= 0) break;
    if (!c.poof) {
      c.poof = now;
      over -= 1;
    }
  }
}

export default function AppleSnack() {
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stageRef = useRef(null);
  const live = useRef([]);
  const smoke = useRef([]);
  const nodes = useRef(new Map());
  const seq = useRef(0);
  const [frame, setFrame] = useState(0);
  const [cores, setCores] = useState([]);
  const [puffs, setPuffs] = useState([]);

  const syncCores = () => setCores([...live.current]);
  const syncPuffs = () => setPuffs([...smoke.current]);

  const toss = useCallback((rect, photo = FRAMES - 1, fuse = false) => {
    const dir = Math.random() < 0.5 ? -1 : 1;
    const now = performance.now();
    live.current.push({
      id: ++seq.current, photo, fuse,
      x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
      vx: dir * (240 + Math.random() * 200), vy: -560 - Math.random() * 140,
      rot: 0, vr: dir * (200 + Math.random() * 260),
      born: now, s: 1, calm: 0, asleep: false,
    });
    evictOldest(live.current, now);
    syncCores();
  }, []);

  const remove = useCallback((id) => {
    const hit = live.current.find((c) => c.id === id);
    if (!hit || hit.poof) return;
    hit.poof = performance.now();
    for (const c of live.current) {
      if (c === hit || c.poof) continue;
      c.asleep = false;
      c.calm = 0;
      const dx = c.x - hit.x, dy = c.y - hit.y, d = Math.hypot(dx, dy);
      if (d > BLAST_R) continue;
      const nx = d < 0.001 ? 0 : dx / d, ny = d < 0.001 ? -1 : dy / d;
      const falloff = 1 - d / BLAST_R;
      c.vx += nx * BLAST_FORCE * falloff;
      c.vy += ny * BLAST_FORCE * falloff;
      c.vr += (Math.random() - 0.5) * 400 * falloff;
    }
    smoke.current.push({ id: `p${hit.id}`, x: hit.x, y: hit.y, born: hit.poof, shards: makeShards() });
    syncPuffs();
    syncCores();
  }, []);

  useEffect(() => {
    let last = performance.now(), raf = 0;
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      if (smoke.current.some((p) => now - p.born > PUFF_MS)) {
        smoke.current = smoke.current.filter((p) => now - p.born <= PUFF_MS);
        syncPuffs();
      }
      if (live.current.some((c) => c.poof && now - c.poof > POOF_MS)) {
        live.current = live.current.filter((c) => !c.poof || now - c.poof <= POOF_MS);
        syncCores();
      }
      const fused = live.current.filter((c) => c.fuse && !c.poof && c.vy >= 0);
      if (fused.length) {
        live.current = live.current.filter((c) => !fused.includes(c));
        for (const c of fused) {
          smoke.current.push({ id: `b${c.id}`, x: c.x, y: c.y, born: now, shards: makeShards() });
          for (let k = 0; k < BURST_COUNT; k++) {
            const a = Math.PI * (1 + (k + 0.5) / BURST_COUNT) + (Math.random() - 0.5) * 0.34;
            const speed = 380 + Math.random() * 240;
            live.current.push({
              ...c, id: ++seq.current, fuse: false,
              vx: c.vx * 0.35 + Math.cos(a) * speed, vy: Math.sin(a) * speed,
              vr: (Math.random() - 0.5) * 520, calm: 0, asleep: false, paint: false,
            });
          }
        }
        evictOldest(live.current, now);
        syncPuffs();
        syncCores();
      }

      const list = live.current.filter((c) => !c.poof);
      const floor = window.innerHeight - 4, wallR = window.innerWidth;
      for (const c of list) {
        c.s = coreScale(c, now);
        c.r = (BOX_W / 2) * c.s * 0.78;
        if (c.asleep) continue;
        c.vy += GRAVITY * dt;
        c.vx *= AIR;
        c.vy *= AIR;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vr * dt;
        c.vr *= SPIN_LOSS ** (dt * 60);
      }

      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (a.asleep && b.asleep) continue;
          const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d, ov = (min - d) / 2;
          a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
          const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rvn < -SLEEP_V) {
            const imp = -(1 + REST) * rvn * 0.5;
            a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
            a.asleep = b.asleep = false; a.calm = b.calm = 0;
          } else if (Math.abs(rvn) > 1) {
            a.asleep = b.asleep = false;
          }
        }
      }

      for (const c of list) {
        if (c.asleep) continue;
        if (c.y + c.r > floor) {
          c.y = floor - c.r;
          if (c.vy > 0) c.vy = Math.abs(c.vy) < 60 ? 0 : -c.vy * REST;
          c.vx *= FRICTION; c.vr *= FRICTION;
        }
        if (c.x - c.r < 0) { c.x = c.r; c.vx = Math.abs(c.vx) * REST; c.vy *= FRICTION; }
        else if (c.x + c.r > wallR) { c.x = wallR - c.r; c.vx = -Math.abs(c.vx) * REST; c.vy *= FRICTION; }
        c.calm = Math.abs(c.vx) + Math.abs(c.vy) < SLEEP_V && Math.abs(c.vr) < SLEEP_VR ? c.calm + 1 : 0;
        if (c.calm > SLEEP_FRAMES) { c.asleep = true; c.paint = true; c.vx = c.vy = c.vr = 0; }
      }

      for (const c of live.current) {
        if (c.asleep && !c.paint) continue;
        const el = nodes.current.get(c.id);
        if (el) el.style.transform = coreTransform(c);
        c.paint = false;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const step = SCRIPT[Math.min(frame, SCRIPT.length - 1)];
  useEffect(() => {
    if (!reduce && step.cls === 'toss' && stageRef.current) toss(stageRef.current.getBoundingClientRect());
  }, [step.cls, frame, toss, reduce]);

  useEffect(() => {
    if (reduce) return undefined;
    const id = setTimeout(() => setFrame((n) => (n + 1) % SCRIPT.length), step.hold);
    return () => clearTimeout(id);
  }, [frame, step.hold, reduce]);

  const shown = reduce ? SCRIPT[0] : step;

  return (
    <>
      <div
        ref={stageRef}
        className={`snack-stage${shown.cls ? ` ${shown.cls}` : ''}`}
        onClick={() => {
          if (reduce || !stageRef.current || shown.cls) return;
          toss(stageRef.current.getBoundingClientRect(), shown.frame, Math.random() < BURST_CHANCE);
          setFrame(SCRIPT.length - 1);
        }}
      >
        <div className="snack-inner">
          <div className="snack-photo" aria-hidden="true" style={{ backgroundImage: `url(${SHEET_URL})`, backgroundPosition: framePos(shown.frame) }} />
        </div>
      </div>
      {createPortal(
        <div id="pile" aria-hidden="true" style={{ '--box-w': `${BOX_W}px`, '--box-h': `${BOX_H}px` }}>
          {puffs.map((p) => (
            <div key={p.id} className="puff" style={{ left: p.x, top: p.y }}>
              <i className="puff-ring" />
              {p.shards.map((sh, k) => (
                <i key={k} style={{ '--a': `${sh.a}deg`, '--d': `${sh.d}px`, '--s': sh.s, animationDelay: `${sh.delay}ms`, animationDuration: `${sh.dur}ms` }} />
              ))}
            </div>
          ))}
          {cores.map((c) => (
            <div
              key={c.id}
              ref={(el) => (el ? nodes.current.set(c.id, el) : nodes.current.delete(c.id))}
              className={`core${c.poof ? ' poof' : ''}`}
              onClick={() => remove(c.id)}
              style={{ transform: coreTransform(c) }}
            >
              <div className="core-inner">
                <div className="snack-photo" style={{ backgroundImage: `url(${SHEET_URL})`, backgroundPosition: framePos(c.photo) }} />
              </div>
            </div>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}
