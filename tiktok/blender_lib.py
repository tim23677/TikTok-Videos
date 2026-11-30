"""Blender-Bibliothek für automatische Szenen. Läuft im Blender-Prozess (per MCP-Addon, siehe render.py), nicht im Projekt-Python.

Enthält: Szene zurücksetzen, Materialien, Welt, Lichtvorgaben, Kamerafahrten, 3D-Text, Partikel (Instanzen), Render-Einstellungen
und acht Vorlagen: cinematic, product, abstract, horror, science, futuristic, historical, storytelling.
Engines: 'workbench' (CPU-freundlich, 1,2 s pro Frame bei 1080x1920, flache Optik mit optionaler Kontur) und 'eevee' (schöner, bis 20 s pro Frame).
Neue Vorlagen: Funktion build_<name>(P, frames) schreiben und in TEMPLATES eintragen."""
import math, os, random
import bpy

def rgb(h: str, a: float = 1.0):
    h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)

def reset():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights):
        for b in list(coll):
            if b.users == 0: coll.remove(b)
    sc = bpy.context.scene; sc.frame_current = 1
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "BEZIER"

def mat(name: str, color: str, rough: float = 0.5, metal: float = 0.0, emit: float = 0.0):
    m = bpy.data.materials.new(name); c = rgb(color); m.diffuse_color = c; m.roughness = rough; m.metallic = metal; m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = c; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = c; b.inputs["Emission Strength"].default_value = emit
    return m

def world(color: str):
    sc = bpy.context.scene; w = bpy.data.worlds.new("W"); w.use_nodes = True; w.color = rgb(color)[:3]
    bg = w.node_tree.nodes.get("Background")
    if bg: bg.inputs["Color"].default_value = rgb(color); bg.inputs["Strength"].default_value = 1.0
    sc.world = w

def obj(kind: str, loc=(0, 0, 0), size=1.0, material=None, rot=(0, 0, 0), scale=(1, 1, 1), **kw):
    ops = bpy.ops.mesh
    {"cube": lambda: ops.primitive_cube_add(size=size, location=loc, rotation=rot),
     "sphere": lambda: ops.primitive_uv_sphere_add(radius=size, location=loc, rotation=rot, segments=32, ring_count=16),
     "ico": lambda: ops.primitive_ico_sphere_add(radius=size, location=loc, rotation=rot, subdivisions=kw.get("sub", 2)),
     "cyl": lambda: ops.primitive_cylinder_add(radius=size, depth=kw.get("depth", 2), location=loc, rotation=rot, vertices=kw.get("verts", 32)),
     "cone": lambda: ops.primitive_cone_add(radius1=size, depth=kw.get("depth", 2), location=loc, rotation=rot, vertices=kw.get("verts", 32)),
     "torus": lambda: ops.primitive_torus_add(major_radius=size, minor_radius=kw.get("minor", size * 0.3), location=loc, rotation=rot),
     "plane": lambda: ops.primitive_plane_add(size=size, location=loc, rotation=rot)}[kind]()
    o = bpy.context.object; o.scale = scale
    if material: o.data.materials.append(material)
    if kw.get("smooth", True) and kind in ("sphere", "ico", "torus", "cyl"): bpy.ops.object.shade_smooth()
    return o

def text3d(text: str, loc=(0, 0, 2), size=0.8, material=None, extrude=0.08, rot=(math.radians(90), 0, 0)):
    bpy.ops.object.text_add(location=loc, rotation=rot); t = bpy.context.object; t.data.body = text.upper(); t.data.size = size; t.data.extrude = extrude
    t.data.align_x = "CENTER"; t.data.align_y = "CENTER"
    if material: t.data.materials.append(material)
    return t


def title(cam, P, dist=1.5, up_frac=0.2):
    """Titel als 3D-Text an der Kamera befestigt: immer lesbar, im oberen Drittel, Breite passt in die Sicherheitszone."""
    text = (P.get("title") or "").strip()
    if not text: return None
    half = math.atan(18.0 / cam.data.lens)       # vertikaler Halbwinkel: Sensor 36 mm liegt im Hochformat entlang der Höhe
    vis_h = 2 * dist * math.tan(half); vis_w = vis_h * 9 / 16
    size = min(0.8 * vis_w * 0.8 / (0.66 * max(len(text), 6)), 0.5)
    t = text3d(text, (0, 0, 0), size, mat("Titel", "#ffffff", emit=1.0), extrude=0.03, rot=(0, 0, 0))
    t.parent = cam; t.location = (0, vis_h * (0.5 - up_frac), -dist); return t

