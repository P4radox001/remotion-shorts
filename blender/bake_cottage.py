# Bake test for our own town (Puddleford, umbrella story): one cottage of our own design, lit in Cycles with a soft
# warm sun and a blue sky, the light (direct + bounce + contact shading) baked into one texture, exported as a GLB
# for three.js. Also renders a straight Cycles preview so we can judge the light.
# Run: blender --background --factory-startup --python blender/bake_cottage.py -- <out_dir> [bake] [small]
# ("bake" skips the preview render, "small" bakes at 1024). On GitHub: .github/workflows/blender.yml
import sys, bpy, bmesh, math, os

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "."
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def mat(name, rgb, rough=0.7):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    return m

def srgb(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

M = {
    "plaster": mat("plaster", srgb("#ecd9b0"), 0.85), "roof": mat("roof", srgb("#9a4433"), 0.6), "trim": mat("trim", srgb("#f4efe4"), 0.5),
    "beam": mat("beam", srgb("#4a3020"), 0.7), "door": mat("door", srgb("#2f5b8a"), 0.45), "glass": mat("glass", srgb("#8fb8d8"), 0.1),
    "stone": mat("stone", srgb("#a79d90"), 0.9), "grass": mat("grass", srgb("#6cb04a"), 0.9), "cobble": mat("cobble", srgb("#9d958a"), 0.8),
    "flower": mat("flower", srgb("#e14b5a"), 0.6), "leaf": mat("leaf", srgb("#5aa53c"), 0.85), "box": mat("box", srgb("#7a4a2e"), 0.7),
}

parts = []
def cube(name, size, loc, m, bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = o.modifiers.new("bev", "BEVEL"); mod.width = bevel; mod.segments = 2; bpy.ops.object.modifier_apply(modifier="bev")
    o.data.materials.append(m); parts.append(o); return o

# ---- the cottage: plaster walls, stone base, half-timbered upper floor, gable roof with overhang, chimney
W, D, H = 6.0, 5.0, 5.6
cube("walls", (W, D, H), (0, 0, H / 2), M["plaster"], 0.06)
cube("base", (W + 0.12, D + 0.12, 0.5), (0, 0, 0.25), M["stone"], 0.05)
for y in (2.9, H):   # floor band and top plate
    cube("band", (W + 0.06, 0.18, 0.2), (0, -D / 2 - 0.05, y), M["beam"], 0.02)
for x in (-W / 2 + 0.1, -1.0, 1.0, W / 2 - 0.1):   # timber posts on the upper floor
    cube("post", (0.2, 0.16, 2.7), (x, -D / 2 - 0.04, 4.25), M["beam"], 0.02)
for sx in (-1, 1):   # diagonal braces
    b = cube("brace", (0.16, 0.15, 2.0), (sx * 0.5, -D / 2 - 0.04, 4.25), M["beam"], 0.02); b.rotation_euler = (0, sx * 0.42, 0)
    bpy.ops.object.select_all(action="DESELECT"); b.select_set(True); bpy.context.view_layer.objects.active = b; bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    print("BRACE", sx, [round(v, 2) for v in (min(q.co.x for q in b.data.vertices), max(q.co.x for q in b.data.vertices), min(q.co.z for q in b.data.vertices), max(q.co.z for q in b.data.vertices))], round(b.location.x, 2), round(b.location.z, 2))
# roof: a gable prism with eave overhang
bm = bmesh.new(); ov = 0.5; rh = 2.4
v = [bm.verts.new(p) for p in [(-W / 2 - ov, -D / 2 - ov, H), (W / 2 + ov, -D / 2 - ov, H), (W / 2 + ov, D / 2 + ov, H), (-W / 2 - ov, D / 2 + ov, H), (-W / 2 - ov, 0, H + rh), (W / 2 + ov, 0, H + rh)]]
for f in [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]: bm.faces.new([v[i] for i in f])
me = bpy.data.meshes.new("roof"); bm.to_mesh(me); bm.free()
roof = bpy.data.objects.new("roof", me); scene.collection.objects.link(roof); me.materials.append(M["roof"])
sol = roof.modifiers.new("sol", "SOLIDIFY"); sol.thickness = 0.22; bpy.context.view_layer.objects.active = roof; roof.select_set(True); bpy.ops.object.modifier_apply(modifier="sol"); parts.append(roof)
cube("chimney", (0.6, 0.6, 2.2), (1.6, 0.8, H + 1.9), M["stone"], 0.04)
# windows with frames, sills, flower boxes; a door with a step
def window(x, z):
    cube("glass", (1.0, 0.05, 1.3), (x, -D / 2 - 0.01, z), M["glass"], 0)
    for dx, dz, sx, sz in [(0, 0.7, 1.24, 0.12), (0, -0.7, 1.24, 0.12), (-0.56, 0, 0.12, 1.4), (0.56, 0, 0.12, 1.4), (0, 0, 0.06, 1.3)]:
        cube("frame", (sx, 0.12, sz), (x + dx, -D / 2 - 0.06, z + dz), M["trim"], 0.02)
    cube("sill", (1.4, 0.3, 0.1), (x, -D / 2 - 0.14, z - 0.78), M["trim"], 0.02)
    cube("fbox", (1.1, 0.26, 0.22), (x, -D / 2 - 0.2, z - 0.64), M["box"], 0.02)
    for i in range(6):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.08, location=(x - 0.45 + i * 0.18, -D / 2 - 0.22, z - 0.46)); s = bpy.context.object; s.data.materials.append(M["flower"]); parts.append(s)
for x in (-1.8, 1.8): window(x, 4.3)
window(-1.8, 1.6)
cube("door", (1.1, 0.12, 2.2), (1.4, -D / 2 - 0.04, 1.55), M["door"], 0.03)
cube("doorframe", (1.36, 0.16, 0.14), (1.4, -D / 2 - 0.06, 2.72), M["trim"], 0.02)
cube("step", (1.6, 0.5, 0.2), (1.4, -D / 2 - 0.3, 0.1), M["stone"], 0.03)
# ground: grass and a cobbled path; a round bush by the wall
cube("grass", (16, 14, 0.1), (0, 2, -0.05), M["grass"], 0)   # the baked lot around the house
cube("field", (80, 80, 0.1), (0, 20, -0.06), M["grass"], 0); parts.pop()   # wide field: seen in the preview, not baked
cube("path", (1.6, 8, 0.06), (1.4, -6.7, 0.0), M["cobble"], 0)
for i, (x, y, r) in enumerate([(-2.9, -2.9, 0.55), (-2.3, -3.0, 0.45), (-3.3, -2.6, 0.4)]):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=3, location=(x, y, r * 0.8)); s = bpy.context.object; s.data.materials.append(M["leaf"]); parts.append(s)

