"""Build registered Unity and browser meshes from the official BodyParts3D 4.0 archives."""
import argparse
import base64
import csv
import json
import struct
import sys
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile
from contextlib import ExitStack

STRUCTURES = {
    "body": (7163,),
    "skeleton": (23881,),
    "brain": (50801,),
    "lungs": (7309, 7310),
    "heart": (7088,),
    "liver": (7197,),
    "stomach": (7148,),
    "kidneys": (7204, 7205),
    "intestines": (7200, 7201),
}

def load_mapping(path):
    mapping = defaultdict(list)
    with path.open(encoding="utf-8-sig", newline="") as file:
        for concept, _, element in list(csv.reader(file, delimiter="\t"))[1:]:
            mapping[int(concept.removeprefix("FMA"))].append(element)
    return mapping

def read_mesh(archive, names, elements):
    vertices, indices = [], []
    for element in elements:
        vertex_base = len(vertices)
        with archive.open(names[element]) as source:
            for line in source:
                fields = line.split()
                if not fields:
                    continue
                if fields[0] == b"v":
                    vertices.append(tuple(map(float, fields[1:4])))
                elif fields[0] == b"f":
                    face = [int(value.split(b"/", 1)[0]) for value in fields[1:]]
                    face = [vertex_base + index - 1 if index > 0 else len(vertices) + index for index in face]
                    for corner in range(1, len(face) - 1):
                        indices.extend((face[0], face[corner], face[corner + 1]))
    if not indices or min(indices) < 0 or max(indices) >= len(vertices):
        raise ValueError("Source OBJ has an empty or invalid mesh")
    return vertices, indices

def encode(values, code):
    return base64.b64encode(struct.pack(f"<{len(values)}{code}", *values)).decode("ascii")

def export_unity(target, vertices, indices):
    with target.open("w", encoding="utf-8", newline="\n") as file:
        file.write("# BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0\n")
        for x, y, z in vertices:
            file.write(f"v {x:.6f} {y:.6f} {z:.6f}\n")
        for n in range(0, len(indices), 3):
            a, b, c = indices[n:n + 3]
            file.write(f"f {a + 1} {b + 1} {c + 1}\n")

def simplify(vertices, indices, target):
    import bpy
    if len(indices) <= 3 * target:
        return vertices, indices
    mesh = bpy.data.meshes.new("BodyParts3D source")
    faces = [indices[i:i+3] for i in range(0, len(indices), 3)]
    mesh.from_pydata(vertices, [], faces)
    obj = bpy.data.objects.new("Source", mesh)
    bpy.context.collection.objects.link(obj)
    modifier = obj.modifiers.new("Mesh simplification", "DECIMATE")
    modifier.ratio = target * 3 / len(indices)
    modifier.use_collapse_triangulate = True
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    data = evaluated.to_mesh()
    data.calc_loop_triangles()
    points = [tuple(v.co) for v in data.vertices]
    triangles = [v for face in data.loop_triangles for v in face.vertices]
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    return points, triangles

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("project", type=Path)
    parser.add_argument("--simplify", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else None)
    mapping = load_mapping(args.source / "partof_element_parts.txt")
    unity = args.project / "Assets/SkillsShare/AnatomyAtlas"
    unity.mkdir(parents=True, exist_ok=True)
    models, inventory = {}, {}
    muscle_ids = tuple(map(int, (args.source / "muscle-concepts.txt").read_text().split()))
    muscle_mapping = load_mapping(args.source / "isa_element_parts.txt")
    limits = {"body": 50000, "skeleton": 65000, "brain": 60000, "lungs": 65000,
              "heart": 45000, "liver": 50000, "intestines": 40000, "muscles": 140000}
    with ExitStack() as stack:
        organs = stack.enter_context(ZipFile(args.source / "partof-complete.zip"))
        muscle_archive = stack.enter_context(ZipFile(args.source / "muscles-official.zip"))
        catalogs = [{Path(n).stem: n for n in archive.namelist() if n.endswith(".obj")}
                    for archive in (organs, muscle_archive)]
        for label, concepts in {**STRUCTURES, "muscles": muscle_ids}.items():
            archive, names, catalog = (muscle_archive, catalogs[1], muscle_mapping) if label == "muscles" else (organs, catalogs[0], mapping)
            elements = list(dict.fromkeys(element for concept in concepts for element in catalog[concept]))
            if not elements:
                raise ValueError(f"No elements mapped for {label}")
            vertices, indices = read_mesh(archive, names, elements)
            if label == "body":
                axis_min = [min(coords) for coords in zip(*vertices)]
                axis_max = [max(coords) for coords in zip(*vertices)]
                floor = axis_min[2]
                center_x = (axis_min[0] + axis_max[0]) / 2
                center_y = (axis_min[1] + axis_max[1]) / 2
                scale = 3.1 / (axis_max[2] - floor)
                print("Body source bounds:", axis_min, axis_max)
            positions = [((x - center_x) * scale, (z - floor) * scale, -(y - center_y) * scale) for x, y, z in vertices]
            if args.simplify:
                positions, indices = simplify(positions, indices, limits.get(label, 10000))
            flat = [value for point in positions for value in point]
            models[label] = {"positions": encode(flat, "f"), "indices": encode(indices, "I")}
            export_unity(unity / f"{label}.obj", positions, indices)
            inventory[label] = {"fma": concepts, "elements": elements, "triangles": len(indices) // 3}
            print(label, len(elements), "source meshes,", len(indices) // 3, "triangles")
    (unity / "source-map.json").write_text(json.dumps(inventory, indent=2) + "\n", encoding="utf-8")
    (args.project / "DesktopDemo/anatomy-meshes.js").write_text(
        "/* BodyParts3D, © The Database Center for Life Science, CC BY 4.0. */\n"
        "const anatomyMeshes = " + json.dumps(models, separators=(",", ":")) + ";\n", encoding="utf-8"
    )

if __name__ == "__main__":
    main()
