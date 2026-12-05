# Motion analysis: a 39 s narrated explainer Short (study notes, 2026-12-05)

Reference watched in the browser, sampled every 0.5 s and every 0.1 s at the busy moments. Notes only, no frames kept.
We borrow general techniques, never its characters, sets or script.

## What actually moves
| Technique | Seen | How often | Ours |
|---|---|---|---|
| Expression snaps on a narration keyword (no in-betweens), a blink hides the swap | every 1-2 s | constant | `exprTrack` + `blinkAt(swaps)` |
| Character mostly still; mouth closed (the voice is an off-screen narrator, no lip sync) | whole video | constant | just don't pass `talk` |
| Slow camera push-in on every shot (~5-10 % over 2-3 s) | every shot | constant | `push()` |
| Smug look: half-lid eyes, one brow cocked, smirk, eyes to the side | "a genius", "right" | 3-4x | new `smug` expr + `face.browLR` |
| Wink into the next pose | 3.0 s, 21.5 s | 2x | new `face.wink` |
| Happy closed eyes on "sit down"-type lines | | 2-3x | `smile_closed` |
| Startle: anticipation squash, hop, head stretch, round eyes, sound rings, light flicker | the crash beat | 1x (the climax) | new `jolt()`, `shake()`, rings + flash in the scene |
| Arm raised holding a prop up, small bob | the payoff | 1x | new `hold_up` gesture + `handPoint()` for the prop |
| Big face close-up for a key term, title text in the scene | the term reveal | 1x | camera scale; text drawn in the scene |
| Cross-dissolves (~0.15 s) and hard cuts every 2-3 s | | ~15 shots / 39 s | offscreen canvas dissolve |
| Captions: one big word at a time, popping in, mid-lower frame; small full line at the top | | constant | pop-word caption |

## Takeaways
- The life comes from timing (expression swaps on words, cuts, camera push), not from big body animation.
- Big physical motion is saved for one or two beats (the startle, the payoff pose).
- Moody single-source lighting (bulb + cone + vignette) carries the look.
