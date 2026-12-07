// Standard camera set-ups for 3D shorts (engine piece). Each returns a ShotState { cam, look, cInf, roll? } that the
// render loop applies with cam.position.set(...cam); cam.lookAt(...look); cam.rotateZ(roll).
export type V3 = [number, number, number];
export type ShotState = { cam: V3; look: V3; cInf: number; roll?: number };

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** straight-down (bird's-eye) view of `target` from height h; a hair of tilt keeps lookAt stable. yaw turns the frame. */
export const topDown = (target: V3, h: number, yaw = 0, cInf = 4): ShotState =>
  ({ cam: [target[0] + 0.02 * h * Math.sin(yaw), target[1] + h, target[2] + 0.02 * h * Math.cos(yaw)], look: target, cInf });

/** peek through a doorway: camera stands `back` metres behind the door point, on the line from target through door,
 *  so the frame is framed by the door jambs (a voyeur / "they don't know we're watching" shot). */
export const peek = (door: V3, target: V3, back = 1.2, cInf = 7, roll = 0): ShotState => {
  const d = norm([door[0] - target[0], 0, door[2] - target[2]]);
  return { cam: add([door[0], door[1], door[2]], d, back), look: target, cInf, roll };
};

/** close insert on a prop: camera `dist` in front of `at` along normal n (default: facing +z), slow push by p 0..1 */
export const insert = (at: V3, dist = 0.6, n: V3 = [0, 0, 1], p = 0, cInf = 8, roll = 0): ShotState =>
  ({ cam: add(at, norm(n), dist * (1 - 0.15 * p)), look: at, cInf, roll });

// ---- character framing (vertical 9:16, fov 40): sized from the head, so the same call frames any character ----
const FH = 2 * Math.tan((20 * Math.PI) / 180), FW = (FH * 9) / 16;   // frame height / width per metre of distance
/** ricks cast, standing: head centre height and head width in metres (sitting: pass the head point yourself) */
export const HEAD_Y = 1.49, HEAD_W = 0.51;
export type FrameKind = "wide" | "mcu" | "cu" | "ecu" | "edge" | "low" | "high";
//                 head width as a share of frame width, camera height offset (m), look offset (frame heights), focus
const FRAMES: Record<FrameKind, [number, number, number, number]> = {
  wide: [0.15, 0.6, -0.02, 3],   // a touch high, looking down a little: less empty floor, more room
  mcu: [0.32, 0.04, -0.16, 6], cu: [0.52, 0, -0.1, 9], ecu: [0.82, -0.03, -0.03, 12],
  edge: [0.95, -0.02, -0.06, 10], low: [0.45, -0.7, -0.06, 8], high: [0.3, 1.1, -0.05, 5],
};
/** frame a character by its head point. dir: ground direction from the subject toward the camera; third: put the head
 *  on the left (-1) / right (+1) third (edge: which frame side cuts the face); push 0..1 = slow push in; roll = dutch */
export const frame = (head: V3, kind: FrameKind, o: { dir?: [number, number]; third?: number; push?: number; roll?: number; hw?: number } = {}): ShotState => {
  const [wk, cy, ly, cInf] = FRAMES[kind], hw = o.hw ?? HEAD_W, l = Math.hypot(...(o.dir ?? [0, 1])) || 1;
  const dx = (o.dir?.[0] ?? 0) / l, dz = (o.dir?.[1] ?? 1) / l, rx = dz, rz = -dx;   // screen-right on the ground
  const d = (hw / (wk * FW)) * (1 - 0.12 * (o.push ?? 0)), th = o.third ?? (kind === "edge" ? 1 : 0);
  const sh = -th * (kind === "edge" ? 0.36 : 0.17) * FW * d;   // move the look point so the head lands on the third / the edge
  return {
    cam: [head[0] + dx * d, head[1] + cy, head[2] + dz * d],
    look: [head[0] + rx * sh, head[1] + ly * FH * d, head[2] + rz * sh], cInf, roll: o.roll ?? 0,
  };
};
/** over the shoulder: past the back of `a` (draw a with back: true) onto `b`'s face; side = which shoulder */
export const ots = (a: V3, b: V3, side = 1, cInf = 9): ShotState => {
  const n = norm([a[0] - b[0], 0, a[2] - b[2]]), r: V3 = [n[2], 0, -n[0]];
  // far enough back that a's head only fills a lower corner, b's face sits on the opposite third
  return { cam: add(add(add(a, n, 1.7), r, side * 0.5), [0, 0.12, 0]), look: add(add(b, r, side * 0.18), [0, -0.12, 0]), cInf };
};
/** two-shot: both heads in one tight frame, camera square to the line between them (toward +z by default) */
export const two = (a: V3, b: V3, cInf = 7, front: 1 | -1 = 1): ShotState => {
  const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], ab = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  const nx = (-(b[2] - a[2]) / ab) * front, nz = ((b[0] - a[0]) / ab) * front, d = (ab + 1.5 * HEAD_W) / (0.85 * FW);
  const s = nz < 0 ? -1 : 1;   // keep the camera on the requested side
  return { cam: [m[0] + nx * s * d, m[1] + 0.02, m[2] + nz * s * d], look: [m[0], m[1] - 0.12 * FH * d, m[2]], cInf };
};

/** low angle looking up at a subject (power / threat): camera at height y, `dist` in front */
export const lowAngle = (target: V3, dist = 3, y = 0.6, cInf = 5, roll = 0): ShotState =>
  ({ cam: [target[0], y, target[2] + dist], look: target, cInf, roll });
