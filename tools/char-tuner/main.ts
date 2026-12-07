// Character tuner: white background, front + side view, every kit option on a control. Build: node tools/char-tuner/build.mjs
import { Pen, bodyFront, bodySide, Outfit, Expr, HAIR_STYLES, TOPS } from "../../src/videos/bridge/toon";
import { person, ricksLook, ricksLight, SKIN_TONES } from "../../src/videos/bridge/people";
import { CAST as STORY_CAST } from "../../src/videos/bridge/castlib";
import { MARKET_CAST } from "../../src/videos/bridge/marketCast";
import { rimLight } from "../../src/videos/bridge/look3d";
import { make3D, View3D } from "./view3d";

const EXPRS: Expr[] = ["neutral", "stern", "grin", "laugh", "whistle", "nervous", "shock", "relief", "relief_open", "dazed", "pained", "smile", "smile_closed", "lick", "smug"];
const CAST: [string, number][] = [["Ana", 4], ["Ben", 9], ["Kit", 5], ["Cleaner", 6]];
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
(window as unknown as Record<string, unknown>).toon = { Pen, bodyFront, bodySide, person, ricksLook, ricksLight, CAST: STORY_CAST };   // for scripted pose/expression sheets

// control spec: [key, label, kind, options]
type Ctl = [string, string, "select" | "color" | "range" | "check", (string | number)[]?];
const CTLS: Ctl[] = [
  ["build", "รูปร่าง", "select", ["adult", "stout", "kid"]],
  ["hairStyle", "ทรงผม", "select", HAIR_STYLES],
  ["hair", "สีผม", "color"],
  ["skin", "สีผิว", "color"],
  ["top", "เสื้อ", "select", [...TOPS, "sabai"]],
  ["jacket", "สีเสื้อ", "color"],
  ["topCol", "สีลายเสื้อ", "color"],
  ["pants", "สีกางเกง", "color"],
  ["boots", "สีรองเท้า", "color"],
  ["dressOn", "ใส่กระโปรง/ชุด", "check"],
  ["dress", "สีชุด", "color"],
  ["glasses", "แว่น", "select", ["none", "round", "square", "shades"]],
  ["tieOn", "เนคไท (เสื้อสูท)", "check"],
  ["tie", "สีเนคไท", "color"],
  ["mask", "หน้ากาก", "select", ["none", "clown"]],
  ["squareOn", "ผ้าเช็ดหน้า (เสื้อสูท)", "check"],
  ["square", "สีผ้าเช็ดหน้า", "color"],
  ["headTall", "ความสูงหัว (<1 หัวกว้าง, >1 ทรงไข่)", "range", [0.8, 1.4, 0.01]],
  ["beardOn", "เครา", "check"],
  ["cheeks", "แก้มแดง", "check"],
  ["freckles", "กระ", "check"],
  ["faceK", "ขนาดตา/ปาก", "range", [0.8, 1.6, 0.01]],
  ["browK", "ความหนาคิ้ว", "range", [0.5, 2, 0.01]],
  ["inkK", "ความหนาเส้นขอบ", "range", [0.3, 2, 0.01]],
  ["armW", "ความหนาแขน", "range", [2, 10, 0.1]],
  ["torso", "ความยาวตัว (หัว)", "range", [0.8, 1.6, 0.01]],
  ["legs", "ความยาวขา (หัว)", "range", [0.8, 2, 0.01]],
  ["egg", "ตัวทรงลูกแพร์", "range", [-0.1, 0.4, 0.01]],
];
const VIEW: Ctl[] = [
  ["mode3d", "2.5D: ตัวละครในฉาก 3D (ลากภาพเพื่อหมุน)", "check"],
  ["mood", "บรรยากาศ (3D)", "select", ["white", "normal", "lonely", "eerie"]],
  ["orbit", "หมุนกล้อง (3D)", "range", [-80, 80, 1]],
  ["camH", "ความสูงกล้อง (3D)", "range", [0.3, 3, 0.05]],
  ["dist", "ระยะกล้อง (3D)", "range", [1.5, 7, 0.05]],
  ["lightAz", "ทิศแสง ซ้าย-ขวา (3D)", "range", [-180, 180, 5]],
  ["lightEl", "ความสูงแสง (3D)", "range", [5, 85, 1]],
  ["expr", "สีหน้า", "select", EXPRS],
  ["facing", "หันตัว", "range", [-1, 1, 0.05]],
  ["headFacing", "หันหัว", "range", [-1, 1, 0.05]],
  ["gloss", "ความวาว (เงาสะท้อน)", "range", [0, 1, 0.05]],
  ["light", "ทิศแสง (2D, องศา)", "range", [-180, 180, 5]],
  ["rim", "ขอบแสงอุ่น", "check"],
  ["bg", "สีพื้นหลัง", "color"],
];

