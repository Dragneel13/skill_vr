# Progress

## 2026-12-10

Milestone 1 research checkpoint. The workspace started empty and a Git repository was initialized. Unity 2018.4.20f1 and 6000.4.10f1 are installed without their AndroidPlayer modules. The recommended foundation is a fresh Unity 6 OpenXR/XRI project with Ubiq for the two-person classroom.

Changed files include AGENTS.md, PROJECT_PLAN.md, PROGRESS.md, TASKS.md, TESTING.md, ARCHITECTURE.md, RESEARCH.md and .gitignore. Reference checkouts are tracked separately from the project history.

No APK, multiplayer, voice or device tests have run. The next task is to obtain approval for milestone 2. Android tooling and physical Quest 2 access will be required for hardware verification.

All three reference clones completed and were verified clean. MedMeet is at 5f7fd7ff833d, VR Anatomy at e251cd251b39, and Ubiq at 062c3c8e129f.

## 2026-12-10 standalone checkpoint

Milestone 2 was approved. Added the Unity 6000.4.10f1 project, package manifest and lock file, baseline player settings, and classroom source under Assets/SkillsShare. The scene generator defines a URP classroom, the XR rig, controller rays, near selection, left-stick movement, right-stick snap turning and a selectable primitive human model. The player pose anchors and stable part IDs can be wired to Ubiq later.

Unity Hub installed Android Build Support, SDK/build-tools 36, NDK r27c and OpenJDK 17.0.18+8. Unity resolved the packages, then Windows Application Control blocked Bee.DotNet.dll during script compilation. Both the batch-mode scene and Android APK commands exited before running project code. No scene, APK or headset launch has been verified. ADB returned an empty device list. The next checkpoint is a clean Unity import followed by classroom generation, APK creation and a physical Quest 2 launch. See TESTING.md for setup and reproduction.

## Desktop presentation checkpoint

The original Unity project remains at 3025fc8. This separate checkout adds a self-contained browser demo in DesktopDemo with a 3D classroom, seven selectable organ entries, teacher and learner placeholders, viewpoint switching, model rotation and keyboard movement. Three.js 0.160.1 is bundled under its MIT license. No server or network is needed for the presentation.

## Unity 6.7 installation check

Unity CLI initially listed 6000.4.10f1 and 2018.4.20f1. The official Windows 6000.7.0f1 installer (revision ea2b73bb28cf) passed Unity's download checksum and Authenticode. Its Visual C++ prerequisite stalled before the new editor appeared at the requested install path. A blank project with a compiler marker is prepared in the sibling Unity67-CompileProbe directory. The original Unity source and checkpoint were preserved.

## BodyParts3D anatomy replacement

Audited all three reference checkouts. Imported registered CC BY 4.0 BodyParts3D OBJ-derived meshes for the full body outline, skeleton, selected superficial muscles, brain, lungs, heart, liver, stomach, kidneys and intestines. The desktop viewer has model picking, highlighting, layer controls, organ isolation, rotation and a visible aiming line. Teacher and learner are modeled with a licensed Rocketbox derivative. The separate Unity project contains the same atlas meshes and scene-generator changes. See ANATOMY_ASSET_AUDIT.md.

## Hybrid classroom

Built on the e371bec atlas checkpoint in the separate hybrid-classroom branch. The original project and atlas assets were preserved. Added room creation, role selection, reconnect, roster, removal and session end, shared atlas state, teacher permissions and room-scoped WebRTC audio.

## Unity native client checkpoint

Added the Unity room console, shared atlas state application and permission-aware organ interactions using the existing HybridServer protocol. The browser application and backend are byte-identical to b28887e. The two-direction live browser/C# transport smoke test passed. Unity compilation remains blocked by Windows Application Control.

## 2026-12-11 Unity compile recovery

The Unity hybrid checkout at 767c744 opened in batch mode under 6000.4.10f1 and generated Assets/SkillsShare/Classroom/AnatomyClassroom.unity. Added the editor's built-in VR module to Packages/manifest.json to resolve OpenXR's missing XRSettings reference. Unity regenerated the package lock and imported the atlas and scene settings. The original project, DesktopDemo and HybridServer were preserved.

The Android development build succeeded with the generated scene and Quest OpenXR settings. The signed APK is in the parent workspace at Logs/Builds/Quest2-767c744/SkillShareVR-Anatomy-Quest2-development.apk. The Unity Play Mode smoke test passed against the existing HybridServer. Physical headset validation and native voice remain open.

## First physical Quest 2 launch

The original development APK installed and launched on the connected Quest 2. The headset displayed the classroom and OpenXR reached FOCUSED. The first room attempt revealed overlapping lobby text. Updated ClassroomConsole to separate the room code and status and size labels to their available space. Unity built and signed a revised development APK under Logs/Builds/Quest2-767c744/Quest-Physical-Test in the parent workspace.

## Second classroom milestone 1

Added browser classroom cards and authoritative room type routing on the separate science-classroom branch. The same server provides role, permission and reconnect behavior. Science currently opens a room lobby. The Unity scene, models and experiments are pending.

## Science Laboratory milestone 2 source checkpoint

ScienceLaboratoryProject generates a separate scene from the existing XR and URP configuration. It keeps the Anatomy scene asset intact and registers both scenes for the laboratory build. Original authored equipment meshes cover the Physics, Chemistry and Biology benches. Six XR inspection stations explain apparatus locally. The Science room uses the existing ClassroomSession, room IDs, server and teacher permissions. Science snapshots currently carry membership and permissions without experiment state.

The laboratory generator and runtime source passed the pinned Unity Roslyn API reference compile. Unity Editor 6000.4.10f1 reported no valid Editor entitlement during both batch and interactive attempts. Scene generation, capture, APK output and physical headset validation remain blocked.

## Science Laboratory generated and built

Unity Hub 4.0.3 and the pinned Editor recognized an assigned Unity Personal entitlement under the same Windows account. Generated the separate Science Laboratory scene and equipment assets with Unity 6000.4.10f1, added the scene to the build list, and built the standalone Science development APK. The Anatomy scene and browser source files remained byte-identical to the previous checkpoint.

## Science Laboratory milestone 3

Added local interactive pendulum, mirror reflection and glass-slab refraction to the Physics bench. The existing XRI ray selects all controls. PhysicsBench owns the calculations and demonstrations. PhysicsControl maps controller selections to parameter changes. All six inspection stations remain. Anatomy, room transport, browser files, and other science areas were preserved.

## Science Chemistry and Biology milestone 4

Implemented four local XR experiments using original project-authored meshes and illustrative slide textures. The titration computes pH and equivalence from concentration and delivered volume. The precipitation panel computes calcium carbonate yield from limiting reagent amounts. The Biology bench supports slide mounting, microscope controls and selective inspection of two schematic 3D cell models. See UNITY_HYBRID.md for equations and operation.

## Unified dashboard milestone 5

The dashboard is the home page of the existing HybridServer. Anatomy and Science have distinct browser lobby URLs and still use the same room authority and WebSocket endpoint. Browsers send expectedClassroom on join so the server rejects a room ID from the other classroom. The Anatomy atlas loads on demand and still opens from disk. The Science workflow provides room entry and device guidance for the existing local Quest experiments.
