# 3D short engine (src/videos/bridge)

Build every new 3D story from these pieces instead of copying an old story. Fix a piece once and every story gets the fix.

| File | What it gives you |
|---|---|
| `look3d.ts` | `canvasTex`, `plaster(colour)`, `woodPlanks`, `dotTex`; `lam()`: two-tone world material (shadows are coloured by `SHADE_FILL`); `box`; props `plant`, `BOOKS`; `aoStrip`; `closeRoom(R, trim, wallZ)`: ceiling + crown moulding + corner AO; `rimLight(card, ux, k)`: warm rim on a character card |
| `grade.ts` | `GradeEffect` (put it LAST, after tone mapping), presets incl. `GRADE_ROOM` |
| `moods3d.ts` | `MOODS.normal / lonely / eerie`; `applyMood({grade, hemi, lamp, lampBase}, a, b?, t?)` switches or blends grade + shadow fill + fill light + lamp colour |
| `inserts3d.ts` | `calendar()` with `set(day, flip)`; `phone(draw)` + `messagesScreen()`; `sign(title, sub)`; `doc(title, lines, stamp)`; absence: `ghostify(obj, k)` (props go pale, outlines stay) and `wallMark(w, h)` (unfaded patch where something hung) |
| `shots3d.ts` | `ShotState`; `topDown`, `peek` (through a doorway), `insert` (prop close-up), `lowAngle` |
| `ink.ts`, `lensblur.ts` | world ink lines (`NOINK` layer for cards/effects), lens blur (`focus`, `cInf`), grain |
| `toon.ts`, `life.ts` | character cards, expressions, gestures, idle/blink, springs; character kit (opt-in Outfit fields): `hairStyle` (14, `HAIR_STYLES`), `top` (8, `TOPS`) + `topCol`, `glasses`, `beard`, `freckles`, `cheeks`, `browK` |
| `people.ts` | `person(seed, overrides?)`: deterministic random character (skin, hair, clothes, extras, build); see `castsheet/PeopleSheet.tsx` |

Examples: `preview/KitDemo3D.tsx` uses every piece; `preview/MotionDemo3D.tsx` is a full story.

Check the look with frames only: `gh workflow run stills.yml --ref <branch> -f composition=KitDemo3D -f frames=15,45,75,105,135,165`, then `gh run download <id> -n stills`.

Canvas text: Latin and digits are safe on the render machine. Load a Thai webfont before drawing Thai.