let base: Outfit = person(6);
let seed = 6;

const row = ([k, label, kind, opt]: Ctl) => {
  if (kind === "select") return `<label>${label}<select id="${k}">${opt!.map((o) => `<option>${o}</option>`).join("")}</select></label>`;
  if (kind === "color") return `<label>${label}<input type="color" id="${k}"></label>`;
  if (kind === "check") return `<label class="ck"><input type="checkbox" id="${k}"> ${label}</label>`;
  return `<label>${label} <b id="${k}_v"></b><input type="range" id="${k}" min="${opt![0]}" max="${opt![1]}" step="${opt![2]}"></label>`;
};

document.body.innerHTML = `
<div id="side">
  <h3>ตัวละคร</h3>
  <div class="btns">${CAST.map(([n, s]) => `<button data-seed="${s}">${n}</button>`).join("")}<button id="rand">สุ่มใหม่</button></div>
  <div class="btns">หน้าขาว: ${Object.keys(MARKET_CAST).map((k) => `<button data-mk="${k}">${k}</button>`).join("")}</div>
  <label>seed <input type="number" id="seed" value="6" style="width:80px"></label>
  ${CTLS.map(row).join("")}
  <h3>มุมมอง</h3>
  ${VIEW.map(row).join("")}
  <h3>ค่าที่ปรับ (ก๊อปส่งให้ Claude)</h3>
  <textarea id="out" readonly></textarea>
  <button id="copy">ก๊อปค่า</button>
</div>
<div id="stage"><canvas id="gl" width="720" height="1280"></canvas><canvas id="front" width="600" height="1000"></canvas><canvas id="sideV" width="600" height="1000"></canvas></div>`;

const style = document.createElement("style");
style.textContent = `body{margin:0;display:flex;font:13px system-ui,sans-serif;background:#f2f2f2}
#side{width:270px;height:100vh;overflow:auto;padding:10px 14px;box-sizing:border-box;background:#fff;border-right:1px solid #ddd}
#side label{display:flex;justify-content:space-between;align-items:center;gap:6px;margin:5px 0}
#side label input[type=range]{width:100%} #side label:has(input[type=range]){flex-wrap:wrap}
#side .ck{justify-content:flex-start} h3{margin:12px 0 4px;font-size:14px}
.btns button,#copy{margin:2px;padding:4px 8px} textarea{width:100%;height:120px;font:11px monospace}
#stage{flex:1;display:flex;gap:12px;align-items:center;justify-content:center;height:100vh}
canvas{height:min(92vh,900px);width:auto;border-radius:6px}
#gl{cursor:grab}
@media (max-width:900px){body{flex-direction:column-reverse;height:auto}#stage{height:auto;padding:8px 0}
canvas{height:auto;width:calc(50vw - 14px)}#gl{width:calc(100vw - 20px)}#side{width:100%;height:auto;border:0}}`;
document.head.appendChild(style);

