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

/** low angle looking up at a subject (power / threat): camera at height y, `dist` in front */
export const lowAngle = (target: V3, dist = 3, y = 0.6, cInf = 5, roll = 0): ShotState =>
  ({ cam: [target[0], y, target[2] + dist], look: target, cInf, roll });
