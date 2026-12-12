import express from 'express';
import { createServer } from 'node:http';
import { addVrDashboard } from './vr-dashboard.js';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { seedDatabase } from './db/seed.js';
import authRoutes from './routes/auth.js';
import matchingRoutes from './routes/matching.js';
import coursesRoutes from './routes/courses.js';
import arrangementsRoutes from './routes/arrangements.js';
import assessmentsRoutes from './routes/assessments.js';
import communityRoutes from './routes/community.js';
import messagesRoutes from './routes/messages.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'skillweave-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/matches', matchingRoutes);
  app.use('/api/courses', coursesRoutes);
  app.use('/api/arrangements', arrangementsRoutes);
  app.use('/api/assessments', assessmentsRoutes);
  app.use('/api/community', communityRoutes);
  app.use('/api/messages', messagesRoutes);

  // Serve built React app in production if present
  const clientDist = path.join(__dirname, '..', 'client', 'dist');
  app.use(express.static(clientDist));

  return app;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  const PORT = process.env.PORT || 4000;
  seedDatabase()
    .then(() => {
      const app = createApp();
      const server = createServer(app);
      addVrDashboard(app, server);
      server.listen(PORT, () => {
        console.log(`SkillWeave API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize database:', err);
      process.exit(1);
    });
}
