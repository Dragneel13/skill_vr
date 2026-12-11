# skill_vr
SkillShare VR is a hybrid anatomy classroom for Meta Quest 2 and desktop browsers. Both clients share room roles and an interactive BodyParts3D atlas.

## Run locally

1. In the repository, run `npm ci --prefix HybridServer` and then `npm start --prefix HybridServer`.
2. Open the classroom at http://127.0.0.1:8080/.
3. Open the project root with Unity 6000.4.10f1. See [Unity and Quest setup](UNITY_HYBRID.md) for the Android development build and USB testing.

The source was imported from the tested Unity checkpoint `402893b`. See [physical device verification](TESTING.md) and [asset attribution](ANATOMY_ASSET_AUDIT.md). Native Quest voice is pending.
