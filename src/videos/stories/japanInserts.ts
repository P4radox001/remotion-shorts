// Close-up inserts for JapanStory: one picture per sentence, all our own gags, built on a small "insert table" set far
// off to the side of the office (own lamp, warm wood, a painted wall behind), plus a top-down field of 200 tiny rooms.
// Every insert is a group shown only during its shot; shot(name, t, lt) hides the rest and returns the camera.
import * as THREE from "three";
import { canvasTex, lam, box, woodPlanks, plaster } from "../bridge/look3d";
import { calendar } from "../bridge/inserts3d";
import { ShotState, insert, V3 } from "../bridge/shots3d";
import { spring, ease, wobble } from "../bridge/life";
import { NOINK } from "../bridge/ink";

const INK = "#1e1820";
const F = (px: number, w = 900) => `${w} ${px}px Arial, Helvetica, sans-serif`;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const tex = (w: number, h: number, d: (c: CanvasRenderingContext2D) => void) => canvasTex(w, h, d);
const plane = (w: number, h: number, t: THREE.Texture, basic = false) =>
  new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: t, transparent: true }) : lam({ map: t, transparent: true, side: THREE.DoubleSide }));

export const INS_X = -40, ROOMS_X = -80;
export type InsertName = "screen" | "clock" | "stamp" | "book" | "envelope" | "planner" | "intray" | "days" | "rooms" | "roomsOut";

