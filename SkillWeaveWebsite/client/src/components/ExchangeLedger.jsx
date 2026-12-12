import { useState, useEffect } from 'react';
import { Coins, CheckCircle2, XCircle, AlertTriangle, ArrowLeftRight, MessageSquare, Calendar, Video, LayoutList } from 'lucide-react';
import { api } from '../api.js';
import { SessionWorkspaceModal } from './SessionWorkspaceModal.jsx';

export function ExchangeLedger({ user, onRequireAuth, onNotice, onRefreshUser, onOpenChat }) {
  const [arrangements, setArrangements] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [balance, setBalance] = useState(user?.credit_balance || 0);
  const [workspaceArrId, setWorkspaceArrId] = useState(null);

  async function loadData() {
    if (!user) return;
    try {
      const data = await api('/arrangements');
      setArrangements(data.arrangements);
      setTransactions(data.transactions);
      setBalance(data.credit_balance);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  useEffect(() => {
    loadData();
  }, [user?.id]);

  async function updateStatus(id, status) {
    try {
      const res = await api(`/arrangements/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (status === 'accepted') {
        onNotice('Proposal accepted! Opening your Session Execution Workspace...', 'success');
      } else {
        onNotice(`Arrangement marked as ${status}.`, 'success');
      }
      await loadData();
      if (onRefreshUser) onRefreshUser();
      if (status === 'accepted' && res.arrangement?.id) {
        setWorkspaceArrId(res.arrangement.id);
      }
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  if (!user) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h3>Sign in to manage your learning arrangements &amp; credit ledger</h3>
        <p className="muted">Earn credits by teaching peers and redeem them across the ecosystem.</p>
        <button className="btn btn-primary" onClick={onRequireAuth}>Sign In / Join</button>
      </div>
    );
  }

  const activeWorkspaceArr = arrangements.find((a) => a.id === workspaceArrId) || null;

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="serif-display" style={{ fontSize: '2rem' }}>Skill Exchanges &amp; Session Execution</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Structured post-acceptance session rooms, shared goals, deliverables, peer reviews, and escrow-protected credits.
          </p>
        </div>
        <div className="card" style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Coins size={20} color="#b45309" />
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase' }} className="muted">Available Balance</div>
            <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700 }}>{balance} Credits</div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Learning Arrangements</h3>
          {arrangements.length === 0 ? (
            <p className="muted">No active arrangements yet. Propose one from Peer Matching!</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {arrangements.map((a) => {
                const isProvider = a.provider_id === user.id;
                const peerId = isProvider ? a.requester_id : a.provider_id;
                const goals = a.session_goals || [];
                const doneGoals = goals.filter((g) => g.done).length;
                return (
                  <div key={a.id} className={a.status === 'accepted' ? 'card-highlight' : ''} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span className="badge badge-peer">
                        <ArrowLeftRight size={12} /> {a.arrangement_type.replace('_', ' ')}
                      </span>
                      <span className={`badge ${a.status === 'completed' ? 'badge-verified' : a.status === 'disputed' ? 'badge-rose' : 'badge-amber'}`}>
                        {a.status}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                      {a.requester_name} → {a.provider_name}
                    </div>
                    <div className="muted" style={{ fontSize: '0.84rem', margin: '4px 0' }}>
                      Learning: <strong>{a.requested_skill_name || 'General Mentorship'}</strong>
                      {a.offered_skill_name ? ` · Offering: ${a.offered_skill_name}` : ''}
                      {a.credit_amount > 0 ? ` · ${a.credit_amount} credits` : ''}
                      {Number(a.cash_amount_usd) > 0 ? ` · $${a.cash_amount_usd}` : ''}
                    </div>
                    {a.scheduled_at && (
                      <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 4 }}>
                        <Calendar size={12} style={{ verticalAlign: '-2px' }} /> {new Date(a.scheduled_at).toLocaleString()} ({a.duration_minutes}m)
                      </div>
                    )}
                    {a.status === 'accepted' && (
                      <div style={{ background: 'var(--emerald-soft)', border: '1px solid #a7f3d0', borderRadius: 8, padding: '8px 10px', margin: '8px 0', fontSize: '0.8rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong>Session Readiness: {doneGoals}/{goals.length} goals · {a.meeting_link ? 'Video room ready' : 'Needs room link'}</strong>
                          {a.meeting_link && (
                            <a href={a.meeting_link} target="_blank" rel="noreferrer" style={{ fontWeight: 700 }}>
                              <Video size={12} style={{ verticalAlign: '-2px' }} /> Join Room
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                    <p style={{ fontSize: '0.84rem', margin: '6px 0 10px' }}>{a.notes}</p>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {['accepted', 'completed'].includes(a.status) && (
                        <button className="btn btn-sm btn-primary" onClick={() => setWorkspaceArrId(a.id)}>
                          <LayoutList size={13} /> Open Session Workspace
                        </button>
                      )}
                      {onOpenChat && (
                        <button className="btn btn-sm" onClick={() => onOpenChat(peerId)}>
                          <MessageSquare size={13} /> Chat
                        </button>
                      )}
                      {isProvider && a.status === 'pending' && (
                        <button className="btn btn-sm btn-emerald" onClick={() => updateStatus(a.id, 'accepted')}>Accept Proposal</button>
                      )}
                      {['pending', 'accepted'].includes(a.status) && (
                        <>
                          <button className="btn btn-sm btn-emerald" onClick={() => updateStatus(a.id, 'completed')}>
                            <CheckCircle2 size={13} /> Complete
                          </button>
                          <button className="btn btn-sm" onClick={() => updateStatus(a.id, 'cancelled')}>
                            <XCircle size={13} /> Cancel
                          </button>
                          <button className="btn btn-sm" onClick={() => updateStatus(a.id, 'disputed')}>
                            <AlertTriangle size={13} /> Dispute
                          </button>
                        </>
                      )}
                      {a.status === 'disputed' && (
                        <>
                          <button className="btn btn-sm" onClick={() => updateStatus(a.id, 'cancelled')}>
                            Resolve: Refund Escrow
                          </button>
                          <button className="btn btn-sm btn-emerald" onClick={() => updateStatus(a.id, 'completed')}>
                            Resolve: Release Credits
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Transparent Credit Ledger</h3>
          {transactions.length === 0 ? (
            <p className="muted">No credit transactions recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {transactions.map((tx) => (
                <div key={tx.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{tx.description}</div>
                    <div className="muted mono" style={{ fontSize: '0.75rem' }}>{tx.tx_type}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="mono" style={{ fontWeight: 700, color: tx.amount >= 0 ? 'var(--emerald)' : 'var(--rose)' }}>
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} cr
                    </div>
                    <div className="muted mono" style={{ fontSize: '0.74rem' }}>Bal: {tx.balance_after}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeWorkspaceArr && (
        <SessionWorkspaceModal
          arrangement={activeWorkspaceArr}
          user={user}
          onClose={() => setWorkspaceArrId(null)}
          onUpdated={async () => {
            await loadData();
            if (onRefreshUser) onRefreshUser();
          }}
          onNotice={onNotice}
          onOpenChat={onOpenChat}
        />
      )}
    </div>
  );
}
