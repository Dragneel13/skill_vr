# Anatomy asset audit

The downloaded references stayed at their existing commits. The project baseline contained no imported anatomy geometry.

| Checkout | Mesh and prefab inventory | Findings and reuse decision |
| --- | --- | --- |
| MedMeet-VR-AR | 131 prefabs and zero FBX, OBJ, GLB, GLTF, Blend, DAE, STL or UnityPackage files | Heart, brain and lungs prefabs are under Assets/Resources/Medical_Models. Assets/SurgeryScene/Models also contains embedded Unity avatar body-slot meshes. The README excludes large anatomy source art and identifies separately licensed asset packs. No general redistribution permission for the anatomy was found. |
| VR-Anatomy (Çankaya University) | 75 FBX, 9 GLB, 154 prefabs and one UnityPackage | unity/Assets/anatomy/models includes heart_opt1.fbx, skull_opt1.fbx, skullbase_opt1.fbx, upper/lower limb files and arterial/venous meshes. unity/Assets/anatomy/prefabs includes upper-extremity bone FBX and matching prefabs. The available UnityPackage is a menu input-system package. The root Apache-2.0 notice does not establish provenance for each anatomical asset. These meshes were excluded from redistribution pending asset-specific evidence. |
| ubiq | 71 FBX, 19 OBJ and 127 prefabs | Avatar and sample assets. No organ atlas was found. The Rocketbox Male_Adult_17 FBX and color textures under Unity/Assets/Ubiq/Runtime/ExampleAvatars/Rocketbox/Adults/Male_Adult_17 have a bundled Microsoft MIT license. A static vertex-colored derivative represents both classroom roles in the desktop viewer. |

The reference checkouts did not establish a redistributable full-body atlas or a complete separately selectable set of heart, lungs, brain, liver, kidneys and stomach. The atlas used here comes directly from DBCLS's official registered BodyParts3D v4.0 data. The source map under Assets/SkillsShare/AnatomyAtlas maps every included mesh group to FMA concepts and source OBJ elements. The desktop and Unity copies share the same axis, scale and geometry conversion.

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. The project groups element meshes, transforms the source coordinates into Y-up display units, simplifies grouped geometry and applies color materials at runtime. The atlas represents a source adult male model. Geometry is intended for teaching, with displayed muscle coverage limited to the selected regions.

- [Official archive](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html)
- [Licensor clarification for old OBJ headers](https://dbarchive.biosciencedbc.jp/update_histories/180)
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
