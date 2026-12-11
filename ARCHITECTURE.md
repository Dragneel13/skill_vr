# Proposed architecture

A fresh Unity 6 URP project uses OpenXR Meta Quest support, the Touch Controller profile, XR Interaction Toolkit and Input System. Start with installed Unity 6000.4.10f1 if its Ubiq dependency and Android build checks pass. Target standalone Android ARM64 using IL2CPP and Vulkan. Pin editor and package versions after clean-import and headset verification.

Use Ubiq for room messaging, avatar poses and WebRTC voice. Host a Node room relay on the same LAN for initial acceptance. Configure relay endpoints per deployment. Validate reachability over separate networks and determine whether ICE needs a TURN service. Extend the room service to bind the two admitted slots to connection identities and reject uninvited or excess connections. This admission check also protects room membership and voice setup.

The teacher creates a private session. The room service admits one teacher and one learner. The teacher client acts as the classroom state authority and publishes revisioned snapshots. Commands name a stable organ ID and require the active control grant. Validate sender, grant, input range and revision before accepting updates. The teacher can always revoke a grant. Synchronize frequent transforms separately from discrete state, interpolate remote poses, and send a full snapshot on join or resync. On teacher disconnect, end the classroom. On learner disconnect, release the learner's grant.

Keep locally bundled organ definitions and model assets separate from network state. Give each organ a stable ID, display name, educational description, default pose and layer. Synchronize selection, highlight, detached status and transform in classroom coordinates. Keep microphone, device permissions and local mute separate from teaching authority.

See RESEARCH.md for upstream evidence and comparison.

## Hybrid room implementation

The hybrid viewer uses one Node HTTP/WebSocket authority, serving the existing desktop atlas. WebSocket snapshots contain a revision, anatomy state, permissions and public participants. The server assigns per-room identities and stores reconnect tokens privately. Stable organ IDs describe selection, selected-organ yaw, and highlight. Global yaw, tilt, layer visibility and isolation are shared. Each client's camera remains local.

The Ubiq reference room server and WebRTC signaling model were inspected. The Unity project has no installed Ubiq runtime. This milestone uses the same central rendezvous and pairwise signaling pattern via the classroom endpoint. The Unity client must adapt the live classroom protocol before it can join the same room. The browser mesh supports eight participants per room and keeps media peer-to-peer. Its room authority validates sender membership and destination before forwarding ICE and SDP. See HybridServer/README.md for deployment and limits.

## Science Laboratory integration

The shared HybridServer assigns an immutable classroom type to each room and includes it in joined and snapshot messages. Anatomy remains the default for existing clients. The version 1 classroom capability is required to create or join Science rooms. Room IDs and reconnect tokens still resolve on the same endpoint, and the browser follows the server's classroom type.

Add ScienceLaboratory.unity alongside the anatomy scene. Extract reusable XR rig and room UI behavior without coupling science to the anatomy model. Use a versioned experiment command and a separate science snapshot payload with validated station IDs, parameters, running state, highlights and derived results. Apply the existing teacher and student permission checks to science changes. Reuse station identifiers on the browser and Quest and verify the pendulum end to end before adding optics, virtual chemistry and biology stations.

Maroon's develop checkout is under references/Maroon at c425fa7814bb3d8784df6b447cabf9f9ec0cf9ca. Its experiment scenes are managed through shared GlobalEntities. Pendulum and OpticsSimulations have independent scene and script groups. The README also lists Titration and Catalyst. The repository has no umbrella license and upstream issue 604 remains open. Per-item notices include the Pharion school desk (CC BY 3.0) and pcraven ceiling light (CC0), but no Maroon assets or code were imported. Verify the exact source asset and its complete provenance before any future import.

## Unified browser classroom dashboard

The existing browser entry page owns dashboard navigation and presents the shared room form for the selected classroom. Anatomy data is fetched when its view is opened. A browser join includes expectedClassroom and uses the server's existing type check. The dashboard changes browser navigation and static preview assets. The WebSocket protocol, authority, reconnect tokens and Unity scenes are unchanged.