const BASEKEYS = ["build", "hairStyle", "hair", "skin", "top", "jacket", "topCol", "pants", "boots", "dress", "glasses", "beard", "cheeks", "freckles", "faceK", "browK", "inkK", "armW"];
const fill = () => {
  const o = base as Record<string, unknown>;
  const set = (k: string, v: unknown) => { const e = $(k); if (!e) return; if (e.type === "checkbox") e.checked = !!v; else e.value = String(v); };
  set("build", o.build ?? "adult"); set("hairStyle", o.hairStyle ?? "classic"); set("hair", o.hair ?? "#2a2230"); set("skin", o.skin ?? SKIN_TONES[0]);
  set("top", o.top ?? "shirt"); set("jacket", o.jacket); set("topCol", o.topCol ?? "#f3ead8"); set("pants", o.pants); set("boots", o.boots);
  set("dressOn", !!o.dress); set("dress", o.dress ?? "#c25a7a"); set("glasses", o.glasses ?? "none"); set("beardOn", !!o.beard);
  set("tieOn", !!o.tie); set("tie", o.tie ?? "#d6302a"); set("mask", o.mask ?? "none");
  set("squareOn", !!o.square); set("square", o.square ?? "#f2c230"); set("headTall", o.headTall ?? 1);
  set("cheeks", o.cheeks); set("freckles", o.freckles); set("faceK", o.faceK ?? 1); set("browK", o.browK ?? 1); set("inkK", o.inkK ?? 1); set("armW", o.armW ?? 5.2);
  const b = (base.body ?? {}) as Record<string, number>;
  set("torso", b.torso ?? (base.build === "kid" ? 0.85 : 1.1)); set("legs", b.legs ?? (base.build === "kid" ? 1.0 : 1.4)); set("egg", b.egg ?? 0.12);
};

const read = (): Outfit => {
  const v = (k: string) => $(k).value, n = (k: string) => Number($(k).value), c = (k: string) => $(k).checked;
  const o: Outfit = {
    ...base, build: v("build") as Outfit["build"], hairStyle: v("hairStyle") as Outfit["hairStyle"], hair: v("hair"), skin: v("skin"),
    top: v("top") as Outfit["top"], jacket: v("jacket"), topCol: v("topCol"), pants: v("pants"), boots: v("boots"),
    dress: c("dressOn") ? v("dress") : undefined, glasses: v("glasses") === "none" ? undefined : (v("glasses") as Outfit["glasses"]),
    tie: c("tieOn") ? v("tie") : undefined, square: c("squareOn") ? v("square") : undefined, headTall: n("headTall") === 1 ? undefined : n("headTall"), mask: v("mask") === "none" ? undefined : (v("mask") as Outfit["mask"]),
    beard: c("beardOn") ? (base.beard ?? v("hair")) : undefined, cheeks: c("cheeks"), freckles: c("freckles"),
    faceK: n("faceK"), browK: n("browK"), inkK: n("inkK"), armW: n("armW"),
    body: { ...(base.body ?? {}), torso: n("torso"), legs: n("legs"), egg: n("egg") },
  };
  if (o.limbs) o.limbs = { arm: base.limbs!.arm === undefined ? o.jacket : o.limbs.arm, leg: o.limbs.leg };
  return o;
};

