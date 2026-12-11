import { useState, useEffect } from 'react';
import { MessageSquare, Building2, ShieldAlert, Plus, UserPlus, CheckCircle2 } from 'lucide-react';
import { api } from '../api.js';

export function CommunityOrgs({ user, skillsCatalog, onRequireAuth, onNotice }) {
  const [threads, setThreads] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [selectedOrgId, setSelectedOrgId] = useState(null);
  const [orgDashboard, setOrgDashboard] = useState(null);
  const [reports, setReports] = useState([]);
  const [replyText, setReplyText] = useState({});
  const [newThread, setNewThread] = useState({ title: '', body: '', thread_type: 'study_group', skill_id: '' });
  const [newReport, setNewReport] = useState({ target_type: 'course', target_id: 1, reason: 'Quality concern', details: '' });
  const [showOrgModal, setShowOrgModal] = useState(false);
  const [newOrg, setNewOrg] = useState({ name: '', org_type: 'community', description: '' });
  const [memberForm, setMemberForm] = useState({ email: '', org_role: 'learner' });

  async function loadOrgDashboard(orgId) {
    if (!orgId) return;
    try {
      const dash = await api(`/community/organizations/${orgId}/dashboard`);
      setOrgDashboard(dash);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function loadAll() {
    try {
      const [tRes, oRes, rRes] = await Promise.all([
        api('/community/threads'),
        api('/community/organizations'),
        api('/community/reports'),
      ]);
      setThreads(tRes.threads);
      setOrgs(oRes.organizations);
      setReports(rRes.reports);
      const targetOrgId = selectedOrgId || oRes.organizations[0]?.id;
      if (targetOrgId) {
        setSelectedOrgId(targetOrgId);
        await loadOrgDashboard(targetOrgId);
      }
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function postThread(e) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    try {
      await api('/community/threads', {
        method: 'POST',
        body: JSON.stringify({
          ...newThread,
          skill_id: newThread.skill_id ? Number(newThread.skill_id) : null,
        }),
      });
      setNewThread({ title: '', body: '', thread_type: 'study_group', skill_id: '' });
      onNotice('Community discussion posted!', 'success');
      loadAll();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function postReply(threadId) {
    if (!user) return onRequireAuth();
    const body = replyText[threadId];
    if (!body) return;
    try {
      await api(`/community/threads/${threadId}/replies`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      setReplyText({ ...replyText, [threadId]: '' });
      loadAll();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function createOrg(e) {
    e.preventDefault();
    try {
      const res = await api('/community/organizations', {
        method: 'POST',
        body: JSON.stringify(newOrg),
      });
      setNewOrg({ name: '', org_type: 'community', description: '' });
      setShowOrgModal(false);
      setSelectedOrgId(res.organization.id);
      onNotice(`Organization "${res.organization.name}" created!`, 'success');
      await loadAll();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function addMember(e) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    try {
      await api(`/community/organizations/${selectedOrgId}/members`, {
        method: 'POST',
        body: JSON.stringify(memberForm),
      });
      setMemberForm({ email: '', org_role: 'learner' });
      onNotice('Organization member added!', 'success');
      await loadOrgDashboard(selectedOrgId);
      await loadAll();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function submitReport(e) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    try {
      await api('/community/reports', {
        method: 'POST',
        body: JSON.stringify({ ...newReport, target_id: Number(newReport.target_id) }),
      });
      setNewReport({ target_type: 'course', target_id: 1, reason: 'Quality concern', details: '' });
      onNotice('Trust & safety report submitted for moderation.', 'success');
      loadAll();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function moderateReport(reportId, status) {
    try {
      await api(`/community/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          resolution_notes: status === 'resolved' ? `Reviewed and resolved by ${user.name}` : `Dismissed by ${user.name}`,
        }),
      });
      onNotice(`Report marked as ${status}.`, 'success');
      loadAll();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="serif-display" style={{ fontSize: '2rem' }}>Community, Organizations &amp; Trust</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Collaborative study groups, organization training dashboards, and transparent quality moderation.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquare size={18} /> Learning Groups &amp; Discussions
          </h3>
          <form onSubmit={postThread} style={{ marginBottom: 16, paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select className="select" value={newThread.thread_type} onChange={(e) => setNewThread({ ...newThread, thread_type: e.target.value })}>
                <option value="study_group">Study Group</option>
                <option value="project_collab">Collaborative Project</option>
                <option value="mentorship">Mentorship</option>
                <option value="discussion">Discussion</option>
              </select>
              <select className="select" value={newThread.skill_id} onChange={(e) => setNewThread({ ...newThread, skill_id: e.target.value })}>
                <option value="">All Skills</option>
                {skillsCatalog.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <input
              className="input"
              style={{ marginTop: 8 }}
              placeholder="Thread title..."
              value={newThread.title}
              onChange={(e) => setNewThread({ ...newThread, title: e.target.value })}
              required
            />
            <textarea
              className="textarea"
              rows="2"
              style={{ marginTop: 8 }}
              placeholder="Start a study group, project, or question..."
              value={newThread.body}
              onChange={(e) => setNewThread({ ...newThread, body: e.target.value })}
              required
            />
            <button className="btn btn-primary btn-sm" style={{ marginTop: 8 }} type="submit">
              <Plus size={14} /> Post Thread
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {threads.map((t) => (
              <div key={t.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                  <span className="badge badge-peer">{t.thread_type.replace('_', ' ')}</span>
                  <span className="muted" style={{ fontSize: '0.78rem' }}>{t.author_name}</span>
                </div>
                <strong style={{ fontSize: '0.96rem' }}>{t.title}</strong>
                <p style={{ fontSize: '0.85rem', margin: '4px 0 8px' }}>{t.body}</p>
                {t.replies.map((r) => (
                  <div key={r.id} style={{ background: 'var(--surface-muted)', padding: '6px 10px', borderRadius: 6, fontSize: '0.82rem', marginBottom: 4 }}>
                    <strong>{r.author_name}:</strong> {r.body}
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                  <input
                    className="input"
                    style={{ padding: '6px 10px', fontSize: '0.84rem' }}
                    placeholder="Write a reply..."
                    value={replyText[t.id] || ''}
                    onChange={(e) => setReplyText({ ...replyText, [t.id]: e.target.value })}
                  />
                  <button className="btn btn-sm" onClick={() => postReply(t.id)}>Reply</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building2 size={18} /> Organization Programs
              </h3>
              <button className="btn btn-sm btn-emerald" onClick={() => (user ? setShowOrgModal(true) : onRequireAuth())}>
                <Plus size={13} /> New Organization
              </button>
            </div>
            {orgs.map((o) => (
              <div
                key={o.id}
                onClick={() => {
                  setSelectedOrgId(o.id);
                  loadOrgDashboard(o.id);
                }}
                style={{
                  border: selectedOrgId === o.id ? '1px solid var(--accent)' : '1px solid var(--border)',
                  background: selectedOrgId === o.id ? 'var(--accent-soft)' : '#fff',
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 10,
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{o.name}</strong>
                  <span className="badge badge-verified">{o.org_type}</span>
                </div>
                <p className="muted" style={{ fontSize: '0.84rem', margin: '4px 0' }}>{o.description}</p>
                <div className="muted mono" style={{ fontSize: '0.78rem' }}>
                  {o.member_count} members · {o.course_count} structured courses
                </div>
              </div>
            ))}

            {orgDashboard && (
              <div style={{ background: 'var(--surface-muted)', padding: 12, borderRadius: 10, marginTop: 8 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 8 }}>
                  {orgDashboard.organization.name} — Dashboard &amp; Roster
                </div>
                <div style={{ fontSize: '0.82rem', marginBottom: 10 }}>
                  {orgDashboard.members.map((m) => (
                    <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span>{m.name} ({m.email})</span>
                      <span className="badge badge-self">{m.org_role}</span>
                    </div>
                  ))}
                </div>
                {user && (
                  <form onSubmit={addMember} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                    <input
                      className="input"
                      style={{ flex: 1, minWidth: 150, padding: '6px 10px', fontSize: '0.82rem' }}
                      placeholder="Add user by email..."
                      value={memberForm.email}
                      onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                      required
                    />
                    <select
                      className="select"
                      style={{ width: 110, padding: '6px 8px', fontSize: '0.82rem' }}
                      value={memberForm.org_role}
                      onChange={(e) => setMemberForm({ ...memberForm, org_role: e.target.value })}
                    >
                      <option value="learner">Learner</option>
                      <option value="instructor">Instructor</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button className="btn btn-sm btn-primary" type="submit">
                      <UserPlus size={13} /> Add
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          <div className="card">
            <h3 style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={18} /> Trust, Moderation &amp; Reporting
            </h3>
            <form onSubmit={submitReport} style={{ marginBottom: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <select className="select" value={newReport.target_type} onChange={(e) => setNewReport({ ...newReport, target_type: e.target.value })}>
                  <option value="course">Course</option>
                  <option value="user">User Profile</option>
                  <option value="review">Peer Review</option>
                  <option value="arrangement">Arrangement</option>
                </select>
                <input
                  className="input"
                  placeholder="Reason"
                  value={newReport.reason}
                  onChange={(e) => setNewReport({ ...newReport, reason: e.target.value })}
                  required
                />
              </div>
              <textarea
                className="textarea"
                rows="2"
                style={{ marginTop: 8 }}
                placeholder="Describe misleading credentials, fraudulent review, or quality concern..."
                value={newReport.details}
                onChange={(e) => setNewReport({ ...newReport, details: e.target.value })}
                required
              />
              <button className="btn btn-sm" style={{ marginTop: 8 }} type="submit">Submit Report</button>
            </form>

            {reports.map((r) => (
              <div key={r.id} style={{ borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 8, fontSize: '0.82rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>{r.target_type} #{r.target_id} — {r.reason}</strong>
                  <span className={`badge ${r.status === 'resolved' ? 'badge-verified' : 'badge-amber'}`}>{r.status}</span>
                </div>
                <div className="muted">{r.details}</div>
                {r.resolution_notes && <div style={{ color: 'var(--emerald)' }}>Resolution: {r.resolution_notes}</div>}
                {user && (user.role === 'moderator' || user.role === 'org_admin') && r.status === 'open' && (
                  <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                    <button className="btn btn-sm btn-emerald" onClick={() => moderateReport(r.id, 'resolved')}>
                      <CheckCircle2 size={12} /> Resolve
                    </button>
                    <button className="btn btn-sm" onClick={() => moderateReport(r.id, 'dismissed')}>
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {showOrgModal && (
        <div className="modal-backdrop" onClick={() => setShowOrgModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 10 }}>Create Organization / Training Program</h3>
            <form onSubmit={createOrg}>
              <div className="field">
                <label>Organization Name</label>
                <input className="input" required value={newOrg.name} onChange={(e) => setNewOrg({ ...newOrg, name: e.target.value })} />
              </div>
              <div className="field">
                <label>Organization Type</label>
                <select className="select" value={newOrg.org_type} onChange={(e) => setNewOrg({ ...newOrg, org_type: e.target.value })}>
                  <option value="community">Community Collective</option>
                  <option value="bootcamp">Academy / Bootcamp</option>
                  <option value="university">University / School</option>
                  <option value="company">Company L&amp;D</option>
                </select>
              </div>
              <div className="field">
                <label>Description</label>
                <textarea className="textarea" rows="3" value={newOrg.description} onChange={(e) => setNewOrg({ ...newOrg, description: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowOrgModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-emerald">Create Organization</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