export class Inserts {
  g = new THREE.Group();
  private parts: Record<string, THREE.Group> = {};
  private popups: THREE.Mesh[] = []; private hourH!: THREE.Object3D; private minH!: THREE.Object3D;
  private stamp!: THREE.Group; private mark!: THREE.Mesh; private hl!: THREE.Mesh; private bills: THREE.Mesh[] = [];
  private roomsSun!: THREE.DirectionalLight;   // a directional light reaches the whole scene: on only for the rooms shots
  private fly!: THREE.Mesh; private cal = calendar(0.5, 3, 1, "#2f6fb0"); private dan!: THREE.InstancedMesh;
  constructor(private vw: (i: number) => number) {
    const S = new THREE.Group(); S.position.x = INS_X; this.g.add(S);
    // the insert table: warm wood top, a painted wall, one warm lamp from the upper left
    const top = new THREE.Mesh(new THREE.PlaneGeometry(14, 3), lam({ map: woodPlanks("#b07a4a", 6, [6, 1]) })); top.rotation.x = -Math.PI / 2; top.position.set(4, 0.75, 0); top.receiveShadow = true; S.add(top);
    box(S, lam({ color: "#8a5a36" }), -3, 11, 0, 0.75, -1.5, 1.5);
    box(S, lam({ map: plaster("#e8c9a0") }), -3, 11, 0.75, 4, -1.6, -1.5);
    const key = new THREE.SpotLight("#ffe6c0", 90, 20, 0.9, 0.6, 1.6); key.position.set(2, 4, 3); key.target.position.set(4, 0.75, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; S.add(key, key.target);
    const part = (name: string, x: number) => { const p = new THREE.Group(); p.position.x = x; S.add(p); this.parts[name] = p; return p; };

    // 1. screen: Dan's laptop drowning in error pop-ups
    { const p = part("screen", 0), silver = lam({ color: "#c3c9d2" });
      box(p, silver, -0.3, 0.3, 0.75, 0.77, -0.2, 0.2);
      const scr = box(p, silver, -0.29, 0.29, 0.77, 1.12, -0.21, -0.19); scr.rotation.x = -0.12;
      const desk = plane(0.54, 0.31, tex(540, 310, (c) => { const g = c.createLinearGradient(0, 0, 0, 310); g.addColorStop(0, "#4b8fd8"); g.addColorStop(1, "#9fd0f0"); c.fillStyle = g; c.fillRect(0, 0, 540, 310); }), true);
      desk.position.set(0, 0.945, -0.177); desk.rotation.x = -0.12; p.add(desk);
      const msgs = ["ERROR", "FILE NOT FOUND", "ARE YOU SURE?", "SPREADSHEET\nDELETED", "PRINTER ON FIRE", "ERROR", "ERROR"];
      msgs.forEach((m, i) => {
        const w = plane(0.26, 0.15, tex(260, 150, (c) => {
          c.fillStyle = "#f4f4f6"; c.fillRect(0, 0, 260, 150); c.fillStyle = "#d8453a"; c.fillRect(0, 0, 260, 26);
          c.fillStyle = "#fff"; c.font = F(16); c.fillText("x", 240, 19); c.strokeStyle = INK; c.lineWidth = 4; c.strokeRect(2, 2, 256, 146);
          c.fillStyle = "#d8453a"; c.beginPath(); c.arc(36, 80, 20, 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = F(26); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("!", 36, 82);
          c.fillStyle = INK; c.textAlign = "left"; c.font = F(m.length > 12 ? 17 : 22); m.split("\n").forEach((l, k) => c.fillText(l, 66, 72 + k * 22 - (m.includes("\n") ? 10 : 0)));
          c.fillStyle = "#dcdce2"; c.fillRect(150, 112, 90, 26); c.strokeRect(150, 112, 90, 26); c.fillStyle = INK; c.font = F(14); c.fillText("OK", 184, 126);
        }), true);
        const a = i * 2.39; w.position.set(0.13 * Math.cos(a) * (i % 3) / 2, 0.95 + 0.06 * Math.sin(a), -0.175 + 0.002 * (i + 1)); w.rotation.x = -0.12; w.layers.set(NOINK);
        p.add(w); this.popups.push(w);
      }); }

    // 2. clock: a big wall clock whose hands race to twelve ("fired by lunch")
    { const p = part("clock", 2.2);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 48), lam({ color: "#fbfaf4" })); back.rotation.x = Math.PI / 2; back.position.set(0, 1.55, -1.45); p.add(back);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.34, 48), lam({ map: tex(512, 512, (c) => {
        c.fillStyle = "#fbfaf4"; c.fillRect(0, 0, 512, 512); c.fillStyle = INK; c.textAlign = "center"; c.textBaseline = "middle"; c.font = F(64);
        for (let h = 1; h <= 12; h++) { const a = (h / 12) * Math.PI * 2; c.fillText(String(h), 256 + 190 * Math.sin(a), 256 - 190 * Math.cos(a)); }
        for (let m = 0; m < 60; m++) { const a = (m / 60) * Math.PI * 2, r0 = m % 5 ? 232 : 222; c.fillRect(256 + r0 * Math.sin(a) - 2, 256 - r0 * Math.cos(a) - 2, 4, 4); }
        c.fillStyle = "#d8453a"; c.font = F(30); c.fillText("LUNCH", 256, 330);
      }) }));
      face.position.set(0, 1.55, -1.424); p.add(face);   // a flat face disc: 12 at the top
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 12, 48), lam({ color: "#d8453a" })); rim.position.set(0, 1.55, -1.42); p.add(rim);
      const hand = (len: number, w: number) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.012), lam({ color: INK })); b.position.y = len / 2 - 0.03; g.add(b); g.position.set(0, 1.55, -1.405); p.add(g); return g; };
      this.hourH = hand(0.19, 0.03); this.minH = hand(0.28, 0.018); }

    // 3. stamp: the boss's FIRED stamp bounces off the page as if the paper refuses it
    { const p = part("stamp", 4.0);
      const page = plane(0.3, 0.4, tex(300, 400, (c) => { c.fillStyle = "#fdfcf7"; c.fillRect(0, 0, 300, 400); c.fillStyle = INK; c.textAlign = "center"; c.font = F(26); c.fillText("DISMISSAL", 150, 52); c.fillStyle = "rgba(30,24,32,0.2)"; for (let i = 0; i < 8; i++) c.fillRect(30, 90 + i * 28, i % 3 === 2 ? 150 : 240, 8); }));
      page.rotation.x = -Math.PI / 2; page.position.set(0, 0.752, 0); p.add(page);
      this.mark = plane(0.2, 0.09, tex(200, 90, (c) => { c.strokeStyle = "rgba(200,58,58,0.55)"; c.lineWidth = 6; c.strokeRect(6, 6, 188, 78); c.fillStyle = "rgba(200,58,58,0.45)"; c.font = F(40); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("FIR", 90, 46); }));
      this.mark.rotation.x = -Math.PI / 2; this.mark.position.set(0.02, 0.7535, 0.04); this.mark.rotation.z = 0.2; p.add(this.mark);
      this.stamp = new THREE.Group(); p.add(this.stamp);
      const wood = lam({ color: "#6a3e22" });
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), wood); handle.position.y = 0.2; const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.14, 14), wood); neck.position.y = 0.11;
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.1), wood); block.position.y = 0.035; const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.012, 0.09), lam({ color: "#c83a3a" })); rubber.position.y = 0.006;
      for (const m of [handle, neck, block, rubber]) { m.castShadow = true; this.stamp.add(m); } }

    // 4. book: the law, open at Article 16, a yellow marker sweeps the line
    { const p = part("book", 5.8), coverM = lam({ color: "#2f4f7a" });
      box(p, coverM, -0.42, 0.42, 0.75, 0.79, -0.28, 0.28);
      const pageTex = (left: boolean) => tex(400, 520, (c) => {
        c.fillStyle = "#f7f1e2"; c.fillRect(0, 0, 400, 520); c.fillStyle = "rgba(30,24,32,0.22)";
        if (left) { c.fillStyle = INK; c.font = F(26); c.fillText("LABOR CONTRACT ACT", 34, 60); c.fillStyle = "rgba(30,24,32,0.22)"; for (let i = 0; i < 13; i++) c.fillRect(34, 100 + i * 30, i % 4 === 3 ? 180 : 330, 9); return; }
        c.fillStyle = INK; c.font = F(40); c.fillText("Article 16", 34, 80);
        c.font = F(19, 700); ["A dismissal that lacks", "objectively reasonable", "grounds and is not", "socially appropriate", "is an abuse of right", "and is INVALID."].forEach((l, i) => c.fillText(l, 34, 140 + i * 34));
        c.fillStyle = "rgba(30,24,32,0.2)"; for (let i = 0; i < 6; i++) c.fillRect(34, 360 + i * 26, i % 3 === 2 ? 170 : 330, 8);
      });
      for (const [x, left] of [[-0.2, true], [0.2, false]] as const) { const pg = plane(0.39, 0.5, pageTex(left)); pg.rotation.x = -Math.PI / 2; pg.rotation.y = left ? -0.06 : 0.06; pg.position.set(x, 0.8, 0); p.add(pg); }
      const hlGeo = new THREE.PlaneGeometry(1, 1); hlGeo.translate(0.5, 0, 0);
      this.hl = new THREE.Mesh(hlGeo, new THREE.MeshBasicMaterial({ color: "#ffe14a", transparent: true, opacity: 0.55, depthWrite: false })); this.hl.rotation.x = -Math.PI / 2; this.hl.layers.set(NOINK);
      this.hl.position.set(0.034, 0.803, -0.034); this.hl.scale.set(0.001, 0.17, 1); p.add(this.hl); }

    // 5. envelope: back pay, bills fan out of it
    { const p = part("envelope", 7.6);
      const env = plane(0.42, 0.26, tex(420, 260, (c) => { c.fillStyle = "#c8a46a"; c.fillRect(0, 0, 420, 260); c.strokeStyle = "rgba(90,60,30,0.6)"; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(210, 130); c.lineTo(420, 0); c.stroke(); c.fillStyle = "#7a2a22"; c.font = F(40); c.textAlign = "center"; c.fillText("BACK PAY", 210, 210); }));
      env.rotation.x = -Math.PI / 2; env.position.set(0, 0.758, 0.05); p.add(env);
      for (let i = 0; i < 4; i++) {
        const b = plane(0.32, 0.15, tex(320, 150, (c) => { c.fillStyle = "#d9e8c8"; c.fillRect(0, 0, 320, 150); c.strokeStyle = "#5a7a4a"; c.lineWidth = 6; c.strokeRect(8, 8, 304, 134); c.fillStyle = "#3f5f34"; c.font = F(40); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("10000", 160, 78); c.beginPath(); c.arc(50, 75, 26, 0, 7); c.stroke(); }));
        b.rotation.x = -Math.PI / 2; b.position.set(0, 0.754 + 0.001 * i, 0.05); p.add(b); this.bills.push(b);
      } }

    // 6. planner: a whole week, not one meeting in it
    { const p = part("planner", 9.4);
      const pl = plane(0.62, 0.42, tex(620, 420, (c) => {
        c.fillStyle = "#fbfaf4"; c.fillRect(0, 0, 620, 420); c.fillStyle = "#2f6fb0"; c.fillRect(0, 0, 620, 50); c.fillStyle = "#fff"; c.font = F(26); c.textAlign = "center"; c.fillText("THIS WEEK", 310, 34);
        ["MON", "TUE", "WED", "THU", "FRI"].forEach((d, i) => { c.fillStyle = INK; c.font = F(22); c.fillText(d, 62 + i * 124, 82); c.fillStyle = "rgba(30,24,32,0.14)"; c.fillRect(124 * (i + 1) - 1, 56, 2, 360); });
        c.fillStyle = "rgba(30,24,32,0.1)"; for (let r = 0; r < 8; r++) c.fillRect(0, 100 + r * 40, 620, 2);
      }));
      pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.752, 0); p.add(pl);
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 10), lam({ color: "#2f6fb0" })); pen.rotation.set(Math.PI / 2, 0, 0.6); pen.position.set(0.24, 0.762, 0.12); p.add(pen); }

    // 7. in-tray: labelled IN, completely empty, one fly doing laps over it
    { const p = part("intray", 11);
      const tray = lam({ color: "#6f87a6" });
      box(p, tray, -0.22, 0.22, 0.75, 0.765, -0.16, 0.16); box(p, tray, -0.22, 0.22, 0.765, 0.83, 0.15, 0.16); box(p, tray, -0.22, 0.22, 0.765, 0.83, -0.16, -0.15);
      box(p, tray, -0.22, -0.21, 0.765, 0.83, -0.16, 0.16); box(p, tray, 0.21, 0.22, 0.765, 0.83, -0.16, 0.16);
      const lab = plane(0.12, 0.05, tex(120, 50, (c) => { c.fillStyle = "#f6f2e6"; c.fillRect(0, 0, 120, 50); c.fillStyle = INK; c.font = F(34); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("IN", 60, 27); }));
      lab.position.set(0, 0.8, 0.1625); p.add(lab);
      this.fly = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), lam({ color: "#111" })); p.add(this.fly); }

    // 8. days: a calendar on the expulsion-room-grey wall, flipping day after day
    { const p = part("days", 9.0);   // shares the back wall, above the planner and in-tray, raised on a grey board
      box(p, lam({ color: "#9aa1a8" }), -0.6, 0.6, 1.0, 2.4, -1.5, -1.45);
      this.cal.group.position.set(0, 2.0, -1.44); p.add(this.cal.group); }

    // 9. rooms: 200 tiny identical rooms seen from above, each with a desk and one bored person
    { const R = new THREE.Group(); R.position.x = ROOMS_X; this.g.add(R); this.parts.rooms = R;
      const cols = 20, rows = 10, cw = 0.9, ch = 0.9;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(cols * cw + 4, rows * ch + 4), lam({ color: "#8d9296" })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; R.add(floor);
      const wallM = lam({ color: "#c7ccd1" }), wallGeo = new THREE.BoxGeometry(cw, 0.5, 0.03);
      const walls = new THREE.InstancedMesh(wallGeo, wallM, (cols + 1) * rows + (rows + 1) * cols), m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
      let k = 0; const x0 = -(cols * cw) / 2, z0 = -(rows * ch) / 2;
      for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) { m.compose(new THREE.Vector3(x0 + (c + 0.5) * cw, 0.25, z0 + r * ch), q.identity(), sc); walls.setMatrixAt(k++, m); }
      const rotY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
      for (let c = 0; c <= cols; c++) for (let r = 0; r < rows; r++) { m.compose(new THREE.Vector3(x0 + c * cw, 0.25, z0 + (r + 0.5) * ch), rotY, sc); walls.setMatrixAt(k++, m); }
      walls.count = k; walls.castShadow = walls.receiveShadow = true; R.add(walls);
      const n = cols * rows, desks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.06, 0.18), lam({ color: "#b9b4a8" }), n);
      const bodies = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.08, 0.22, 12), lam({ color: "#3a5a46" }), n);
      const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 14, 10), lam({ color: "#f5dcc0" }), n);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c, cx = x0 + (c + 0.5) * cw, cz = z0 + (r + 0.5) * ch;
        m.compose(new THREE.Vector3(cx, 0.3, cz - 0.22), q.identity(), sc); desks.setMatrixAt(i, m);
        m.compose(new THREE.Vector3(cx, 0.11, cz + 0.02), q.identity(), sc); bodies.setMatrixAt(i, m);
        m.compose(new THREE.Vector3(cx + 0.02 * Math.sin(i * 7.1), 0.3, cz + 0.02), q.identity(), sc); heads.setMatrixAt(i, m);
      }
      for (const im of [desks, bodies, heads]) { im.castShadow = true; R.add(im); }
      // Dan's room: the one in the middle, his suit green and hair on top
      this.dan = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), lam({ color: "#2e2230" }), 1);
      m.compose(new THREE.Vector3(x0 + 10.5 * cw, 0.32, z0 + 5.5 * ch + 0.02), q.identity(), sc); this.dan.setMatrixAt(0, m); R.add(this.dan);
      const sun = new THREE.DirectionalLight("#fff4e4", 2.2); sun.position.set(ROOMS_X + 6, 14, 6); sun.target.position.set(ROOMS_X, 0, 0); sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); sun.shadow.camera.updateProjectionMatrix(); this.g.add(sun, sun.target);
      this.roomsSun = sun; }
  }

  /** show one insert and return its camera, or null when the shot is not an insert (everything hidden) */
  shot(name: string, t: number, lt: number, dur: number): ShotState | null {
    for (const [k, p] of Object.entries(this.parts)) p.visible = k === name || (k === "rooms" && name === "roomsOut");
    this.roomsSun.visible = name === "rooms" || name === "roomsOut";
    const vw = this.vw, X = INS_X;
    switch (name) {
      case "screen": {   // pop-ups land on the beats, one after another
        this.popups.forEach((w, i) => { const k = (lt - 0.15 - i * 0.22) / 0.18; w.visible = k > 0; w.scale.setScalar(k > 0 ? spring(k) : 1); });
        return insert([X, 0.95, -0.15], 0.72, [0, 0.12, 1], ease(lt / dur), 8, 0.02);
      }
      case "clock": {   // hands spin to 12, then the minute hand clunks onto it
        const k = ease(ramp(lt, 0.1, dur - 0.5)), mins = 10 + 50 * k + wobble(lt, dur - 0.4, 0.8, 5);
        this.minH.rotation.z = -(mins / 60) * Math.PI * 2; this.hourH.rotation.z = -((11 + mins / 60) / 12) * Math.PI * 2;
        return insert([X + 2.2, 1.55, -1.4], 1.7, [0.15, -0.05, 1], ease(lt / dur), 9, 0.03);
      }
      case "stamp": {   // three tries; each time it springs back up; a faint half-mark is all it leaves
        const tries = [0.35, 1.05, 1.65]; let y = 0.32, sq = 1;
        for (const s of tries) { const d = lt - s; if (d > -0.18 && d < 0) y = 0.32 * (1 - ease((d + 0.18) / 0.18)); else if (d >= 0 && d < 0.6) { y = 0.32 * (1 - Math.exp(-6 * d) * Math.cos(9 * d)); sq = 1 - 0.25 * Math.exp(-10 * d); } }
        this.stamp.position.set(0.02, 0.752 + Math.max(0, y), 0.04); this.stamp.scale.set(1 + (1 - sq) * 0.6, sq, 1 + (1 - sq) * 0.6); this.stamp.rotation.z = 0.06 * Math.sin(lt * 7);
        this.mark.visible = lt > 0.36;
        return insert([X + 4.0, 0.8, 0.02], 0.95, [0.25, 0.85, 0.6], ease(lt / dur), 9, 0.04);
      }
      case "book": {   // the marker runs along the Article 16 text as the narrator reads it
        this.hl.scale.x = 0.001 + 0.33 * ease(ramp(t, vw(39), vw(53)));
        return insert([X + 5.8 + 0.12, 0.8, -0.02], 0.82, [0.05, 1, 0.4], ease(lt / dur), 10, -0.03);
      }
      case "envelope": {   // the bills fan out, one by one
        this.bills.forEach((b, i) => { const k = spring(ramp(lt, 0.2 + 0.12 * i, 0.55 + 0.12 * i)); b.position.set(-0.04 + 0.05 * i * k, 0.754 + 0.002 * i, 0.05 - 0.2 * k); b.rotation.z = (-0.35 + 0.22 * i) * k; });
        return insert([X + 7.6, 0.76, -0.05], 0.85, [0.1, 1, 0.5], ease(lt / dur), 10, 0.03);
      }
      case "planner":
        return insert([X + 9.4, 0.76, 0], 0.75 - 0.1 * ease(lt / dur), [0.0, 1, 0.3], 0, 10, 0.02);
      case "intray": {
        const a = lt * 5.5; this.fly.position.set(0.16 * Math.sin(a), 0.92 + 0.04 * Math.sin(a * 2.3), 0.1 * Math.sin(a * 2));
        return insert([X + 11, 0.8, 0], 1.0, [0.12, 0.9, 0.7], ease(lt / dur), 9, 0.02);
      }
      case "days": {   // faster and faster
        const n = lt * (3 + 6 * lt); this.cal.set(1 + Math.floor(n), n - Math.floor(n));
        return insert([X + 9.0, 1.72, -1.44], 1.35, [0, 0, 1], ease(lt / dur), 9, 0);
      }
      case "rooms": {   // top-down: starts over one room, rises to show the whole floor of them
        const h = 2.2 + 9 * ease(lt / dur);
        return { cam: [ROOMS_X + 0.45, h, 0.45 + 0.02 * h], look: [ROOMS_X + 0.45, 0, 0.45], cInf: 3, roll: 0.25 } as ShotState;
      }
      case "roomsOut": {   // the ending: from Dan's room, a slow rise until he is one dot among 200
        const h = 1.4 + 12 * ease(ramp(lt, 0.3, dur));
        return { cam: [ROOMS_X + 0.45, h, 0.45 + 0.02 * h], look: [ROOMS_X + 0.45, 0, 0.45], cInf: 3, roll: -0.15 * ease(lt / dur) } as ShotState;
      }
    }
    return null;
  }
}
export type { V3 };
