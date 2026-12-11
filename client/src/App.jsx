import { useState, useEffect } from 'react';
import { Users, BookOpen, ArrowLeftRight, Award, Building2, User, LogIn, LogOut, Coins, MessageSquare, Glasses } from 'lucide-react';
import { api, getToken, setToken } from './api.js';
import { MatchBoard } from './components/MatchBoard.jsx';
import { Marketplace } from './components/Marketplace.jsx';
import { ExchangeLedger } from './components/ExchangeLedger.jsx';
import { CompetencyHub } from './components/CompetencyHub.jsx';
import { CommunityOrgs } from './components/CommunityOrgs.jsx';
import { ProfilePanel } from './components/ProfilePanel.jsx';
import { MessagesPanel } from './components/MessagesPanel.jsx';
import { ScienceLabVR } from './components/ScienceLabVR.jsx';

const VALID_TABS = ['matches', 'marketplace', 'vr-lab', 'messages', 'exchanges', 'competency', 'community', 'profile'];

export default function App() {
  const initialHash = window.location.hash.replace('#', '');
  const [tab, setTab] = useState(VALID_TABS.includes(initialHash) ? initialHash : 'matches');
  const [user, setUser] = useState(null);
  const [mySkills, setMySkills] = useState([]);
  const [skillsCatalog, setSkillsCatalog] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatPeerId, setChatPeerId] = useState(null);
  const [authModal, setAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: 'maya@skillweave.dev', password: 'password123', role: 'individual' });
  const [notice, setNotice] = useState(null);

  function switchTab(nextTab) {
    setTab(nextTab);
    window.location.hash = nextTab;
  }

  function openChatWithPeer(peerId) {
    setChatPeerId(peerId);
    switchTab('messages');
  }

  function showNotice(message, type = 'info') {
    setNotice({ message, type });
    setTimeout(() => setNotice(null), 4500);
  }

  async function loadUser() {
    if (!getToken()) {
      setUser(null);
      setMySkills([]);
      setUnreadCount(0);
      return;
    }
    try {
      const [meData, convData] = await Promise.all([
        api('/auth/me'),
        api('/messages/conversations').catch(() => ({ unread_total: 0 })),
      ]);
      setUser(meData.user);
      setMySkills(meData.skills);
      setUnreadCount(convData.unread_total || 0);
    } catch {
      setToken(null);
      setUser(null);
    }
  }

  async function loadCatalog() {
    try {
      const data = await api('/auth/skills-catalog');
      setSkillsCatalog(data.skills);
    } catch {
      // ignore initial catalog error
    }
  }

  useEffect(() => {
    loadCatalog();
    loadUser();
    const onHashChange = () => {
      const h = window.location.hash.replace('#', '');
      if (VALID_TABS.includes(h)) setTab(h);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  async function handleAuth(e) {
    e.preventDefault();
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register';
      const data = await api(endpoint, {
        method: 'POST',
        body: JSON.stringify(authForm),
      });
      setToken(data.token);
      setAuthModal(false);
      await loadUser();
      showNotice(`Welcome, ${data.user.name}!`, 'success');
    } catch (err) {
      showNotice(err.message, 'error');
    }
  }

  function logout() {
    setToken(null);
    setUser(null);
    setMySkills([]);
    setUnreadCount(0);
    showNotice('Signed out.', 'info');
  }

  const tabs = [
    { id: 'matches', label: 'Peer Matching', icon: Users },
    { id: 'marketplace', label: 'Marketplace', icon: BookOpen },
    { id: 'vr-lab', label: 'Science Lab VR', icon: Glasses },
    { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadCount },
    { id: 'exchanges', label: 'Exchanges & Sessions', icon: ArrowLeftRight },
    { id: 'competency', label: 'Peer Reviews', icon: Award },
    { id: 'community', label: 'Community & Orgs', icon: Building2 },
    { id: 'profile', label: 'My Profile', icon: User },
  ];

  return (
    <div>
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand" onClick={() => switchTab('matches')}>
            <div className="brand-mark">SW</div>
            <span>SkillWeave</span>
          </div>

          <nav className="nav-tabs" aria-label="Main navigation">
            {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  className={`nav-tab ${tab === t.id ? 'active' : ''}`}
                  onClick={() => switchTab(t.id)}
                >
                  <Icon size={15} /> {t.label}
                  {t.badge > 0 && (
                    <span className="badge badge-peer mono" style={{ padding: '1px 6px', fontSize: '0.7rem' }}>
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {user ? (
              <>
                <span className="badge badge-amber mono">
                  <Coins size={13} /> {user.credit_balance} cr
                </span>
                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{user.name}</span>
                <button className="btn btn-sm" onClick={logout}>
                  <LogOut size={14} /> Sign Out
                </button>
              </>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={() => setAuthModal(true)}>
                <LogIn size={14} /> Sign In / Join
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingBottom: 48 }}>
        <section className="hero-banner">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
            <div style={{ maxWidth: 680 }}>
              <div className="mono" style={{ fontSize: '0.78rem', opacity: 0.85, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Unified Peer-to-Peer Skill Exchange &amp; Learning Ecosystem
              </div>
              <h1 className="serif-display" style={{ fontSize: '2.5rem', margin: '6px 0' }}>
                Everyone teaches. Everyone learns. Grow together.
              </h1>
              <p style={{ margin: 0, opacity: 0.9, fontSize: '0.96rem' }}>
                Swap skills directly, earn community credits by mentoring, learn through video lectures &amp; Science Lab VR, execute structured live sessions, and share constructive peer reviews.
              </p>
            </div>
            {!user && (
              <button className="btn" style={{ background: '#fff', color: '#181a1f' }} onClick={() => setAuthModal(true)}>
                Try Demo Account (Maya Lin)
              </button>
            )}
          </div>
        </section>

        {notice && (
          <div
            role="status"
            style={{
              padding: '10px 14px',
              borderRadius: 10,
              marginBottom: 16,
              fontWeight: 600,
              fontSize: '0.88rem',
              background: notice.type === 'error' ? 'var(--rose-soft)' : 'var(--emerald-soft)',
              color: notice.type === 'error' ? 'var(--rose)' : 'var(--emerald)',
              border: `1px solid ${notice.type === 'error' ? '#fecdd3' : '#a7f3d0'}`,
            }}
          >
            {notice.message}
          </div>
        )}

        {tab === 'matches' && (
          <MatchBoard user={user} skillsCatalog={skillsCatalog} onRequireAuth={() => setAuthModal(true)} onNotice={showNotice} onOpenChat={openChatWithPeer} />
        )}
        {tab === 'marketplace' && (
          <Marketplace user={user} skillsCatalog={skillsCatalog} onRequireAuth={() => setAuthModal(true)} onNotice={showNotice} onRefreshUser={loadUser} onOpenChat={openChatWithPeer} />
        )}
        {tab === 'vr-lab' && (
          <ScienceLabVR onNotice={showNotice} />
        )}
        {tab === 'messages' && (
          <MessagesPanel user={user} initialPeerId={chatPeerId} onRequireAuth={() => setAuthModal(true)} onNotice={showNotice} onUnreadChange={setUnreadCount} />
        )}
        {tab === 'exchanges' && (
          <ExchangeLedger user={user} onRequireAuth={() => setAuthModal(true)} onNotice={showNotice} onRefreshUser={loadUser} onOpenChat={openChatWithPeer} />
        )}
        {tab === 'competency' && (
          <CompetencyHub user={user} onRequireAuth={() => setAuthModal(true)} onNotice={showNotice} />
        )}
        {tab === 'community' && (
          <CommunityOrgs user={user} skillsCatalog={skillsCatalog} onRequireAuth={() => setAuthModal(true)} onNotice={showNotice} />
        )}
        {tab === 'profile' && (
          <ProfilePanel user={user} mySkills={mySkills} skillsCatalog={skillsCatalog} onRefreshUser={loadUser} onNotice={showNotice} onRequireAuth={() => setAuthModal(true)} />
        )}
      </main>

      {authModal && (
        <div className="modal-backdrop" onClick={() => setAuthModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 4 }}>{authMode === 'login' ? 'Sign In to SkillWeave' : 'Join SkillWeave'}</h3>
            <p className="muted" style={{ fontSize: '0.84rem', marginTop: 0 }}>
              Demo accounts: <span className="mono">maya@skillweave.dev</span>, <span className="mono">mateo@skillweave.dev</span>, <span className="mono">priya@skillweave.dev</span>, <span className="mono">liam@skillweave.dev</span> (password: <span className="mono">password123</span>)
            </p>
            <form onSubmit={handleAuth}>
              {authMode === 'register' && (
                <>
                  <div className="field">
                    <label>Full Name</label>
                    <input className="input" required value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Account Type</label>
                    <select className="select" value={authForm.role} onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}>
                      <option value="individual">Individual Learner &amp; Instructor</option>
                      <option value="org_admin">Organization / Institution</option>
                    </select>
                  </div>
                </>
              )}
              <div className="field">
                <label>Email</label>
                <input className="input" type="email" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
              </div>
              <div className="field">
                <label>Password</label>
                <input className="input" type="password" required value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                >
                  {authMode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign In'}
                </button>
                <button type="submit" className="btn btn-primary">
                  {authMode === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
