# Test record

## 2026-12-10 research checkpoint

- Workspace inspection found no existing Unity project or Git history. Unity executables were found for 2018.4.20f1 and 6000.4.10f1. The AndroidPlayer module directory was absent for both. ADB was unavailable on PATH. Node 24.14.0 and npm 11.9.0 were available.
- All three reference clones completed. Git resolved their recorded revisions and reported clean working trees.
- No Unity build, APK installation, network session, voice test or headset test was run. There is no application under test at this checkpoint.

## Acceptance procedures

1. Install the same APK on two Quest 2 headsets. Launch standalone, establish controller tracking, select roles and use the world-space UI.
2. Create a room as teacher and join by code as learner. Confirm head and both hands update. Try a wrong code and a third client. Disconnect and reconnect the learner, then verify cleanup when the teacher leaves.
3. Select, highlight, rotate, scale and detach organs on the teacher device. Compare names, descriptions and shared state on the learner device, including after late join.
4. Attempt learner manipulation before permission, grant control, manipulate concurrently and revoke during movement. Check both peers converge and reject unauthorized commands.
5. Verify two-way voice, mute and unmute from both devices. Repeat after a denied microphone permission, reconnect, and on separate networks if remote use is planned.
6. Run a sustained anatomy session with voice active. Record APK version, Unity/package versions, headset OS, network topology, frame timings, duration, visible defects and evidence location.

## Known bugs

No application defects have been measured. Android tooling and physical hardware availability remain open.

## 2026-12-10 standalone verification

- Unity Hub successfully installed Android Build Support, SDK platform/build-tools 36, NDK r27c (27.2.12479018), and OpenJDK 17.0.18+8. The Android editor extension, SDK files, ADB, NDK metadata and Java executable were verified under this editor.
- Unity Package Manager resolved Input System 1.16.0, URP 17.4.0, XRI 3.1.3, XR Management 4.5.3 and OpenXR 1.16.0. The lock file matches the manifest.
- A Roslyn syntax parse passed for the classroom and editor source. Unity's compilation frontend failed when Windows Application Control blocked Bee.DotNet.dll (0x800711C7). The scene-generation and Android APK build commands both exited with code 1 before executing project code. See Logs/classroom-scene.log and Logs/quest-apk.log. Syntax checking does not establish compilation, scene correctness or hardware compatibility.
- Both an existing Android SDK ADB and the Unity-bundled ADB ran successfully. Both device lists were empty. No APK was produced, and no physical headset test ran.

### Configure, build and verify Milestone 2

