# Reference study: everything at once (2026-12-06)

Private study of a reference channel's shorts. Notes and numbers only: no frames, clips or audio are kept here.
We borrow general techniques. Our characters, scripts and props stay our own.

Detailed visual reports already exist in `cartoon-3d-short/references/reports/`:
characters, outlines, lighting, grade, depth, textures and motion. This file adds sound and editing, which were measured today,
and ranks what PlantStory v3 still lacks.

## 1. Measured today: sound, editing and motion
The same probe was run on 3 recent reference shorts and on `out/v3/PlantStory.mp4`.

How the probe works:
- **Picture:** each frame is scaled down to 36×64 luma. The caption band is masked out. "Motion" is the mean absolute change per frame.
- **Sound:** RMS and band energy are measured per frame over a 2048-sample window.

| Metric | Reference (3 shorts, 55-67 s) | PlantStory v3 (21 s) | Gap |
|---|---|---|---|
| Hard cuts | 0-1 per short (a few flash frames near the end of one) | 5 (one at every shot change) | ours cuts about 15× more often |
| Picture motion, median | 0.028-0.045 | 0.002 | ours is 14-20× stiller |
| Picture motion, p25 | 0.014-0.023 | 0.002 | the reference is almost never still |
| Speech level, median | -17.8 dB | (silent most of the time) | |
| Floor between words, p10 | -28.6 to -29.4 dB, about 11 dB under the voice | -120 dB (digital silence) | **no music or SFX bed** |
| Gaps > 0.2 s | 0-1 per short (0-0.6 s in total) | 6 (7.5 s of 21 s is silence) | **ours is 35 % silence** |
| Low band (<250 Hz) vs mid | about equal (-34 vs -33.5 dB), so a constant bass/music bed | voice only | |
| Sharp transients (+9 dB) | 1.7-1.8 per second (SFX hits under the voice) | only voice onsets | no SFX |
| Words per second | about 3.7 (non-stop narration) | 1.4 overall (the voice itself runs at about 3.5) | spacing, not voice speed |

## 2. Everything in one place: theirs vs PlantStory v3
| Area | Reference | Ours now | Status |
|---|---|---|---|
| Character look (face luma, ink colour, outline, two-tone) | measured | matched (face 0.83 vs 0.93, plum ink, outline 4.6 % W) | done |
| Limbs | thin, black | black arms and legs | done |
| Rim line | none | removed | done |
| World ink, paint, grade, DOF | measured in reports | in the engine | done |
| Captions | 1-3 words, white, heavy, thin dark outline, about 70 % height, hard swaps | same, with a thicker outline (your call) | done |
| Voice | young male, lively, non-stop | Fish "Energetic Male", but with gaps | **voice ok, spacing off** |
| Music bed | always on, about 11 dB under the voice | none | **missing** |
| SFX | about 1.7 hits per second (whooshes, pops, impacts on beats) | none | **missing** |
| Cuts | almost none; place changes ride camera moves, follow-an-object moves, whips or 6-8 f dissolves | hard cut every 3 s | **wrong** |
| Camera | always pushing in (0.15-0.35 %/f); glides ease over ~23 f; 4-8° rolls on emphasis | static per shot | **missing** |
| Character acting | expression snaps 0-3 f before the word, blink on every swap, blinks every 0.5-2.3 s, bouncy walks | few swaps | partly |
| Effects | sparkles, speed lines, dust puffs, impact bursts on beats | ghostify, calendar flip | partly |
| Script shape | hook = a paradox stated as fact → setting → 3-6 escalation beats with short dialogue → "Wait...?" → "You see," + mechanism → ironic payoff on the last word | 7 short lines, no paradox hook, no pivot | **weak** |
| Length | 31-78 s (median about 60 s), voice from frame 1, ends on the last word | 21 s test | fine for a test |

## 3. What to fix, ranked by impact (smallest change first within each)
1. **Close the gaps.** Narration should run non-stop, about 3.5-4 words per second, so shots retime to the voice rather than the voice to the shots.
   PlantStory would shrink from 21 s to about 12 s, or the script grows.
2. **Add a music bed and SFX.** Use a loop about 11 dB under the voice, a whoosh on each camera move, and pops or hits on punch words.
   The skill's Python audio kit already synthesises music and SFX for the bridge short, so reuse it
   (`cartoon-3d-short/templates/audio/`: music.py, sfx_gen.py, mix.py, cues.md).
3. **Replace hard cuts with moves.**
   - A push-in on every hold.
   - Place changes ride a glide (~23 f, ease in-out) or a 6-8 f dissolve.
   - At most one whip, with motion blur.
4. **Acting on the words.** Snap expressions 0-3 f before the keyword, blink on each swap, and add 1-2 small effects (sparkle, puff) per beat.
5. **Script formula for the next story.** Open with a paradox hook in sentence 1, use short in-character lines, pivot with "You see,", and land the payoff on the last word.
   PlantStory was only an engine test; a full story should follow the formula.
