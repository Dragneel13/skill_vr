import { useState, useEffect } from 'react';
import { ArrowLeftRight, Sparkles, Star, MapPin, Clock, Send, MessageSquare } from 'lucide-react';
import { api } from '../api.js';

export function MatchBoard({ user, skillsCatalog, onRequireAuth, onNotice, onOpenChat }) {
  const [matches, setMatches] = useState([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [proposePeer, setProposePeer] = useState(null);
  const [form, setForm] = useState({
    arrangement_type: 'direct_exchange',
    requested_skill_id: '',
    offered_skill_id: '',
    credit_amount: 20,
    cash_amount_usd: 40,
    scheduled_at: '',
    duration_minutes: 60,
    notes: '',
  });

  async function loadMatches() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (category) params.set('category', category);
      const data = await api(`/matches?${params.toString()}`);
      setMatches(data.matches);
    } catch (err) {
      onNotice(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMatches();
  }, [user?.id, category]);

  function openPropose(match) {
    if (!user) return onRequireAuth();
    const firstCanTeach = match.can_teach_me[0] || match.teach_skills[0];
    const firstWants = match.wants_to_learn_from_me[0];
    setForm({
      arrangement_type: match.is_reciprocal ? 'direct_exchange' : 'credits',
      requested_skill_id: firstCanTeach ? String(firstCanTeach.skill_id) : '',
      offered_skill_id: firstWants ? String(firstWants.skill_id) : '',
      credit_amount: firstCanTeach?.hourly_rate_credits || 20,
      cash_amount_usd: firstCanTeach?.hourly_rate_usd || 40,
      scheduled_at: '',
      duration_minutes: 60,
      notes: '',
    });
    setProposePeer(match);
  }

  async function submitProposal(e) {
    e.preventDefault();
    try {
      await api('/arrangements', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: proposePeer.peer.id,
          requested_skill_id: form.requested_skill_id ? Number(form.requested_skill_id) : null,
          offered_skill_id: form.offered_skill_id ? Number(form.offered_skill_id) : null,
          arrangement_type: form.arrangement_type,
          credit_amount: Number(form.credit_amount),
          cash_amount_usd: Number(form.cash_amount_usd),
          scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : null,
          duration_minutes: Number(form.duration_minutes),
          notes: form.notes,
        }),
      });
      onNotice(`Session proposal sent to ${proposePeer.peer.name}!`, 'success');
      setProposePeer(null);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  const categories = [...new Set(skillsCatalog.map((s) => s.category))];

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="serif-display" style={{ fontSize: '2rem' }}>Intelligent Peer &amp; Skill Matching</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Ranked by complementary teach/learn goals, reciprocity, and competency verification.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ width: 220 }}
            placeholder="Search skills or peers..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadMatches()}
          />
          <select className="select" style={{ width: 160 }} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button className="btn btn-primary" onClick={loadMatches}>Search</button>
        </div>
      </div>

      {loading ? (
        <div className="card">Finding complementary peers...</div>
      ) : (
        <div className="grid-2">
          {matches.map((m) => (
            <div key={m.peer.id} className={`card ${m.is_reciprocal ? 'card-highlight' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h3 style={{ fontSize: '1.1rem' }}>{m.peer.name}</h3>
                    {m.is_reciprocal && (
                      <span className="badge badge-verified">
                        <ArrowLeftRight size={12} /> Reciprocal Match
                      </span>
                    )}
                  </div>
                  <div className="muted" style={{ fontSize: '0.875rem', marginTop: 2 }}>{m.peer.headline}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="badge badge-peer mono">
                    <Sparkles size={12} /> {m.match_score}% Match
                  </div>
                  <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                    <Star size={12} style={{ verticalAlign: '-2px', color: '#d97706' }} /> {m.peer.reputation_score}
                  </div>
                </div>
              </div>

              <p style={{ fontSize: '0.88rem', margin: '10px 0' }}>{m.peer.bio}</p>

              <div className="muted" style={{ fontSize: '0.8rem', display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 12 }}>
                <span><MapPin size={12} style={{ verticalAlign: '-2px' }} /> {m.peer.location}</span>
                <span><Clock size={12} style={{ verticalAlign: '-2px' }} /> {m.peer.availability}</span>
              </div>

              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Can Teach
                </div>
                <div className="pill-row">
                  {m.teach_skills.map((s) => (
                    <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--surface-muted)', padding: '4px 8px', borderRadius: 8, fontSize: '0.8rem' }}>
                      <strong>{s.skill_name}</strong>
                      <span className="muted">({s.proficiency_level})</span>
                      <span className="mono muted">{s.hourly_rate_credits}cr</span>
                    </div>
                  ))}
                </div>
              </div>

              {m.learn_skills.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                    Wants to Learn
                  </div>
                  <div className="pill-row">
                    {m.learn_skills.map((s) => (
                      <span key={s.id} className="badge badge-self">{s.skill_name} ({s.proficiency_level})</span>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => openPropose(m)}>
                  <Send size={14} /> Propose Session
                </button>
                <button
                  className="btn"
                  onClick={() => (user ? onOpenChat(m.peer.id) : onRequireAuth())}
                  title="Direct chat with this peer"
                >
                  <MessageSquare size={14} /> Chat
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {proposePeer && (
        <div className="modal-backdrop" onClick={() => setProposePeer(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 4 }}>Propose Arrangement with {proposePeer.peer.name}</h3>
            <p className="muted" style={{ fontSize: '0.85rem', marginTop: 0 }}>
              Choose direct skill-for-skill swap, community credits, free sharing, or paid mentorship.
            </p>
            <form onSubmit={submitProposal}>
              <div className="field">
                <label>Arrangement Mode</label>
                <select
                  className="select"
                  value={form.arrangement_type}
                  onChange={(e) => setForm({ ...form, arrangement_type: e.target.value })}
                >
                  <option value="direct_exchange">Direct Skill-for-Skill Exchange (0 credits)</option>
                  <option value="credits">Platform Credits (Escrow protected)</option>
                  <option value="free">Free Community Knowledge Share</option>
                  <option value="paid">Paid Session (USD)</option>
                </select>
              </div>
              <div className="field">
                <label>Skill You Want to Learn</label>
                <select
                  className="select"
                  value={form.requested_skill_id}
                  onChange={(e) => setForm({ ...form, requested_skill_id: e.target.value })}
                >
                  <option value="">Select skill...</option>
                  {proposePeer.teach_skills.map((s) => (
                    <option key={s.id} value={s.skill_id}>{s.skill_name}</option>
                  ))}
                </select>
              </div>
              {form.arrangement_type === 'direct_exchange' && (
                <div className="field">
                  <label>Skill You Offer in Return</label>
                  <select
                    className="select"
                    value={form.offered_skill_id}
                    onChange={(e) => setForm({ ...form, offered_skill_id: e.target.value })}
                  >
                    <option value="">Select skill...</option>
                    {skillsCatalog.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}
              {form.arrangement_type === 'credits' && (
                <div className="field">
                  <label>Credits Amount</label>
                  <input
                    className="input"
                    type="number"
                    min="1"
                    value={form.credit_amount}
                    onChange={(e) => setForm({ ...form, credit_amount: e.target.value })}
                  />
                </div>
              )}
              {form.arrangement_type === 'paid' && (
                <div className="field">
                  <label>Session Fee (USD)</label>
                  <input
                    className="input"
                    type="number"
                    min="5"
                    value={form.cash_amount_usd}
                    onChange={(e) => setForm({ ...form, cash_amount_usd: e.target.value })}
                  />
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="field">
                  <label>Proposed Date &amp; Time</label>
                  <input
                    className="input"
                    type="datetime-local"
                    value={form.scheduled_at}
                    onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Duration (minutes)</label>
                  <input
                    className="input"
                    type="number"
                    min="15"
                    step="15"
                    value={form.duration_minutes}
                    onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                  />
                </div>
              </div>
              <div className="field">
                <label>Goals &amp; Agenda</label>
                <textarea
                  className="textarea"
                  rows="3"
                  placeholder="Share what you want to achieve..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => setProposePeer(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Send Proposal</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
