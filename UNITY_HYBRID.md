# Unity client for the existing hybrid classroom

The Unity scene uses the same HybridServer process and room ID as the browser. For a desktop Unity play test, start the server with npm start --prefix HybridServer, open this Unity project in its pinned editor, then run SKILLSHARE VR > Create Classroom Scene. Open AnatomyClassroom and enter Play Mode. The desktop diagnostics panel accepts a room URL, name, and room ID.

For the eventual headset test, expose the same server to the headset through a reachable HTTPS/WSS endpoint as described in HybridServer/README.md. Set the Classroom Session Server Address in the generated Anatomy Display inspector. The scene generator also reads SKILLSHARE_ROOM_URL on first creation. On a headset, 127.0.0.1 refers to the headset itself. Assign a distinct Participant Name per headset in the inspector. After an authorized Unity compile and scene test succeed, set Android as the target and use SKILLSHARE VR > Build Quest Development APK.

The world-space console has a hexadecimal room keypad and Join VR, Observe and Teach buttons. Use the Touch controller sticks to walk and snap turn. Aim the ray and press trigger to select console buttons or organs. The teacher can rotate the selected organ or the whole atlas, toggle visibility and isolation, grant student edits and select one controller. The teacher can also remove a participant, set the browser audio moderation flags, or end the classroom. See the browser roster for participant roles. Native Unity microphone, playback, and WebRTC negotiation are pending.

## Acceptance test

1. Create a room in the browser as teacher. In Unity on a physical Quest 2, enter the room ID and select Join VR. Confirm the headset sees the browser teacher in the roster and the browser sees the Unity VR student.
2. Select and rotate an organ in the browser, toggle highlight, isolate and atlas layers, and verify the same named organ and visual state on the Quest. Grant student edits and controller ownership, select an organ on Quest, and verify the browser update. Revoke edits and confirm the headset cannot change the shared state.
3. Create a second room with Teach from Unity, join with a browser student, and verify the reverse direction. Disconnect and reconnect a participant, then remove a participant and end each room. Record the APK hash, Android device ID and test results.

## USB loopback for a local development test

When the development APK uses the default http://127.0.0.1:8080 and HybridServer is running on the same Windows machine as ADB, connect an authorized Quest 2 over USB and run the following in PowerShell. Keep USB connected for the room test. Use a reachable HTTPS/WSS deployment for a wireless test.

```powershell
$adb = 'C:\Program Files\Unity\Hub\Editor\6000.4.10f1\Editor\Data\PlaybackEngines\AndroidPlayer\SDK\platform-tools\adb.exe'
& $adb devices -l
& $adb reverse tcp:8080 tcp:8080
& $adb install -r 'C:\Users\dragn\OneDrive\Desktop\sSvR\Logs\Builds\Quest2-767c744\SkillShareVR-Anatomy-Quest2-development.apk'
```

Open http://127.0.0.1:8080 on the PC. Create a room in the browser, then join with the headset keypad. Run the acceptance steps above. After both role directions are tested, use `adb reverse --remove tcp:8080` to remove the USB mapping.

## Science Laboratory environment

After the pinned Editor can open the project, run **SKILLSHARE VR → Create Science Laboratory**. This saves ScienceLaboratory.unity and the original project-authored equipment meshes and material assets under Assets/SkillsShare/ScienceLaboratory. Use the room console's **Science** and **Anatomy** buttons to switch scenes from the lobby. **Teach** creates a room of the current classroom type. In Science, enter a Science room ID and press **Join VR**. Browser room entry uses the same ID and HybridServer.

The six station buttons reveal equipment instructions. They do not run simulations or publish experiment state. The separate **Build Science Quest Development APK** menu produces a development player with both scenes under package com.skillsharevr.sciencelab. The anatomy package is separate. The capture entry point is SkillShareVR.Editor.ScienceLaboratoryProject.Capture and requires SKILLSHARE_SCIENCE_SCREENSHOTS to name a writable output folder.

## Science Laboratory milestone 2 build

The saved scene is at Assets/SkillsShare/ScienceLaboratory/ScienceLaboratory.unity. The standalone Science development package is com.skillsharevr.sciencelab and opens Science first. The room console switches between Science and Anatomy from the lobby. Existing Anatomy installations can coexist with the Science package.

