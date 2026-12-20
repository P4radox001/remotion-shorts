# Bake daylight for Puddleford (our own town, umbrella story) into one lightmap.
# In:  blender/in/town_day.glb  (the town core exported from three.js: meshes B0000.. with world transforms, plain colours)
# Out: town_day_baked.glb  (same meshes, now with a second UV set "lm" = TEXCOORD_1)
#      town_day_lm.png     (light only: sun + sky + bounce + contact shading, no surface colour; stored x0.5, sRGB)
#      town_day_preview.png (a Cycles render of the coloured town, to judge the light)
# three.js multiplies its own textures by the lightmap, so signs and patterns stay sharp.
# Run: blender --background --factory-startup --python blender/bake_town.py -- <out_dir> [size=4096] [samples=128] [nopreview]
import sys, os, math, time
import bpy, bmesh
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["."]
out = args[0]; os.makedirs(out, exist_ok=True)
opt = {k: v for k, _, v in (a.partition("=") for a in args[1:])}
SIZE, SAMPLES = int(opt.get("size", 4096)), int(opt.get("samples", 128))
here = os.path.dirname(os.path.abspath(__file__))
t0 = time.time()
def log(*a): print(f"[{time.time() - t0:6.0f}s]", *a, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.join(here, "in", "town_day.glb"))
town = [o for o in scene.objects if o.type == "MESH" and o.name.startswith("B")]
log("imported", len(town), "meshes")
for o in town:   # one mesh per object, so every object gets its own place in the lightmap
    if o.data.users > 1: o.data = o.data.copy()

# ---- the world round the town, only for light (not baked, not exported): grass, the far hills
def plane(name, size, loc, col):
    bpy.ops.mesh.primitive_plane_add(size=size, location=loc); p = bpy.context.object; p.name = name
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*col, 1)
    p.data.materials.append(m); return p
plane("_grass", 600, (0, 0, -0.01), (0.11, 0.38, 0.05))
for x, y, r, z in [(0, 150, 60, -40), (-70, 170, 70, -45), (80, 175, 75, -50)]:   # three.js (x, y, z) -> Blender (x, -z, y)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z + 0)); h = bpy.context.object; h.name = "_hill"
    m = bpy.data.materials.new("_hill"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.15, 0.42, 0.07, 1); h.data.materials.append(m)

# ---- light: the same sun as the three.js day set (from (-30, 40, 18) toward (0, 0, -15)), warm; blue sky dome
d3 = Vector((0, 0, -15)) - Vector((-30, 40, 18)); d = Vector((d3.x, -d3.z, d3.y)).normalized()
sd = bpy.data.lights.new("sun", "SUN"); sd.energy = 4.0; sd.angle = math.radians(5); sd.color = (1.0, 0.80, 0.55)
sun = bpy.data.objects.new("sun", sd); scene.collection.objects.link(sun); sun.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
world = bpy.data.worlds.new("sky"); scene.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs["Color"].default_value = (0.27, 0.48, 0.88, 1); bg.inputs["Strength"].default_value = 1.0

scene.render.engine = "CYCLES"; scene.cycles.device = "CPU"; scene.cycles.use_denoising = True
vt = [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items]
scene.view_settings.view_transform = "AgX" if "AgX" in vt else "Filmic"

# ---- preview: street level, like the first TownTest camera (three.js (0.5, 1.6, 12) looking down the street)
if "nopreview" not in args:
    cd = bpy.data.cameras.new("cam"); cd.lens_unit = "FOV"; cd.sensor_fit = "VERTICAL"; cd.angle = math.radians(50)
    cam = bpy.data.objects.new("cam", cd); scene.collection.objects.link(cam); scene.camera = cam
    cam.location = (0.5, -12, 1.6); look = Vector((0, 60, 2.6)) - cam.location; cam.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 1080, 1920, 50
    scene.cycles.samples = 64; scene.render.filepath = os.path.join(out, "town_day_preview.png"); bpy.ops.render.render(write_still=True)
    log("PREVIEW_DONE")

