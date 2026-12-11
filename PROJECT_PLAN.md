# SKILLSHARE VR project plan

Build a standalone Android APK for two Meta Quest 2 participants in one anatomy classroom. The teacher creates a room and shares a code. The learner joins from the headset. Both see synchronized head and controller poses and communicate by real-time voice with mute. The teacher can point, select, highlight and manipulate organs, grant or revoke learner interaction, and transfer control.

The classroom includes a complete body, skeleton, brain, heart, lungs, liver, kidneys, stomach, other major organs and a muscular layer where suitable. Participants can examine structures, read educational descriptions, rotate, scale and separate organs from the body. Use licensed, optimized assets or identifiable modular placeholders.

Controller UI covers welcome, role selection, room creation and joining, room code, classroom, organ selection and information, voice controls and leaving. The session handles full rooms, disconnects and clean re-entry.

| Milestone | Deliverable and exit check |
| --- | --- |
| 1. Research | Compare source repositories, licenses and toolchain. Present recommendation and wait for approval. |
| 2. Basic VR | Install matching Android components, resolve and pin Unity packages, build a URP classroom with locomotion and ray/direct controller interaction, sideload and launch a test APK on Quest 2. |
| 3. Multiplayer | Run a Ubiq relay and connect two clients by private room code. Validate room capacity, head and hand poses, leaving and session teardown. |
| 4. Anatomy | Import licensed named meshes, display organ information, and replicate selection, highlight, transform, scale and detachment. Validate state after late join. |
| 5. Roles | Implement teacher-owned permissions and control transfer. Verify grant, revoke, invalid sender handling and disconnect during manipulation. |
| 6. Voice | Integrate spatial voice and mute. Verify both directions, mic denial and representative network paths. Resolve Android and NAT feasibility early in the approved build sequence. |
| 7. Integration | Profile on Quest 2, optimize assets and rendering, fix integration defects, produce and document the final APK. |
| 8. Hardware acceptance | Two physical Quest 2 headsets complete the end-to-end teaching session, including reconnect and voice, with evidence logged in TESTING.md. |

Completion requires a reproducible APK, two-person hardware acceptance and setup instructions covering installation, room service and classroom use.