For local USB testing, start this checkout's HybridServer on port 8080 and use adb reverse tcp:8080 tcp:8080. If the test server is on 8081, use adb reverse tcp:8080 tcp:8081 and open http://127.0.0.1:8081 in the desktop browser. The headset release has no native voice and stations inspect equipment locally.

## Science Laboratory milestone 3 physics bench

In the Science scene, approach the Physics bench and aim a controller ray at the cyan controls. Press the trigger. The original Pendulum and Optics inspection plaques remain above the experiment panels.

- **Pendulum:** Length changes by 0.05 m from 0.30 to 0.75 m. Release changes by 5 degrees from 5 to 25 degrees. Either adjustment stops motion and returns the bob to the release position. Start / stop runs or pauses the current motion. Restart runs from the release position. Reset restores 0.50 m and 15 degrees, stopped.
- **Optics:** Beam angle changes by 5 degrees from -45 to +45 degrees. In Reflection mode the mirror also turns in 5 degree steps from -20 to +20 degrees. Beam on / off toggles the visual rays, and Switch mode exchanges the mirror and glass slab. Reset restores Reflection, a 25 degree beam, a zero degree mirror, and the beam on.
- **Ray colors:** amber is incident, magenta is reflected, green is inside the slab, and cyan is emerging into air.

The pendulum uses the small-angle model T = 2π√(L/g), with g = 9.81 m/s² and frequency 1/T. The visible release angle sets amplitude. This ideal model omits drag and the slight increase in period at larger swings. Reflection measures both angles from the mirror normal. Refraction applies n₁ sin(i) = n₂ sin(r) with air at 1.00 and glass at 1.50. The slab has parallel surfaces, so its emerging ray is parallel to the incident ray with a lateral displacement. The beams are an ideal geometric model without dispersion or intensity calculations.

## Science Laboratory milestone 4 chemistry and biology

Aim the controller ray and press the trigger on an orange Chemistry or green Biology experiment control. The original inspection plaques still provide equipment explanations.

- **Titration** uses a 20 mL acid sample. **Acid** and **Base** change the virtual reagent and concentration before dosing. Press **Reset** to start with the burette docked. Toggle **Indicator** and press **Flow** to pour, or press **0.10 mL** for a fine dose. **Pick / dock** is optional and stops pouring while the burette is held. Hold the trigger on **Rate** and sweep the controller ray to choose 0.5–4.0 mL/s. **Reset** empties the dose and restores defaults. Equivalence is calculated from CₐVₐ = CᵦVᵦ for a strong monoprotic acid and strong base. The pH uses the excess acid or base in the combined volume and water autoionization at 25 °C. The phenolphthalein display turns pink above its modeled transition near pH 8.2. Compare the color endpoint with the calculated equivalence instead of treating them as the same measurement.
- **Precipitation** uses 5 mL increments of two 0.10 M virtual solutions. Select a calcium salt pair, add both volumes and press **Mix**. The ideal 1:1 limiting reagent determines the modeled quantity of white CaCO₃. The net ionic equation is Ca²⁺ + CO₃²⁻ → CaCO₃(s). The molecular equations are CaCl₂ + Na₂CO₃ → CaCO₃(s) + 2NaCl and Ca(NO₃)₂ + Na₂CO₃ → CaCO₃(s) + 2NaNO₃. The model omits solubility equilibrium and crystallization kinetics.
- **Microscope** uses **Slide** and **Place** to mount onion epidermis or cheek epithelium, then **Zoom**, **Focus**, and **Pan** to inspect the illustrative field. Matching the focus setting at each magnification sharpens the view. Field markings identify cell boundaries and nuclei. The images are synthetic teaching illustrations.
- **3D cell** uses **Plant / animal** to switch models. Aim and trigger on a structure or use **Next part** to highlight it and read its function. **Isolate** hides the other structures, and **Rotate left/right** turns the model. **Reset** restores the initial plant view. The forms are schematic and the organelles are modeled at illustrative sizes.

The experiments run locally in the Science scene. Science room entry continues to use HybridServer. Each experiment has its own reset.
