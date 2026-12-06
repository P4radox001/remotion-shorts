# Character kit vs. the measured reference style (2026-12-06)

The reference numbers are from the private study `references/reports/characters.md`. They describe general drawing rules only; no reference character is copied.
Our numbers come from two places:
- the code: `src/videos/bridge/toon.ts` and `people.ts`;
- on-screen measurements of `PlantStory_v2.mp4` at 17.0 s and 19.5 s (cleaner close-up), taken with a radial outline scan.

| Item | Reference | Ours | Verdict |
|---|---|---|---|
| Head shape | bean, H/W 0.93, chin taper, crown and jaw differ, side bulge, tilt | `headBlob` uses the same model (0.94, egg -0.12, nTop 1.75, nBot 2.3, asym, tilt) | match |
| Outline colour (code) | plum #201628-#2f1d28 | INK #241726 | match |
| Outline colour (on screen) | core about rgb 47,29,40 | rgb 33,5,38 (#210526) | ours is too saturated a purple (the grade boosts saturation) |
| Outline width | 5.0% W | 4.1-4.5% W | slightly thin |
| Thick : thin | 2.9-3.5, thickest at bottom-right (64°) | 2.7, thickest straight down (90°) | close |
| Face brightness | luma 0.93 | 0.72 (#dfb08f), both in the cool and the warm shot | **ours is clearly too dark** |
| Face shading | soft crescent, shadow 0.89x | `shadedFill` crescent, SH_SKIN | match |
| Torso shading | gradient to 0.55-0.66, optional light rim | `gradFill` with SH_CLOTH (about 0.65) plus `rimLight` | match |
| Blush | none (0 of 40) | `cheeks` on 25% of `person()` | our own choice; drop it to match the reference |
| Eye catchlights | none | none | match |
| Eye spacing | 0.26 W (0.19-0.28) | 0.26 x (1+0.3(faceK-1)) = 0.276-0.287 W | slightly wide |
| Feature size | brows 0.17 W, mouth dash 0.09-0.14 W | `faceK` 1.2-1.35 scales the eyes, mouth and brows up 20-35% | bigger than the reference (reads cuter) |
| Adult height | 3.5 HH (3.3-3.7) | `person()` body: torso 1.2-1.4 + legs 1.45-1.75 = 3.65-4.15 HH (BUILD default 3.5) | random people are 5-20% too tall |
| Kid height | 2.7-3.0 HH | 2.85 HH | match |
| Legs | one ink stroke 0.055 W | 5.8u tube with a lighter core (`limbs`) | same width; the core makes them read as tubes |
| Arms | stroke 0.05 W | `armW` 6.2u = 0.062 W | slightly thick |
| Hands | ink dot 0.11 W | mitten with a thumb, about 0.11 W (`limbs` set) | our own design |
| Feet | short outward strokes 0.16-0.25 W | 7.5u strokes | match |

## Fix list, biggest visual gain first
1. **Face brightness 0.72 → ~0.9.** Raise the emissive on the `card3d.ts` card from 0.2 to about 0.5, or lift the face fill. This is a material change and affects every 3D story.
2. **On-screen ink less saturated.** Keep INK, but exclude the cards from the grade's saturation boost, or desaturate the ink about 40% before the grade.
3. **Drop `cheeks`, and bring `faceK` down to 1.0-1.15.** This needs a decision: the bigger features and blush are part of our own look.
4. **Narrow `person()` body ranges** to torso 1.05-1.2 and legs 1.3-1.5, so people land at 3.4-3.7 HH.
5. Outline width w0 5u → 5.5u, and `armW` 6.2 → 5.2.
