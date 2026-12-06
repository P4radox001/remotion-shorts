// Viewer audit for PlantStory (idea from a behind-the-scenes clip: "check what the viewer really sees, not what the
// report says"). Replays the story's camera + staging per frame without rendering and reports:
//  - per acting beat: is the character's head in frame, unblocked, and at least 5% of the frame wide
//  - share of frames where the camera moves (reference shorts: ~20%)
import * as THREE from "three";
import { animate, Office, tw, shotAt, ACT, FPS, PLANT_FRAMES } from "../../src/videos/stories/PlantStory";
import { Card3D } from "../../src/videos/bridge/card3d";
import { SU } from "../../src/videos/bridge/cast";

const W = 1080, H = 1920, o = new Office(), cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 60);
const cards: Record<string, Card3D> = { ana: o.ana, ben: o.ben, kit: o.kit, cleaner: o.cleaner };
// beats: every expression key of every acting track (voice seconds); key 0 is checked 0.3 s into the track's shot
const TRACK_WHO: Record<string, string> = { ana0: "ana", ben0: "ben", kit0: "kit", kit2: "kit", ana2: "ana", cln4: "cleaner", cln5: "cleaner" };
const SHOT_OF: Record<string, number> = { ana0: 0, ben0: 0, kit0: 0, kit2: 2, ana2: 2, cln4: 4, cln5: 5 };

const pose = (f: number) => {
  const t = tw(f / FPS), s = shotAt(t);
  const a = animate(o, s, t, f, cam.position); cam.position.set(...a.st.cam);
  const { st } = animate(o, s, t, f, cam.position);
  cam.position.set(...st.cam); cam.lookAt(...st.look); cam.rotateZ(st.roll ?? 0); cam.updateMatrixWorld(); o.root.updateMatrixWorld(true);
  return { s, st };
};
const ray = new THREE.Raycaster(), blockers = [o.set, o.plantG, o.chairs];
/** head box in design units (600 x 1000 card, sole at 975): x 175..425, y 120..430 */
const headCheck = (c: Card3D) => {
  if (!c.group.visible) return { inFrame: false, clear: false, widthPct: 0 };
  const P = (dx: number, dy: number) => new THREE.Vector3((dx - 300) * SU, (975 - dy) * SU, 0).applyMatrix4(c.mesh.matrixWorld);
  const ctr = P(300, 275), l = P(175, 275).project(cam), r = P(425, 275).project(cam), cp = ctr.clone().project(cam);
  const inFrame = Math.abs(cp.x) < 0.9 && Math.abs(cp.y) < 0.9 && cp.z < 1;
  const widthPct = (Math.abs(r.x - l.x) / 2) * 100;
  const d = ctr.distanceTo(cam.position); ray.set(cam.position, ctr.clone().sub(cam.position).normalize()); ray.far = d - 0.05;
  const clear = ray.intersectObjects(blockers, true).filter((h) => h.object.visible).length === 0;
  return { inFrame, clear, widthPct };
};

const rows: string[] = [];
let pass = 0, total = 0;
for (const [name, tr] of Object.entries(ACT)) {
  const who = TRACK_WHO[name];
  const keysF = [-1, ...tr.swaps];   // -1 = the first key (start of the track's shot); swaps are frames
  for (const kf of keysF) {
    let f = kf;
    if (f < 0) { for (let g = 0; g < PLANT_FRAMES; g++) if (shotAt(tw(g / FPS)) === SHOT_OF[name]) { f = g + 9; break; } }
    f = Math.min(PLANT_FRAMES - 1, f + 3);
    pose(f); const h = headCheck(cards[who]), ok = h.inFrame && h.clear && h.widthPct >= 5;
    total++; if (ok) pass++;
    rows.push(`${ok ? "PASS" : "FAIL"} ${name} f${f} (${(f / FPS).toFixed(2)}s) ${who}: inFrame=${h.inFrame} clear=${h.clear} head=${h.widthPct.toFixed(1)}%`);
  }
}
// camera motion share (a frame moves if the camera position or aim changed by more than 1 mm vs the previous frame in the same shot)
let moving = 0, prev: { s: number; p: THREE.Vector3; d: THREE.Vector3 } | null = null;
const dir = new THREE.Vector3();
for (let f = 0; f < PLANT_FRAMES; f++) {
  const { s } = pose(f); cam.getWorldDirection(dir);
  if (prev && prev.s === s && (prev.p.distanceTo(cam.position) > 0.001 || prev.d.distanceTo(dir) > 0.0005)) moving++;
  prev = { s, p: cam.position.clone(), d: dir.clone() };
}
const out = [`beats visible: ${pass}/${total}`, `camera moving: ${((100 * moving) / PLANT_FRAMES).toFixed(0)}% of ${PLANT_FRAMES} frames`, ...rows].join("\n");
const pre = document.createElement("pre"); pre.id = "out"; pre.textContent = out; document.body.appendChild(pre);
