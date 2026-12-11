import { useState } from 'react';
import { Plus, Trash2, Save } from 'lucide-react';
import { api } from '../api.js';

export function ProfilePanel({ user, mySkills, skillsCatalog, onRefreshUser, onNotice, onRequireAuth }) {
  const [profile, setProfile] = useState({
    headline: user?.headline || '',
    bio: user?.bio || '',
    location: user?.location || '',
    availability: user?.availability || '',
    learning_preferences: user?.learning_preferences || '',
  });
  const [newSkill, setNewSkill] = useState({
    skill_id: skillsCatalog[0]?.id || '',
    direction: 'teach',
    proficiency_level: 'intermediate',
    years_experience: 2,
    hourly_rate_credits: 20,
    notes: '',
  });

  if (!user) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h3>Sign in to manage your dynamic SkillWeave profile</h3>
        <p className="muted">List skills you can teach, skills you want to learn, and your availability.</p>
        <button className="btn btn-primary" onClick={onRequireAuth}>Sign In / Register</button>
      </div>
    );
  }

  async function saveProfile(e) {
    e.preventDefault();
    try {
      await api('/auth/me', {
        method: 'PUT',
        body: JSON.stringify(profile),
      });
      onNotice('Profile updated!', 'success');
      onRefreshUser();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function addSkill(e) {
    e.preventDefault();
    try {
      await api('/auth/me/skills', {
        method: 'POST',
        body: JSON.stringify({
          ...newSkill,
          skill_id: Number(newSkill.skill_id),
          years_experience: Number(newSkill.years_experience),
          hourly_rate_credits: Number(newSkill.hourly_rate_credits),
        }),
      });
      onNotice('Skill added to your profile!', 'success');
      onRefreshUser();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function removeSkill(id) {
    try {
      await api(`/auth/me/skills/${id}`, { method: 'DELETE' });
      onRefreshUser();
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="serif-display" style={{ fontSize: '2rem' }}>Dynamic Profile &amp; Skill Goals</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Your teach &amp; learn declarations power reciprocal peer matching across the ecosystem.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginBottom: 12 }}>Profile &amp; Availability</h3>
          <form onSubmit={saveProfile}>
            <div className="field">
              <label>Headline</label>
              <input className="input" value={profile.headline} onChange={(e) => setProfile({ ...profile, headline: e.target.value })} />
            </div>
            <div className="field">
              <label>Bio</label>
              <textarea className="textarea" rows="3" value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} />
            </div>
            <div className="field">
              <label>Location</label>
              <input className="input" value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} />
            </div>
            <div className="field">
              <label>Availability</label>
              <input className="input" value={profile.availability} onChange={(e) => setProfile({ ...profile, availability: e.target.value })} />
            </div>
            <div className="field">
              <label>Learning Preferences</label>
              <input className="input" value={profile.learning_preferences} onChange={(e) => setProfile({ ...profile, learning_preferences: e.target.value })} />
            </div>
            <button className="btn btn-primary" type="submit"><Save size={14} /> Save Profile</button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 12 }}>My Teach &amp; Learn Skills</h3>
          <form onSubmit={addSkill} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 14, marginBottom: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select className="select" value={newSkill.skill_id} onChange={(e) => setNewSkill({ ...newSkill, skill_id: e.target.value })}>
                {skillsCatalog.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <select className="select" value={newSkill.direction} onChange={(e) => setNewSkill({ ...newSkill, direction: e.target.value })}>
                <option value="teach">I Can Teach</option>
                <option value="learn">I Want to Learn</option>
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 8 }}>
              <select className="select" value={newSkill.proficiency_level} onChange={(e) => setNewSkill({ ...newSkill, proficiency_level: e.target.value })}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
              <input
                className="input"
                type="number"
                step="0.5"
                min="0"
                placeholder="Years"
                value={newSkill.years_experience}
                onChange={(e) => setNewSkill({ ...newSkill, years_experience: e.target.value })}
              />
              <input
                className="input"
                type="number"
                min="0"
                placeholder="Credits/hr"
                value={newSkill.hourly_rate_credits}
                onChange={(e) => setNewSkill({ ...newSkill, hourly_rate_credits: e.target.value })}
              />
            </div>
            <button className="btn btn-emerald btn-sm" style={{ marginTop: 8 }} type="submit">
              <Plus size={14} /> Add / Update Skill
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {mySkills.map((s) => (
              <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className={`badge ${s.direction === 'teach' ? 'badge-verified' : 'badge-amber'}`}>
                      {s.direction === 'teach' ? 'TEACH' : 'LEARN'}
                    </span>
                    <strong>{s.skill_name}</strong>
                  </div>
                  <div className="muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
                    {s.proficiency_level} · {s.years_experience} yrs {s.direction === 'teach' ? `· ${s.hourly_rate_credits} cr/hr` : ''}
                  </div>
                </div>
                <button className="btn btn-sm" onClick={() => removeSkill(s.id)} title="Remove skill">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
