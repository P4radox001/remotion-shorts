// Pop-word captions (engine piece): one word at a time, big white with an ink outline, springs in on its start time.
import { INK } from "./toon";

export type Word = [number, string];   // [start time in s, word]
export const popWords = (g: CanvasRenderingContext2D, words: Word[], t: number, x = 540, y = 1330, px = 104, hold = 1.2) => {
  let cur: Word | null = null;
  for (const w of words) if (t >= w[0]) cur = w;
  if (!cur || t > cur[0] + hold) return;
  const s = 1 + 0.28 * Math.exp(-16 * (t - cur[0])) * Math.cos(20 * (t - cur[0]));
  g.save(); g.translate(x, y); g.scale(s, s);
  g.font = `900 ${px}px 'Arial Black', 'Segoe UI', Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.lineWidth = px * 0.19; g.strokeStyle = INK; g.strokeText(cur[1], 0, 0); g.fillStyle = "#ffffff"; g.fillText(cur[1], 0, 0);
  g.restore();
};

/** reference-style captions: 1-3 words at a time in sentence case, hard swaps (no pop), plain bold sans in white with a
 *  thin dark outline and a soft drop shadow, at ~70 % of the height. A chunk ends at punctuation, at a pause > 0.35 s,
 *  after 3 words or about 14 letters; it stays up until the next chunk, or 0.7 s after its last word. */
export const chunkWords = (words: Word[], maxWords = 3, maxChars = 14, gap = 0.35): Word[] => {
  const out: Word[] = [];
  let cur: string[] = [], t0 = 0;
  words.forEach(([t, w], i) => {
    if (!cur.length) t0 = t;
    cur.push(w);
    const next = words[i + 1], len = cur.join(" ").length;
    if (!next || /[.,!?;:]$/.test(w) || cur.length >= maxWords || len >= maxChars || next[0] - t > gap + 0.25) { out.push([t0, cur.join(" ")]); cur = []; }
  });
  return out;
};
export const capWords = (g: CanvasRenderingContext2D, chunks: Word[], t: number, x = 540, y = 1344, px = 84, tail = 0.7) => {
  let i = -1;
  chunks.forEach((c, k) => { if (t >= c[0]) i = k; });
  if (i < 0) return;
  const end = i + 1 < chunks.length ? chunks[i + 1][0] : chunks[i][0] + 0.45 * chunks[i][1].split(" ").length + tail;
  if (t >= end || t > chunks[i][0] + 0.45 * chunks[i][1].split(" ").length + tail + 0.6) return;
  g.save(); g.translate(x, y);
  g.font = `700 ${px}px 'Arimo', 'Liberation Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.shadowColor = "rgba(0,0,0,0.45)"; g.shadowBlur = px * 0.08; g.shadowOffsetY = px * 0.05;
  // "black" weight without a font file: a white stroke fattens the bold glyphs, the dark stroke under it stays a thin outline
  g.lineWidth = px * 0.33; g.strokeStyle = "#141018"; g.strokeText(chunks[i][1], 0, 0);
  g.shadowColor = "transparent"; g.lineWidth = px * 0.09; g.strokeStyle = "#ffffff"; g.strokeText(chunks[i][1], 0, 0);
  g.fillStyle = "#ffffff"; g.fillText(chunks[i][1], 0, 0);
  g.restore();
};
