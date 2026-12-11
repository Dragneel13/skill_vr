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