def lights(preset: str, c1: str, c2: str):
    """Lichtvorgaben für EEVEE. Workbench ignoriert Szenenlichter, dort bestimmt look() die Beleuchtung."""
    def sun(loc, energy, color, rot):
        bpy.ops.object.light_add(type="SUN", location=loc, rotation=rot); l = bpy.context.object; l.data.energy = energy; l.data.color = rgb(color)[:3]; return l
    def point(loc, energy, color):
        bpy.ops.object.light_add(type="POINT", location=loc); l = bpy.context.object; l.data.energy = energy; l.data.color = rgb(color)[:3]; return l
    r = math.radians
    if preset == "studio": sun((4, -4, 8), 4, "#ffffff", (r(50), 0, r(35))); sun((-5, 3, 4), 1.5, c2, (r(70), 0, r(-120)))
    elif preset == "dramatic": sun((5, -3, 6), 5, c1, (r(60), 0, r(40))); point((-4, 2, 2), 800, c2)
    elif preset == "moody": point((0, -3, 3), 500, c1); point((3, 4, 1), 300, c2)
    elif preset == "neon": point((-3, -2, 2), 900, c1); point((3, 2, 2), 900, c2)
    else: sun((3, -3, 8), 3, "#ffffff", (r(45), 0, r(30)))

def camera(loc, target=(0, 0, 1), lens=35):
    bpy.ops.object.camera_add(location=loc); cam = bpy.context.object; cam.data.lens = lens
    bpy.ops.object.empty_add(location=target); tgt = bpy.context.object; tgt.name = "CamTarget"
    c = cam.constraints.new("TRACK_TO"); c.target = tgt; c.track_axis = "TRACK_NEGATIVE_Z"; c.up_axis = "UP_Y"
    bpy.context.scene.camera = cam; return cam, tgt

def key(o, path, frame, idx=-1):
    o.keyframe_insert(path, index=idx, frame=frame)

def cam_move(cam, tgt, kind: str, frames: int, radius=9.0, height=2.5, center=(0, 0, 1), turns=0.25, seed=1):
    f1, f2 = 1, frames; cx, cy, cz = center; rng = random.Random(seed)
    def at(f, loc): cam.location = loc; key(cam, "location", f)
    if kind == "orbit":
        for k in range(0, 7):
            f = f1 + (f2 - f1) * k // 6; a = turns * 2 * math.pi * k / 6 - math.pi / 2; at(f, (cx + math.cos(a) * radius, cy + math.sin(a) * radius, cz + height))
    elif kind == "dolly_in": at(f1, (cx, cy - radius * 1.3, cz + height)); at(f2, (cx, cy - radius * 0.55, cz + height * 0.8))
    elif kind == "dolly_out": at(f1, (cx, cy - radius * 0.55, cz + height * 0.8)); at(f2, (cx, cy - radius * 1.3, cz + height))
    elif kind == "crane": at(f1, (cx + radius * .6, cy - radius, cz + .5)); at(f2, (cx - radius * .3, cy - radius * .9, cz + height * 3))
    elif kind == "fly_forward": at(f1, (cx, cy - radius, cz + height)); at(f2, (cx, cy + radius * 2.2, cz + height))
    elif kind == "side": at(f1, (cx - radius, cy - radius * .7, cz + height)); at(f2, (cx + radius, cy - radius * .7, cz + height))
    if kind == "handheld" or kind.endswith("+shake"):
        pass
    return cam

def shake(cam, frames: int, amount=0.04, step=3, seed=3):
    """Leichtes Wackeln der Kamera durch zusätzliche Schlüsselbilder (deterministisch)."""
    rng = random.Random(seed); sc = bpy.context.scene
    base = {}
    for f in range(1, frames + 1, step):
        sc.frame_set(f); loc = cam.matrix_world.translation.copy(); base[f] = loc
    for f, loc in base.items():
        cam.location = (loc.x + rng.uniform(-amount, amount), loc.y + rng.uniform(-amount, amount), loc.z + rng.uniform(-amount, amount)); key(cam, "location", f)

def spin(o, frames: int, turns=1.0, axis=2):
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    o.rotation_euler = (0, 0, 0); key(o, "rotation_euler", 1)
    e = [0, 0, 0]; e[axis] = turns * 2 * math.pi; o.rotation_euler = e; key(o, "rotation_euler", frames)
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "BEZIER"

