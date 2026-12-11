"""Convert the MIT-licensed Rocketbox character to a static vertex-colored mesh."""
import base64
import json
from pathlib import Path
import struct
import sys
import bpy

source, output = map(Path, sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(source))
textures = {}
for image_file in source.parents[1].rglob("*_color.tga"):
    image = bpy.data.images.load(str(image_file), check_existing=True)
    textures[image_file.stem.removesuffix("_color")] = (tuple(image.size), list(image.pixels))
positions, colors = [], []
for obj in bpy.context.scene.objects:
    if obj.type != "MESH":
        continue
    model = obj.data
    model.calc_loop_triangles()
    for triangle in model.loop_triangles:
        material = model.materials[triangle.material_index].name
        (width, height), pixels = textures[material]
        for loop_id in triangle.loops:
            uv = model.uv_layers.active.data[loop_id].uv
            v = obj.matrix_world @ model.vertices[model.loops[loop_id].vertex_index].co
            positions.append((v.x, v.z, -v.y))
            offset = (int((uv.y % 1) * height) * width + int((uv.x % 1) * width)) * 4
            colors.extend(round(min(1, max(0, c)) * 255) for c in pixels[offset:offset+3])
floor = min(p[1] for p in positions)
top = max(p[1] for p in positions)
assert top > floor
scale = 1.95 / (top-floor)
flat = [value for x, y, z in positions for value in (x * scale, (y - floor) * scale, z * scale)]
payload = dict(positions=base64.b64encode(struct.pack(f"<{len(flat)}f", *flat)).decode(),
               colors=base64.b64encode(bytes(colors)).decode())
output.write_text("/* Microsoft Rocketbox, copyright (c) 2020 Microsoft, MIT. */\nconst classroomAvatar = "
                  + json.dumps(payload, separators=(",", ":")) + ";\n", encoding="utf-8")
print("Rocketbox exported:", len(positions)//3, "triangles")