1. Open Unity Hub, then Installs. On 6000.4.10f1 select the gear menu and Add modules. Select Android Build Support, Android SDK & NDK Tools, and OpenJDK. In Unity under Edit > Preferences > External Tools, confirm the SDK, NDK and JDK use the installed Unity paths. [Unity Android dependency installation](https://docs.unity.com/en-us/engine/6000.3/manual/platform-specific/android/getting-started/sdksetup/install-dependencies)
2. If compilation reports Application Control error 0x800711C7 for Bee.DotNet.dll, have the Windows administrator review the official Unity installation under the machine's application policy. Use a development machine authorized to run the Unity editor if the policy cannot be changed on this host.
3. Open the workspace root in Unity 6000.4.10f1. After a clean import, choose SKILLSHARE VR > Create Classroom Scene. Open Assets/SkillsShare/Classroom/AnatomyClassroom.unity and check the classroom, camera, URP materials, six selectable forms and unique part IDs.
4. Activate Android in File > Build Profiles. Use SKILLSHARE VR > Build Quest Development APK. The command configures the Android OpenXR loader, Meta Quest Support, Oculus Touch profile, Vulkan and ARM64/IL2CPP, and writes Builds/SkillShareVR-Anatomy.apk on success.
5. Enable developer mode for a physical Quest 2, connect with a USB data cable, and accept the headset's USB debugging prompt. Check adb devices -l and confirm the connected model before installing the APK with adb install -r Builds/SkillShareVR-Anatomy.apk. [Meta device setup](https://developers.meta.com/vr/documentation/native/android/mobile-device-setup/)
6. Disconnect the cable and launch SkillShare VR Anatomy from the headset's app library. Verify head and both controller poses, left-stick motion, right-stick snap turning, and trigger selection both at ray distance and within reach. Confirm the appropriate organ changes color, the label updates, and selecting another restores the first color. Check movement against the stand and walls and repeat after a headset suspend and resume.
7. Record the APK hash, editor and headset OS versions, launch result, controller results and any error or visible defect here before closing the milestone.

## Desktop presentation smoke test

Chrome with WebGL software rendering and offline mode opened DesktopDemo/index.html from disk. A browser automation smoke test passed WebGL rendering, all seven organ buttons, model picking, drag rotation, rotation button, reset, teacher and learner viewpoints, keyboard movement and fullscreen, with zero browser errors. Visual checks showed the reset frame close to the initial framing. JavaScript syntax check passed. This demo has no network, XR or Android runtime.

## Portable delivery and Unity 6.7 probe

The ZIP extracted into a separate folder and passed the same offline smoke test in Edge. The Unity CLI compile command was directed only at the isolated probe. Editor installation was incomplete because its Visual C++ prerequisite stalled, so the Unity compiler did not start. There is no 6.7 compiler verdict, migrated Unity project, APK or physical Quest result.

## Sourced anatomy desktop verification

Offline Chrome WebGL smoke test passed seven organ selections, direct mesh picking, and toggles for body outline, muscles, skeleton and organ isolation. It also passed drag and button rotation, reset, viewpoint switching, keyboard movement and fullscreen. Visually inspected the rendered classroom with the imported anatomical models and Rocketbox teacher and learner figures. The Unity generator C# passed Roslyn syntax parsing. Unity 6000.7.0f1 is installed. Its isolated compile probe reached the Unity compiler and exited with code 1 after Windows Application Control blocked ScriptCompilationBuildProgram.Data.dll (0x800711C7). Unity scene generation, APK and physical headset verification were not performed.

## Hybrid classroom verification

- Node's live WebSocket protocol test passed teacher authority, rejection of unauthorized edits and role escalation, controller assignment, reconnect identity, same-room signaling enforcement, eviction, and session end.
- Three independent Chrome profiles verified room creation, desktop student and observer joins, organ selection, highlight, isolate, skeleton state, per-organ rotation, shared edits, late join, reload and reconnect, teacher removal, and session end.
- WebRTC in those profiles used synthetic microphone input. Remote audio tracks attached, inbound RTP bytes were received, and speaking indicators updated. Teacher mute and observer microphone grants passed. Physical microphones, separate-network TURN, and native Unity/Quest participants remain unverified.

## Native integration verification

PowerShell compiled the exact production C# protocol and WebSocket transport using Add-Type. Live interop against an independent instance of the unchanged server passed browser teacher to C# VR student and C# teacher to browser student, including selection, highlight, isolation, skeleton state, edit permissions and rotation. This harness ran the production transport outside the Editor. It did not validate Mono/IL2CPP, Unity rendering or XR input.

Unity CLI ran the pinned 6000.4.10f1 editor against the integration checkout. Windows Application Control blocked Bee.DotNet.dll with 0x800711C7. Exit code 1 occurred before project compilation and scene generation. ADB saw no devices. There was no APK attempt or physical device test.

## 2026-12-11 Unity compile recovery

Unity CLI verified Android Build Support, Android SDK & NDK Tools, and OpenJDK for 6000.4.10f1. Windows had no standard pending-restart flags. The sandboxed Editor could not read Windows licensing system information. A run with ordinary Windows licensing access passed the previous Bee block and exposed CS0103 for XRSettings in OpenXR. Declaring com.unity.modules.vr 1.0.0 resolved it. The second Editor run exited zero and generated AnatomyClassroom, which is enabled in EditorBuildSettings. Complete Editor logs are in Logs/Builds/Quest2-767c744 in the parent workspace. The unchanged HybridServer protocol test passed.

- Android build finished successfully with the AnatomyClassroom scene. APK package com.skillsharevr.anatomy, ARM64 IL2CPP, Vulkan, minimum API 32, target API 36, OpenXR, Quest 2 device metadata, and Oculus Touch controller profile. APK signature scheme v2 verified. The manifest grants Internet access and requires VR head tracking. APK size 58,743,586 bytes. SHA-256 9FFBD159DC457FAF0A3C1D3DFA8A8A355EAB7EF5E7F482528D48B604E98372E9.
- The separate Unity Play Mode copy passed a live test with a desktop-role protocol peer. Verified both teacher/student role directions, selecting and highlighting the brain, applying organ rotation and isolation, layer state, learner permission grant and revoke, and session teardown. The final Unity-PlayMode-Smoke-R3.log contains the pass marker. Unity Search startup emitted an editor-side ArgumentOutOfRangeException during the test, which continued and passed. The peer test did not exercise browser UI or physical controller input.
- ADB listed zero devices. APK installation, headset launch, controller interaction, Android runtime transport and native audio remain unverified. Native Unity WebRTC negotiation, microphone capture and remote playback are pending.

## Physical Quest 2 startup

ADB installed the development APK and cold-launched UnityPlayerGameActivity. Device logcat confirmed OpenXR FOCUSED and the headset tester saw AnatomyClassroom. Android shell probes returned HTTP 200 and WebSocket 101 through adb reverse tcp:8080 tcp:8080. The initial room join did not complete because lobby text overlapped. See the parent workspace's Logs/Builds/Quest2-767c744/Quest-Physical-Test for device, launch, transport and build evidence. Native voice remains unimplemented.

The headset capture located the overlap in the classroom scene signs, which were resized in the scene and generator. A separate Quest log identified the reconnect loop as an IL2CPP simple-dictionary reader exception while applying an anatomy snapshot. The native client rotation decoder now uses fields for the seven supported organ IDs on the same wire protocol. The new development APK built, passed APK v2 signature verification, and installed and launched on Quest 2.

The corrected Quest 2 APK passed the USB-backed browser teacher / Quest student and Quest teacher / browser student role tests. Confirmed controller use, browser-to-Quest isolated anatomy state, Quest-to-browser organ selection and isolation, and server snapshots for highlight, skeleton, atlas rotation and 45-degree individual Intestines rotation. See the parent workspace's Quest-Physical-Test/RESULTS.md and captured logs. Native voice, wireless testing and sustained two-headset acceptance remain pending.

## Second classroom browser and protocol checks

Node integration tests passed existing anatomy authority and synchronization, default room type, invalid classroom rejection, legacy client rejection for science rooms, science join by ID, command isolation, and science reconnect. On an isolated server at port 8081, two browser tabs verified Science teacher creation and desktop student join by room ID. The browser selected Science automatically from the room ID. The same build also opened an Anatomy room and selected Brain successfully. No new Unity or Quest build was run.

## Science Laboratory milestone 2 checks

Both project assemblies compiled under the pinned Unity 6000.4.10f1 Roslyn compiler with references from the prior Unity build. This is a C# check outside the Editor. HybridServer tests passed cross-classroom rejection for the Science headset client, permission propagation, and Science reconnect. The AnatomyClassroom.unity Git diff is empty. The Unity batch log reports Editor exit 198 before import, and the interactive launch log reports no valid Editor license. Reports are in the parent workspace under Logs/Science-Laboratory-M2.

## Science Laboratory Editor and APK validation

The Editor imported and compiled the project and reopened both scenes. Validation checked all six inspection stations, two XR hands, the locomotion component, the Science room configuration, missing scripts, mesh/material references, and seven anatomy parts. The isolated Editor Play Mode test exercised all six station selection callbacks through XRI and confirmed the expected descriptions. The live HybridServer test covered Unity teacher creation, desktop-role join, permission updates and room leave. The Editor Search startup exception did not halt the test. These Play Mode checks do not simulate physical tracking.

The separate Science APK built and passed v2 signature verification. Android manifest and package inspection confirmed com.skillsharevr.sciencelab, ARM64, API 32 minimum, API 36 target, Internet permission, and Quest 2/OpenXR metadata. SHA-256: 32797397988DCBB51D5A101431A5685395A8DDE2ABE4EDBA6BE2EA6A1212B0B4. A physical Quest 2 installed and launched the APK alongside the existing Anatomy app and reached OpenXR FOCUSED. See Logs/Science-Laboratory-M2 in the parent workspace for screenshots and evidence.

Physical Science QA verified an online VR student in the same HybridServer room and logged controller selections at all six inspection stations on the revised APK. The revised labels provide feedback beside the selected equipment. The earlier build used a shared display and was hard to read at the station. Physical reconnect remains unverified.

The Quest tester confirmed aim and visible instructions at all six stations and verified both left-stick locomotion and right-stick turning. Milestone 2 environment acceptance is recorded in the parent workspace under Logs/Science-Laboratory-M2/MILESTONE-2-REPORT.md.

## Science Physics milestone 3

Unity 6000.4.10f1 compiled and regenerated the Science scene. It reopened both scenes and checked the Science meshes, materials, scripts and station counts. The Play Mode verification checked the rendered pendulum length and release angle, period, motion, pause, restart and reset. It verified equal 35-degree reflection angles, a 19.4712-degree angle in glass for 30-degree incidence, the beam controls, displayed measurements and optics reset. The signed ARM64 development APK was built separately. Editor captures and test evidence are in Logs/Science-Physics-M3 in the parent workspace.

The physical Quest 2 tester confirmed the pendulum and both optics modes work in the milestone 3 APK. Device logcat independently recorded Physics controller selections. The milestone 2 APK file retained its recorded hash. No shared experiment synchronization was added.

## Science Chemistry and Biology milestone 4

Unity 6000.4.10f1 Play Mode passed strong acid pH 1.000, neutral equivalence pH 7.000, changed equivalence volume 15.000 mL, burette pickup and docking, flow and fine dosing, pink indicator and reset. The precipitation test rejected missing reactants and produced 0.500 mmol with visible solid from the limiting 5 mL portion. Microscope checks mounted both slides, verified zoom, focus, pan and reset. Cell checks exercised direct selection, 30° rotation, isolation, both model types and reset. The XRI callbacks were invoked in Play Mode. An Editor Search indexing exception appeared during startup. The Play Mode run completed successfully. The Physics Play Mode regression also passed. The parent workspace folder Logs/Science-Life-M4 contains the logs and four Editor screenshots.

The initial Milestone 4 APK passed the Android build, v2 signature verification and physical Quest 2 launch to OpenXR FOCUSED. It is named SkillShareVR-Chemistry-Biology-Milestone4-development.apk under the parent workspace Logs/Science-Life-M4. SHA-256 is 139FDF06E9B0775834AE99E113FD1D8E0C8AAB369B18C1AE0642588439E87DDC. The previous Physics APK retained its recorded hash. Shared Unity-generated settings were preserved outside this checkpoint.

The final revision moved Chemistry and Biology inspection labels above the experiment readouts and added a 0.5–4.0 mL/s titration slider. Unity Play Mode verified the controller-ray path set the actual dose rate to 4.000 mL/s. The separate final APK and evidence are under Logs/Science-Life-M4/Final. Its SHA-256 is C5E19676A8C048CBD12BF1BF0AB28164DBBE484726476B926489393F86081350. The user confirmed the experiments responded during the first physical Quest 2 run. Chemistry callback events are independently logged from that run.

### Quest readability follow-up

The titration burette now starts and resets docked so Flow and 0.10 mL respond immediately. The rate label sits below its slider thumb. Both benches use centered readouts and the microscope field sits in front of the equipment. The corrected APK built and passed v2 verification. Play Mode passed all four experiments and measured a 0.100 mL dose immediately after Reset. Evidence is in the parent workspace under Logs/Science-Life-M4/Readability.

## Unified dashboard milestone 5

A Chrome Playwright run used independent teacher, student and observer browser contexts. Both classroom cards and actual preview images rendered. Anatomy and Science room creation and student joins passed. The suite checked missing name, malformed ID, an unknown ID submitted with Enter, and cross-classroom rejection in both directions. It checked desktop student and observer roles, teacher-granted Anatomy editing, shared organ selection, stable participant identity after reload in both rooms, and returning from the dashboard to an active session. Desktop and iPhone 13 viewport emulation passed layout checks for both workflows. The offline Anatomy atlas opened and supported organ selection.

The existing HybridServer integration test passed authority, permissions, reconnect, signaling scope, eviction and session end. The production Unity C# protocol and connection classes joined both browser-created room types as VR students and decoded their snapshots in a standalone harness. The harness supplied a console substitute for Unity's warning logger. A new physical Quest test and real mobile-device test were outside this run. Preview PNGs are the only additions to the server's static route allowlist. Evidence and captures are in the parent workspace under Logs/Dashboard-M5.

## Combined website and VR checkout

Installed dependencies from all three lockfiles in a fresh combined checkout. The SkillWeave production build passed, as did all 10 website API tests and the HybridServer protocol test. Two browser sessions opened the built website, created and joined Anatomy and Science rooms through the embedded SkillWeave VR tab, checked shared Anatomy selection, and ended both rooms. The Unity project and APKs were outside this test run.
