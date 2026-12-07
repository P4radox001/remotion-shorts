// Life helpers for toon.ts characters: idle sway, eye darts, blinks that hide expression swaps, springs, lag.
// All pure functions of time (seconds) so any frame renders the same on its own.

const hh = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * c * (c * (6 * c - 15) + 10); };

/** 0 -> 1 with a springy overshoot, settled after ~1 unit of x */
export const spring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-7 * x) * Math.cos(10 * x));
/** decaying wobble after an event at t0 (0 before it) */
export const wobble = (t: number, t0: number, amp: number, hz = 4) =>
  t < t0 ? 0 : amp * Math.exp(-6 * (t - t0)) * Math.cos(2 * Math.PI * hz * (t - t0));

/** eye darts: holds a gaze 0.6-2 s, then flicks to a new one in ~0.12 s. Returns look -1..1 */
export const eyeDart = (t: number, seed = 1) => {
  let s = 0, prev = 0, cur = 0;
  for (let n = 0; n < 200; n++) {
    const d = 0.6 + 1.4 * hh(seed, n), next = (hh(seed + 9, n) * 2 - 1) * 0.8;
    if (t < s + d) return prev + (cur - prev) * smooth((t - s) / 0.12);
    s += d; prev = cur; cur = next;
  }
  return cur;
};

/** acting on beats (the reference look): a character holds a pose dead still, and on each beat (a stressed word, or a
 *  pseudo-beat every 1.4-3.2 s when none are given) the eyes flick to a new target first, then the head turns and tilts
 *  there with a small spring and a nod, then everything holds again. No sway, no breathing loop between beats.
 *  Returns pose offsets: tilt (deg), headTilt (deg), squash (head), look (-1..1), head (add to headFacing). */
export const idle = (t: number, seed = 1, beats?: number[]) => {
  let b = -1, bt = -99;
  if (beats?.length) { for (let i = 0; i < beats.length && beats[i] <= t; i++) { b = i; bt = beats[i]; } }
  else for (let s = -3 * hh(seed, 9), n = 0; s <= t && n < 2000; n++) { b = n; bt = s; s += 1.4 + 1.8 * hh(seed * 17 + n, 21); }
  const P = (i: number) => i < 0 ? { tilt: 0, headTilt: 0, look: 0 } :
    { tilt: 3 * (hh(seed + i, 31) - 0.5), headTilt: 8 * (hh(seed + i, 32) - 0.5), look: 1.4 * (hh(seed + i, 33) - 0.5) };
  const a = P(b - 1), c = P(b), dt = t - bt;
  const kE = smooth(dt / 0.12), kH = spring(Math.max(0, dt - 0.05) / 0.45);   // eyes lead, head follows with a little overshoot
  const look = a.look + (c.look - a.look) * kE;
  return {
    tilt: a.tilt + (c.tilt - a.tilt) * kH,
    headTilt: a.headTilt + (c.headTilt - a.headTilt) * kH,
    squash: b >= 0 ? -wobble(t, bt + 0.04, 0.035, 3) : 0,   // a small nod on the beat
    look,
    beat: bt,
    head: 0.3 * (a.look + (c.look - a.look) * kH),          // the head turns a third of the way after the eyes
  };
};
/** beats from a word list [[start, word], ...]: words after a pause, and words that end a clause */
export const beatsFrom = (words: [number, string][], minGap = 0.6) => {
  const out: number[] = [];
  words.forEach(([s, w], i) => {
    const pause = i === 0 || s - words[i - 1][0] > 0.55, clause = i > 0 && /[.,!?;:]$/.test(words[i - 1][1]);
    if ((pause || clause) && (!out.length || s - out[out.length - 1] >= minGap)) out.push(s);
  });
  return out;
};

/** eyelid 0 open .. 1 shut: 4-frame blink every 0.5-2.3 s, plus a forced blink on every swap time (hides the swap) */
export const blinkAt = (f: number, seed = 1, swapFrames: number[] = []) => {
  const LID = [0.5, 1, 1, 0.5];
  for (const sf of swapFrames) { const k = f - sf + 2; if (k >= 0 && k < 4) return LID[k]; } // shut frames straddle the swap
  let s = Math.round(-40 * hh(seed, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(seed * 31 + n, 13));
  }
  return 0;
};

/** gesture hand targets (toon.ts Hand units: x in u from the centre line, y in head-heights from the chin) */
type H = { x: number; y: number; over?: boolean; front?: boolean };
export const REST = { L: { x: -49, y: 1.04 }, R: { x: 49, y: 1.04 } };
export const GESTURES: Record<string, (t: number) => { L?: H; R?: H }> = {
  point: () => ({ R: { x: 105, y: -0.05 } }),
  point_up: (t) => ({ R: { x: 82, y: -0.95 + 0.04 * Math.sin(t * 14) } }),            // clear of the hat
  scratch: (t) => ({ R: { x: 60 + 3 * Math.sin(t * 22), y: -0.92 + 0.03 * Math.sin(t * 22), over: true } }), // elbow out, hand on the hat side
  facepalm: () => ({ R: { x: 2, y: -0.8, over: true } }),   // palm on the forehead (-0.48 sat on the eye line: read as an eye poke)
  temple: (t) => ({ R: { x: 50, y: -0.62 + 0.03 * Math.abs(Math.sin(t * 12)), over: true } }),   // finger tapping the side of the head ("brain")
  shrug: () => ({ L: { x: -66, y: 0.28 }, R: { x: 66, y: 0.28 } }),
  chin: () => ({ R: { x: 6, y: 0.03, over: true }, L: { x: 8, y: 0.5, front: true } }),
  hands_up: (t) => ({ L: { x: -88, y: -0.95 + 0.05 * Math.sin(t * 10) }, R: { x: 88, y: -0.95 + 0.05 * Math.sin(t * 10 + 1) } }),
  offer: () => ({ R: { x: 72, y: 0.42, front: true } }),
  hold_up: (t) => ({ R: { x: 74, y: -1.0 + 0.04 * Math.sin(t * 6) } }),          // show something held high (sign, note)
  limp: () => ({ L: { x: -38, y: 1.18 }, R: { x: 38, y: 1.18 } }),              // arms hang dead (dozing, defeated)
};

