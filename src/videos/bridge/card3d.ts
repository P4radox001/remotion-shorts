// Character card in a 3D room (engine piece): a lit canvas plane redrawn every frame (any toon drawing), always turned
// to the camera, sole on the floor, warm rim light on the side away from the key light, and a soft blob shadow.
import * as THREE from "three";
import { Pen } from "./toon";
import { NOINK } from "./ink";
import { SU } from "./cast";

const K = 1.2;   // canvas pixels per design unit (600 x 1000 design canvas)
// faces measured luma 0.72 on screen at 0.2 (reference 0.93): more self-light so the painted values survive the room light
const EMI = 1.0;   // 0.45 gave 0.79, 0.7 gave 0.81
// the room light turns the plum ink into a vivid purple on screen (#210526 vs the reference #2f1d28), and muting it
// first barely helped: so the ink is copied onto an UNLIT layer just in front of the card and keeps its own colour
// tolerance 20: takes the ink, black limbs (#1e1820) and near-black hair (#1e1a22, #2e2230) but not dark brown (#3a2a22),
// which the shift would turn olive, so brown stays on the lit card
const INK_RGB = [0x27, 0x1c, 0x22], INK_TOL = 20 * 20;   // = toon INK
// the post grade still saturates dark tones (#241726 came out rgb 46,10,53): pre-compensated so it lands near #2f1d28
// frame 250: [49,42,46] -> #100a28 (purple), [45,51,40] -> #0c1921 (teal); solved per channel for a brown-black lean
const INK_OUT = [53, 44, 37];   // [55,45,31] gave night #20171d but day #38341b (olive): middle
// every near-ink pixel goes to the unlit layer SHIFTED by the same pre-compensation (not flattened to one colour), so
// dark hair keeps its painted shading, highlight strands and its own hue instead of turning into a flat ink blob
const INK_OFF = [INK_OUT[0] - INK_RGB[0], INK_OUT[1] - INK_RGB[1], INK_OUT[2] - INK_RGB[2]];
const inkOnly = (src: HTMLCanvasElement, dst: HTMLCanvasElement) => {
  const w = src.width, h = src.height, im = src.getContext("2d")!.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - INK_RGB[0], dg = d[i + 1] - INK_RGB[1], db = d[i + 2] - INK_RGB[2];
    if (d[i + 3] < 128 || dr * dr + dg * dg + db * db > INK_TOL) d[i + 3] = 0;
    else { d[i] += INK_OFF[0]; d[i + 1] += INK_OFF[1]; d[i + 2] += INK_OFF[2]; }
  }
  dst.getContext("2d")!.putImageData(im, 0, 0);
};
let blobTex: THREE.CanvasTexture | undefined;
export class Card3D {
  group = new THREE.Group(); mesh: THREE.Mesh; shadow: THREE.Mesh; cv = document.createElement("canvas"); tex: THREE.CanvasTexture;
  inkCv = document.createElement("canvas"); inkTex: THREE.CanvasTexture;
  res: number;
  /** res: canvas pixels per design unit. 1.2 suits a small figure; ~2.4 keeps close-ups crisp (the ink copy costs res^2) */
  static res = K;   // default for new cards (a scene can raise it before building its set)
  constructor(res = Card3D.res) {
    this.res = res; this.cv.width = 600 * res; this.cv.height = 1000 * res;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(600 * SU, 1000 * SU); geo.translate(0, (975 - 500) * SU, 0);   // design sole (y 975) at y = 0
    this.mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: this.tex, transparent: true, alphaTest: 0.02, alphaToCoverage: true, side: THREE.DoubleSide, emissiveMap: this.tex, emissive: new THREE.Color(EMI, EMI, EMI) }));
    this.mesh.layers.set(NOINK);
    this.inkCv.width = this.cv.width; this.inkCv.height = this.cv.height;
    this.inkTex = new THREE.CanvasTexture(this.inkCv); this.inkTex.colorSpace = THREE.SRGBColorSpace; this.inkTex.anisotropy = 8;
    const ink = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.inkTex, transparent: true, alphaTest: 0.02, alphaToCoverage: true, side: THREE.DoubleSide }));   // MSAA coverage: smooth edges, no alphaTest stairs
    ink.position.z = 0.0015; ink.layers.set(NOINK); this.mesh.add(ink);       // child: turns and mirrors with the card
    if (!blobTex) {
      const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(0,0,0,1)"); r.addColorStop(0.6, "rgba(0,0,0,0.6)"); r.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = r; g.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c);
    }
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.3), new THREE.MeshBasicMaterial({ color: "#1a1430", alphaMap: blobTex, transparent: true, opacity: 0.45, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.layers.set(NOINK);
    this.group.add(this.mesh, this.shadow);
  }
  /** real lighting: the room light shades the card more (less self-light) and it casts a silhouette shadow
   *  (depth material cut by the card's alpha) onto the floor, desks and walls; the blob stays as a soft contact shadow */
  lit(emi = 0.45, blob = 0.3) {
    const m = this.mesh.material as THREE.MeshLambertMaterial; m.emissive.setScalar(emi);
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide });
    this.blobK = blob;
    return this;
  }
  blobK = 0.45;
  /** redraw: fn draws in design units (600 x 1000, sole at y 975). _rim is kept for callers but unused: the warm offset
   *  rim read as a white line beside the outline, so it was removed */
  draw(fn: (p: Pen) => void, _rim = 1) {
    const g = this.cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); g.setTransform(this.res, 0, 0, this.res, 0, 0);
    fn(new Pen(g));
    inkOnly(this.cv, this.inkCv);
    this.tex.needsUpdate = true; this.inkTex.needsUpdate = true;
  }
  /** stand at (x, y, z) facing the camera; flip mirrors the drawing (side views walking left) */
  place(x: number, z: number, cam: THREE.Vector3, y = 0, flip = false, visible = true) {
    this.group.visible = visible; if (!visible) return;
    this.group.position.set(x, y, z);
    this.mesh.rotation.y = Math.atan2(cam.x - x, cam.z - z); this.mesh.scale.x = flip ? -1 : 1;
    this.shadow.position.set(0, 0.012 - y, 0); (this.shadow.material as THREE.MeshBasicMaterial).opacity = this.blobK * Math.max(0.2, 1 - y * 3);
  }
}
