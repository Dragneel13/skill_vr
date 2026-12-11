import { useState, useEffect, useRef } from 'react';
import { Send, MessageSquare, Calendar, NotebookPen, Save, Video, LayoutList } from 'lucide-react';
import { api } from '../api.js';
import { SessionWorkspaceModal } from './SessionWorkspaceModal.jsx';

export function MessagesPanel({ user, initialPeerId = null, onRequireAuth, onNotice, onUnreadChange }) {
  const [conversations, setConversations] = useState([]);
  const [allPeers, setAllPeers] = useState([]);
  const [activePeerId, setActivePeerId] = useState(initialPeerId);
  const [threadData, setThreadData] = useState(null);
  const [body, setBody] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');
  const [activeArrId, setActiveArrId] = useState(null);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (initialPeerId) setActivePeerId(initialPeerId);
  }, [initialPeerId]);

  async function loadConversations() {
    if (!user) return;
    try {
      const [convRes, matchRes] = await Promise.all([
        api('/messages/conversations'),
        api('/matches'),
      ]);
      setConversations(convRes.conversations);
      setAllPeers(matchRes.matches.map((m) => m.peer));
      if (onUnreadChange) onUnreadChange(convRes.unread_total);
      if (!activePeerId && convRes.conversations.length > 0) {
        setActivePeerId(convRes.conversations[0].peer_id);
      }
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function loadThread(peerId) {
    if (!user || !peerId) return;
    try {
      const res = await api(`/messages/thread/${peerId}`);
      setThreadData(res);
      if (res.arrangements.length > 0) {
        const firstArr = res.arrangements[0];
        if (activeArrId !== firstArr.id) {
          setActiveArrId(firstArr.id);
          setSessionNotes(firstArr.meeting_notes || '');
        }
      } else {
        setActiveArrId(null);
        setSessionNotes('');
      }
      const convRes = await api('/messages/conversations');
      setConversations(convRes.conversations);
      if (onUnreadChange) onUnreadChange(convRes.unread_total);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  useEffect(() => {
    loadConversations();
  }, [user?.id]);

  useEffect(() => {
    if (!user || !activePeerId) return;
    loadThread(activePeerId);
    const timer = setInterval(() => {
      loadThread(activePeerId);
    }, 3500);
    return () => clearInterval(timer);
  }, [user?.id, activePeerId]);

  async function sendMessage(e) {
    e.preventDefault();
    if (!body.trim() || !activePeerId) return;
    try {
      await api('/messages', {
        method: 'POST',
        body: JSON.stringify({
          recipient_id: activePeerId,
          arrangement_id: activeArrId,
          body,
        }),
      });
      setBody('');
      await loadThread(activePeerId);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function saveSessionNotes() {
    if (!activeArrId) return;
    try {
      await api(`/arrangements/${activeArrId}/notes`, {
        method: 'PATCH',
        body: JSON.stringify({ meeting_notes: sessionNotes }),
      });
      onNotice('Shared session notes saved!', 'success');
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  if (!user) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h3>Sign in to chat with peers, mentors, and instructors</h3>
        <p className="muted">Coordinate skill exchanges, share session agendas, and collaborate in real time.</p>
        <button className="btn btn-primary" onClick={onRequireAuth}>Sign In / Join</button>
      </div>
    );
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="serif-display" style={{ fontSize: '2rem' }}>Peer Chat &amp; Session Workspace</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Direct messaging, session scheduling context, and shared live collaboration notes.
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 300px) 1fr', gap: 18, alignItems: 'start' }}>
        <aside className="card" style={{ padding: 14 }}>
          <div style={{ marginBottom: 10 }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>Start Chat With Peer</label>
            <select
              className="select"
              style={{ marginTop: 4 }}
              value={activePeerId || ''}
              onChange={(e) => setActivePeerId(Number(e.target.value))}
            >
              <option value="">Select peer...</option>
              {allPeers.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <h4 style={{ fontSize: '0.88rem', margin: '10px 0 8px' }}>Recent Conversations</h4>
          {conversations.length === 0 ? (
            <p className="muted" style={{ fontSize: '0.82rem' }}>No conversations yet. Pick a peer above!</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {conversations.map((c) => (
                <button
                  key={c.peer_id}
                  type="button"
                  onClick={() => setActivePeerId(c.peer_id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px',
                    borderRadius: 8,
                    border: activePeerId === c.peer_id ? '1px solid var(--accent)' : '1px solid var(--border)',
                    background: activePeerId === c.peer_id ? 'var(--accent-soft)' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.88rem' }}>{c.peer_name}</strong>
                    {c.unread_count > 0 && <span className="badge badge-peer mono">{c.unread_count}</span>}
                  </div>
                  <div className="muted" style={{ fontSize: '0.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {c.last_message}
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {!threadData ? (
            <div style={{ padding: 36, textAlign: 'center' }} className="muted">
              <MessageSquare size={28} />
              <p>Select a peer to open your conversation and session workspace.</p>
            </div>
          ) : (
            <>
              <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h3 style={{ fontSize: '1.15rem' }}>{threadData.peer.name}</h3>
                  <div className="muted" style={{ fontSize: '0.82rem' }}>{threadData.peer.headline} · {threadData.peer.availability}</div>
                </div>
              </div>

              {threadData.arrangements.length > 0 && (() => {
                const linked = {
                  ...threadData.arrangements[0],
                  requester_name: threadData.arrangements[0].requester_id === user.id ? user.name : threadData.peer.name,
                  provider_name: threadData.arrangements[0].provider_id === user.id ? user.name : threadData.peer.name,
                  session_goals: JSON.parse(threadData.arrangements[0].session_goals_json || '[]'),
                  deliverables: JSON.parse(threadData.arrangements[0].deliverables_json || '[]'),
                };
                const doneGoals = linked.session_goals.filter((g) => g.done).length;
                return (
                <div style={{ background: 'var(--emerald-soft)', border: '1px solid #a7f3d0', borderRadius: 10, padding: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ fontSize: '0.84rem' }}>
                      <Calendar size={14} style={{ verticalAlign: '-2px' }} />{' '}
                      <strong>Linked Arrangement:</strong> {linked.arrangement_type.replace('_', ' ')} ({linked.status})
                      {linked.requested_skill_name ? ` · ${linked.requested_skill_name}` : ''}
                      {linked.session_goals.length > 0 ? ` · ${doneGoals}/${linked.session_goals.length} goals` : ''}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {linked.meeting_link && (
                        <a className="btn btn-sm btn-primary" href={linked.meeting_link} target="_blank" rel="noreferrer">
                          <Video size={13} /> Join Room
                        </a>
                      )}
                      <button type="button" className="btn btn-sm btn-emerald" onClick={() => setWorkspaceOpen(true)}>
                        <LayoutList size={13} /> Session Workspace
                      </button>
                    </div>
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <NotebookPen size={13} /> Quick Session Notes
                    </label>
                    <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                      <textarea
                        className="textarea"
                        rows="2"
                        value={sessionNotes}
                        onChange={(e) => setSessionNotes(e.target.value)}
                        placeholder="Write shared agenda, links, or session takeaways..."
                      />
                      <button type="button" className="btn btn-sm btn-emerald" onClick={saveSessionNotes}>
                        <Save size={13} /> Save
                      </button>
                    </div>
                  </div>
                  {workspaceOpen && (
                    <SessionWorkspaceModal
                      arrangement={linked}
                      user={user}
                      onClose={() => setWorkspaceOpen(false)}
                      onUpdated={() => loadThread(activePeerId)}
                      onNotice={onNotice}
                    />
                  )}
                </div>
                );
              })()}

              <div style={{ maxHeight: 360, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, padding: '4px 2px' }}>
                {threadData.messages.length === 0 ? (
                  <p className="muted" style={{ textAlign: 'center', padding: 24 }}>No messages yet. Say hello to start collaborating!</p>
                ) : (
                  threadData.messages.map((m) => {
                    const isMine = m.sender_id === user.id;
                    return (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: isMine ? 'flex-end' : 'flex-start',
                          maxWidth: '78%',
                          background: isMine ? 'var(--accent)' : 'var(--surface-muted)',
                          color: isMine ? '#fff' : 'var(--ink)',
                          padding: '9px 13px',
                          borderRadius: 12,
                          fontSize: '0.9rem',
                        }}
                      >
                        <div style={{ fontSize: '0.72rem', opacity: 0.8, marginBottom: 2 }}>{m.sender_name}</div>
                        <div>{m.body}</div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={sendMessage} style={{ display: 'flex', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                <input
                  className="input"
                  placeholder={`Message ${threadData.peer.name}...`}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
                <button className="btn btn-primary" type="submit">
                  <Send size={14} /> Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
