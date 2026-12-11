import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', optionalAuth, async (req, res) => {
  try {
    const assessRes = await query(
      `SELECT a.*, s.name AS skill_name, c.title AS course_title, u.name AS creator_name
       FROM assessments a
       JOIN skills s ON s.id = a.skill_id
       LEFT JOIN courses c ON c.id = a.course_id
       JOIN users u ON u.id = a.creator_id
       ORDER BY a.created_at DESC`
    );

    const subsRes = await query(
      `SELECT sub.*, u.name AS learner_name, a.title AS assessment_title, a.skill_id, s.name AS skill_name
       FROM submissions sub
       JOIN users u ON u.id = sub.learner_id
       JOIN assessments a ON a.id = sub.assessment_id
       JOIN skills s ON s.id = a.skill_id
       ORDER BY sub.created_at DESC`
    );

    const reviewsRes = await query(
      `SELECT pr.*, u.name AS reviewer_name
       FROM peer_reviews pr
       JOIN users u ON u.id = pr.reviewer_id
       ORDER BY pr.created_at DESC`
    );

    const reviewsBySub = new Map();
    for (const r of reviewsRes.rows) {
      if (!reviewsBySub.has(r.submission_id)) reviewsBySub.set(r.submission_id, []);
      reviewsBySub.get(r.submission_id).push({
        ...r,
        rubric_scores: JSON.parse(r.rubric_scores_json || '{}'),
      });
    }

    const assessments = assessRes.rows.map((a) => ({
      ...a,
      rubric: JSON.parse(a.rubric_json || '[]'),
    }));

    const submissions = subsRes.rows.map((s) => ({
      ...s,
      reviews: reviewsBySub.get(s.id) || [],
    }));

    res.json({ assessments, submissions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const { course_id = null, skill_id, title, project_brief, rubric = [], passing_score = 70 } = req.body;
    if (!skill_id || !title || !project_brief) {
      return res.status(400).json({ error: 'skill_id, title, and project_brief are required' });
    }
    const result = await query(
      `INSERT INTO assessments (course_id, skill_id, creator_id, title, project_brief, rubric_json, passing_score)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [course_id, skill_id, req.user.id, title, project_brief, JSON.stringify(rubric), passing_score]
    );
    res.status(201).json({ assessment: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/submit', requireAuth, async (req, res) => {
  try {
    const { artifact_url = '', summary } = req.body;
    if (!summary) return res.status(400).json({ error: 'summary is required' });

    const assessRes = await query('SELECT id FROM assessments WHERE id = $1', [req.params.id]);
    if (assessRes.rows.length === 0) return res.status(404).json({ error: 'Assessment not found' });

    const result = await query(
      `INSERT INTO submissions (assessment_id, learner_id, artifact_url, summary, status)
       VALUES ($1,$2,$3,$4,'submitted') RETURNING *`,
      [req.params.id, req.user.id, artifact_url, summary]
    );
    res.status(201).json({ submission: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/submissions/:subId/review', requireAuth, async (req, res) => {
  try {
    const { rubric_scores = {}, feedback, reviewer_role = 'peer' } = req.body;
    if (!feedback) return res.status(400).json({ error: 'feedback is required' });

    const subRes = await query(
      `SELECT sub.*, a.passing_score, a.skill_id
       FROM submissions sub
       JOIN assessments a ON a.id = sub.assessment_id
       WHERE sub.id = $1`,
      [req.params.subId]
    );
    if (subRes.rows.length === 0) return res.status(404).json({ error: 'Submission not found' });
    const sub = subRes.rows[0];

    if (sub.learner_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot review your own submission' });
    }

    const totalScore = Object.values(rubric_scores).reduce((sum, v) => sum + Number(v || 0), 0);
    const safeRole = ['peer', 'mentor', 'org_evaluator'].includes(reviewer_role) ? reviewer_role : 'peer';

    await query(
      `INSERT INTO peer_reviews (submission_id, reviewer_id, reviewer_role, rubric_scores_json, total_score, feedback)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (submission_id, reviewer_id)
       DO UPDATE SET rubric_scores_json = EXCLUDED.rubric_scores_json, total_score = EXCLUDED.total_score, feedback = EXCLUDED.feedback`,
      [sub.id, req.user.id, safeRole, JSON.stringify(rubric_scores), totalScore, feedback]
    );

    const allReviews = await query('SELECT total_score, reviewer_role FROM peer_reviews WHERE submission_id = $1', [sub.id]);
    const avgScore =
      allReviews.rows.reduce((acc, r) => acc + Number(r.total_score), 0) / allReviews.rows.length;

    const hasIndependent = allReviews.rows.some(
      (r) => ['mentor', 'org_evaluator'].includes(r.reviewer_role) && Number(r.total_score) >= sub.passing_score
    );
    const newStatus =
      avgScore >= sub.passing_score
        ? hasIndependent
          ? 'verified'
          : 'peer_reviewed'
        : 'needs_revision';

    await query('UPDATE submissions SET avg_score = $1, status = $2 WHERE id = $3', [
      avgScore.toFixed(2),
      newStatus,
      sub.id,
    ]);

    // Upgrade or record learner's competency verification tier on that skill
    if (newStatus === 'verified' || newStatus === 'peer_reviewed') {
      const targetVerification = newStatus === 'verified' ? 'independently_verified' : 'peer_reviewed';
      const existingSkill = await query(
        `SELECT id, verification_status FROM user_skills WHERE user_id = $1 AND skill_id = $2 AND direction = 'teach'`,
        [sub.learner_id, sub.skill_id]
      );
      if (existingSkill.rows.length > 0) {
        if (existingSkill.rows[0].verification_status !== 'independently_verified') {
          await query('UPDATE user_skills SET verification_status = $1 WHERE id = $2', [
            targetVerification,
            existingSkill.rows[0].id,
          ]);
        }
      } else {
        await query(
          `INSERT INTO user_skills (user_id, skill_id, direction, proficiency_level, verification_status, notes)
           VALUES ($1,$2,'teach','intermediate',$3,'Verified via practical competency assessment')`,
          [sub.learner_id, sub.skill_id, targetVerification]
        );
      }
    }

    res.status(201).json({ avg_score: Number(avgScore.toFixed(2)), status: newStatus });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/portfolio/:userId', async (req, res) => {
  try {
    const userRes = await query(
      `SELECT id, name, headline, verification_tier, reputation_score FROM users WHERE id = $1`,
      [req.params.userId]
    );
    if (userRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });

    const skillsRes = await query(
      `SELECT us.*, s.name AS skill_name, s.category
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id
       WHERE us.user_id = $1 AND us.direction = 'teach'`,
      [req.params.userId]
    );

    const projectsRes = await query(
      `SELECT sub.*, a.title AS assessment_title, s.name AS skill_name
       FROM submissions sub
       JOIN assessments a ON a.id = sub.assessment_id
       JOIN skills s ON s.id = a.skill_id
       WHERE sub.learner_id = $1
       ORDER BY sub.created_at DESC`,
      [req.params.userId]
    );

    res.json({
      user: userRes.rows[0],
      competencies: skillsRes.rows,
      verified_projects: projectsRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
