// Character card in a 3D room (engine piece): a lit canvas plane redrawn every frame (any toon drawing), always turned
// to the camera, sole on the floor, warm rim light on the side away from the key light, and a soft blob shadow.
import * as THREE from "three";
import { Pen } from "./toon";
import { NOINK } from "./ink";
import { SU } from "./cast";
import { rimLight } from "./look3d";

const K = 1.2;   // canvas pixels per design unit (600 x 1000 design canvas)
// faces measured luma 0.72 on screen at 0.2 (reference 0.93): more self-light so the painted values survive the room light
const EMI = 0.7;   // 0.45 gave 0.79
// the grade pushes the plum ink to a vivid purple on screen (#210526 vs the reference #2f1d28): pre-mute dark pixels
const INK_SAT = 0.4, INK_LUMA = 70;
const muteInk = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    if (y > INK_LUMA) continue;
    d[i] = y + (d[i] - y) * INK_SAT; d[i + 1] = y + (d[i + 1] - y) * INK_SAT; d[i + 2] = y + (d[i + 2] - y) * INK_SAT;
  }
  g.putImageData(im, 0, 0);
};
let blobTex: THREE.CanvasTexture | undefined;
export class Card3D {
  group = new THREE.Group(); mesh: THREE.Mesh; shadow: THREE.Mesh; cv = document.createElement("canvas"); tex: THREE.CanvasTexture;
  constructor() {
    this.cv.width = 600 * K; this.cv.height = 1000 * K;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(600 * SU, 1000 * SU); geo.translate(0, (975 - 500) * SU, 0);   // design sole (y 975) at y = 0
    this.mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: this.tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, emissiveMap: this.tex, emissive: new THREE.Color(EMI, EMI, EMI) }));
    this.mesh.layers.set(NOINK);
    if (!blobTex) {
      const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(0,0,0,1)"); r.addColorStop(0.6, "rgba(0,0,0,0.6)"); r.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = r; g.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c);
    }
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.3), new THREE.MeshBasicMaterial({ color: "#1a1430", alphaMap: blobTex, transparent: true, opacity: 0.45, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.layers.set(NOINK);
    this.group.add(this.mesh, this.shadow);
  }
  /** redraw: fn draws in design units (600 x 1000, sole at y 975). rim = -1 / 1: side of the rim light (0 = none) */
  draw(fn: (p: Pen) => void, rim = 1) {
    const g = this.cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); g.setTransform(K, 0, 0, K, 0, 0);
    fn(new Pen(g));
    if (rim) rimLight(this.cv, -rim, K);
    g.setTransform(1, 0, 0, 1, 0, 0); muteInk(g, this.cv.width, this.cv.height);
    this.tex.needsUpdate = true;
  }
  /** stand at (x, y, z) facing the camera; flip mirrors the drawing (side views walking left) */
  place(x: number, z: number, cam: THREE.Vector3, y = 0, flip = false, visible = true) {
    this.group.visible = visible; if (!visible) return;
    this.group.position.set(x, y, z);
    this.mesh.rotation.y = Math.atan2(cam.x - x, cam.z - z); this.mesh.scale.x = flip ? -1 : 1;
    this.shadow.position.set(0, 0.012 - y, 0); (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.45 * Math.max(0.2, 1 - y * 3);
  }
}
