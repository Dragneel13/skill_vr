import { useState, useEffect } from 'react';
import { MessageSquareQuote, FileCheck2, ExternalLink } from 'lucide-react';
import { api } from '../api.js';

export function CompetencyHub({ user, onRequireAuth, onNotice }) {
  const [assessments, setAssessments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [submitModal, setSubmitModal] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [subForm, setSubForm] = useState({ artifact_url: '', summary: '' });
  const [reviewScores, setReviewScores] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState('');

  async function loadAll() {
    try {
      const data = await api('/assessments');
      setAssessments(data.assessments);
      setSubmissions(data.submissions);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAll();
  }, [user?.id]);

  async function handleSubmitProject(e) {
    e.preventDefault();
    try {
      await api(`/assessments/${submitModal.id}/submit`, {
        method: 'POST',
        body: JSON.stringify(subForm),
      });
      onNotice('Work shared for peer review!', 'success');
      setSubmitModal(null);
      setSubForm({ artifact_url: '', summary: '' });
      loadAll();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  function openReview(sub) {
    if (!user) return onRequireAuth();
    const assessment = assessments.find((a) => a.id === sub.assessment_id);
    const initial = {};
    for (const r of assessment?.rubric || []) {
      initial[r.criterion] = Math.round(r.max_score * 0.85);
    }
    setReviewScores(initial);
    setReviewFeedback('');
    setReviewModal({ sub, rubric: assessment?.rubric || [] });
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    try {
      await api(`/assessments/submissions/${reviewModal.sub.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          rubric_scores: reviewScores,
          feedback: reviewFeedback,
          reviewer_role: 'peer',
        }),
      });
      onNotice('Peer review submitted!', 'success');
      setReviewModal(null);
      loadAll();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="serif-display" style={{ fontSize: '2rem' }}>Peer Reviews</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Share practice projects or session deliverables and exchange constructive peer feedback.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquareQuote size={18} /> Practice Prompts &amp; Review Criteria
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {assessments.map((a) => (
              <div key={a.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="badge badge-peer">{a.skill_name}</span>
                </div>
                <h4 style={{ margin: '8px 0 4px' }}>{a.title}</h4>
                <p className="muted" style={{ fontSize: '0.85rem', margin: '0 0 10px' }}>{a.project_brief}</p>
                <div style={{ fontSize: '0.8rem', marginBottom: 10 }}>
                  <strong>Feedback Focus Areas:</strong>
                  <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                    {a.rubric.map((r, idx) => (
                      <li key={idx}>{r.criterion} ({r.max_score} pts) — {r.description}</li>
                    ))}
                  </ul>
                </div>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => (user ? setSubmitModal(a) : onRequireAuth())}
                >
                  Share Work for Peer Review
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileCheck2 size={18} /> Community Peer Reviews
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {submissions.map((sub) => (
              <div key={sub.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>{sub.learner_name}</strong>
                  <span className={`badge ${sub.reviews.length > 0 ? 'badge-peer' : 'badge-amber'}`}>
                    {sub.reviews.length > 0 ? `${sub.reviews.length} Peer Review${sub.reviews.length > 1 ? 's' : ''}` : 'Awaiting Review'}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: '0.82rem', margin: '4px 0' }}>
                  {sub.assessment_title} {sub.avg_score > 0 ? `· Avg Feedback Score: ${sub.avg_score}/100` : ''}
                </div>
                <p style={{ fontSize: '0.85rem', margin: '6px 0' }}>{sub.summary}</p>
                {sub.artifact_url && (
                  <a href={sub.artifact_url} target="_blank" rel="noreferrer" style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    View Shared Work <ExternalLink size={12} />
                  </a>
                )}
                {sub.reviews.length > 0 && (
                  <div style={{ marginTop: 8, background: 'var(--surface-muted)', padding: 8, borderRadius: 8, fontSize: '0.8rem' }}>
                    {sub.reviews.map((r) => (
                      <div key={r.id} style={{ marginBottom: 4 }}>
                        <strong>{r.reviewer_name}</strong> ({r.total_score}/100): {r.feedback}
                      </div>
                    ))}
                  </div>
                )}
                {(!user || user.id !== sub.learner_id) && (
                  <div style={{ marginTop: 8 }}>
                    <button className="btn btn-sm" onClick={() => openReview(sub)}>
                      Write Peer Review
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {submitModal && (
        <div className="modal-backdrop" onClick={() => setSubmitModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 8 }}>Share Work for Peer Review: {submitModal.title}</h3>
            <form onSubmit={handleSubmitProject}>
              <div className="field">
                <label>Project / Repository / Link</label>
                <input
                  className="input"
                  placeholder="https://github.com/..."
                  value={subForm.artifact_url}
                  onChange={(e) => setSubForm({ ...subForm, artifact_url: e.target.value })}
                />
              </div>
              <div className="field">
                <label>What would you like peer feedback on?</label>
                <textarea
                  className="textarea"
                  rows="4"
                  required
                  value={subForm.summary}
                  onChange={(e) => setSubForm({ ...subForm, summary: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => setSubmitModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Post for Review</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reviewModal && (
        <div className="modal-backdrop" onClick={() => setReviewModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 8 }}>Peer Review for {reviewModal.sub.learner_name}</h3>
            <form onSubmit={handleReviewSubmit}>
              {reviewModal.rubric.map((r, idx) => (
                <div key={idx} className="field">
                  <label>{r.criterion} (max {r.max_score})</label>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max={r.max_score}
                    value={reviewScores[r.criterion] ?? 0}
                    onChange={(e) => setReviewScores({ ...reviewScores, [r.criterion]: Number(e.target.value) })}
                  />
                </div>
              ))}
              <div className="field">
                <label>Constructive Peer Feedback</label>
                <textarea
                  className="textarea"
                  rows="3"
                  required
                  value={reviewFeedback}
                  onChange={(e) => setReviewFeedback(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => setReviewModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-emerald">Submit Peer Review</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