/** camera helpers for a 2D shot: eased push-in, decaying shake, flash */
export const ease = smooth;
export const push = (t: number, t0: number, t1: number, z0: number, z1: number) => z0 + (z1 - z0) * smooth((t - t0) / (t1 - t0));
export const shake = (t: number, t0: number, amp: number, dur = 0.45): [number, number] => {
  if (t < t0 || t > t0 + dur) return [0, 0];
  const k = amp * (1 - (t - t0) / dur) ** 2;
  return [k * Math.sin(t * 91 + 1.3), k * Math.cos(t * 77)];
};
/** startle: a quick squash down (anticipation) then a hop up with a stretched head that wobbles back.
 *  hop in design units (negative = up), squash for the head. */
export const jolt = (t: number, t0: number) => {
  const pre = t > t0 - 0.1 && t < t0 ? -0.12 * Math.sin(((t - (t0 - 0.1)) / 0.1) * Math.PI / 2) : 0;
  const hop = t >= t0 ? -110 * Math.exp(-7 * (t - t0)) * Math.abs(Math.cos(8 * (t - t0))) : 0;
  return { hop, squash: pre + wobble(t, t0, 0.3, 4.5) };
};
const mixH = (a: H, b: H, w: number): H => ({ x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, over: w > 0.5 ? b.over : a.over, front: w > 0.5 ? b.front : a.front });
/** blend a gesture in by weight w (0 = arms at rest, 1 = full gesture); w can overshoot via spring for a lively arrival */
export const gesture = (name: string, w: number, t: number) => {
  const g = GESTURES[name]?.(t) ?? {}, out: { L?: H; R?: H } = {};
  if (g.L) out.L = mixH(REST.L, g.L, w);
  if (g.R) out.R = mixH(REST.R, g.R, w);
  return out;
};

/** how a turn is acted (pick per situation):
 *  look    - the character chooses to look: eyes > head > body (body turns half as far). Normal talk, noticing things.
 *  carried - the body is turned first (walking round a corner, pushed, pulled): body > head > hat.
 *  snap    - startled whip turn: fast, all together, the head overshoots hard and squashes. Shocks, reveals, gags. */
export type TurnStyle = "look" | "carried" | "snap";
export type TurnPose = { body: number; head: number; look: number; hatLag: number; squash: number };

/** springy track through turn keys [[startSec, target -1..1], ...]: each key springs from the previous target */
const track = (keys: [number, number][], x: number, stiff: number, dur = 0.5) => {
  let v = 0;
  for (let i = 0; i < keys.length; i++) {
    const [s, target] = keys[i], from = i ? keys[i - 1][1] : 0;
    if (x < s) break;
    const k = (x - s) / dur * stiff;
    v = from + (target - from) * (1 - Math.exp(-7 * k) * Math.cos(10 * stiff * k));
  }
  return v;
};

/** body/head/eye turn + hat lag + head squash at time t for turn keys, acted in the given style.
 *  Feed into bodyFront: { facing: body, headFacing: head, look, hatLag, squash } (add idle squash on top). */
export const turnPose = (t: number, keys: [number, number][], style: TurnStyle = "look"): TurnPose => {
  const T = (x: number, stiff = 1) => track(keys, x, stiff);
  if (style === "carried")
    return { body: T(t), head: T(t - 0.15), look: T(t - 0.2), hatLag: 18 * (T(t - 0.27) - T(t - 0.15)), squash: 0 };
  if (style === "snap") {
    let squash = 0;
    for (const [s] of keys) squash += wobble(t, s, 0.18, 4);
    return { body: 0.9 * T(t, 1.6), head: 1.08 * T(t, 1.25), look: T(t, 1.25), hatLag: 16 * (T(t - 0.06, 1.6) - T(t, 1.6)), squash };
  }
  return { look: Math.max(-1, Math.min(1, 1.25 * T(t + 0.1))), head: T(t), body: 0.5 * T(t - 0.22), hatLag: 14 * (T(t - 0.1) - T(t)), squash: 0 };
};

/** expression track: [[startSec, expr], ...] -> expr at t, plus the swap frames for blinkAt */
export const exprTrack = <E>(keys: [number, E][], fps = 30) => ({
  at: (t: number) => { let e = keys[0][1]; for (const [s, x] of keys) if (t >= s) e = x; return e; },
  swaps: keys.slice(1).map(([s]) => Math.round(s * fps)),
});
