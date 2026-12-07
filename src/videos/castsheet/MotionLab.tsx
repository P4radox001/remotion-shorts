// Motion lab for the lead (CAST.dan): every move he needs in a story, one after another, drawn flat in 2D (no WebGL,
// renders on the CPU). Ricks-style acting: pose-to-pose with short holds, snappy changes (a dip before, a springy
// settle after), blinks hiding every drawing swap, constant small life (breath, sway, eye darts) under everything.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Pen, bodyFront, bodySide, pushStride, Expr, FrontOpts, SideOpts } from "../bridge/toon";
import { idle, blinkAt, spring, wobble, ease, jolt, gesture } from "../bridge/life";
import { CAST } from "../bridge/castlib";

const FPS = 30, W = 1080, H = 1920, K = 1.45, X0 = (W - 600 * K) / 2, Y0 = 330;
const DAN = CAST.dan.o;

// ---- timeline (seconds) ----
type Seg = { name: string; t0: number; t1: number };
const SEGS: Seg[] = [];
const seg = (name: string, dur: number) => { const t0 = SEGS.length ? SEGS[SEGS.length - 1].t1 : 0; SEGS.push({ name, t0, t1: t0 + dur }); };
seg("Idle", 3); seg("Talk", 4); seg("Turn around", 4.2); seg("Walk", 2.6); seg("Walk side", 2.6); seg("Walk away", 2.4);
seg("Gestures", 4.2); seg("Shock", 2.4); seg("Push", 3.6); seg("Sit", 2.6);
export const LAB_FRAMES = Math.round(SEGS[SEGS.length - 1].t1 * FPS);
export const LAB_W = W, LAB_H = H;

// turn stages: 7 drawings, 0.6 s each (front -> 3/4 -> side -> back -> side -> 3/4 -> front)
type View = { kind: "front" | "side" | "back"; f: number };
const TURN: View[] = [{ kind: "front", f: 0 }, { kind: "front", f: 0.75 }, { kind: "side", f: 1 }, { kind: "back", f: 0 }, { kind: "side", f: -1 }, { kind: "front", f: -0.75 }, { kind: "front", f: 0 }];
const TURN_STEP = 0.6;
const GEST: [string, Expr][] = [["point_up", "grin"], ["scratch", "nervous"], ["facepalm", "pained"], ["chin", "neutral"], ["shrug", "smug"], ["hands_up", "laugh"]];
const GEST_STEP = 0.7;
const segOf = (t: number) => SEGS.find((s) => t < s.t1) ?? SEGS[SEGS.length - 1];
const S = (name: string) => SEGS.find((s) => s.name === name)!;
// every drawing swap gets a blink (frames) so the change reads as a cut on the eyes, not a pop
const SWAPS = [
  ...SEGS.map((s) => Math.round(s.t0 * FPS)),
  ...TURN.map((_, i) => Math.round((S("Turn around").t0 + i * TURN_STEP) * FPS)),
  ...GEST.map((_, i) => Math.round((S("Gestures").t0 + i * GEST_STEP) * FPS)),
];

