//
//  AppleSnack.jsx
//  Relaxin Website
//
//  Created by Lakr233 on 8/2/26.
//  Copyright © 2026 OwnGoal Studio.
//  SPDX-License-Identifier: MIT
//

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/* An apple, eaten bite by bite, core flicked away, repeat. The picture is a
   seven-frame photo strip — whole, five bites, core — stepped by
   background-position, so there is one request and no flicker between frames. */
const SHEET_URL = `${import.meta.env.BASE_URL}apple-frames.png`;
const PHOTO_FRAMES = 7;

/* Chewing has a rhythm: the bite is instant, then the jaw works for a beat.
   After the last bite the core is held, flicked away, and a fresh apple grows
   back in its place. `cls` drives the transform; `frame` picks the picture. */
const SNACK_SCRIPT = [
  { frame: 0, hold: 620 },
  { frame: 1, hold: 600 },
  { frame: 2, hold: 600 },
  { frame: 3, hold: 580 },
  { frame: 4, hold: 580 },
  { frame: 5, hold: 560 },
  { frame: 6, hold: 900 },
  { frame: 6, hold: 120, cls: 'toss' },
  { frame: 0, hold: 430, cls: 'spawn' },
];

/* Discarded cores are simulated as real objects. Each is a disc with gravity,
   restitution against the floor and walls, and pairwise collisions so a heap
   piles up instead of reading as a flat row. Positions are centres, which is
   also why a toss starts exactly where the eaten apple sat. */
const GRAVITY = 2200; // px/s^2
const REST = 0.34; // bounce off the floor
const FRICTION = 0.82; // tangential loss on contact
const AIR = 0.995;
const SPIN_LOSS = 0.985; // per frame; the toss should tumble, not stop dead
const COARSE =
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
// a core has to be big enough to hit with a thumb, and the phone screen is small
const BOX_W = COARSE ? 116 : 64;
const BOX_H = COARSE ? 139 : 77;
const SHRINK_MS = 460;
const END_SCALE = 0.42;
const SLEEP_V = 8; // linear speed under which a core counts as calm
const SLEEP_VR = 10; // and the same for spin
const SLEEP_FRAMES = 16; // how long it must stay calm before freezing
const POOF_MS = 260; // length of the dismiss animation
const PUFF_MS = 560; // the debris outlives the core it came from
const SHARDS = 20; // grains thrown out by the burst
const BLAST_R = 190; // how far the shock is felt
const BLAST_FORCE = 1800; // px/s handed to a core standing right next to it

/* Now and then a flicked apple turns out to be a firework: it goes off at the
   top of its arc and rains down as five of the very same apple. */
const BURST_CHANCE = 0.2;
const BURST_COUNT = 5;
const BURST_SPEED = 380; // px/s along the fan, before the spread below
const BURST_SPREAD = 240; // and how much faster the outermost pieces travel
const BURST_INHERIT = 0.35; // share of the parent's flight the pieces keep

/* The pile is allowed to grow to a crowd and no further. Past this, the apples
   that landed first give up their place to the ones still coming. */
const MAX_CORES = 128;

/* Marks the oldest apples for dismissal until the pile is back within its
   cap — they leave through the same poof the tap does, just without the blast,
   so the eviction reads as part of the game rather than a dropped frame. */
function evictOldest(list, now) {
  let over = list.reduce((n, c) => (c.poof ? n : n + 1), 0) - MAX_CORES;
  if (over <= 0) return;
  for (const c of list) {
    if (over <= 0) break;
    if (c.poof) continue;
    c.poof = now;
    over -= 1;
  }
}

/* An even fan reads as a decoration; jittering angle, reach and size is what
   makes it read as something coming apart. */
const makeShards = () =>
  Array.from({ length: SHARDS }, (_, k) => ({
    a: (360 / SHARDS) * k + (Math.random() - 0.5) * 26,
    d: 26 + Math.random() * 46,
    s: 0.3 + Math.random() * 0.75,
    delay: Math.random() * 40,
    dur: 320 + Math.random() * 240,
  }));

const coreTransform = (c) =>
  `translate3d(${c.x - BOX_W / 2}px, ${c.y - BOX_H / 2}px, 0)` +
  ` rotate(${c.rot}deg) scale(${c.s})`;

/* Clamped at both ends. A rAF callback carries the frame's start time, which
   can predate the toss that ran earlier in that same frame — and a negative
   progress would hatch the core several times larger than the apple it came
   from rather than at its size. */
