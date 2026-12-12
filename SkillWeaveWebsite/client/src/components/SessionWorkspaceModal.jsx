import { useState, useEffect } from 'react';
import {
  Calendar,
  Video,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Download,
  Link2,
  Star,
  Save,
  RefreshCw,
  MessageSquare,
} from 'lucide-react';
import { api } from '../api.js';

function toLocalInputValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function downloadCalendarInvite(arr) {
  const start = arr.scheduled_at ? new Date(arr.scheduled_at) : new Date(Date.now() + 86400000);
  const end = new Date(start.getTime() + (arr.duration_minutes || 60) * 60000);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const summary = `SkillWeave Session: ${arr.requested_skill_name || 'Skill Exchange'} (${arr.requester_name} & ${arr.provider_name})`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SkillWeave//Session//EN',
    'BEGIN:VEVENT',
    `UID:skillweave-arr-${arr.id}@skillweave.dev`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${(arr.notes || '').replace(/\n/g, '\\n')}\\nRoom: ${arr.meeting_link || 'SkillWeave Chat'}`,
    `LOCATION:${arr.meeting_link || 'Online'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `skillweave-session-${arr.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function SessionWorkspaceModal({ arrangement, user, onClose, onUpdated, onNotice, onOpenChat }) {
  const [scheduledAt, setScheduledAt] = useState(toLocalInputValue(arrangement.scheduled_at));
  const [durationMinutes, setDurationMinutes] = useState(arrangement.duration_minutes || 60);
  const [meetingLink, setMeetingLink] = useState(arrangement.meeting_link || '');
  const [prepMaterials, setPrepMaterials] = useState(arrangement.prep_materials || '');
  const [goals, setGoals] = useState(arrangement.session_goals || []);
  const [newGoalText, setNewGoalText] = useState('');
  const [deliverables, setDeliverables] = useState(arrangement.deliverables || []);
  const [newDeliv, setNewDeliv] = useState({ title: '', url: '' });
  const [actionItems, setActionItems] = useState(arrangement.action_items || '');
  const [meetingNotes, setMeetingNotes] = useState(arrangement.meeting_notes || '');

  // Live session timer
  const [timerSec, setTimerSec] = useState((arrangement.duration_minutes || 60) * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Post-session review
  const existingMyReview = (arrangement.reviews || []).find((r) => r.reviewer_id === user.id);
  const [rating, setRating] = useState(existingMyReview?.rating || 5);
  const [reviewFeedback, setReviewFeedback] = useState(existingMyReview?.feedback || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const partnerId = arrangement.provider_id === user.id ? arrangement.requester_id : arrangement.provider_id;
  const partnerName = arrangement.provider_id === user.id ? arrangement.requester_name : arrangement.provider_name;
  const completedGoals = goals.filter((g) => g.done).length;
  const hasReviewed = Boolean(existingMyReview);

  const stage =
    arrangement.status === 'completed'
      ? hasReviewed
        ? 4
        : 3
      : meetingLink && scheduledAt
      ? 2
      : 1;

  async function saveSessionState(override = {}) {
    setSaving(true);
    try {
      await api(`/arrangements/${arrangement.id}/session`, {
        method: 'PATCH',
        body: JSON.stringify({
          scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          duration_minutes: Number(durationMinutes),
          meeting_link: meetingLink,
          prep_materials: prepMaterials,
          session_goals: override.goals ?? goals,
          deliverables: override.deliverables ?? deliverables,
          action_items: actionItems,
          meeting_notes: meetingNotes,
        }),
      });
      onNotice('Session workspace saved!', 'success');
      await onUpdated();
    } catch (err) {
      onNotice(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function addGoal() {
    if (!newGoalText.trim()) return;
    const next = [...goals, { id: `g-${Date.now()}`, text: newGoalText.trim(), done: false }];
    setGoals(next);
    setNewGoalText('');
    saveSessionState({ goals: next });
  }

  function toggleGoal(id) {
    const next = goals.map((g) => (g.id === id ? { ...g, done: !g.done } : g));
    setGoals(next);
    saveSessionState({ goals: next });
  }

  function removeGoal(id) {
    const next = goals.filter((g) => g.id !== id);
    setGoals(next);
    saveSessionState({ goals: next });
  }

  function addDeliverable() {
    if (!newDeliv.title.trim() || !newDeliv.url.trim()) return;
    const next = [...deliverables, { title: newDeliv.title.trim(), url: newDeliv.url.trim() }];
    setDeliverables(next);
    setNewDeliv({ title: '', url: '' });
    saveSessionState({ deliverables: next });
  }

  async function completeAndSettle() {
    try {
      await saveSessionState();
      await api(`/arrangements/${arrangement.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'completed' }),
      });
      onNotice('Session completed and settlement processed! Leave a quick peer review below.', 'success');
      await onUpdated();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function submitPeerReview(e) {
    e.preventDefault();
    try {
      await api(`/arrangements/${arrangement.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating: Number(rating), feedback: reviewFeedback }),
      });
      onNotice(`Peer review submitted for ${partnerName}!`, 'success');
      await onUpdated();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function bookFollowUp() {
    try {
      await api('/arrangements', {
        method: 'POST',
        body: JSON.stringify({
          provider_id: partnerId,
          requested_skill_id: arrangement.requested_skill_id,
          offered_skill_id: arrangement.offered_skill_id,
          arrangement_type: arrangement.arrangement_type,
          credit_amount: arrangement.credit_amount,
          cash_amount_usd: arrangement.cash_amount_usd,
          duration_minutes: arrangement.duration_minutes || 60,
          notes: `Follow-up to session #${arrangement.id}: ${actionItems || 'Continue practice milestones'}`,
        }),
      });
      onNotice(`Follow-up session proposed to ${partnerName}!`, 'success');
      await onUpdated();
      onClose();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  const mm = Math.floor(timerSec / 60);
  const ss = timerSec % 60;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
          <div>
            <span className="badge badge-verified" style={{ marginBottom: 4 }}>
              Session #{arrangement.id} · {arrangement.arrangement_type.replace('_', ' ')} ({arrangement.status})
            </span>
            <h3 style={{ fontSize: '1.35rem' }}>
              Session Execution Workspace with {partnerName}
            </h3>
            <div className="muted" style={{ fontSize: '0.84rem' }}>
              Skill: <strong>{arrangement.requested_skill_name || 'Mentorship'}</strong>
              {arrangement.offered_skill_name ? ` ↔ ${arrangement.offered_skill_name}` : ''}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {onOpenChat && (
              <button className="btn btn-sm" onClick={() => { onClose(); onOpenChat(partnerId); }}>
                <MessageSquare size={13} /> Chat
              </button>
            )}
            <button className="btn btn-sm" onClick={onClose}>Close</button>
          </div>
        </div>

        {/* 4-Stage Milestone Stepper */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 16 }}>
          {[
            { num: 1, label: 'Accepted' },
            { num: 2, label: 'Scheduled & Prep' },
            { num: 3, label: 'Live Execution' },
            { num: 4, label: 'Settled & Reviewed' },
          ].map((st) => {
            const active = stage >= st.num;
            return (
              <div
                key={st.num}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: active ? '1px solid #a7f3d0' : '1px solid var(--border)',
                  background: active ? 'var(--emerald-soft)' : 'var(--surface-muted)',
                  color: active ? 'var(--emerald)' : 'var(--ink-muted)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  textAlign: 'center',
                }}
              >
                {st.num}. {st.label}
              </div>
            );
          })}
        </div>

        {/* Section 1: Schedule, Room Link, Calendar Invite & Live Timer */}
        <div className="card" style={{ padding: 14, marginBottom: 14, background: 'var(--surface-muted)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px 1fr', gap: 10, alignItems: 'end' }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Confirmed Date &amp; Time</label>
              <input className="input" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Duration (m)</label>
              <input className="input" type="number" min="15" step="15" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Live Video Room URL</label>
              <input className="input mono" style={{ fontSize: '0.82rem' }} value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} placeholder="https://meet.jit.si/..." />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {meetingLink && (
                <a className="btn btn-sm btn-primary" href={meetingLink} target="_blank" rel="noreferrer">
                  <Video size={13} /> Join Video Room
                </a>
              )}
              <button type="button" className="btn btn-sm" onClick={() => downloadCalendarInvite({ ...arrangement, scheduled_at: scheduledAt, duration_minutes: durationMinutes, meeting_link: meetingLink })}>
                <Download size={13} /> Add to Calendar (.ics)
              </button>
            </div>

            {/* Live Timebox Timer */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#fff', padding: '4px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
              <Clock size={14} color="#1d4ed8" />
              <span className="mono" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
              </span>
              <button type="button" className="btn btn-sm" style={{ padding: '2px 7px' }} onClick={() => setTimerRunning(!timerRunning)}>
                {timerRunning ? <Pause size={12} /> : <Play size={12} />}
              </button>
              <button type="button" className="btn btn-sm" style={{ padding: '2px 7px' }} onClick={() => { setTimerRunning(false); setTimerSec((Number(durationMinutes) || 60) * 60); }}>
                <RotateCcw size={12} />
              </button>
            </div>
          </div>
        </div>

        {/* Section 2: Learning Objectives Checklist & Prep Materials */}
        <div className="grid-2" style={{ marginBottom: 14 }}>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: '0.92rem' }}>Session Goals ({completedGoals}/{goals.length})</strong>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
              {goals.map((g) => (
                <div key={g.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: '0.84rem' }}>
                  <button
                    type="button"
                    onClick={() => toggleGoal(g.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0, textDecoration: g.done ? 'line-through' : 'none', color: g.done ? 'var(--ink-muted)' : 'var(--ink)' }}
                  >
                    {g.done ? <CheckCircle2 size={15} color="#047857" /> : <Circle size={15} color="#6b7280" />}
                    <span>{g.text}</span>
                  </button>
                  <button type="button" onClick={() => removeGoal(g.id)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--ink-muted)' }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                placeholder="Add concrete objective..."
                value={newGoalText}
                onChange={(e) => setNewGoalText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addGoal())}
              />
              <button type="button" className="btn btn-sm" onClick={addGoal}><Plus size={13} /></button>
            </div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <strong style={{ fontSize: '0.92rem', display: 'block', marginBottom: 6 }}>Pre-Session Prep &amp; Deliverables</strong>
            <textarea
              className="textarea"
              rows="2"
              style={{ fontSize: '0.82rem', marginBottom: 8 }}
              placeholder="Pre-work links, repo setup, or questions before meeting..."
              value={prepMaterials}
              onChange={(e) => setPrepMaterials(e.target.value)}
            />
            <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }} className="muted">Shared Deliverables</div>
            {deliverables.map((d, idx) => (
              <div key={idx} style={{ fontSize: '0.8rem', marginBottom: 4 }}>
                <Link2 size={12} style={{ verticalAlign: '-2px' }} />{' '}
                <a href={d.url} target="_blank" rel="noreferrer">{d.title}</a>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <input className="input" style={{ padding: '5px 8px', fontSize: '0.8rem' }} placeholder="Title" value={newDeliv.title} onChange={(e) => setNewDeliv({ ...newDeliv, title: e.target.value })} />
              <input className="input" style={{ padding: '5px 8px', fontSize: '0.8rem' }} placeholder="https://..." value={newDeliv.url} onChange={(e) => setNewDeliv({ ...newDeliv, url: e.target.value })} />
              <button type="button" className="btn btn-sm" onClick={addDeliverable}><Plus size={13} /></button>
            </div>
          </div>
        </div>

        {/* Section 3: Session Takeaways & Next Action Items */}
        <div className="grid-2" style={{ marginBottom: 14 }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Session Notes &amp; Key Takeaways</label>
            <textarea className="textarea" rows="3" value={meetingNotes} onChange={(e) => setMeetingNotes(e.target.value)} placeholder="Key insights, code patterns, or feedback covered..." />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Post-Session Action Items / Next Milestones</label>
            <textarea className="textarea" rows="3" value={actionItems} onChange={(e) => setActionItems(e.target.value)} placeholder="What each peer will practice before the next check-in..." />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <button type="button" className="btn" onClick={() => saveSessionState()} disabled={saving}>
            <Save size={14} /> {saving ? 'Saving...' : 'Save Workspace'}
          </button>

          {['pending', 'accepted'].includes(arrangement.status) && (
            <button type="button" className="btn btn-emerald" onClick={completeAndSettle}>
              <CheckCircle2 size={14} /> Complete Session &amp; Settle
            </button>
          )}
        </div>

        {/* Section 4: Post-Session Peer Review & Retention Rebook */}
        <div className="card card-highlight" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Star size={16} color="#d97706" /> Session Peer Review &amp; Next Step
            </h4>
            {arrangement.status === 'completed' && (
              <button type="button" className="btn btn-sm btn-primary" onClick={bookFollowUp}>
                <RefreshCw size={13} /> Book Follow-Up Session
              </button>
            )}
          </div>
          <form onSubmit={submitPeerReview} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select className="select" style={{ width: 130 }} value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              <option value={5}>5 ★ Excellent</option>
              <option value={4}>4 ★ Great</option>
              <option value={3}>3 ★ Helpful</option>
              <option value={2}>2 ★ Needs Work</option>
              <option value={1}>1 ★ Poor</option>
            </select>
            <input
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder={`Share peer feedback for ${partnerName}...`}
              value={reviewFeedback}
              onChange={(e) => setReviewFeedback(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-sm btn-primary">
              {hasReviewed ? 'Update Peer Review' : 'Submit Peer Review'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