export const MotionLab: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS, s = segOf(t), lt = t - s.t0;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#a9c1d1"); bg.addColorStop(1, "#8faabd");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const id = idle(t, 4), blink = blinkAt(f, 4, SWAPS);
    const life: FrontOpts = { seed: 4, look: id.look, tilt: id.tilt, headTilt: id.headTilt, squash: id.squash, blink };
    // floor shadow under the feet (follows the body, stays on the floor during a hop: lift = how far the body is off it)
    const at = (x: number, y: number, k: number, flip: boolean, draw: (p: Pen) => void, lift = 0) => {
      g.fillStyle = `rgba(20,16,30,${(0.13 * Math.max(0.4, 1 - lift / 300)).toFixed(3)})`;
      g.beginPath(); g.ellipse(x + 300 * k, y + lift + 975 * k + 4 * k, 118 * k, 18 * k, 0, 0, Math.PI * 2); g.fill();
      g.save(); g.translate(x + (flip ? 600 * k : 0), y); g.scale(flip ? -k : k, k); draw(new Pen(g)); g.restore();
    };
    const front = (o: FrontOpts, dx = 0, dy = 0, k = K, lift = 0) => at(X0 + dx + (K - k) * 300, Y0 + dy + (K - k) * 975, k, false, (p) => bodyFront(p, DAN, { ...life, ...o }), lift);
    const side = (o: SideOpts, flip = false, dx = 0) => at(X0 + dx, Y0, K, flip, (p) => bodySide(p, DAN, { seed: 4, blink, squash: id.squash, ...o }));

    switch (s.name) {
      case "Idle":   // just standing there: one busy hand (ricksIdle), breath, sway, eye darts, blinks
        front({ mode: "stand", expr: "neutral" });
        break;
      case "Talk": {   // syllable mouth, a head nod on each accent, beat gestures that spring in and settle
        const beat = Math.floor(lt / 1.0), bt = lt - beat;
        const g2 = ["offer", "point", "shrug", "offer"][beat % 4];
        const talk = Math.max(0, Math.sin(lt * 15)) * (0.45 + 0.4 * Math.abs(Math.sin(lt * 3.1))) * (bt < 0.85 ? 1 : 0);
        front({ mode: "stand", expr: beat % 2 ? "smile" : "neutral", talk, hands: gesture(g2, spring(bt / 0.35), t), idle: 0,
          headTilt: id.headTilt + wobble(bt, 0, 5, 3), squash: id.squash + wobble(bt, 0, 0.05, 4) });
        break;
      }
      case "Turn around": {   // pose-to-pose turn: the head leads, an in-between drawing bridges each view change,
        // dip before each change, springy squash after
        const i = Math.min(TURN.length - 1, Math.floor(lt / TURN_STEP)), v = TURN[i], pv = TURN[Math.max(0, i - 1)], nx = TURN[Math.min(TURN.length - 1, i + 1)];
        const st = lt - i * TURN_STEP, left = TURN_STEP - st;
        const sq = id.squash + wobble(st, 0, 0.08, 4) - (left < 0.08 ? 0.05 : 0);
        const fr = (facing: number, head: number, back = false) =>
          front({ mode: "stand", expr: "neutral", facing, headFacing: head, turnDepth: Math.min(1, Math.abs(facing) * 0.8 + (Math.abs(facing) >= 1 ? 0.2 : 0)), back, squash: sq, idle: 0 });
        const IN = 0.1;   // in-between hold: 3 frames
        if (i > 0 && st < 0.22 && pv.kind === "front" && v.kind === "front") {   // within the front range: smooth slide, head 2 frames ahead
          fr(pv.f + (v.f - pv.f) * ease(st / 0.22), pv.f + (v.f - pv.f) * ease((st + 0.07) / 0.22));
        } else if (i > 0 && st < IN && pv.kind !== v.kind) {   // in-between drawing for a view change
          const sd = Math.sign(v.kind === "side" ? v.f : pv.f) || 1;
          if (v.kind === "back" || pv.kind === "back") fr(0.55 * sd, 0.55 * sd, true);   // back seen a little from the side
          else fr(sd, sd);   // front view turned as far as it goes, just before / after the profile
        } else if (v.kind === "side") side({ mode: "stand", squash: sq }, v.f < 0);
        else {   // hold; in the last frames the head starts toward the next view (it leads the body)
          const lead = left < 0.08 && nx !== v && v.kind === "front" ? 0.22 * (Math.sign(nx.f - v.f) || Math.sign(nx.kind === "side" ? nx.f : 0)) : 0;
          fr(v.f, v.f + lead, v.kind === "back");
        }
        break;
      }
      case "Walk": {   // walking toward the lens: starts far (small, higher up) and comes closer, easy stroll, eyes wandering
        const e = Math.min(1, lt / 2.4), k = K * (0.62 + 0.38 * e);
        front({ mode: "stroll", phase: (lt * 1.1) % 1, expr: "whistle", idle: 0 }, 0, -170 * (1 - e), k);
        break;
      }
      case "Walk side": {   // crossing the frame left to right; the planted foot does not slide (370 design units/s at stride 0.5)
        side({ mode: "stroll", phase: lt % 1, stride: 0.5, expr: "neutral" }, false, -700 + lt * 370 * K);
        break;
      }
      case "Walk away": {   // back to the lens, getting smaller and higher on screen
        const k = K * (1 - 0.32 * ease(lt / 2.4));
        front({ mode: "stroll", phase: (lt * 1.1) % 1, back: true, idle: 0 }, 0, -140 * ease(lt / 2.4), k);
        break;
      }
      case "Gestures": {
        const i = Math.min(GEST.length - 1, Math.floor(lt / GEST_STEP)), st = lt - i * GEST_STEP, [name, expr] = GEST[i];
        front({ mode: "stand", expr, hands: gesture(name, spring(st / 0.3), t), idle: 0, squash: id.squash + wobble(st, 0, 0.06, 4) });
        break;
      }
      case "Shock": {   // hear it, freeze, jolt (squash down, hop, stretched head), hold the shock, then a slow relief
        const j = jolt(lt, 0.45), hold = lt > 0.45 && lt < 1.7;
        front({ mode: "stand", expr: lt < 0.45 ? "neutral" : hold ? "shock" : "relief", blink: hold ? 0 : blink,
          hands: lt > 0.45 && lt < 1.7 ? gesture("hands_up", spring((lt - 0.45) / 0.25), t) : undefined, squash: j.squash, idle: 0 }, 0, j.hop * K, K, -j.hop * K);
        break;
      }
      case "Push": {   // set the hands, lean in, strain (pose ramps), the box gives: he walks it forward step by step
        // phase cycles once the walk starts; body + box move pushStride per cycle so the planted foot never slides
        const pose = ease(lt / 1.2), wk = ease((lt - 1.4) / 0.4), cyc = Math.max(0, lt - 1.4) * 0.55;
        const move = cyc * pushStride(DAN, 4) * K - 420;   // starts left so the box stays in frame
        const bx = X0 + 470 * K + move, by = Y0 + 640 * K, bw = 230 * K, bh = 335 * K;
        g.fillStyle = "#c98a4a"; g.strokeStyle = "#271c22"; g.lineWidth = 9;
        g.beginPath(); g.roundRect(bx, by, bw, bh, 14); g.fill(); g.stroke();
        g.fillStyle = "rgba(0,0,0,0.14)"; g.fillRect(bx + bw * 0.62, by + 8, bw * 0.3, bh - 16);
        g.strokeStyle = "rgba(39,28,34,0.55)"; g.lineWidth = 5; g.beginPath(); g.moveTo(bx + 20, by + bh * 0.3); g.lineTo(bx + bw - 20, by + bh * 0.3); g.stroke();
        side({ mode: "push", pose, phase: cyc % 1, walk: wk, hand: [470 - 6, 760] }, false, move);
        break;
      }
      case "Sit":   // drop into the seat with a squash, settle, relieved
        front({ mode: "sit", expr: lt < 0.5 ? "neutral" : "relief", squash: id.squash + wobble(lt, 0.15, 0.12, 3.5), idle: 0 });
        break;
    }
    // label
    g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = "center"; g.fillStyle = "#fff"; g.shadowColor = "rgba(0,0,0,0.45)"; g.shadowBlur = 14;
    g.font = "600 38px sans-serif"; g.fillText("MOTION LAB · DAN", W / 2, 120);
    g.font = "800 96px sans-serif"; g.fillText(s.name, W / 2, 225); g.shadowBlur = 0;
  }, [f, t, s, lt]);
  return <AbsoluteFill><canvas ref={ref} width={W} height={H} /></AbsoluteFill>;
};