const coreScale = (c, now) =>
  1 - (1 - END_SCALE) * Math.min(Math.max((now - c.born) / SHRINK_MS, 0), 1);

const framePosition = (frame) => `${(frame / (PHOTO_FRAMES - 1)) * 100}% 50%`;

function CorePile({ cores, puffs, onRemove, nodes }) {
  return (
    <div
      id="pile"
      aria-hidden="true"
      /* one source of truth for the box: the solver's collider and the CSS that
         draws it have to agree, or cores overlap or float apart */
      style={{ '--box-w': `${BOX_W}px`, '--box-h': `${BOX_H}px` }}
    >
      {puffs.map((p) => (
        <div key={p.id} className="puff" style={{ left: p.x, top: p.y }}>
          <i className="puff-ring" />
          {p.shards.map((sh, k) => (
            <i
              key={k}
              style={{
                '--a': `${sh.a}deg`,
                '--d': `${sh.d}px`,
                '--s': sh.s,
                animationDelay: `${sh.delay}ms`,
                animationDuration: `${sh.dur}ms`,
              }}
            />
          ))}
        </div>
      ))}
      {cores.map((c) => (
        <div
          key={c.id}
          ref={(el) => {
            if (el) nodes.current.set(c.id, el);
            else nodes.current.delete(c.id);
          }}
          className={`core${c.poof ? ' poof' : ''}`}
          onClick={() => onRemove(c.id)}
          /* Only the initial placement. Every frame after this one is written
             straight to the node by the simulation. */
          style={{ transform: coreTransform(c) }}
        >
          <div className="core-inner">
            <div
              className="snack-photo"
              style={{
                backgroundImage: `url(${SHEET_URL})`,
                backgroundPosition: framePosition(c.photo),
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function useCorePile() {
  const [cores, setCores] = useState([]);
  const [puffs, setPuffs] = useState([]);
  const live = useRef([]);
  const smoke = useRef([]);
  const nodes = useRef(new Map());
  const raf = useRef(0);
  const seq = useRef(0);

  // stable identity: a fresh function each render would retrigger the caller's
  // effect on every frame of the toss phase and spawn a core per frame
  const toss = useCallback((rect, photo = PHOTO_FRAMES - 1, fuse = false) => {
    seq.current += 1;
    // Either shoulder, picked fresh each time — always flicking right made the
    // heap grow up one wall. The spin goes with the throw, so it tumbles the
    // way it travels.
    const dir = Math.random() < 0.5 ? -1 : 1;
    live.current = [
      ...live.current,
      {
        id: seq.current,
        photo,
        fuse,
        // start dead centre on the apple that was just finished
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        vx: dir * (240 + Math.random() * 200),
        vy: -560 - Math.random() * 140,
        rot: 0,
        vr: dir * (200 + Math.random() * 260),
        born: performance.now(),
        s: 1,
        calm: 0,
        asleep: false,
      },
    ];
    evictOldest(live.current, performance.now());
    setCores(live.current);
  }, []);

  const remove = useCallback((id) => {
    const hit = live.current.find((c) => c.id === id);
    if (!hit || hit.poof) return;
    hit.poof = performance.now();
    /* Two things at once. Waking the whole pile: pulling a core out from under
       the heap leaves everything above it resting on nothing, and a sleeping
       core is skipped by the solver entirely, so it would hang in mid-air.
       And the blast itself: an outward shove that falls off with distance, so
       the neighbours visibly scatter and then settle back. */
    for (const c of live.current) {
      if (c === hit || c.poof) continue;
      c.asleep = false;
      c.calm = 0;
      const dx = c.x - hit.x;
      const dy = c.y - hit.y;
      const d = Math.hypot(dx, dy);
      if (d > BLAST_R) continue;
      const nx = d < 0.001 ? 0 : dx / d;
      const ny = d < 0.001 ? -1 : dy / d;
      const falloff = 1 - d / BLAST_R;
      c.vx += nx * BLAST_FORCE * falloff;
      c.vy += ny * BLAST_FORCE * falloff;
      // a shove that catches a core off-centre also sets it turning
      c.vr += (Math.random() - 0.5) * 400 * falloff;
    }
    smoke.current = [
      ...smoke.current,
      { id: `p${hit.id}`, x: hit.x, y: hit.y, born: hit.poof, shards: makeShards() },
    ];
    setPuffs(smoke.current.map((p) => ({ ...p })));
    setCores(live.current.map((c) => ({ ...c })));
  }, []);

  useEffect(() => {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      if (smoke.current.some((p) => now - p.born > PUFF_MS)) {
        smoke.current = smoke.current.filter((p) => now - p.born <= PUFF_MS);
        setPuffs(smoke.current.map((p) => ({ ...p })));
      }
      if (live.current.some((c) => c.poof && now - c.poof > POOF_MS)) {
        live.current = live.current.filter((c) => !c.poof || now - c.poof <= POOF_MS);
        setCores(live.current.map((c) => ({ ...c })));
      }
      /* A fuse burns until the arc stops rising — apex, not a timer, because
         that is the one moment the burst reads as a firework rather than a
         mid-air stumble. The pieces inherit the parent's photo and its birth
         time, so five identical apples come down at the size the one that went
         up had shrunk to. */
      const fused = live.current.filter((c) => c.fuse && !c.poof && c.vy >= 0);
      if (fused.length > 0) {
        const rest = live.current.filter((c) => !fused.includes(c));
        for (const c of fused) {
          smoke.current = [
            ...smoke.current,
            { id: `b${c.id}`, x: c.x, y: c.y, born: now, shards: makeShards() },
          ];
          for (let k = 0; k < BURST_COUNT; k++) {
            seq.current += 1;
            // an upward fan: every piece leaves along its own line and gravity
            // does the rest, so they arc apart instead of falling as one clump
            const a =
              Math.PI * (1 + (k + 0.5) / BURST_COUNT) +
              (Math.random() - 0.5) * 0.34;
            const speed = BURST_SPEED + Math.random() * BURST_SPREAD;
            rest.push({
              ...c,
              id: seq.current,
              fuse: false,
              vx: c.vx * BURST_INHERIT + Math.cos(a) * speed,
              vy: Math.sin(a) * speed,
              vr: (Math.random() - 0.5) * 520,
              calm: 0,
              asleep: false,
              paint: false,
            });
          }
        }
        live.current = rest;
        evictOldest(live.current, now);
        setPuffs(smoke.current.map((p) => ({ ...p })));
        setCores(live.current.map((c) => ({ ...c })));
      }

      // dismissed cores leave the simulation but must stay mounted, otherwise
      // they are unmounted before the poof animation gets a chance to play
      const list = live.current.filter((c) => !c.poof);
      const floor = window.innerHeight - 4;
      const wallL = 0;
      const wallR = window.innerWidth;

      for (const c of list) {
        c.s = coreScale(c, now);
        c.r = (BOX_W / 2) * c.s * 0.78;

        // a sleeping core is fully frozen: leaving gravity on would keep it
        // sinking into the floor, popping back out, and spinning forever
        if (c.asleep) continue;

        c.vy += GRAVITY * dt;
        c.vx *= AIR;
        c.vy *= AIR;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vr * dt;
        c.vr *= SPIN_LOSS ** (dt * 60);
      }

      /* Pairwise separation, so cores rest on one another — but only against
         neighbours. The pile grows without bound and a full O(n^2) sweep grows
         with it; binning by a cell the size of one core means each body only
         tests the nine cells around it, which stays linear. Numeric cell keys
         and an index ordering, not strings and a Set: a template string per
         candidate pair allocated thousands of short-lived strings a second once
         the pile grew, and the collector cost showed up as stutter long before
         the collision maths did. */
      const cell = BOX_W;
      const bins = new Map();
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        c.idx = i;
        const key =
          (Math.floor(c.x / cell) + 4096) * 8192 + (Math.floor(c.y / cell) + 4096);
        const bin = bins.get(key);
        if (bin) bin.push(c);
        else bins.set(key, [c]);
      }
      for (const a of list) {
        const cx = Math.floor(a.x / cell);
        const cy = Math.floor(a.y / cell);
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const bin = bins.get((cx + ox + 4096) * 8192 + (cy + oy + 4096));
            if (!bin) continue;
            for (const b of bin) {
              if (b.idx <= a.idx) continue;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const min = a.r + b.r;
              const d2 = dx * dx + dy * dy;
              if (d2 >= min * min || d2 === 0) continue;
              const d = Math.sqrt(d2) || 0.01;
              const nx = dx / d;
              const ny = dy / d;
              const overlap = (min - d) / 2;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;
              // exchange the normal component so shoves travel through the heap
              const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (rvn < -SLEEP_V) {
                const imp = -(1 + REST) * rvn * 0.5;
                a.vx -= imp * nx;
                a.vy -= imp * ny;
                b.vx += imp * nx;
                b.vy += imp * ny;
                /* No angular term: the impulse runs along the line of centres,
                   so its lever arm about either centre is zero. Spinning it up
                   here fed the heap fresh rotation on every contact, which is
                   why a jostled pile never stopped turning. */
                a.asleep = false;
                b.asleep = false;
                a.calm = 0;
                b.calm = 0;
              } else if (!a.asleep || !b.asleep) {
                // a shove travelling through the heap still rouses its neighbours
                if (!a.asleep && b.asleep && Math.abs(rvn) > 1) b.asleep = false;
                if (!b.asleep && a.asleep && Math.abs(rvn) > 1) a.asleep = false;
              }
            }
          }
        }
      }

      for (const c of list) {
        if (c.asleep) continue;

        if (c.y + c.r > floor) {
          c.y = floor - c.r;
          if (c.vy > 0) c.vy = Math.abs(c.vy) < 60 ? 0 : -c.vy * REST;
          c.vx *= FRICTION;
          c.vr *= FRICTION;
        }
        if (c.x - c.r < wallL) {
          c.x = wallL + c.r;
          c.vx = Math.abs(c.vx) * REST;
          c.vy *= FRICTION;
        } else if (c.x + c.r > wallR) {
          c.x = wallR - c.r;
          c.vx = -Math.abs(c.vx) * REST;
          c.vy *= FRICTION;
        }

        const calmNow =
          Math.abs(c.vx) + Math.abs(c.vy) < SLEEP_V && Math.abs(c.vr) < SLEEP_VR;
        c.calm = calmNow ? c.calm + 1 : 0;
        if (c.calm > SLEEP_FRAMES) {
          c.asleep = true;
          // one last write, so it settles at where it actually stopped
          c.paint = true;
          c.vx = 0;
          c.vy = 0;
          c.vr = 0;
        }
      }

      /* Writing transforms straight to the nodes instead of re-rendering. React
         state now changes only when a core is added or removed; a frame that
         merely moves things costs one style write per *awake* core, where
         setCores cloned and reconciled the entire pile — including the ones
         asleep at the bottom — every frame, which is what ground to a halt. */
      for (const c of live.current) {
        if (c.asleep && !c.paint) continue;
        const el = nodes.current.get(c.id);
        if (el) el.style.transform = coreTransform(c);
        c.paint = false;
      }
      raf.current = requestAnimationFrame(tick);
    };

    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  return { cores, puffs, toss, remove, nodes };
}

/* The eating loop plus the pile it throws into. The pile is portalled to the
   body: the card it sits in carries a backdrop-filter, and that makes the card
   the containing block for any fixed descendant — the overlay would be clipped
   to the card and the cores would fall to its bottom edge instead of the
   floor the solver is actually working against. */
export default function AppleSnack() {
  const reduce =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stageRef = useRef(null);
  const [frame, setFrame] = useState(0);
  const { cores, puffs, toss, remove, nodes } = useCorePile();

  const step = SNACK_SCRIPT[Math.min(frame, SNACK_SCRIPT.length - 1)];
  const cls = step.cls;

  // hand the core to the pile the moment the toss phase starts
  useEffect(() => {
    if (reduce || cls !== 'toss' || !stageRef.current) return;
    toss(stageRef.current.getBoundingClientRect());
  }, [cls, frame, toss, reduce]);

  useEffect(() => {
    if (reduce) return undefined;
    const id = setTimeout(
      () => setFrame((n) => (n + 1) % SNACK_SCRIPT.length),
      step.hold
    );
    return () => clearTimeout(id);
  }, [frame, step.hold, reduce]);

  const shown = reduce ? SNACK_SCRIPT[0] : step;

  return (
    <>
      <div
        ref={stageRef}
        className={`snack-stage${shown.cls ? ` ${shown.cls}` : ''}`}
        onClick={() => {
          if (reduce || !stageRef.current || shown.cls) return;
          // throw whatever is on screen, then start the next apple — one flick
          // in five is a firework, decided here so only a tap can win it
          toss(
            stageRef.current.getBoundingClientRect(),
            shown.frame,
            Math.random() < BURST_CHANCE
          );
          const spawnAt = SNACK_SCRIPT.findIndex((f) => f.cls === 'spawn');
          if (spawnAt >= 0) setFrame(spawnAt);
        }}
      >
        <div className="snack-inner">
          <div
            className="snack-photo"
            aria-hidden="true"
            style={{
              backgroundImage: `url(${SHEET_URL})`,
              backgroundPosition: framePosition(shown.frame),
            }}
          />
        </div>
      </div>
      {createPortal(
        <CorePile cores={cores} puffs={puffs} onRemove={remove} nodes={nodes} />,
        document.body
      )}
    </>
  );
}