def bob(o, frames: int, amp=0.2, cycles=2):
    base = o.location.z
    for k in range(cycles * 2 + 1):
        o.location.z = base + (amp if k % 2 else 0); key(o, "location", 1 + (frames - 1) * k // (cycles * 2), 2)

def dust(n: int, c: str, area=(8, 8, 5), frames=60, seed=1, size=0.04):
    rng = random.Random(seed); m = mat("Staub", c, emit=2.0); bpy.ops.mesh.primitive_ico_sphere_add(radius=size, subdivisions=1); base = bpy.context.object; base.data.materials.append(m)
    base.location = (0, 0, -50)
    for i in range(n):
        d = base.copy(); d.data = base.data; bpy.context.collection.objects.link(d)
        d.location = (rng.uniform(-area[0], area[0]), rng.uniform(-area[1], area[1]), rng.uniform(0.2, area[2])); key(d, "location", 1)
        d.location.z += rng.uniform(0.3, 1.2); d.location.x += rng.uniform(-.4, .4); key(d, "location", frames)
    return base

def look(kind: str, outline: str = "#000000"):
    """Workbench-Optik: 'flat' (flache Farben), 'toon' (flach mit Kontur), 'clay' (Studiolicht, Schatten, Kavität)."""
    sh = bpy.context.scene.display.shading; sh.color_type = "MATERIAL"
    if kind == "clay": sh.light = "STUDIO"; sh.show_shadows = True; sh.show_cavity = True; sh.show_object_outline = False; sh.show_specular_highlight = True
    elif kind == "toon": sh.light = "FLAT"; sh.show_object_outline = True; sh.object_outline_color = rgb(outline)[:3]; sh.show_shadows = False; sh.show_cavity = False
    else: sh.light = "FLAT"; sh.show_object_outline = False; sh.show_shadows = False; sh.show_cavity = False

# ---------------------------------------------------------------- Vorlagen
def build_cinematic(P, frames):
    c1, c2, bg = P["color1"], P["color2"], P["bg"]; world(bg); lights("dramatic", c1, c2)
    obj("plane", size=40, material=mat("Boden", "#15151c", 0.3, 0.4))
    hero = obj("torus", loc=(0, 0, 1.6), size=1.5, material=mat("Held", c1, 0.25, 0.7), rot=(math.radians(70), 0, 0), minor=0.45)
    obj("ico", loc=(0, 0, 1.6), size=0.7, material=mat("Kern", c2, 0.3, 0.1, emit=3.0)); spin(hero, frames, 0.5, axis=1)
    dust(120, c1, (7, 7, 5), frames, P.get("seed", 1)); cam, tgt = camera((0, -9, 3.2), (0, 0, 1.6), 40); title(cam, P); cam_move(cam, tgt, "dolly_in", frames, 9, 2.4, (0, 0, 1.2)); shake(cam, frames, 0.02)
    return "clay"

def build_product(P, frames):
    c1, c2, bg = P["color1"], P["color2"], P["bg"]; world(bg); lights("studio", c1, c2)
    obj("cyl", loc=(0, 0, -0.1), size=3.2, depth=0.2, material=mat("Podest", "#20202c", 0.2, 0.6))
    body = obj("cyl", loc=(0, 0, 1.4), size=0.9, depth=2.4, material=mat("Produkt", c1, 0.2, 0.6)); obj("torus", loc=(0, 0, 2.4), size=0.92, material=mat("Ring", c2, 0.25, 0.8), minor=0.1)
    obj("sphere", loc=(0, 0, 2.6), size=0.9, material=mat("Kappe", c1, 0.2, 0.6)); grp = [o for o in bpy.data.objects if o.type == "MESH" and o.location.z > 0.5 and abs(o.location.x) < .01]
    bpy.ops.object.empty_add(location=(0, 0, 0)); piv = bpy.context.object
    for o in grp: o.parent = piv
    spin(piv, frames, 1.0)
    cam, tgt = camera((0, -9, 3.6), (0, 0, 1.6), 50); title(cam, P); cam_move(cam, tgt, "orbit", frames, 9, 2.8, (0, 0, 1.5), turns=0.18); return "clay"

def build_abstract(P, frames):
    c1, c2, bg = P["color1"], P["color2"], P["bg"]; world(bg); lights("neon", c1, c2); rng = random.Random(P.get("seed", 1))
    m1, m2 = mat("A1", c1, 0.3, 0.2, emit=0.6), mat("A2", c2, 0.3, 0.2, emit=0.6)
    for i in range(42):
        a = i * 0.55; r = 1.2 + i * 0.16; z = i * 0.09 - 1.5
        o = obj("cube" if i % 2 else "ico", loc=(math.cos(a) * r, math.sin(a) * r, z), size=0.35 + rng.random() * 0.4, material=m1 if i % 3 else m2); spin(o, frames, 1 + (i % 3) * .5, axis=i % 3)
    cam, tgt = camera((0, -12, 4), (0, 0, 1.5), 35); title(cam, P); cam_move(cam, tgt, "orbit", frames, 12, 3.5, (0, 0, 1.5), turns=0.3); return "toon"

def build_horror(P, frames):
    c1, c2 = P.get("color1", "#9fe6ff"), "#7a0f1a"; world("#04050a"); lights("moody", c1, c2)
    wall = mat("Wand", "#2a2a33", 0.9); obj("plane", loc=(0, 14, 0), size=1, material=mat("Boden", "#15151b", 0.6), scale=(5, 40, 1))
    for i in range(14):
        for s in (-1, 1): obj("cube", loc=(s * 2.8, i * 3.0, 2.4), size=1, material=wall, scale=(.6, 2.4, 5))
        obj("cube", loc=(0, i * 3.0, 5.2), size=1, material=wall, scale=(6, 1, .5))
        if i % 4 == 2: obj("cube", loc=(1.9 * (1 if i % 8 == 2 else -1), i * 3.0 + 1.0, 1.9), size=1, material=mat("Rot", c2, emit=2.0), scale=(.2, .1, 3.2))
    cam, tgt = camera((0, -1, 1.7), (0, 8, 1.7), 30); title(cam, P); cam_move(cam, tgt, "fly_forward", frames, 1.5, 1.7, (0, 3, 0)); cam.location = (0, -1, 1.7); shake(cam, frames, 0.035, 2, P.get("seed", 1)); return "clay"

def build_science(P, frames):
    c1, c2, bg = P["color1"], P["color2"], P["bg"]; world(bg); lights("studio", c1, c2)
    core = obj("sphere", loc=(0, 0, 2), size=1.3, material=mat("Kern", c1, 0.3, 0.1, emit=0.8)); spin(core, frames, 0.5)
    for k, (rad, col) in enumerate(((3.0, c2), (4.4, c1), (5.8, c2))):
        bpy.ops.object.empty_add(location=(0, 0, 2)); piv = bpy.context.object; piv.rotation_euler = (math.radians(20 * k), math.radians(15 * k), 0)
        obj("torus", loc=(0, 0, 2), size=rad, material=mat(f"Bahn{k}", "#555566", 0.8), minor=0.02, rot=piv.rotation_euler)
        e = obj("sphere", loc=(rad, 0, 2), size=0.32, material=mat(f"E{k}", col, 0.3, emit=1.0)); e.parent = piv; spin(piv, frames, 1.0 + k * .5, axis=2)
    cam, tgt = camera((0, -13, 3.5), (0, 0, 2.2), 38); title(cam, P); cam_move(cam, tgt, "orbit", frames, 13, 1.8, (0, 0, 2), turns=0.12); return "toon"

def build_futuristic(P, frames):
    c1, c2, bg = P["color1"], P["color2"], P["bg"]; world(bg); lights("neon", c1, c2); rng = random.Random(P.get("seed", 1))
    obj("plane", loc=(0, 40, 0), size=1, material=mat("Grid", "#0b0b1a", 0.2, 0.5), scale=(40, 120, 1))
    for i in range(60):
        s = -1 if i % 2 else 1; h = 3 + rng.random() * 14; y = (i // 2) * 4.5
        obj("cube", loc=(s * (5 + rng.random() * 3), y, h / 2), size=1, material=mat(f"T{i}", c1 if i % 5 else c2, 0.3, 0.4, emit=0.4 if i % 5 else 1.4), scale=(2 + rng.random(), 2 + rng.random(), h))
    cam, tgt = camera((0, -6, 2.6), (0, 20, 3.5), 28); title(cam, P); cam_move(cam, tgt, "fly_forward", frames, 6, 2.6, (0, 4, 0)); cam.location = (0, -6, 2.6); return "toon"

def build_historical(P, frames):
    world("#e8d9b8"); lights("sunset", "#ffb36b", "#ffffff"); sand, stone = mat("Sand", "#d6b87a", 0.9), mat("Stein", "#cfc6b0", 0.8)
    obj("plane", size=60, material=sand)
    for i in range(3): obj("cube", loc=(0, 0, 0.2 + i * 0.4), size=1, material=stone, scale=(10 - i * 1.2, 6 - i * 1.0, 0.4))
    for i in range(6):
        x = -4 + i * 1.6; obj("cyl", loc=(x, 0, 3.0), size=0.38, depth=4.4, material=stone, verts=20); obj("cube", loc=(x, 0, 5.3), size=1, material=stone, scale=(1.0, 1.0, 0.3))
    obj("cube", loc=(0, 0, 5.9), size=1, material=stone, scale=(10.4, 1.4, 0.7)); obj("cone", loc=(0, 0, 7.0), size=5.6, depth=1.6, material=stone, verts=3, rot=(math.radians(90), 0, 0), scale=(1, 0.18, 1))
    cam, tgt = camera((6, -14, 1.5), (0, 0, 3.2), 32); title(cam, P); cam_move(cam, tgt, "crane", frames, 14, 3, (0, 0, 3)); return "clay"

def build_storytelling(P, frames):
    c1, c2, bg = P["color1"], P["color2"], P["bg"]; world(bg); lights("studio", c1, c2)
    obj("plane", size=50, material=mat("Wiese", "#5aa86a", 0.9)); obj("cube", loc=(6, 5, 1.4), size=1, material=mat("Haus", "#e8c9a0"), scale=(3.2, 3, 2.8)); obj("cone", loc=(6, 5, 3.6), size=2.6, depth=1.6, material=mat("Dach", c2), verts=4, rot=(0, 0, math.radians(45)))
    for x, y in ((-5, 4), (-3, 7), (2, 8)): obj("cyl", loc=(x, y, 0.8), size=0.25, depth=1.6, material=mat("Stamm", "#6b4a2b")); obj("cone", loc=(x, y, 2.6), size=1.1, depth=2.2, material=mat("Laub", "#2f8f4e"))
    hero = obj("cyl", loc=(-4, 0, 1.0), size=0.45, depth=1.4, material=mat("Held", c1)); head = obj("sphere", loc=(-4, 0, 2.05), size=0.4, material=mat("Kopf", "#ffe0bd")); head.parent = hero
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    hero.location = (-4, 0, 1.0); key(hero, "location", 1); hero.location = (3.5, 0.6, 1.0); key(hero, "location", frames); bpy.context.preferences.edit.keyframe_new_interpolation_type = "BEZIER"
    for k in range(0, frames, 6): hero.scale = (1, 1, 1.0 + (0.06 if (k // 6) % 2 else 0)); key(hero, "scale", 1 + k)
    cam, tgt = camera((-1, -10, 3.5), (0, 0, 1.4), 35); title(cam, P); cam_move(cam, tgt, "side", frames, 7, 2.5, (0, 0, 1.2)); return "toon"

TEMPLATES = {"cinematic": build_cinematic, "product": build_product, "abstract": build_abstract, "horror": build_horror,
             "science": build_science, "futuristic": build_futuristic, "historical": build_historical, "storytelling": build_storytelling}

def render_shot(template: str, params: dict, out_dir: str, frames: int, fps: int, w: int, h: int, engine: str = "workbench", samples: int = 16) -> str:
    """Baut die Szene und rendert nur fehlende Frames (use_overwrite=False). engine: 'workbench', 'eevee'."""
    if template not in TEMPLATES: raise ValueError(f"Unbekannte Blender-Vorlage {template!r}. Möglich: {', '.join(TEMPLATES)}")
    P = {"color1": "#00e1ff", "color2": "#ff3d81", "bg": "#0a0a1a", "title": "", "seed": 1, **params}
    reset(); sc = bpy.context.scene; sc.render.fps = fps; sc.frame_start = 1; sc.frame_end = frames
    look_name = TEMPLATES[template](P, frames)
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.image_settings.file_format = "PNG"; sc.render.use_overwrite = False; sc.render.use_placeholder = True
    if engine == "eevee": sc.render.engine = "BLENDER_EEVEE"; sc.eevee.taa_render_samples = samples
    else: sc.render.engine = "BLENDER_WORKBENCH"; look(look_name)
    os.makedirs(out_dir, exist_ok=True); sc.render.filepath = os.path.join(out_dir, "f_")
    bpy.ops.render.render(animation=True)
    return f"{template}: {len([f for f in os.listdir(out_dir) if f.endswith('.png')])} Frames in {out_dir}"
