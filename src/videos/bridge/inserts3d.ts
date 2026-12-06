// Story props for close-up inserts (engine piece): a wall calendar whose page flips (time passing without words), a
// phone with a drawn screen, a taped door sign, a document sheet, plus two "absence" tools: ghostify() fades props to
// pale paper (so the one that matters keeps its colour) and wallMark() leaves the unfaded patch where a thing hung.
// Text is drawn on canvas: use fonts the renderer has (Latin + digits are safe; load a Thai webfont before using Thai).
import * as THREE from "three";
import { canvasTex, lam, box } from "./look3d";

const INK = "#1e1820";
const font = (px: number, w = 900) => `${w} ${px}px Arial, Helvetica, sans-serif`;
const paperMat = (tex: THREE.Texture) => lam({ map: tex, side: THREE.DoubleSide });
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** wall calendar (w metres wide). set(day, flip) shows `day`; flip 0..1 tears it up to reveal day + 1. */
export const calendar = (w = 0.42, month = 3, weekday = 1, accent = "#d94a3a") => {
  const g = new THREE.Group(), h = w * 1.25, pw = 256, ph = 300;
  box(g, lam({ color: "#3a2a24" }), -w / 2 - 0.015, w / 2 + 0.015, -h / 2 - 0.015, h / 2 + 0.03, -0.02, 0);   // backing board
  const page = (day: number) => canvasTex(pw, ph, (c) => {
    c.fillStyle = "#f6efe2"; c.fillRect(0, 0, pw, ph);
    c.fillStyle = accent; c.fillRect(0, 0, pw, 92);
    c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = font(44); c.fillText(MONTHS[month % 12], pw / 2, 48);
    c.fillStyle = accent; c.font = font(40); c.fillText(DAYS[(weekday + day) % 7], pw / 2, 128);
    c.fillStyle = INK; c.font = font(130); c.fillText(String(((day - 1) % 31) + 1), pw / 2, 222);
    c.strokeStyle = "rgba(30,24,32,0.25)"; c.lineWidth = 3; c.strokeRect(1.5, 1.5, pw - 3, ph - 3);
  });
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, -h / 2, 0);      // pivot at the top edge
  const under = new THREE.Mesh(geo, paperMat(page(2))), top = new THREE.Mesh(geo, paperMat(page(1)));
  under.position.set(0, h / 2, 0.002); top.position.set(0, h / 2, 0.006); g.add(under, top);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), lam({ color: "#888" })); ring.rotation.x = Math.PI / 2; ring.position.set(0, h / 2 + 0.01, 0.01); g.add(ring);
  let shown = 1;
  const set = (day: number, flip = 0) => {
    if (day !== shown) {
      ((top.material as THREE.MeshLambertMaterial).map as THREE.Texture).dispose(); ((under.material as THREE.MeshLambertMaterial).map as THREE.Texture).dispose();
      (top.material as THREE.MeshLambertMaterial).map = page(day); (under.material as THREE.MeshLambertMaterial).map = page(day + 1); shown = day;
    }
    top.rotation.x = -flip * 2.6; top.visible = flip < 0.98;                      // tears up and over the top
  };
  return { group: g, set };
};

/** phone lying or held: body box + an unlit screen drawn by draw(ctx, 300, 600). Returns { group, redraw } */
export const phone = (draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w = 0.075) => {
  const g = new THREE.Group(), h = w * 2.05;
  box(g, lam({ color: "#22222a" }), -w / 2, w / 2, -h / 2, h / 2, -0.009, 0);
  const cv = document.createElement("canvas"); cv.width = 300; cv.height = 600;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.92), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.1, 1.1, 1.1) }));
  scr.position.z = 0.0008; g.add(scr);
  const redraw = (d = draw) => { const c = cv.getContext("2d")!; c.clearRect(0, 0, 300, 600); d(c, 300, 600); tex.needsUpdate = true; };
  redraw();
  return { group: g, redraw };
};
/** a plain messages screen: title + rows of [name, text]; empty rows -> centred `empty` text */
export const messagesScreen = (title: string, rows: [string, string][], empty = "No messages") => (c: CanvasRenderingContext2D, w: number, h: number) => {
  c.fillStyle = "#f4f2f6"; c.fillRect(0, 0, w, h);
  c.fillStyle = INK; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.font = font(34); c.fillText(title, 22, 78);
  c.fillStyle = "rgba(30,24,32,0.15)"; c.fillRect(22, 96, w - 44, 3);
  if (!rows.length) { c.fillStyle = "rgba(30,24,32,0.45)"; c.textAlign = "center"; c.font = font(24, 700); c.fillText(empty, w / 2, h / 2); return; }
  rows.forEach(([n, t], i) => {
    const y = 130 + i * 92; c.fillStyle = ["#6fa8d8", "#e0a04a", "#8ac07a", "#c87ab0"][i % 4]; c.beginPath(); c.arc(52, y + 30, 26, 0, 7); c.fill();
    c.fillStyle = INK; c.textAlign = "left"; c.font = font(24, 800); c.fillText(n, 92, y + 24); c.fillStyle = "rgba(30,24,32,0.6)"; c.font = font(20, 600); c.fillText(t, 92, y + 52);
  });
};