# ---- light: warm sun with a soft angle, blue sky dome (bounce light comes free in Cycles)
sun_d = bpy.data.lights.new("sun", "SUN"); sun_d.energy = 4.0; sun_d.angle = math.radians(6); sun_d.color = srgb("#ffe7c4")
sun = bpy.data.objects.new("sun", sun_d); scene.collection.objects.link(sun); sun.rotation_euler = (math.radians(48), 0, math.radians(-35))
world = bpy.data.worlds.new("sky"); scene.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs["Color"].default_value = (*srgb("#8ec2f2"), 1); bg.inputs["Strength"].default_value = 0.9

scene.render.engine = "CYCLES"; scene.cycles.device = "CPU"; scene.cycles.samples = 96; scene.cycles.use_denoising = False
scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
# ---- preview render (vertical 1080x1920 at 50 %)
cam_d = bpy.data.cameras.new("cam"); cam_d.lens = 32; cam = bpy.data.objects.new("cam", cam_d); scene.collection.objects.link(cam); scene.camera = cam
cam.location = (5.5, -13.0, 3.2); cam.rotation_euler = (math.radians(82), 0, math.radians(22))
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 1080, 1920, 50
scene.render.filepath = os.path.join(out, "cottage_cycles.png")
if "bake" not in sys.argv[sys.argv.index("--") + 1:]: bpy.ops.render.render(write_still=True)   # "bake" in the args: skip the preview (saves memory)
print("RENDER_DONE")

# ---- bake: join the cottage into one mesh, one lightmap UV, bake COMBINED (light + colour) into a 2048 texture
bpy.ops.object.select_all(action="DESELECT")
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); obj = bpy.context.object; obj.name = "cottage"
bm3 = bmesh.new(); bm3.from_mesh(obj.data)
gone = [f for f in bm3.faces if f.normal.z < -0.9 and (obj.matrix_world @ f.calc_center_median()).z < 0.3]
bmesh.ops.delete(bm3, geom=gone, context="FACES"); bm3.to_mesh(obj.data); bm3.free(); print("DROPPED", len(gone))
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004); bpy.ops.object.mode_set(mode="OBJECT")
SZ = 1024 if "small" in sys.argv else 2048
img = bpy.data.images.new("cottage_bake", SZ, SZ)
for m in obj.data.materials:
    n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n
scene.cycles.samples = 64; scene.render.bake.margin = 6
bpy.ops.object.bake(type="COMBINED")
img.filepath_raw = os.path.join(out, "cottage_bake.png"); img.file_format = "PNG"; img.save()
print("BAKE_DONE")
# ---- export: one emission-like material showing the baked texture, as GLB
bm2 = bpy.data.materials.new("baked"); bm2.use_nodes = True; nt = bm2.node_tree
bsdf = nt.nodes["Principled BSDF"]; tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = img; nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"]); bsdf.inputs["Roughness"].default_value = 1.0
obj.data.materials.clear(); obj.data.materials.append(bm2)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, "cottage.glb"), use_selection=True, export_format="GLB", export_image_format="JPEG")
print("EXPORT_DONE")