const draw = () => {
  for (const [k, , kind] of [...CTLS, ...VIEW]) if (kind === "range") $(k + "_v").textContent = $(k).value;
  const o = read(), light = (Number($("light").value) * Math.PI) / 180, bg = $("bg").value, rim = $("rim").checked;
  const opts = { mode: "stand" as const, expr: $("expr").value as Expr, seed, light, facing: Number($("facing").value), headFacing: Number($("headFacing").value), turnDepth: 1 };
  Pen.gloss = Number($("gloss").value);
  const is3 = $("mode3d").checked && !!render3d;
  ($("gl") as unknown as HTMLElement).style.display = is3 ? "" : "none";
  for (const id of ["front", "sideV"]) ($(id) as unknown as HTMLElement).style.display = is3 ? "none" : "";
  if (is3) {
    const v: View3D = { orbit: Number($("orbit").value), height: Number($("camH").value), dist: Number($("dist").value), lightAz: Number($("lightAz").value), lightEl: Number($("lightEl").value), mood: $("mood").value as View3D["mood"] };
    render3d!((p, l) => bodyFront(p, o, { ...opts, light: l }), v);
  } else for (const [id, fn] of [["front", (p: Pen) => bodyFront(p, o, opts)], ["sideV", (p: Pen) => bodySide(p, o, { mode: "stand", expr: opts.expr, seed, light })]] as const) {
    const cv = $(id) as unknown as HTMLCanvasElement, g = cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 600, 1000);
    fn(new Pen(g));
    if (rim) rimLight(cv, -1, 1);
    g.globalCompositeOperation = "destination-over"; g.fillStyle = bg; g.fillRect(0, 0, 600, 1000); g.globalCompositeOperation = "source-over";
  }
  // only what differs from person(seed) goes to the output, so it is short and easy to apply
  const p0 = person(seed) as Record<string, unknown>, diff: Record<string, unknown> = {};
  const same = (a: unknown, b: unknown) => typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 0.006 : JSON.stringify(a) === JSON.stringify(b);
  for (const k of BASEKEYS) { const a = (o as Record<string, unknown>)[k], b = p0[k]; if (!same(a, b) && !(a === false && b === undefined)) diff[k] = a; }
  const b0 = (p0.body ?? {}) as Record<string, number>, b1 = o.body as Record<string, number>;
  for (const k of ["torso", "legs", "egg"]) if (!same(b1[k], b0[k] ?? -9)) diff["body." + k] = b1[k];
  $("out").value = `seed ${seed}\n` + JSON.stringify(diff, null, 1) + `\nview: ${JSON.stringify({ expr: opts.expr, facing: opts.facing, headFacing: opts.headFacing, gloss: Pen.gloss, light: $("light").value })}`;
};

let render3d: ReturnType<typeof make3D> | null = null;   // null when WebGL is unavailable: the 2D view still works
try { render3d = make3D($("gl") as unknown as HTMLCanvasElement); } catch (e) { console.warn("no WebGL, 2D only", e); }
let drag: number | null = null;
$("gl").addEventListener("pointerdown", (e) => { drag = (e as PointerEvent).clientX; });
window.addEventListener("pointerup", () => { drag = null; });
window.addEventListener("pointermove", (e) => { if (drag === null) return; const x = (e as PointerEvent).clientX, o = $("orbit"); o.value = String(Math.max(-80, Math.min(80, Number(o.value) - (x - drag) * 0.4))); drag = x; draw(); });
const load = (s: number) => { seed = s; $("seed").value = String(s); base = person(s); fill(); draw(); };
document.querySelectorAll("button[data-mk]").forEach((b) => b.addEventListener("click", () => { base = MARKET_CAST[(b as HTMLElement).dataset.mk!]; fill(); draw(); }));
document.querySelectorAll("button[data-seed]").forEach((b) => b.addEventListener("click", () => load(Number((b as HTMLElement).dataset.seed))));
$("rand").addEventListener("click", () => load(Math.floor(Math.random() * 9999)));
$("seed").addEventListener("change", () => load(Number($("seed").value)));
$("copy").addEventListener("click", () => { $("out").select(); navigator.clipboard?.writeText($("out").value); });
document.querySelectorAll("#side input:not(#seed), #side select").forEach((e) => e.addEventListener("input", draw));
$("expr").value = "smile"; $("facing").value = "0"; $("headFacing").value = "0"; $("gloss").value = "0.6"; $("light").value = "-135"; $("rim").checked = false; $("bg").value = "#ffffff";
$("mode3d").checked = true; $("mood").value = "white"; $("orbit").value = "15"; $("camH").value = "1.2"; $("dist").value = "3.6"; $("lightAz").value = "-40"; $("lightEl").value = "45";
load(6);
