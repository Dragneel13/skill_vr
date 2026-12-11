# Run the hybrid classroom

From this checkout, use Node 22 or newer.

```powershell
npm ci --prefix HybridServer
npm start --prefix HybridServer
```

Open http://127.0.0.1:8080 in a browser. Create as teacher, copy the room ID, then join from a separate browser profile or private window as a student or observer. The server stores the live room in memory and keeps a disconnected slot for 60 seconds. Reload in the same browser tab to resume that slot. A restart drops live sessions. The local file-based atlas still opens directly for offline use.

For a classroom on multiple devices, deploy a single server behind HTTPS with WebSocket upgrades forwarded on /classroom and the public Host header preserved. Set HOST and PORT as appropriate for the proxy. Provide ICE_SERVERS as a JSON array of deployment-specific STUN/TURN servers for WebRTC across networks. Keep TURN credentials scoped and short-lived in a deployed service. Browsers require a secure context for microphone access, which includes localhost for local testing.

The teacher controls shared selection, highlight, selected-organ rotation, atlas orientation, muscle and skeleton layers, and isolation. Each participant can move their own camera independently. Teachers can grant student interaction to all students or select one student controller. Observers are always read-only for anatomy. Use Join audio to listen and Unmute microphone to request capture. Teachers can disable participant audio in the browser clients and grant observer microphone access.

The room ID is the invitation. A separate session token restores participant identity and permissions. Removing someone invalidates their current session token. Someone who still knows the room ID can request a new slot under a new session. Browser clients enforce received-audio moderation locally. A deployment that needs centralized media enforcement should use a moderated media relay.

The VR student option is a role preview in the browser. A Unity adapter can implement the same room and anatomy message contract. Native VR joins, VR teaching, cross-device input, public HTTPS deployment, TURN, and physical headset tests are pending.
