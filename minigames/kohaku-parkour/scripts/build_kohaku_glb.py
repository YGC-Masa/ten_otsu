#!/usr/bin/env python3
"""Build articulated stylized anime toon 3D model of Kasugahara Kohaku in Blender -> assets/models/kohaku.glb."""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Euler
from PIL import Image, ImageDraw

OUT_GLB = "/workspace/assets/models/kohaku.glb"
FACE_TEX_PATH = "/tmp/kohaku_face.png"


def generate_face_texture(path: str):
    """Paint a crisp high-res anime face texture (amber eyes, eyelashes, blush, fang smile)."""
    W, H = 512, 512
    # Warm anime skin base
    skin = (255, 224, 200, 255)
    img = Image.new("RGBA", (W, H), skin)
    draw = ImageDraw.Draw(img)

    # On a UV sphere with front at -Y (or +Z in Three.js after export),
    # Equirectangular UV: u=0.5 is center front if we orient UVs properly.
    # We'll project front face cleanly around u=0.5, v=0.5 (x=256, y=256 in PIL).
    cx = W // 2
    eye_y = int(H * 0.50)
    eye_dx = 46

    # Soft cheek blush
    for side in (-1, 1):
        bx = cx + side * 66
        by = eye_y + 30
        for r in range(26, 0, -2):
            alpha = int(16 * (1 - r / 26))
            ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            od = ImageDraw.Draw(ov)
            od.ellipse([bx - r, by - int(r * 0.55), bx + r, by + int(r * 0.55)], fill=(255, 130, 120, alpha))
            img = Image.alpha_composite(img, ov)
    draw = ImageDraw.Draw(img)

    # Eyes (large bright amber anime eyes)
    for side in (-1, 1):
        ex = cx + side * eye_dx
        ey = eye_y
        # White sclera
        draw.ellipse([ex - 25, ey - 22, ex + 25, ey + 20], fill=(255, 255, 255, 255))
        # Outer dark amber iris
        draw.ellipse([ex - 19, ey - 19, ex + 19, ey + 18], fill=(135, 52, 8, 255))
        # Mid vibrant amber-orange iris
        draw.ellipse([ex - 16, ey - 14, ex + 16, ey + 16], fill=(238, 128, 18, 255))
        # Lower glowing gold crescent
        draw.ellipse([ex - 12, ey - 3, ex + 12, ey + 15], fill=(255, 205, 55, 255))
        # Dark pupil
        draw.ellipse([ex - 7, ey - 8, ex + 7, ey + 6], fill=(42, 16, 10, 255))
        # Crisp anime catchlights
        draw.ellipse([ex - 11 + side * 2, ey - 14, ex - 2 + side * 2, ey - 5], fill=(255, 255, 255, 255))
        draw.ellipse([ex + 4, ey + 4, ex + 9, ey + 9], fill=(255, 250, 220, 255))
        # Thick upper eyelash arc
        draw.arc([ex - 27, ey - 25, ex + 27, ey + 18], start=195, end=345, fill=(32, 16, 14, 255), width=7)
        # Winged outer lash
        if side == -1:
            draw.polygon([(ex - 26, ey - 8), (ex - 34, ey - 14), (ex - 24, ey - 16)], fill=(32, 16, 14, 255))
        else:
            draw.polygon([(ex + 26, ey - 8), (ex + 34, ey - 14), (ex + 24, ey - 16)], fill=(32, 16, 14, 255))
        # Eyebrows (vibrant orange-brown)
        by0 = ey - 38
        if side == -1:
            draw.line([(ex - 24, by0 + 4), (ex, by0 - 2), (ex + 20, by0 + 3)], fill=(195, 78, 18, 255), width=4)
        else:
            draw.line([(ex - 20, by0 + 3), (ex, by0 - 2), (ex + 24, by0 + 4)], fill=(195, 78, 18, 255), width=4)

    # Tiny cute nose dot
    draw.ellipse([cx - 2, eye_y + 24, cx + 2, eye_y + 28], fill=(210, 145, 120, 255))

    # Cheerful open-mouth smile with signature cute fang (八重歯)!
    my = eye_y + 42
    # Mouth interior (warm coral-pink)
    draw.chord([cx - 24, my - 10, cx + 24, my + 24], start=0, end=180, fill=(215, 92, 102, 255))
    # Tongue highlight
    draw.ellipse([cx - 14, my + 6, cx + 14, my + 22], fill=(248, 145, 148, 255))
    # Upper mouth outline
    draw.arc([cx - 25, my - 11, cx + 25, my + 25], start=0, end=180, fill=(85, 32, 28, 255), width=3)
    draw.line([(cx - 24, my + 6), (cx + 24, my + 6)], fill=(85, 32, 28, 255), width=3)
    # Signature little white fang on her right (viewer's right side of mouth)
    draw.polygon([(cx + 10, my + 6), (cx + 17, my + 6), (cx + 14, my + 14)], fill=(255, 255, 255, 255))

    img.save(path)
    print(f"Generated face texture: {path}")


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, roughness=0.55, metallic=0.0, emission=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = 0.25
    return mat