/** taped paper sign (for doors / walls): big title, small subtitle */
export const sign = (title: string, sub = "", w = 0.5, col = "#2f5fa8") => {
  const pw = 400, ph = Math.round(pw * 0.55), h = w * 0.55;
  const tex = canvasTex(pw, ph, (c) => {
    c.fillStyle = "#fbf8f0"; c.fillRect(0, 0, pw, ph); c.strokeStyle = col; c.lineWidth = 8; c.strokeRect(14, 14, pw - 28, ph - 28);
    c.fillStyle = col; c.textAlign = "center"; c.textBaseline = "middle";
    const lines = title.split("\n"); lines.forEach((l, i) => { c.font = font(lines.length > 1 ? 50 : 62); c.fillText(l, pw / 2, ph / 2 - (lines.length - 1) * 28 + i * 56 - (sub ? 16 : 0)); });
    if (sub) { c.fillStyle = "rgba(30,24,32,0.55)"; c.font = font(22, 700); c.fillText(sub, pw / 2, ph - 44); }
    c.fillStyle = "rgba(240,220,140,0.75)";                                    // tape on the corners
    for (const [x, y, r] of [[22, 16, -0.6], [pw - 22, 16, 0.6], [22, ph - 16, 0.6], [pw - 22, ph - 16, -0.6]]) { c.save(); c.translate(x, y); c.rotate(r); c.fillRect(-26, -9, 52, 18); c.restore(); }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), paperMat(tex));
};

/** document sheet: title, grey text lines, optional stamp */
export const doc = (title: string, nLines = 7, stamp = "", w = 0.3) => {
  const pw = 300, ph = 400;
  const tex = canvasTex(pw, ph, (c) => {
    c.fillStyle = "#fdfcf7"; c.fillRect(0, 0, pw, ph);
    c.fillStyle = INK; c.textAlign = "center"; c.font = font(28); c.fillText(title, pw / 2, 52);
    c.fillStyle = "#2f5fa8"; c.fillRect(30, 66, pw - 60, 4);
    c.fillStyle = "rgba(30,24,32,0.22)"; for (let i = 0; i < nLines; i++) c.fillRect(30, 96 + i * 30, (pw - 60) * (i % 3 === 2 ? 0.6 : 1), 9);
    c.strokeStyle = "rgba(30,24,32,0.4)"; c.lineWidth = 2; c.beginPath(); c.moveTo(150, ph - 50); c.lineTo(pw - 30, ph - 50); c.stroke();
    if (stamp) { c.save(); c.translate(90, ph - 70); c.rotate(-0.25); c.strokeStyle = "#c83a3a"; c.fillStyle = "#c83a3a"; c.lineWidth = 5; c.strokeRect(-62, -26, 124, 52); c.font = font(26); c.textBaseline = "middle"; c.fillText(stamp, 0, 2); c.restore(); }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 4 / 3), paperMat(tex));
};

// ---------------- absence ----------------
const PALE = new THREE.Color("#eef0f4");
/** fade every lit material under obj toward pale paper (k 0..1); the ink pass keeps the outlines, so props read as
 *  line drawings and whatever is NOT ghostified pops. Materials are cloned once so shared ones are not touched. */
export const ghostify = (obj: THREE.Object3D, k: number) => {
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
    if (!m || !(m as { isMeshLambertMaterial?: boolean }).isMeshLambertMaterial) return;
    const ud = o.userData as { ghost?: { m: THREE.MeshLambertMaterial; c: THREE.Color; map: THREE.Texture | null } };
    if (!ud.ghost) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; (o as THREE.Mesh).material = c; ud.ghost = { m: c, c: m.color.clone(), map: m.map }; }
    const g = ud.ghost; g.m.color.copy(g.c).lerp(PALE, k); g.m.emissive.copy(PALE).multiplyScalar(0.55 * k);
    // the map is only taken away while ghosted (and given back after), so props that swap their own map keep working
    if (k > 0.6 && g.m.map) { g.map = g.m.map; g.m.map = null; g.m.needsUpdate = true; }
    else if (k <= 0.6 && !g.m.map && g.map) { g.m.map = g.map; g.m.needsUpdate = true; }
  });
};
/** the clean, unfaded patch left on a wall where a picture / clock hung (lighter than the wall around it) */
export const wallMark = (w: number, h: number, col = "#ffffff", op = 0.16) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false }));
  return m;
};
