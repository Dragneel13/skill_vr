# SkillShare VR classrooms

Start the existing HybridServer from the repository root.

```powershell
npm ci --prefix HybridServer
npm start --prefix HybridServer
```

Open http://127.0.0.1:8080 and choose **Anatomy Classroom** or **Science Laboratory**. The two cards go to distinct room workflows on the same site.

1. The teacher enters a name and selects **Create as teacher**. The confirmation shows the room ID. Use **Copy room ID** to share it.
2. A student or observer opens the matching classroom, enters their name and the 10-character ID, and selects **Join classroom**. Codes are case-insensitive. The server rejects a code for the other classroom.
3. Use **All classrooms** to return to the dashboard. **Return to your room** keeps the active session available. Use **Leave** or **End session** to make a different classroom available. Reloading the same tab resumes a room while its session is valid.

Anatomy uses the existing browser atlas. Select or click an organ, drag to rotate, and use the layer controls to examine the skeleton, superficial muscles and organs. The teacher can share editing, designate a student controller or revoke editing. The browser viewer also opens offline through index.html with the files kept together.

Science uses the browser for room entry, the roster, permissions and browser audio. Use the existing Science Laboratory app on Quest for pendulum, optics, virtual titration and precipitation, microscope and 3D cell activities. Experiment state is local to the headset.

The dashboard previews are screenshots from the project. The Anatomy atlas uses BodyParts3D, © The Database Center for Life Science under CC BY 4.0. Classroom figures derive from Microsoft Rocketbox under MIT. See ANATOMY-ASSETS.md and ROCKETBOX-LICENSE.md for credits.
