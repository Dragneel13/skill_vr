import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const msgsRes = await query(
      `SELECT m.*,
              su.name AS sender_name, su.headline AS sender_headline,
              ru.name AS recipient_name, ru.headline AS recipient_headline
       FROM messages m
       JOIN users su ON su.id = m.sender_id
       JOIN users ru ON ru.id = m.recipient_id
       WHERE m.sender_id = $1 OR m.recipient_id = $1
       ORDER BY m.created_at DESC`,
      [req.user.id]
    );

    const convMap = new Map();
    let unreadTotal = 0;

    for (const m of msgsRes.rows) {
      const isMeSender = m.sender_id === req.user.id;
      const peerId = isMeSender ? m.recipient_id : m.sender_id;
      const peerName = isMeSender ? m.recipient_name : m.sender_name;
      const peerHeadline = isMeSender ? m.recipient_headline : m.sender_headline;
      const isUnread = !isMeSender && !m.is_read;
      if (isUnread) unreadTotal += 1;

      if (!convMap.has(peerId)) {
        convMap.set(peerId, {
          peer_id: peerId,
          peer_name: peerName,
          peer_headline: peerHeadline,
          last_message: m.body,
          last_at: m.created_at,
          unread_count: isUnread ? 1 : 0,
        });
      } else if (isUnread) {
        convMap.get(peerId).unread_count += 1;
      }
    }

    res.json({
      conversations: Array.from(convMap.values()),
      unread_total: unreadTotal,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/thread/:peerId', requireAuth, async (req, res) => {
  try {
    const peerId = Number(req.params.peerId);
    const peerRes = await query(
      'SELECT id, name, headline, availability, verification_tier, location FROM users WHERE id = $1',
      [peerId]
    );
    if (peerRes.rows.length === 0) return res.status(404).json({ error: 'Peer not found' });

    await query(
      'UPDATE messages SET is_read = TRUE WHERE sender_id = $1 AND recipient_id = $2 AND is_read = FALSE',
      [peerId, req.user.id]
    );

    const msgsRes = await query(
      `SELECT m.*, su.name AS sender_name
       FROM messages m
       JOIN users su ON su.id = m.sender_id
       WHERE (m.sender_id = $1 AND m.recipient_id = $2)
          OR (m.sender_id = $2 AND m.recipient_id = $1)
       ORDER BY m.created_at ASC, m.id ASC`,
      [req.user.id, peerId]
    );

    const arrRes = await query(
      `SELECT la.*, rs.name AS requested_skill_name, os.name AS offered_skill_name
       FROM learning_arrangements la
       LEFT JOIN skills rs ON rs.id = la.requested_skill_id
       LEFT JOIN skills os ON os.id = la.offered_skill_id
       WHERE (la.requester_id = $1 AND la.provider_id = $2)
          OR (la.requester_id = $2 AND la.provider_id = $1)
       ORDER BY la.created_at DESC`,
      [req.user.id, peerId]
    );

    res.json({
      peer: peerRes.rows[0],
      messages: msgsRes.rows,
      arrangements: arrRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const { recipient_id, body, arrangement_id = null } = req.body;
    if (!recipient_id || !body || !body.trim()) {
      return res.status(400).json({ error: 'recipient_id and non-empty body are required' });
    }
    if (Number(recipient_id) === req.user.id) {
      return res.status(400).json({ error: 'Cannot message yourself' });
    }

    const inserted = await query(
      `INSERT INTO messages (sender_id, recipient_id, arrangement_id, body)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [req.user.id, Number(recipient_id), arrangement_id, body.trim()]
    );
    res.status(201).json({ message: inserted.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
