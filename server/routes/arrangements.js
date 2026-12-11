import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

function parseArrangement(row) {
  return {
    ...row,
    session_goals: JSON.parse(row.session_goals_json || '[]'),
    deliverables: JSON.parse(row.deliverables_json || '[]'),
  };
}

router.get('/', requireAuth, async (req, res) => {
  try {
    const arrRes = await query(
      `SELECT la.*,
              req_u.name AS requester_name,
              prov_u.name AS provider_name,
              rs.name AS requested_skill_name,
              os.name AS offered_skill_name
       FROM learning_arrangements la
       JOIN users req_u ON req_u.id = la.requester_id
       JOIN users prov_u ON prov_u.id = la.provider_id
       LEFT JOIN skills rs ON rs.id = la.requested_skill_id
       LEFT JOIN skills os ON os.id = la.offered_skill_id
       WHERE la.requester_id = $1 OR la.provider_id = $1
       ORDER BY la.created_at DESC`,
      [req.user.id]
    );

    const revRes = await query(
      `SELECT ar.*, u.name AS reviewer_name
       FROM arrangement_reviews ar
       JOIN users u ON u.id = ar.reviewer_id`
    );
    const reviewsByArr = new Map();
    for (const r of revRes.rows) {
      if (!reviewsByArr.has(r.arrangement_id)) reviewsByArr.set(r.arrangement_id, []);
      reviewsByArr.get(r.arrangement_id).push(r);
    }

    const txRes = await query(
      `SELECT * FROM credit_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [req.user.id]
    );

    const userRes = await query('SELECT credit_balance FROM users WHERE id = $1', [req.user.id]);

    res.json({
      arrangements: arrRes.rows.map((row) => ({
        ...parseArrangement(row),
        reviews: reviewsByArr.get(row.id) || [],
      })),
      transactions: txRes.rows,
      credit_balance: userRes.rows[0]?.credit_balance ?? 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      provider_id,
      requested_skill_id = null,
      offered_skill_id = null,
      arrangement_type = 'credits',
      credit_amount = 15,
      cash_amount_usd = 0,
      scheduled_at = null,
      duration_minutes = 60,
      notes = '',
    } = req.body;

    if (!provider_id || Number(provider_id) === req.user.id) {
      return res.status(400).json({ error: 'Valid provider_id (different from yourself) is required' });
    }
    if (!['paid', 'free', 'direct_exchange', 'credits'].includes(arrangement_type)) {
      return res.status(400).json({ error: 'Invalid arrangement_type' });
    }

    const defaultGoals = JSON.stringify([
      { id: 'g1', text: 'Align on core learning goal & baseline level', done: false },
      { id: 'g2', text: 'Complete hands-on walkthrough / pairing exercise', done: false },
      { id: 'g3', text: 'Define next-step practice action items', done: false },
    ]);

    const creditsNeeded = arrangement_type === 'credits' ? Number(credit_amount) : 0;
    if (creditsNeeded > 0) {
      const balRes = await query('SELECT credit_balance FROM users WHERE id = $1', [req.user.id]);
      const balance = balRes.rows[0].credit_balance;
      if (balance < creditsNeeded) {
        return res.status(400).json({ error: `Insufficient credits. Need ${creditsNeeded}, have ${balance}.` });
      }
      const newBal = balance - creditsNeeded;
      await query('UPDATE users SET credit_balance = $1 WHERE id = $2', [newBal, req.user.id]);
      const arrRes = await query(
        `INSERT INTO learning_arrangements (requester_id, provider_id, requested_skill_id, offered_skill_id, arrangement_type, credit_amount, cash_amount_usd, scheduled_at, duration_minutes, session_goals_json, notes, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'pending') RETURNING *`,
        [req.user.id, provider_id, requested_skill_id, offered_skill_id, arrangement_type, creditsNeeded, cash_amount_usd, scheduled_at || null, duration_minutes, defaultGoals, notes]
      );
      await query(
        `INSERT INTO credit_transactions (user_id, related_arrangement_id, tx_type, amount, balance_after, description)
         VALUES ($1, $2, 'escrow_hold', $3, $4, $5)`,
        [req.user.id, arrRes.rows[0].id, -creditsNeeded, newBal, `Credits held in escrow for session #${arrRes.rows[0].id}`]
      );
      return res.status(201).json({ arrangement: parseArrangement(arrRes.rows[0]) });
    }

    const arrRes = await query(
      `INSERT INTO learning_arrangements (requester_id, provider_id, requested_skill_id, offered_skill_id, arrangement_type, credit_amount, cash_amount_usd, scheduled_at, duration_minutes, session_goals_json, notes, status)
       VALUES ($1,$2,$3,$4,$5,0,$6,$7,$8,$9,$10,'pending') RETURNING *`,
      [req.user.id, provider_id, requested_skill_id, offered_skill_id, arrangement_type, cash_amount_usd, scheduled_at || null, duration_minutes, defaultGoals, notes]
    );
    res.status(201).json({ arrangement: parseArrangement(arrRes.rows[0]) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/session', requireAuth, async (req, res) => {
  try {
    const arrRes = await query('SELECT * FROM learning_arrangements WHERE id = $1', [req.params.id]);
    if (arrRes.rows.length === 0) return res.status(404).json({ error: 'Arrangement not found' });
    const arr = arrRes.rows[0];
    if (arr.requester_id !== req.user.id && arr.provider_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const {
      scheduled_at,
      duration_minutes,
      meeting_link,
      prep_materials,
      session_goals,
      deliverables,
      action_items,
      meeting_notes,
    } = req.body;

    const updated = await query(
      `UPDATE learning_arrangements
       SET scheduled_at = COALESCE($1, scheduled_at),
           duration_minutes = COALESCE($2, duration_minutes),
           meeting_link = COALESCE($3, meeting_link),
           prep_materials = COALESCE($4, prep_materials),
           session_goals_json = COALESCE($5, session_goals_json),
           deliverables_json = COALESCE($6, deliverables_json),
           action_items = COALESCE($7, action_items),
           meeting_notes = COALESCE($8, meeting_notes)
       WHERE id = $9 RETURNING *`,
      [
        scheduled_at !== undefined ? scheduled_at || null : null,
        duration_minutes !== undefined ? Number(duration_minutes) : null,
        meeting_link !== undefined ? meeting_link : null,
        prep_materials !== undefined ? prep_materials : null,
        session_goals !== undefined ? JSON.stringify(session_goals) : null,
        deliverables !== undefined ? JSON.stringify(deliverables) : null,
        action_items !== undefined ? action_items : null,
        meeting_notes !== undefined ? meeting_notes : null,
        arr.id,
      ]
    );

    res.json({ arrangement: parseArrangement(updated.rows[0]) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/notes', requireAuth, async (req, res) => {
  try {
    const { meeting_notes = '' } = req.body;
    const arrRes = await query('SELECT * FROM learning_arrangements WHERE id = $1', [req.params.id]);
    if (arrRes.rows.length === 0) return res.status(404).json({ error: 'Arrangement not found' });
    const arr = arrRes.rows[0];
    if (arr.requester_id !== req.user.id && arr.provider_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }
    const updated = await query(
      'UPDATE learning_arrangements SET meeting_notes = $1 WHERE id = $2 RETURNING *',
      [meeting_notes, arr.id]
    );
    res.json({ arrangement: parseArrangement(updated.rows[0]) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/status', requireAuth, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['accepted', 'completed', 'cancelled', 'disputed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const arrRes = await query('SELECT * FROM learning_arrangements WHERE id = $1', [req.params.id]);
    if (arrRes.rows.length === 0) return res.status(404).json({ error: 'Arrangement not found' });
    const arr = arrRes.rows[0];

    if (arr.requester_id !== req.user.id && arr.provider_id !== req.user.id && req.user.role !== 'moderator') {
      return res.status(403).json({ error: 'Not authorized for this arrangement' });
    }

    // Auto-provision live room link when proposal is accepted
    let nextMeetingLink = arr.meeting_link;
    if (status === 'accepted' && !nextMeetingLink) {
      nextMeetingLink = `https://meet.jit.si/skillweave-session-${arr.id}-${Date.now().toString(36)}`;
    }

    if (status === 'completed' && arr.status !== 'completed' && arr.arrangement_type === 'credits' && arr.credit_amount > 0) {
      const provRes = await query('SELECT credit_balance FROM users WHERE id = $1', [arr.provider_id]);
      const newProvBal = provRes.rows[0].credit_balance + arr.credit_amount;
      await query('UPDATE users SET credit_balance = $1 WHERE id = $2', [newProvBal, arr.provider_id]);
      await query(
        `INSERT INTO credit_transactions (user_id, related_arrangement_id, tx_type, amount, balance_after, description)
         VALUES ($1, $2, 'earned_teaching', $3, $4, $5)`,
        [arr.provider_id, arr.id, arr.credit_amount, newProvBal, `Earned teaching credits from session #${arr.id}`]
      );
    }

    if (status === 'cancelled' && ['pending', 'accepted', 'disputed'].includes(arr.status) && arr.arrangement_type === 'credits' && arr.credit_amount > 0) {
      const reqRes = await query('SELECT credit_balance FROM users WHERE id = $1', [arr.requester_id]);
      const newReqBal = reqRes.rows[0].credit_balance + arr.credit_amount;
      await query('UPDATE users SET credit_balance = $1 WHERE id = $2', [newReqBal, arr.requester_id]);
      await query(
        `INSERT INTO credit_transactions (user_id, related_arrangement_id, tx_type, amount, balance_after, description)
         VALUES ($1, $2, 'refund', $3, $4, $5)`,
        [arr.requester_id, arr.id, arr.credit_amount, newReqBal, `Escrow refund for cancelled session #${arr.id}`]
      );
    }

    const updated = await query(
      'UPDATE learning_arrangements SET status = $1, meeting_link = $2 WHERE id = $3 RETURNING *',
      [status, nextMeetingLink || '', arr.id]
    );
    res.json({ arrangement: parseArrangement(updated.rows[0]) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/review', requireAuth, async (req, res) => {
  try {
    const { rating, feedback = '' } = req.body;
    const numericRating = Number(rating);
    if (!numericRating || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: 'rating between 1 and 5 is required' });
    }

    const arrRes = await query('SELECT * FROM learning_arrangements WHERE id = $1', [req.params.id]);
    if (arrRes.rows.length === 0) return res.status(404).json({ error: 'Arrangement not found' });
    const arr = arrRes.rows[0];

    if (arr.requester_id !== req.user.id && arr.provider_id !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to review this session' });
    }

    const revieweeId = arr.requester_id === req.user.id ? arr.provider_id : arr.requester_id;

    await query(
      `INSERT INTO arrangement_reviews (arrangement_id, reviewer_id, reviewee_id, rating, feedback)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (arrangement_id, reviewer_id)
       DO UPDATE SET rating = EXCLUDED.rating, feedback = EXCLUDED.feedback`,
      [arr.id, req.user.id, revieweeId, numericRating, feedback]
    );

    const allRevs = await query('SELECT rating FROM arrangement_reviews WHERE reviewee_id = $1', [revieweeId]);
    const avg = allRevs.rows.reduce((sum, r) => sum + Number(r.rating), 0) / allRevs.rows.length;
    await query('UPDATE users SET reputation_score = $1 WHERE id = $2', [avg.toFixed(2), revieweeId]);

    res.status(201).json({ reviewee_id: revieweeId, reputation_score: Number(avg.toFixed(2)) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