def make_face_mat(tex_path):
    mat = bpy.data.materials.new(name="Mat_Face")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.65
    bsdf.inputs["Metallic"].default_value = 0.0
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(tex_path)
    img.pack()
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def add_uv_box_projection(obj):
    """Ensure every mesh has clean TEXCOORD_0 UVs."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer[li].uv = (v.x * 0.5 + 0.5, v.y * 0.5 + 0.5)
            elif ax >= ay:
                uv_layer[li].uv = (v.y * 0.5 + 0.5, v.z * 0.5 + 0.5)
            else:
                uv_layer[li].uv = (v.x * 0.5 + 0.5, v.z * 0.5 + 0.5)


def create_empty(name, location=(0, 0, 0), parent=None):
    emp = bpy.data.objects.new(name, None)
    emp.location = location
    bpy.context.collection.objects.link(emp)
    if parent:
        emp.parent = parent
    return emp


def create_tapered_limb(name, length, r_top, r_bot, segments=14, rings=6, mat=None, offset=(0, 0, 0), parent=None, cap_top=True, cap_bot=True):
    """Create a smooth, organic tapered capsule-like limb oriented downward along -Z from origin (0,0,0) to (0,0,-length)."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    ring_verts = []
    for i in range(rings + 1):
        t = i / rings
        z = -t * length
        # Subtle organic bulge in the middle
        bulge = 1.0 + 0.08 * math.sin(t * math.pi)
        r = (r_top * (1 - t) + r_bot * t) * bulge
        verts = []
        for s in range(segments):
            ang = 2 * math.pi * s / segments
            x = math.cos(ang) * r
            y = math.sin(ang) * r * 0.94
            verts.append(bm.verts.new((x + offset[0], y + offset[1], z + offset[2])))
        ring_verts.append(verts)

    for i in range(rings):
        r0 = ring_verts[i]
        r1 = ring_verts[i + 1]
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    if cap_top:
        top_c = bm.verts.new((offset[0], offset[1], offset[2] + r_top * 0.35))
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((top_c, ring_verts[0][sn], ring_verts[0][s]))
    if cap_bot:
        bot_c = bm.verts.new((offset[0], offset[1], offset[2] - length - r_bot * 0.35))
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((bot_c, ring_verts[-1][s], ring_verts[-1][sn]))

    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    add_uv_box_projection(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def create_sculpted_sphere(name, radius_xyz, location=(0, 0, 0), rotation=(0, 0, 0), segments=20, rings=14, mat=None, parent=None, uv_front_face=False):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    rx, ry, rz = radius_xyz
    for v in bm.verts:
        # Slight anime chin taper on head if uv_front_face
        if uv_front_face and v.co.z < 0:
            taper = 1.0 + 0.14 * v.co.z  # narrows gently toward chin
            v.co.x *= rx * taper
            v.co.y *= ry * (0.96 + 0.04 * (1.0 + v.co.z))
            v.co.z *= rz * 1.04
        else:
            v.co.x *= rx
            v.co.y *= ry
            v.co.z *= rz
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True

    if uv_front_face:
        # Project front (-Y in Blender -> +Z in glTF/Three.js? Wait: Blender -Y is glTF +Z!)
        # Let's check: Blender export_yup=True maps Blender (X, Y, Z) -> glTF (X, Z, -Y).
        # So Blender -Y becomes glTF +Z (facing forward)!
        # Let's map front face (-Y) cleanly to the center of the face texture (u=0.5, v=0.5).
        uv_layer = mesh.uv_layers.new(name="UVMap").data
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                v = mesh.vertices[mesh.loops[li].vertex_index].co
                if v.y < 0.02:
                    # Front hemisphere: planar projection scaled cleanly
                    u = 0.5 + (v.x / (rx * 2.2))
                    vv = 0.5 + (v.z / (rz * 2.2))
                    uv_layer[li].uv = (max(0.02, min(0.98, u)), max(0.02, min(0.98, vv)))
                else:
                    # Back of head: map to clean skin corner (0.05, 0.05)
                    uv_layer[li].uv = (0.05, 0.05)
    else:
        add_uv_box_projection(obj)

    obj.location = location
    obj.rotation_euler = rotation
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def create_hair_strand(name, points, radii, mat, parent):
    """Create a curved tapered anime hair lock along 3D control points."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    segs = 8
    rings = []
    for idx, (pt, r) in enumerate(zip(points, radii)):
        p = Vector(pt)
        if idx < len(points) - 1:
            tangent = (Vector(points[idx + 1]) - p).normalized()
        else:
            tangent = (p - Vector(points[idx - 1])).normalized()
        up = Vector((0, 0, 1)) if abs(tangent.z) < 0.9 else Vector((1, 0, 0))
        side = tangent.cross(up).normalized()
        binorm = side.cross(tangent).normalized()
        ring = []
        for s in range(segs):
            ang = 2 * math.pi * s / segs
            # Slightly flattened ribbon-like anime hair cross-section
            off = side * (math.cos(ang) * r) + binorm * (math.sin(ang) * r * 0.62)
            ring.append(bm.verts.new(p + off))
        rings.append(ring)

    for i in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
    # Tip cap
    tip = bm.verts.new(Vector(points[-1]))
    for s in range(segs):
        sn = (s + 1) % segs
        bm.faces.new((tip, rings[-1][s], rings[-1][sn]))

    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    add_uv_box_projection(obj)
    obj.data.materials.append(mat)
    obj.parent = parent
    return obj


def create_sneaker(name, side, mat_white, mat_orange, mat_dark, parent):
    """Build a crisp stylized white high-cut sneaker with orange sole & accent stripe. Grounded at local z = -0.10."""
    # High-cut ankle collar + foot shell
    foot = create_sculpted_sphere(
        name + "_Upper", (0.064, 0.125, 0.056),
        location=(0, -0.044, -0.046),
        segments=14, rings=10, mat=mat_white, parent=parent
    )
    # High-cut cuff around ankle
    create_tapered_limb(
        name + "_Cuff", length=0.088, r_top=0.052, r_bot=0.056,
        segments=12, rings=3, mat=mat_white, offset=(0, 0.005, 0.040), parent=parent
    )
    # Orange high-cut ankle collar trim
    create_sculpted_sphere(
        name + "_AnkleTrim", (0.055, 0.055, 0.014),
        location=(0, 0.005, 0.038),
        segments=12, rings=6, mat=mat_orange, parent=parent
    )
    # Orange athletic sole (bottom at z = -0.10)
    create_sculpted_sphere(
        name + "_Sole", (0.068, 0.132, 0.020),
        location=(0, -0.044, -0.080),
        segments=14, rings=8, mat=mat_orange, parent=parent
    )
    # Side orange accent stripe
    create_sculpted_sphere(
        name + "_Stripe", (0.067, 0.062, 0.018),
        location=(0, -0.032, -0.042),
        segments=10, rings=6, mat=mat_orange, parent=parent
    )
    # Dark lace tongue accent
    create_sculpted_sphere(
        name + "_Tongue", (0.036, 0.046, 0.038),
        location=(0, -0.038, -0.010),
        segments=10, rings=6, mat=mat_dark, parent=parent
    )
    return foot


def build_kohaku():
    clear_scene()
    generate_face_texture(FACE_TEX_PATH)

    # Materials (clean stylized anime palette matching title keyvisual + vibrant orange sports jacket)
    mat_skin = make_mat("Mat_Skin", (0.96, 0.78, 0.65, 1.0), roughness=0.62)
    mat_face = make_face_mat(FACE_TEX_PATH)
    mat_hair = make_mat("Mat_Hair", (1.0, 0.45, 0.06, 1.0), roughness=0.35)
    mat_hair_band = make_mat("Mat_HairBand", (1.0, 0.72, 0.14, 1.0), roughness=0.30)
    mat_jacket_orange = make_mat("Mat_JacketOrange", (1.0, 0.46, 0.05, 1.0), roughness=0.42)
    mat_jacket_black = make_mat("Mat_JacketBlack", (0.10, 0.12, 0.17, 1.0), roughness=0.50)
    mat_white = make_mat("Mat_White", (0.96, 0.97, 0.99, 1.0), roughness=0.42)
    mat_shorts = make_mat("Mat_Shorts", (0.09, 0.11, 0.16, 1.0), roughness=0.52)
    mat_zipper = make_mat("Mat_Zipper", (0.95, 0.95, 0.98, 1.0), roughness=0.25, metallic=0.6)

    # Root at (0,0,0) - feet soles touch z=0.0
    root = create_empty("KohakuRoot", (0, 0, 0))

    # Hips pivot at z = 0.86
    hips = create_empty("Hips", (0, 0, 0.86), parent=root)

    # Pelvis / Athletic black running shorts base
    create_sculpted_sphere("Pelvis", (0.162, 0.128, 0.112), location=(0, 0, -0.01), mat=mat_shorts, parent=hips)
    # Vibrant orange sporty side trim on shorts
    create_sculpted_sphere("ShortsTrimL", (0.028, 0.098, 0.088), location=(-0.152, 0, -0.02), mat=mat_jacket_orange, parent=hips)
    create_sculpted_sphere("ShortsTrimR", (0.028, 0.098, 0.088), location=(0.152, 0, -0.02), mat=mat_jacket_orange, parent=hips)
    # Orange waistband piping on shorts
    create_sculpted_sphere("ShortsWaistTrim", (0.158, 0.124, 0.020), location=(0, 0, 0.055), mat=mat_jacket_orange, parent=hips)

    # Torso pivot (waist)
    torso = create_empty("Torso", (0, 0, 0.06), parent=hips)
    # Black ribbed hem band at very bottom of sports jacket
    create_tapered_limb("JacketHem", length=0.055, r_top=0.144, r_bot=0.140, segments=16, rings=2, mat=mat_jacket_black, offset=(0, 0, 0.055), parent=torso)
    # Main torso body: VIBRANT ORANGE sports jacket (clearly orange from both front and back!)
    create_tapered_limb("JacketLower", length=0.21, r_top=0.162, r_bot=0.138, segments=16, rings=5, mat=mat_jacket_orange, offset=(0, 0, 0.25), parent=torso)
    # Upper torso / chest & back shoulders: VIBRANT ORANGE sports jacket yoke
    create_sculpted_sphere("JacketUpper", (0.175, 0.132, 0.142), location=(0, -0.004, 0.28), mat=mat_jacket_orange, parent=torso)
    # Sleek black athletic side panels (left & right flank stripes, keeping the back prominently orange!)
    create_sculpted_sphere("JacketSideAccentL", (0.036, 0.088, 0.115), location=(-0.152, 0.005, 0.21), mat=mat_jacket_black, parent=torso)
    create_sculpted_sphere("JacketSideAccentR", (0.036, 0.088, 0.115), location=(0.152, 0.005, 0.21), mat=mat_jacket_black, parent=torso)
    # Sporty black upper shoulder chevron accents (matching title keyvisual)
    create_sculpted_sphere("JacketChevronL", (0.068, 0.118, 0.026), location=(-0.115, 0.0, 0.315), rotation=(0, 0.35, 0), mat=mat_jacket_black, parent=torso)
    create_sculpted_sphere("JacketChevronR", (0.068, 0.118, 0.026), location=(0.115, 0.0, 0.315), rotation=(0, -0.35, 0), mat=mat_jacket_black, parent=torso)
    # Crisp white sporty accent band across mid-torso
    create_sculpted_sphere("JacketStripe", (0.165, 0.125, 0.018), location=(0, -0.005, 0.195), mat=mat_white, parent=torso)
    # Center front zipper line
    create_tapered_limb("Zipper", length=0.34, r_top=0.013, r_bot=0.011, segments=8, rings=2, mat=mat_zipper, offset=(0, -0.130, 0.36), parent=torso)
    # Vibrant orange folded hoodie/collar resting on upper back (matches title art & reads great from behind!)
    create_sculpted_sphere("JacketHoodBack", (0.125, 0.085, 0.078), location=(0, 0.075, 0.385), rotation=(-0.25, 0, 0), mat=mat_jacket_orange, parent=torso)
    # Sporty black inner collar rim
    create_tapered_limb("Collar", length=0.068, r_top=0.076, r_bot=0.088, segments=14, rings=3, mat=mat_jacket_black, offset=(0, -0.005, 0.42), parent=torso)

    # Neck & Head pivot
    head_pivot = create_empty("Head", (0, 0, 0.43), parent=torso)
    create_tapered_limb("Neck", length=0.088, r_top=0.048, r_bot=0.052, segments=12, rings=3, mat=mat_skin, offset=(0, 0, 0.072), parent=head_pivot)

    # Anime Head Sphere (UV front-projected face texture)
    create_sculpted_sphere(
        "HeadMesh", (0.130, 0.128, 0.138),
        location=(0, -0.005, 0.168),
        segments=24, rings=18, mat=mat_face, parent=head_pivot, uv_front_face=True
    )

    # Hair Dome (back & top scalp)
    create_sculpted_sphere(
        "HairCap", (0.142, 0.140, 0.142),
        location=(0, 0.016, 0.186),
        segments=20, rings=14, mat=mat_hair, parent=head_pivot
    )

    # Bangs & side framing locks (matching Kohaku's vibrant orange anime fringe)
    bang_specs = [
        # Center bangs sweeping down over forehead
        ([(0.0, -0.06, 0.308), (0.0, -0.135, 0.248), (-0.012, -0.138, 0.178)], [0.034, 0.028, 0.006]),
        ([(-0.042, -0.05, 0.304), (-0.060, -0.125, 0.238), (-0.054, -0.128, 0.170)], [0.034, 0.026, 0.006]),
        ([(0.042, -0.05, 0.304), (0.060, -0.125, 0.238), (0.054, -0.128, 0.170)], [0.034, 0.026, 0.006]),
        # Cheek-framing side locks (left & right)
        ([(-0.098, -0.02, 0.272), (-0.136, -0.062, 0.178), (-0.108, -0.078, 0.070)], [0.036, 0.028, 0.007]),
        ([(0.098, -0.02, 0.272), (0.136, -0.062, 0.178), (0.108, -0.078, 0.070)], [0.036, 0.028, 0.007]),
        # Signature arched flyaway hair strands (跳ね毛 / ahoge) curving high from top!
        ([(0.0, 0.02, 0.315), (-0.075, -0.015, 0.395), (-0.155, -0.040, 0.365), (-0.185, -0.045, 0.300)], [0.020, 0.016, 0.011, 0.004]),
        ([(0.01, 0.03, 0.315), (0.065, -0.01, 0.382), (0.125, -0.025, 0.348)], [0.018, 0.013, 0.004]),
    ]
    for i, (pts, rads) in enumerate(bang_specs):
        create_hair_strand(f"Bang_{i}", pts, rads, mat_hair, head_pivot)

    # High Ponytail Pivot Chain (3 articulated segments - bold, high-arching, lush fan clearly visible from behind!)
    pt_base = create_empty("PonytailBase", (0, 0.078, 0.308), parent=head_pivot)
    # Prominent bright golden-orange scrunchie / hairband at the high crown tie
    create_sculpted_sphere("HairBand", (0.064, 0.050, 0.052), location=(0, 0.008, 0.010), mat=mat_hair_band, parent=pt_base)
    # Main high-arching ponytail plume (rises well above crown before sweeping back!)
    create_hair_strand(
        "PonytailSeg1",
        [(0, 0.0, 0.0), (0, 0.085, 0.125), (0, 0.205, 0.085)],
        [0.058, 0.096, 0.084], mat_hair, pt_base
    )
    # Upper crown volume lock so silhouette rises high above head from back view
    create_hair_strand(
        "PonytailCrownPlume",
        [(0, 0.01, 0.02), (0, 0.115, 0.165), (0, 0.255, 0.130), (0, 0.345, 0.045)],
        [0.046, 0.068, 0.052, 0.010], mat_hair, pt_base
    )
    # Wide fanning side-plume locks on ponytail (makes the ponytail clearly wide & dramatic from behind!)
    create_hair_strand(
        "PonytailFlareL",
        [(-0.02, 0.02, 0.02), (-0.095, 0.115, 0.105), (-0.155, 0.215, 0.015), (-0.175, 0.275, -0.095)],
        [0.040, 0.056, 0.042, 0.009], mat_hair, pt_base
    )
    create_hair_strand(
        "PonytailFlareR",
        [(0.02, 0.02, 0.02), (0.095, 0.115, 0.105), (0.155, 0.215, 0.015), (0.175, 0.275, -0.095)],
        [0.040, 0.056, 0.042, 0.009], mat_hair, pt_base
    )

    pt_mid = create_empty("PonytailMid", (0, 0.205, 0.085), parent=pt_base)
    # Lush sweeping mid-ponytail body
    create_hair_strand(
        "PonytailSeg2",
        [(0, 0.0, 0.0), (0, 0.095, -0.095), (0, 0.135, -0.235)],
        [0.082, 0.078, 0.048], mat_hair, pt_mid
    )
    # Layered mid-swish side locks for anime hair volume
    create_hair_strand(
        "PonytailMidL",
        [(-0.03, 0.0, -0.01), (-0.095, 0.080, -0.105), (-0.115, 0.125, -0.235)],
        [0.048, 0.044, 0.012], mat_hair, pt_mid
    )
    create_hair_strand(
        "PonytailMidR",
        [(0.03, 0.0, -0.01), (0.095, 0.080, -0.105), (0.115, 0.125, -0.235)],
        [0.048, 0.044, 0.012], mat_hair, pt_mid
    )

    pt_tip = create_empty("PonytailTip", (0, 0.135, -0.235), parent=pt_mid)
    # Sweeping tapered tail tip
    create_hair_strand(
        "PonytailSeg3",
        [(0, 0.0, 0.0), (0, 0.045, -0.105), (0, 0.095, -0.205)],
        [0.048, 0.034, 0.006], mat_hair, pt_tip
    )
    create_hair_strand(
        "PonytailTipL",
        [(-0.02, 0.0, 0.0), (-0.068, 0.055, -0.095), (-0.095, 0.105, -0.175)],
        [0.028, 0.020, 0.005], mat_hair, pt_tip
    )
    create_hair_strand(
        "PonytailTipR",
        [(0.02, 0.0, 0.0), (0.068, 0.055, -0.095), (0.095, 0.105, -0.175)],
        [0.028, 0.020, 0.005], mat_hair, pt_tip
    )

    # Arms (Left & Right) - Athletic proportions, vibrant orange sleeves with sleek black outer racing stripe & black wrist cuffs!
    for side, sgn in (("L", -1), ("R", 1)):
        shoulder = create_empty(f"Shoulder{side}", (sgn * 0.194, 0, 0.34), parent=torso)
        # Vibrant orange shoulder cap
        create_sculpted_sphere(f"ShoulderCap{side}", (0.062, 0.060, 0.062), location=(0, 0, 0), mat=mat_jacket_orange, parent=shoulder)
        # Upper arm (vibrant orange sleeve matching title keyvisual!)
        create_tapered_limb(f"UpperArm{side}", length=0.25, r_top=0.054, r_bot=0.045, segments=12, rings=4, mat=mat_jacket_orange, parent=shoulder)
        # Sleek black athletic stripe along outer upper sleeve
        create_tapered_limb(f"UpperArmStripe{side}", length=0.22, r_top=0.018, r_bot=0.016, segments=8, rings=3, mat=mat_jacket_black, offset=(sgn * 0.044, 0.01, -0.015), parent=shoulder)
        # Forearm pivot at elbow (z = -0.25) with smooth elbow joint sphere to prevent gaps when bent
        elbow = create_empty(f"Elbow{side}", (0, 0, -0.25), parent=shoulder)
        create_sculpted_sphere(f"ElbowJoint{side}", (0.045, 0.044, 0.045), location=(0, 0, 0), segments=12, rings=8, mat=mat_jacket_orange, parent=elbow)
        create_tapered_limb(f"Forearm{side}", length=0.23, r_top=0.044, r_bot=0.036, segments=12, rings=4, mat=mat_jacket_orange, parent=elbow)
        # Sleek black stripe along outer forearm
        create_tapered_limb(f"ForearmStripe{side}", length=0.19, r_top=0.015, r_bot=0.013, segments=8, rings=3, mat=mat_jacket_black, offset=(sgn * 0.036, 0.008, -0.01), parent=elbow)
        # Black ribbed athletic wrist cuff
        create_sculpted_sphere(f"WristCuff{side}", (0.040, 0.040, 0.022), location=(0, 0, -0.215), mat=mat_jacket_black, parent=elbow)
        # Hand
        create_sculpted_sphere(f"Hand{side}", (0.035, 0.038, 0.046), location=(0, 0, -0.265), mat=mat_skin, parent=elbow)

    # Legs (Left & Right) -> Hips at z=0.86, Athletic sculpted thighs & calves, white high-cut sneakers!
    for side, sgn in (("L", -1), ("R", 1)):
        hip = create_empty(f"Hip{side}", (sgn * 0.096, 0, -0.02), parent=hips)
        # Smooth hip joint sphere inside shorts so high knee lifts never leave a gap
        create_sculpted_sphere(f"HipJoint{side}", (0.086, 0.084, 0.086), location=(0, 0, 0), segments=14, rings=10, mat=mat_shorts, parent=hip)
        # Black running shorts upper thigh cuff
        create_tapered_limb(f"ShortsLeg{side}", length=0.145, r_top=0.084, r_bot=0.076, segments=14, rings=3, mat=mat_shorts, parent=hip)
        # Athletic toned bare thigh
        create_tapered_limb(f"Thigh{side}", length=0.265, r_top=0.074, r_bot=0.056, segments=14, rings=5, mat=mat_skin, offset=(0, 0, -0.12), parent=hip)
        # Knee pivot at z = -0.38 with smooth knee sphere to prevent gaps when bending leg
        knee = create_empty(f"Knee{side}", (0, 0, -0.38), parent=hip)
        create_sculpted_sphere(f"KneeJoint{side}", (0.056, 0.055, 0.056), location=(0, 0, 0), segments=12, rings=8, mat=mat_skin, parent=knee)
        # Athletic calf / shin
        create_tapered_limb(f"Shin{side}", length=0.36, r_top=0.056, r_bot=0.042, segments=14, rings=6, mat=mat_skin, parent=knee)
        # Ankle / Foot pivot at z = -0.36 (total z = 0.86 - 0.02 - 0.38 - 0.36 = 0.10, sneaker sole at -0.10 -> 0.00!)
        foot = create_empty(f"Foot{side}", (0, 0, -0.36), parent=knee)
        create_sculpted_sphere(f"AnkleJoint{side}", (0.044, 0.044, 0.044), location=(0, 0, 0), segments=10, rings=8, mat=mat_white, parent=foot)
        create_sneaker(f"Sneaker{side}", side, mat_white, mat_jacket_orange, mat_jacket_black, parent=foot)

    # Verify grounding: shift root so min Z is exactly 0.000
    bpy.context.view_layer.update()
    min_z = 999.0
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            for v in obj.data.vertices:
                wz = (obj.matrix_world @ v.co).z
                if wz < min_z:
                    min_z = wz
    if abs(min_z) > 1e-4:
        root.location.z -= min_z
        bpy.context.view_layer.update()
    print(f"Kohaku grounded: original min_z={min_z:.4f}, shifted root.z={root.location.z:.4f}")

    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_yup=True,
        export_lights=False,
        export_image_format="WEBP",
        export_image_quality=88,
    )
    print(f"Exported {OUT_GLB}")


if __name__ == "__main__":
    build_kohaku()
