# SkillWeave — Unified Peer-to-Peer Skill Exchange & Learning Ecosystem

A full-stack **React + Node.js + PostgreSQL** platform where every individual can simultaneously be a learner and an instructor, exchange skills directly or via community credits, publish structured courses, and build verifiable competency portfolios.

## Architecture

- **Frontend (`client/`)**: React 19 + Vite + Lucide Icons
  - **Peer Matching (`MatchBoard.jsx`)**: Reciprocal skill matching engine ranking complementary teach/learn pairs.
  - **Marketplace (`Marketplace.jsx`)**: Structured courses, learning paths, interactive previews, and multi-mode enrollment (free, credits, skill exchange, paid).
  - **Exchanges & Credits (`ExchangeLedger.jsx`)**: Escrow-protected credit ledger and learning arrangement lifecycle (`pending` -> `accepted` -> `completed` / `cancelled` / `disputed`).
  - **Competency & Rubrics (`CompetencyHub.jsx`)**: Practical milestone projects, structured rubric peer/mentor evaluations, and verifiable skill portfolios (`self_declared`, `peer_reviewed`, `independently_verified`).
  - **Community & Orgs (`CommunityOrgs.jsx`)**: Study groups, collaborative projects, organization training dashboards, and trust/moderation reporting.
  - **Dynamic Profile (`ProfilePanel.jsx`)**: Teach/learn skill declarations, proficiency, availability, and learning preferences.
- **Backend (`server/`)**: Node.js + Express + JWT Auth + PostgreSQL (`pg`)
  - Normalized PostgreSQL schema in `server/db/schema.sql`.
  - Automatic `pg-mem` embedded PostgreSQL fallback when `USE_IN_MEMORY_DB=true` or `DATABASE_URL` is not set, enabling zero-config local runs and automated tests.

## Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   npm --prefix client install
   ```
2. **Start PostgreSQL (optional, via Docker)**:
   ```bash
   docker compose up -d
   ```
   Or copy `.env.example` to `.env` and leave `USE_IN_MEMORY_DB=true` for zero-config embedded PostgreSQL.
3. **Run dev servers (API on `:4000`, React on `:5173`)**:
   ```bash
   npm run dev
   ```
4. **Run automated integration tests**:
   ```bash
   npm test
   ```
5. **Build production frontend**:
   ```bash
   npm run build
   ```

## Demo Accounts
- `maya@skillweave.dev` / `password123` (Full-Stack Engineer & Mentor)
- `mateo@skillweave.dev` / `password123` (Product Designer — reciprocal match with Maya)
- `priya@skillweave.dev` / `password123` (Data Scientist & Applied ML)
- `elena@skillweave.dev` / `password123` (Organization Admin — OpenCraft Academy)
- `liam@skillweave.dev` / `password123` (Community Trust Moderator)

## SkillWeave VR

The **SkillWeave VR** tab embeds the live Anatomy and Science dashboard from
[SkillShare VR](https://github.com/Dragneel13/skill_vr). It uses SkillShare VR's
room IDs, roles and reconnect workflow. Science experiments run in the Quest
app. Browser participants can use the room controls and roster.

For local development, start HybridServer from the combined repository root. See the [root README](../README.md) for the full startup sequence.

```powershell
npm ci --prefix HybridServer
npm start --prefix HybridServer
```

Run SkillWeave with **npm run dev** and open http://localhost:5173/#vr-lab.
SkillWeave proxies to http://127.0.0.1:8080 by default. Set
`SKILLSHARE_VR_URL` before starting SkillWeave if HybridServer is elsewhere.

In production, configure `SKILLSHARE_VR_URL` as the HybridServer's internal
base URL and expose SkillWeave through HTTPS. Forward WebSocket upgrades on
`/classroom` and preserve the public Host and Origin headers. The dashboard
is served under `/skillshare-vr/`. Browser participants and Quest clients must
reach the same HybridServer instance to share a room.
