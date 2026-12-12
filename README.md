# SkillWeave and SkillWeave VR

SkillWeave is a peer learning website with skill matching, exchanges, courses and session workspaces. The website's **SkillWeave VR** tab opens the shared Anatomy Classroom and Science Laboratory.

| Path | Purpose |
| --- | --- |
| [SkillWeaveWebsite](SkillWeaveWebsite/) | React website, Express API and PostgreSQL schema |
| [HybridServer](HybridServer/) | Shared classroom rooms, roles, reconnection and Anatomy synchronization |
| [DesktopDemo](DesktopDemo/) | Browser classroom dashboard and interactive Anatomy atlas |
| [Assets](Assets/) | Unity Anatomy and Science scenes for Meta Quest 2 |
| [Project presentation](docs/SkillWeave-EDI-Revised.pptx) | Architecture, implementation and test evidence |

## Run the whole project locally

Use Node.js 22 or newer. In the first terminal, run these commands from the repository root.

```powershell
npm ci --prefix HybridServer
npm start --prefix HybridServer
```

In a second terminal at the same root, run the website.

```powershell
npm ci --prefix SkillWeaveWebsite
npm ci --prefix SkillWeaveWebsite/client
npm run dev --prefix SkillWeaveWebsite
```

Open http://localhost:5173/#vr-lab for the integrated VR tab or http://127.0.0.1:8080/ for the standalone dashboard. The website uses an in-memory database by default for local demos. See the [website setup](SkillWeaveWebsite/README.md) for PostgreSQL and deployment.

## Unity and Quest 2

Open the repository root with Unity **6000.4.10f1**. See the [Unity and Quest guide](UNITY_HYBRID.md) for Android builds and USB testing. Browser and Quest participants use the same HybridServer. Science experiments run locally on Quest. Native Quest voice is pending.

See [verification results](TESTING.md) and [asset attribution](ANATOMY_ASSET_AUDIT.md).
