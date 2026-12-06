# Characters: theirs vs ours, everything (2026-12-06)

The reference numbers come from the private study (`cartoon-3d-short/references/reports/characters.md`, `motion.md`).
It measured 96 frames from 20 shorts, 38 head fits and 15 full bodies.
Our numbers come from PlantStory v5: the code (`people.ts`, `toon.ts`, `card3d.ts`, `life.ts`) and an on-screen measurement of the cleaner close-up at 9.9 s.
We borrow drawing rules only. Our characters keep their own design, and no reference character, prop or shot is copied.

Status key: ✅ matches · 🟡 close or our own choice · ❌ gap

## 1. How the character is built
| | Theirs | Ours | |
|---|---|---|---|
| Construction | real 3D bodies (capsule torso + sphere head) with face decals | 2D drawing on a lit card in a 3D room (Card3D) | 🟡 a different method, but it looks close from the front |
| Back view | yes; they turn front→back in about 2 f | none (front and side only) | ❌ |
| Turn | the face slides round the head over 1-4 f | the front and side drawings swap in 1 f | ❌ |
| Lit by the scene | yes, and they cast a shadow | yes (lit Lambert card + cast shadow + contact blob) | ✅ |

## 2. Head
| | Theirs | Ours | |
|---|---|---|---|
| Shape | bean, H/W 0.93, pointed crown (n 1.7), fuller jaw (2.26), chin taper -0.12, one side 10 % wider, slight tilt | same model in `headBlob` (0.94, egg -0.12, 1.75 / 2.3, asym, tilt) | ✅ |
| Features shifted to the facing side | +0.08 W | yes | ✅ |
| Hair and hats | sit low, covering the top 25-40 % of the head; the edge follows the skull | each character has its own hair | 🟡 our design (Ana's bangs cover her eyes) |

## 3. Outline (ink)
| | Theirs | Ours (on screen) | |
|---|---|---|---|
| Colour | dark plum, core rgb (47, 29, 40) | rgb (48, 23, 44) | ✅ |
| Width | 5.0 % of head width (IQR 4.8-6.9) | 4.6-6.6 % | ✅ |
| Thick : thin | 2.9-3.5, thickest bottom-right (about 64°) | 2.5-3.0, thickest bottom / bottom-right | ✅ |
| White rim beside the line | none | removed | ✅ |
| Inner lines (brows, mouth) | 0.6-0.9× the outline | 0.75× | ✅ |

## 4. Face colour and shading
| | Theirs | Ours | |
|---|---|---|---|
| Face brightness (luma) | 0.93 (0.76-1.0) | 0.83 | 🟡 about 10 % darker |
| Shading | soft crescent on the side away from the light, 0.88× | soft crescent (SHADE_FILL two-tone) | ✅ |
| Blush | none on about 40 faces | on 25 % of people (the cleaner has it) | 🟡 our choice |
| Eye catchlights | none | none | ✅ |
| Texture on faces | clean | clean | ✅ |

## 5. Face features (÷ head width W)
| | Theirs | Ours | |
|---|---|---|---|
| Eye spacing | 0.26 | 0.28-0.29 (`faceK` 1.2-1.35) | 🟡 a little wider |
| Feature size | brows 0.17, mouth dash 0.09-0.14 | 20-35 % larger (`faceK`) | 🟡 our choice, reads cuter |
| Default eye | lidded half-disc (deadpan) or a dash | per character | 🟡 |
| Brow height | -0.20, often one brow higher | `browK` varies by character | ✅ |
| Mouth | dash at +0.19, shifted to the facing side | similar | ✅ |
| Nose | none from the front; a tick in 3/4 view | none from the front | ✅ |
| Expressions | about 10 (deadpan, smug, shock, grin, laugh...) | 15 (`Expr`) | ✅ |

## 6. Body and proportions
| | Theirs | Ours | |
|---|---|---|---|
| Adult height | 3.5 head heights (3.3-3.7) | 3.35-3.7 (torso 1.05-1.2 + legs 1.3-1.5) | ✅ |
| Kid height | 2.7-3.0 | 2.85 | ✅ |
| Torso | bean, widest at 60-70 % of its height, round bottom, width 0.80 W | bean (`egg`) | ✅ |
| Torso shading | gradient from 1.0 to 0.55-0.66, sometimes a light rim | `gradFill` about 0.65 | ✅ |
| Clothing detail | at most about 5 items, thin inner lines | the same level | ✅ |

## 7. Arms, legs, hands, feet
| | Theirs | Ours | |
|---|---|---|---|
| Legs | one thin black stroke, 0.055 W, no knees | solid black, thin | ✅ |
| Arms | thin stroke 0.05 W, no elbows | solid black, `armW` 5.2 (about 0.05 W) | ✅ |
| Hands | ink dot 0.11 W | mitten with a thumb, about 0.11 W | 🟡 our design |
| Feet | short strokes 0.15-0.25 W pointing out | 7.5u strokes | ✅ |

## 8. Pose and acting
| | Theirs | Ours | |
|---|---|---|---|
| Posture | 3-8° lean, head tilted ±5°, one arm busy, never mirror-symmetric | `idle` tilt and headTilt, gestures (chin, point, hold) | ✅ |
| Expression timing | snaps 0-3 f before the word | 2 f before (v5) | ✅ |
| Blinks | every 0.5-2.3 s, 4 f (half, shut, shut, half), plus one on every swap | the same pattern (`blinkAt` with swaps) | ✅ |
| Movement while holding still | none (frozen) except acting beats | small idle sway (`idle`) | 🟡 ours moves a little more |
| Walk: body bob | 3-7 % of height, lowest at contact | front 5 %; side about 3-4 % (from the leg geometry) | ✅ |
| Walk: lean | swings 1° → 7° every step | side 1° → 7° (`bodySide`) | ✅ |
| Walk: step time | 9-12 f per step | Kit about 11 f, the cleaner about 10 f (stride 0.85) | ✅ |
| Walk: feet | planted on the ground | planted: phase = distance / stride (`walk()`) | ✅ |
| Walk: can you see it | legs in view, walking toward or across the lens | v5: legs hidden behind the desks. v6: Kit crosses in front of the desks; the cleaner walks down the back aisle toward the lens (front-view walk) | ✅ since v6 |
| Wind-up / impact | 2-3 f crouch, hold, 1-frame strike, flash | `jolt()`, `shake()` | 🟡 |
| Effects on the body | notes, stars, sparkles, sweat, puffs | notes, puff, sparkles, stars, burst | ✅ |

## 9. What's left, biggest first
1. **Walk:** the mechanics already matched; the walks were hidden behind the desks. This was fixed in v6 by restaging the walks.
2. **Back view and turns:** a back drawing, plus a 2-4 f turn (side → back) instead of a 1-frame swap.
3. **Face brightness 0.83 → about 0.9** (this washes out in the white studio, so test it in the room first).
4. Our-choice items stay unless you want them closer: blush, larger features, mitten hands.
