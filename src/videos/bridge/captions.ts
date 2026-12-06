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
