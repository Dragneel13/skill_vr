import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db/index.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role = 'individual', headline = '', bio = '', location = 'Remote' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    const existing = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const safeRole = ['individual', 'org_admin'].includes(role) ? role : 'individual';
    const result = await query(
      `INSERT INTO users (name, email, password_hash, role, headline, bio, location, credit_balance)
       VALUES ($1,$2,$3,$4,$5,$6,$7,50)
       RETURNING id, name, email, role, headline, bio, location, availability, learning_preferences, verification_tier, reputation_score, credit_balance, created_at`,
      [name, email.toLowerCase(), passwordHash, safeRole, headline, bio, location]
    );
    const user = result.rows[0];
    await query(
      `INSERT INTO credit_transactions (user_id, tx_type, amount, balance_after, description)
       VALUES ($1, 'signup_bonus', 50, 50, 'Welcome community starter credits')`,
      [user.id]
    );
    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const result = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const { password_hash, ...safeUser } = user;
    const token = signToken(safeUser);
    res.json({ token, user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const userRes = await query(
      `SELECT id, name, email, role, headline, bio, location, availability, learning_preferences, verification_tier, reputation_score, credit_balance, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (userRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });

    const skillsRes = await query(
      `SELECT us.*, s.name AS skill_name, s.category
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id
       WHERE us.user_id = $1
       ORDER BY us.direction, s.name`,
      [req.user.id]
    );

    res.json({ user: userRes.rows[0], skills: skillsRes.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/me', requireAuth, async (req, res) => {
  try {
    const { name, headline, bio, location, availability, learning_preferences } = req.body;
    const result = await query(
      `UPDATE users
       SET name = COALESCE($1, name),
           headline = COALESCE($2, headline),
           bio = COALESCE($3, bio),
           location = COALESCE($4, location),
           availability = COALESCE($5, availability),
           learning_preferences = COALESCE($6, learning_preferences)
       WHERE id = $7
       RETURNING id, name, email, role, headline, bio, location, availability, learning_preferences, verification_tier, reputation_score, credit_balance`,
      [name, headline, bio, location, availability, learning_preferences, req.user.id]
    );
    res.json({ user: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/skills-catalog', async (req, res) => {
  try {
    const result = await query('SELECT * FROM skills ORDER BY category, name');
    res.json({ skills: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/me/skills', requireAuth, async (req, res) => {
  try {
    const {
      skill_id,
      skill_name,
      category = 'General',
      direction,
      proficiency_level = 'intermediate',
      years_experience = 1,
      hourly_rate_credits = 15,
      hourly_rate_usd = 0,
      notes = '',
    } = req.body;

    if (!['teach', 'learn'].includes(direction)) {
      return res.status(400).json({ error: 'direction must be teach or learn' });
    }

    let resolvedSkillId = skill_id;
    if (!resolvedSkillId && skill_name) {
      const existing = await query('SELECT id FROM skills WHERE LOWER(name) = LOWER($1)', [skill_name.trim()]);
      if (existing.rows.length > 0) {
        resolvedSkillId = existing.rows[0].id;
      } else {
        const created = await query(
          'INSERT INTO skills (name, category) VALUES ($1, $2) RETURNING id',
          [skill_name.trim(), category]
        );
        resolvedSkillId = created.rows[0].id;
      }
    }

    if (!resolvedSkillId) {
      return res.status(400).json({ error: 'skill_id or skill_name is required' });
    }

    const result = await query(
      `INSERT INTO user_skills (user_id, skill_id, direction, proficiency_level, years_experience, hourly_rate_credits, hourly_rate_usd, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (user_id, skill_id, direction)
       DO UPDATE SET proficiency_level = EXCLUDED.proficiency_level,
                     years_experience = EXCLUDED.years_experience,
                     hourly_rate_credits = EXCLUDED.hourly_rate_credits,
                     hourly_rate_usd = EXCLUDED.hourly_rate_usd,
                     notes = EXCLUDED.notes
       RETURNING *`,
      [req.user.id, resolvedSkillId, direction, proficiency_level, years_experience, hourly_rate_credits, hourly_rate_usd, notes]
    );
    res.status(201).json({ user_skill: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/me/skills/:id', requireAuth, async (req, res) => {
  try {
    await query('DELETE FROM user_skills WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
