# Blender-Szenenvorlage für ein 9:16-Video. Wird mit scripts/video/blender-exec.py im laufenden Blender ausgeführt:
#   python3 scripts/video/blender-exec.py projects/<projekt>/szene.py
# Oben die Werte anpassen. Für ein Animatic OUT_DIR auf .../renders-animatic setzen, nie auf renders (vorhandene Frames werden übersprungen). Jeder Lauf baut die Szene neu auf und rendert nur Frames, die noch nicht existieren
# (use_overwrite=False), ein abgebrochener Render lässt sich also mit demselben Aufruf fortsetzen.
import bpy, math, os

# ---------- Einstellungen ----------
OUT_DIR   = "/home/user/TikTok-Videos/projects/{{DATUM}}-{{THEMA}}/renders"   # ein gemeinsamer Ordner für alle Shots
FPS       = 30
FRAME_START = 1           # globale Frame-Nummer des ersten Frames dieses Shots (Shot 2 bei 2 s: 61)
FRAME_END = 60            # globale Nummer des letzten Frames (Shot 1 mit 2 s: 60). Sekunden mal FPS summiert über alle Shots
ENGINE    = "WORKBENCH"   # WORKBENCH (schnell) oder EEVEE (schöner, langsam)
EEVEE_SAMPLES = 16        # nur für EEVEE: 16 etwa 20 s pro Frame bei 1080x1920 (Cloud, 4 Kerne)
RES_PERCENT = 100         # 100 = 1080x1920, 50 = Animatic in 540x960
# -----------------------------------

sc = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
for m in list(bpy.data.materials):
    bpy.data.materials.remove(m)

def mat(name, rgba):
    m = bpy.data.materials.new(name); m.diffuse_color = rgba; m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = rgba
    return m

# Bühne
bpy.ops.mesh.primitive_plane_add(size=30); floor = bpy.context.object; floor.data.materials.append(mat("Boden", (0.78, 0.78, 0.8, 1)))
bpy.ops.mesh.primitive_cube_add(size=1.4, location=(0, 0, 0.7)); hero = bpy.context.object; hero.data.materials.append(mat("Held", (0.95, 0.35, 0.2, 1)))
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, location=(1.6, 0.5, 0.5)); ball = bpy.context.object; ball.data.materials.append(mat("Ball", (0.2, 0.55, 0.95, 1)))

# Licht
bpy.ops.object.light_add(type="SUN", location=(4, -4, 8)); sun = bpy.context.object
sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), 0, math.radians(35))

# Kamera (Hochformat, Brennweite 35 mm)
bpy.ops.object.camera_add(location=(0, -8.5, 3.0), rotation=(math.radians(76), 0, 0)); cam = bpy.context.object
cam.data.lens = 35; sc.camera = cam

# Animation: Held dreht sich, Ball springt (Beispiel, ersetzen)
sc.frame_start = FRAME_START; sc.frame_end = FRAME_END
hero.rotation_euler = (0, 0, 0); hero.keyframe_insert("rotation_euler", frame=FRAME_START)
hero.rotation_euler = (0, 0, math.radians(360)); hero.keyframe_insert("rotation_euler", frame=FRAME_END)
for f, z in ((FRAME_START, 0.5), ((FRAME_START + FRAME_END) // 2, 1.8), (FRAME_END, 0.5)):
    ball.location.z = z; ball.keyframe_insert("location", index=2, frame=f)

# Renderwerte
sc.render.fps = FPS
sc.render.resolution_x = 1080; sc.render.resolution_y = 1920; sc.render.resolution_percentage = RES_PERCENT
sc.render.image_settings.file_format = "PNG"
sc.render.use_overwrite = False       # vorhandene Frames überspringen (Fortsetzen nach Abbruch)
sc.render.use_placeholder = True      # Platzhalterdatei, damit parallele oder abgebrochene Läufe sich nicht überschneiden
if ENGINE == "WORKBENCH":
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading; sh.light = "FLAT"; sh.color_type = "MATERIAL"
else:
    sc.render.engine = "BLENDER_EEVEE"; sc.eevee.taa_render_samples = EEVEE_SAMPLES
os.makedirs(OUT_DIR, exist_ok=True)
sc.render.filepath = os.path.join(OUT_DIR, "f_")
bpy.ops.render.render(animation=True)
print(f"Render fertig: {len([f for f in os.listdir(OUT_DIR) if f.endswith('.png')])} Frames insgesamt in {OUT_DIR}")
