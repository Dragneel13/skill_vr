import { Router } from 'express';
import { query } from '../db/index.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

const VERIFICATION_WEIGHT = {
  independently_verified: 25,
  peer_reviewed: 15,
  self_declared: 5,
};

const PROFICIENCY_WEIGHT = {
  expert: 20,
  advanced: 15,
  intermediate: 10,
  beginner: 5,
};

/**
 * Intelligent Skill Matching Engine
 * Finds peers whose offered skills match what the current user wants to learn,
 * and boosts score significantly when there is a reciprocal match (the peer wants
 * to learn a skill the current user can teach).
 */
router.get('/', optionalAuth, async (req, res) => {
  try {
    const userId = req.user?.id || Number(req.query.userId) || null;
    const categoryFilter = req.query.category || null;
    const search = (req.query.q || '').trim().toLowerCase();

    const usersRes = await query(
      `SELECT id, name, headline, bio, location, availability, learning_preferences, verification_tier, reputation_score, role
       FROM users`
    );
    const skillsRes = await query(
      `SELECT us.*, s.name AS skill_name, s.category
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id`
    );

    const skillsByUser = new Map();
    for (const row of skillsRes.rows) {
      if (!skillsByUser.has(row.user_id)) {
        skillsByUser.set(row.user_id, { teach: [], learn: [] });
      }
      skillsByUser.get(row.user_id)[row.direction].push(row);
    }

    const meSkills = userId ? skillsByUser.get(userId) || { teach: [], learn: [] } : { teach: [], learn: [] };
    const myLearnIds = new Set(meSkills.learn.map((s) => s.skill_id));
    const myTeachIds = new Set(meSkills.teach.map((s) => s.skill_id));

    const matches = [];
    for (const peer of usersRes.rows) {
      if (userId && peer.id === userId) continue;

      const peerSkills = skillsByUser.get(peer.id) || { teach: [], learn: [] };

      if (categoryFilter) {
        const hasCat = [...peerSkills.teach, ...peerSkills.learn].some(
          (s) => s.category.toLowerCase() === categoryFilter.toLowerCase()
        );
        if (!hasCat) continue;
      }

      if (search) {
        const text = `${peer.name} ${peer.headline} ${peerSkills.teach.map((s) => s.skill_name).join(' ')}`.toLowerCase();
        if (!text.includes(search)) continue;
      }

      // Compute complementary matches
      const canTeachMe = peerSkills.teach.filter((s) => myLearnIds.has(s.skill_id));
      const wantsToLearnFromMe = peerSkills.learn.filter((s) => myTeachIds.has(s.skill_id));

      let score = Number(peer.reputation_score) * 5;
      for (const s of canTeachMe) {
        score += 35 + (VERIFICATION_WEIGHT[s.verification_status] || 0) + (PROFICIENCY_WEIGHT[s.proficiency_level] || 0);
      }
      for (const s of wantsToLearnFromMe) {
        score += 30; // reciprocal bonus
      }

      const isReciprocal = canTeachMe.length > 0 && wantsToLearnFromMe.length > 0;
      if (isReciprocal) score += 25;

      // If no user context, still rank by verification & reputation
      if (!userId) {
        for (const s of peerSkills.teach) {
          score += (VERIFICATION_WEIGHT[s.verification_status] || 0);
        }
      }

      matches.push({
        peer,
        teach_skills: peerSkills.teach,
        learn_skills: peerSkills.learn,
        can_teach_me: canTeachMe,
        wants_to_learn_from_me: wantsToLearnFromMe,
        is_reciprocal: isReciprocal,
        match_score: Math.min(100, Math.round(score)),
      });
    }

    matches.sort((a, b) => b.match_score - a.match_score);
    res.json({ matches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
