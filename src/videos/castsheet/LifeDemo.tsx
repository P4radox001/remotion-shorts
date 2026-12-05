// Life demo: one soldier talking to camera with idle sway, eye darts, lip sync, blinks hiding expression swaps,
// overlap (eyes -> head -> body), a trailing hat, anticipation, and a body squash on each march beat. 2D canvas + voice.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Pen, bodyFront, soldier, Expr } from "../bridge/toon";
import { idle, spring, wobble, blinkAt, exprTrack } from "../bridge/life";
import TALK from "./talk.json";

export const LIFE_W = 1080, LIFE_H = 1920, LIFE_FRAMES = TALK.talk.length;
const FPS = 30, K = 1.35, WHO = soldier(0);
const talkAt = (f: number) => TALK.talk[Math.max(0, Math.min(TALK.talk.length - 1, f))] ?? 0;

// timed to the voice line (speech segments from scripts/talk_env.py)
const EXPR = exprTrack<Expr>([[0, "smile"], [1.55, "neutral"], [3.9, "grin"], [6.05, "stern"], [9.6, "nervous"], [10.95, "shock"],
  [12.6, "pained"], [13.9, "laugh"], [15.35, "grin"], [16.3, "smile"]], FPS);
const BEATS = [6.17, 6.97, 7.73, 8.57];          // "left, right, left, right": nod + body squash
const HA = [14.03, 14.26, 14.48];               // "ha ha ha": head bounces

/** head turn target over time: look right at "Wait", back at "Oh no" (springy) */
const headTurn = (t: number) => 0.85 * spring((t - 9.78) / 0.5) - 0.85 * spring((t - 12.6) / 0.6);

export const LifeDemo: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.fillStyle = "#eef3f8"; g.fillRect(0, 0, LIFE_W, LIFE_H);
    const id = idle(t, 3), expr = EXPR.at(t);
    // overlap: eyes first, head 0.08 s later, body 0.22 s later and only part of the way
    const eyes = Math.max(-1, Math.min(1, headTurn(t + 0.08) * 1.2)), head = headTurn(t), body = 0.45 * headTurn(t - 0.22);
    const turning = Math.abs(headTurn(t + 0.1)) > 0.05 || Math.abs(headTurn(t - 0.1)) > 0.05;
    // nods + bounces
    let nod = 0, bodyPulse = 0, squash = id.squash;
    for (const b of BEATS) { nod += wobble(t, b - 0.03, 6, 3); bodyPulse += t >= b ? Math.exp(-14 * (t - b)) : Math.max(0, 1 - (b - t) / 0.12) * -0.4; }
    for (const h of HA) squash += wobble(t, h, 0.12, 5);
    // surprise: squash down just before "Did you hear that?", then stretch and wobble
    squash += t > 10.8 && t < 10.98 ? -0.16 * Math.sin(((t - 10.8) / 0.18) * Math.PI / 2) : 0;
    squash += wobble(t, 10.98, 0.26, 3.2);
    const headTilt = id.headTilt + nod + wobble(t, 10.98, 7, 2) + (expr === "laugh" ? 6 * Math.sin(t * 9) : 0);
    // secondary motion: the hat trails the head (difference between the head's recent and current pose)
    const lagTilt = idle(t - 0.1, 3).headTilt + (expr === "laugh" ? 6 * Math.sin((t - 0.1) * 9) : 0);
    let lagNod = 0; for (const b of BEATS) lagNod += wobble(t - 0.1, b - 0.03, 6, 3);
    const hatLag = 0.9 * (lagTilt + lagNod - headTilt) + 14 * (headTurn(t - 0.1) - head) + wobble(t, 10.98, 6, 4);
    const blink = expr === "shock" ? 0 : blinkAt(f, 3, EXPR.swaps);
    // body squash about the soles on each beat (down on contact, slight rise just before)
    const sy = 1 - 0.035 * bodyPulse, sx = 1 + 0.02 * bodyPulse;
    const ox = (LIFE_W - 600 * K) / 2, oy = 230;
    g.save(); g.translate(ox + 300 * K, oy + 975 * K); g.scale(sx, sy); g.translate(-(ox + 300 * K), -(oy + 975 * K));
    g.translate(ox, oy); g.scale(K, K);
    bodyFront(new Pen(g), WHO, { mode: "stand", expr, blink, facing: body, headFacing: head, look: turning || Math.abs(head) > 0.1 ? eyes : id.look,
      tilt: id.tilt + (expr === "laugh" ? 3 * Math.sin(t * 9) : 0), headTilt, squash, hatLag, talk: expr === "laugh" ? 0 : talkAt(f) });
    g.restore();
  }, [f, t]);
  return (
    <AbsoluteFill>
      <canvas ref={ref} width={LIFE_W} height={LIFE_H} />
      <Audio src={staticFile("demo/voice.wav")} />
    </AbsoluteFill>
  );
};