# ---- lightmap UVs: unwrap each mesh on its own (the all-at-once unwrap of 1000+ objects crashes), then pack every
#      mesh's square into one atlas, sized by its surface area so texel density is even (shelf packing)
cells = []
for i, o in enumerate(town):
    me = o.data; uv = me.uv_layers.new(name="lm"); me.uv_layers.active = uv
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.03, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    bm = bmesh.new(); bm.from_mesh(me); bm.transform(o.matrix_world); lay = bm.loops.layers.uv["lm"]
    area = sum(f.calc_area() for f in bm.faces); uva = 0.0
    for f in bm.faces:   # UV area of the face (shoelace)
        pts = [l[lay].uv for l in f.loops]; uva += abs(sum(pts[j].x * pts[j - 1].y - pts[j - 1].x * pts[j].y for j in range(len(pts)))) / 2
    us = [l[lay].uv.x for f in bm.faces for l in f.loops]; vs = [l[lay].uv.y for f in bm.faces for l in f.loops]; bm.free()
    u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs); k = math.sqrt(max(area, 1e-5) / max(uva, 1e-9))   # metres per UV unit
    cells.append([o, (u0, v0, max(u1 - u0, 1e-4), max(v1 - v0, 1e-4)), (u1 - u0) * k, (v1 - v0) * k])
    if i % 200 == 0: log("unwrapped", i)
PAD = 3 / SIZE   # 3 px gap round every cell
cells.sort(key=lambda c: -c[3]); L = math.sqrt(sum(c[2] * c[3] for c in cells)) * 1.15
while True:   # shelf packing of rectangles (metres / L = atlas units); grow L until everything fits
    x = y = row = 0.0; place = []; ok = True
    for o, bb, w, h in cells:
        cw, ch = w / L, h / L
        if cw + 2 * PAD > 1: ok = False; break
        if x + cw + PAD > 1: x, y, row = 0.0, y + row + PAD, 0.0
        place.append((o, bb, x, y, cw, ch)); x += cw + PAD; row = max(row, ch)
    if ok and y + row <= 1: break
    L *= 1.04
for o, (u0, v0, bw, bh), x, y, cw, ch in place:
    for d in o.data.uv_layers["lm"].data: d.uv = (x + (d.uv[0] - u0) / bw * cw, y + (d.uv[1] - v0) / bh * ch)
log("UVS_DONE", f"{len(place)} cells, {SIZE / L:.1f} px per metre")

bpy.ops.object.select_all(action="DESELECT")
for o in town: o.select_set(True)
bpy.context.view_layer.objects.active = town[0]

# ---- bake diffuse light only (direct + indirect, no colour) into one float image
img = bpy.data.images.new("town_day_lm", SIZE, SIZE, float_buffer=True)
for m in {s.material for o in town for s in o.material_slots if s.material}:
    m.use_nodes = True; n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n
b = scene.render.bake; b.use_pass_direct = True; b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 4; b.target = "IMAGE_TEXTURES"
scene.cycles.samples = SAMPLES
log("BAKE_START", SIZE, SAMPLES); bpy.ops.object.bake(type="DIFFUSE")
log("BAKE_DONE")

# store x0.5 (light can exceed 1) and sRGB-encode into an 8-bit PNG; three.js reads it back with lightMapIntensity 2*PI
px = np.empty(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4)
lin = np.clip(px[:, :3] * 0.5, 0, 1); enc = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055)
out_img = bpy.data.images.new("lm_png", SIZE, SIZE, alpha=False); out_img.colorspace_settings.name = "Non-Color"
o4 = np.ones((SIZE * SIZE, 4), np.float32); o4[:, :3] = enc; out_img.pixels.foreach_set(o4.ravel())
out_img.filepath_raw = os.path.join(out, "town_day_lm.png"); out_img.file_format = "PNG"; out_img.save()
log("LM_SAVED", float(lin.mean()), float(np.percentile(lin, 99)))

# ---- export the town meshes with both UV sets (no materials: three.js keeps its own)
bpy.ops.object.select_all(action="DESELECT")
for o in town: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, "town_day_baked.glb"), use_selection=True, export_format="GLB",
                          export_materials="NONE", export_texcoords=True, export_normals=True, export_yup=True)
log("EXPORT_DONE")
