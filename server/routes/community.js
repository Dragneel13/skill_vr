import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';

const router = Router();

// --- Community Threads ---
router.get('/threads', async (req, res) => {
  try {
    const threadsRes = await query(
      `SELECT ct.*, u.name AS author_name, u.verification_tier AS author_verification, s.name AS skill_name
       FROM community_threads ct
       JOIN users u ON u.id = ct.author_id
       LEFT JOIN skills s ON s.id = ct.skill_id
       ORDER BY ct.created_at DESC`
    );
    const repliesRes = await query(
      `SELECT tr.*, u.name AS author_name
       FROM thread_replies tr
       JOIN users u ON u.id = tr.author_id
       ORDER BY tr.created_at ASC`
    );
    const repliesByThread = new Map();
    for (const r of repliesRes.rows) {
      if (!repliesByThread.has(r.thread_id)) repliesByThread.set(r.thread_id, []);
      repliesByThread.get(r.thread_id).push(r);
    }
    const threads = threadsRes.rows.map((t) => ({
      ...t,
      replies: repliesByThread.get(t.id) || [],
    }));
    res.json({ threads });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/threads', requireAuth, async (req, res) => {
  try {
    const { title, body, thread_type = 'discussion', skill_id = null } = req.body;
    if (!title || !body) return res.status(400).json({ error: 'title and body are required' });
    const result = await query(
      `INSERT INTO community_threads (author_id, skill_id, thread_type, title, body)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.user.id, skill_id, thread_type, title, body]
    );
    res.status(201).json({ thread: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/threads/:id/replies', requireAuth, async (req, res) => {
  try {
    const { body } = req.body;
    if (!body) return res.status(400).json({ error: 'body is required' });
    const result = await query(
      `INSERT INTO thread_replies (thread_id, author_id, body) VALUES ($1,$2,$3) RETURNING *`,
      [req.params.id, req.user.id, body]
    );
    res.status(201).json({ reply: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Organizations ---
router.get('/organizations', async (req, res) => {
  try {
    const orgsRes = await query('SELECT * FROM organizations ORDER BY created_at DESC');
    const membersRes = await query('SELECT org_id FROM org_members');
    const coursesRes = await query('SELECT org_id FROM courses WHERE org_id IS NOT NULL');

    const memberCounts = new Map();
    for (const m of membersRes.rows) {
      memberCounts.set(m.org_id, (memberCounts.get(m.org_id) || 0) + 1);
    }
    const courseCounts = new Map();
    for (const c of coursesRes.rows) {
      courseCounts.set(c.org_id, (courseCounts.get(c.org_id) || 0) + 1);
    }

    const organizations = orgsRes.rows.map((o) => ({
      ...o,
      member_count: memberCounts.get(o.id) || 0,
      course_count: courseCounts.get(o.id) || 0,
    }));
    res.json({ organizations });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/organizations', requireAuth, async (req, res) => {
  try {
    const { name, org_type = 'community', description = '' } = req.body;
    if (!name) return res.status(400).json({ error: 'Organization name is required' });
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const orgRes = await query(
      `INSERT INTO organizations (name, slug, org_type, description, created_by)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [name, slug, org_type, description, req.user.id]
    );
    await query(
      `INSERT INTO org_members (org_id, user_id, org_role) VALUES ($1,$2,'admin')`,
      [orgRes.rows[0].id, req.user.id]
    );
    res.status(201).json({ organization: orgRes.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/organizations/:id/dashboard', optionalAuth, async (req, res) => {
  try {
    const orgRes = await query('SELECT * FROM organizations WHERE id = $1', [req.params.id]);
    if (orgRes.rows.length === 0) return res.status(404).json({ error: 'Organization not found' });

    const membersRes = await query(
      `SELECT om.org_role, om.joined_at, u.id, u.name, u.email, u.verification_tier, u.reputation_score
       FROM org_members om
       JOIN users u ON u.id = om.user_id
       WHERE om.org_id = $1`,
      [req.params.id]
    );

    const coursesRes = await query('SELECT * FROM courses WHERE org_id = $1', [req.params.id]);
    const enrollRes = await query('SELECT course_id FROM enrollments');
    const enrollCounts = new Map();
    for (const e of enrollRes.rows) {
      enrollCounts.set(e.course_id, (enrollCounts.get(e.course_id) || 0) + 1);
    }

    res.json({
      organization: orgRes.rows[0],
      members: membersRes.rows,
      courses: coursesRes.rows.map((c) => ({
        ...c,
        enrollment_count: enrollCounts.get(c.id) || 0,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/organizations/:id/members', requireAuth, async (req, res) => {
  try {
    const { email, org_role = 'learner' } = req.body;
    if (!email) return res.status(400).json({ error: 'Member email is required' });
    const safeRole = ['admin', 'instructor', 'learner'].includes(org_role) ? org_role : 'learner';

    const userRes = await query('SELECT id, name, email FROM users WHERE email = $1', [email.trim().toLowerCase()]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: `No registered user found with email ${email}` });
    }
    const targetUser = userRes.rows[0];
    await query(
      `INSERT INTO org_members (org_id, user_id, org_role)
       VALUES ($1,$2,$3)
       ON CONFLICT (org_id, user_id) DO UPDATE SET org_role = EXCLUDED.org_role`,
      [req.params.id, targetUser.id, safeRole]
    );
    res.status(201).json({ member: { ...targetUser, org_role: safeRole } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Trust & Safety Reports ---
router.get('/reports', async (req, res) => {
  try {
    const reportsRes = await query(
      `SELECT tr.*, u.name AS reporter_name
       FROM trust_reports tr
       JOIN users u ON u.id = tr.reporter_id
       ORDER BY tr.created_at DESC`
    );
    res.json({ reports: reportsRes.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/reports', requireAuth, async (req, res) => {
  try {
    const { target_type, target_id, reason, details } = req.body;
    if (!target_type || !target_id || !reason || !details) {
      return res.status(400).json({ error: 'target_type, target_id, reason, and details are required' });
    }
    const result = await query(
      `INSERT INTO trust_reports (reporter_id, target_type, target_id, reason, details)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.user.id, target_type, target_id, reason, details]
    );
    res.status(201).json({ report: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/reports/:id', requireAuth, async (req, res) => {
  try {
    const { status = 'resolved', resolution_notes = '' } = req.body;
    const result = await query(
      `UPDATE trust_reports SET status = $1, resolution_notes = $2 WHERE id = $3 RETURNING *`,
      [status, resolution_notes, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Report not found' });
    res.json({ report: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
