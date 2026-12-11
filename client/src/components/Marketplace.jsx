import { useState, useEffect } from 'react';
import { BookOpen, Plus, Star, Lock, Unlock, Building2, PlayCircle } from 'lucide-react';
import { api } from '../api.js';
import { CoursePlayer } from './CoursePlayer.jsx';

export function Marketplace({ user, skillsCatalog, onRequireAuth, onNotice, onRefreshUser, onOpenChat }) {
  const [courses, setCourses] = useState([]);
  const [q, setQ] = useState('');
  const [pricing, setPricing] = useState('');
  const [activeCourseId, setActiveCourseId] = useState(null);
  const [previewCourse, setPreviewCourse] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newCourse, setNewCourse] = useState({
    title: '',
    subtitle: '',
    description: '',
    category: 'Engineering',
    level: 'intermediate',
    pricing_model: 'credits',
    price_credits: 20,
    price_usd: 0,
    learning_path: '',
    preview_content: '',
    skill_id: '',
    section_title: 'Section 1: Foundations & Video Walkthrough',
    video_title: 'Video Lecture: Core Architecture',
    video_url: '',
    video_notes: 'Step-by-step introduction and hands-on demonstration.',
    reading_title: 'Course Material & Checklist',
    reading_content: 'Key concepts, takeaways, and exercises for this module.',
  });

  async function loadCourses() {
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (pricing) params.set('pricing_model', pricing);
      const data = await api(`/courses?${params.toString()}`);
      setCourses(data.courses);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  useEffect(() => {
    loadCourses();
  }, [user?.id, pricing]);

  async function openCourseOrPreview(course) {
    if (course.is_enrolled || (user && user.id === course.creator_id)) {
      setActiveCourseId(course.id);
      return;
    }
    try {
      const data = await api(`/courses/${course.id}`);
      setPreviewCourse(data);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function handleEnroll(course) {
    if (!user) return onRequireAuth();
    try {
      await api(`/courses/${course.id}/enroll`, {
        method: 'POST',
        body: JSON.stringify({ payment_mode: course.pricing_model }),
      });
      onNotice(`Enrolled in "${course.title}"! Opening course player...`, 'success');
      setPreviewCourse(null);
      await loadCourses();
      if (onRefreshUser) onRefreshUser();
      setActiveCourseId(course.id);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    try {
      const res = await api('/courses', {
        method: 'POST',
        body: JSON.stringify({
          title: newCourse.title,
          subtitle: newCourse.subtitle,
          description: newCourse.description,
          category: newCourse.category,
          level: newCourse.level,
          pricing_model: newCourse.pricing_model,
          price_credits: Number(newCourse.price_credits),
          price_usd: Number(newCourse.price_usd),
          learning_path: newCourse.learning_path,
          preview_content: newCourse.preview_content,
          skill_id: newCourse.skill_id ? Number(newCourse.skill_id) : null,
          modules: [
            {
              title: newCourse.section_title,
              lessons: [
                {
                  title: newCourse.video_title,
                  lesson_type: 'video',
                  duration_minutes: 18,
                  video_url: newCourse.video_url,
                  content: newCourse.video_notes,
                  is_preview: true,
                },
                {
                  title: newCourse.reading_title,
                  lesson_type: 'article',
                  duration_minutes: 15,
                  content: newCourse.reading_content,
                  resource_filename: 'course-material.md',
                  resource_content: newCourse.reading_content,
                  is_preview: false,
                },
              ],
            },
          ],
        }),
      });
      onNotice('Course published! You can add more sections and lectures inside the Course Player.', 'success');
      setShowCreate(false);
      await loadCourses();
      setActiveCourseId(res.course.id);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  if (activeCourseId) {
    return (
      <CoursePlayer
        courseId={activeCourseId}
        user={user}
        onBack={() => {
          setActiveCourseId(null);
          loadCourses();
        }}
        onNotice={onNotice}
        onOpenChat={onOpenChat}
        onRequireAuth={onRequireAuth}
      />
    );
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="serif-display" style={{ fontSize: '2rem' }}>Course &amp; Learning Path Marketplace</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Structured courses with video lectures, downloadable materials, live labs, and practical assignments.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ width: 200 }}
            placeholder="Search courses..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadCourses()}
          />
          <select className="select" style={{ width: 150 }} value={pricing} onChange={(e) => setPricing(e.target.value)}>
            <option value="">All Pricing</option>
            <option value="free">Free</option>
            <option value="credits">Credits</option>
            <option value="exchange">Skill Exchange</option>
            <option value="paid">Paid</option>
          </select>
          <button
            className="btn btn-emerald"
            onClick={() => (user ? setShowCreate(true) : onRequireAuth())}
          >
            <Plus size={15} /> Create Course
          </button>
        </div>
      </div>

      <div className="grid-3">
        {courses.map((c) => {
          const isCreator = user && user.id === c.creator_id;
          return (
            <div key={c.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span className="badge badge-peer">{c.category} · {c.level}</span>
                  <span className="badge badge-amber mono">
                    {c.pricing_model === 'free'
                      ? 'FREE'
                      : c.pricing_model === 'credits'
                      ? `${c.price_credits} credits`
                      : c.pricing_model === 'exchange'
                      ? `Exchange / ${c.price_credits}cr`
                      : `$${c.price_usd}`}
                  </span>
                </div>
                <h3 style={{ fontSize: '1.08rem', marginBottom: 4 }}>{c.title}</h3>
                <p className="muted" style={{ fontSize: '0.85rem', margin: '0 0 10px' }}>{c.subtitle}</p>
                {c.learning_path && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--emerald)', fontWeight: 600, marginBottom: 8 }}>
                    Path: {c.learning_path}
                  </div>
                )}
                {c.is_enrolled && (
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: 3 }}>
                      <span>Progress</span>
                      <span className="mono">{c.my_progress_pct}%</span>
                    </div>
                    <div style={{ height: 6, background: 'var(--surface-muted)', borderRadius: 999, overflow: 'hidden' }}>
                      <div style={{ width: `${c.my_progress_pct}%`, height: '100%', background: 'var(--emerald)' }} />
                    </div>
                  </div>
                )}
                <div className="muted" style={{ fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span>by {c.creator_name}</span>
                  <span>
                    <Star size={12} style={{ color: '#d97706', verticalAlign: '-2px' }} /> {c.rating_avg} ({c.rating_count})
                  </span>
                </div>
                {c.org_name && (
                  <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 10 }}>
                    <Building2 size={12} style={{ verticalAlign: '-2px' }} /> {c.org_name}
                  </div>
                )}
              </div>

              <button className={`btn ${c.is_enrolled || isCreator ? 'btn-primary' : ''}`} style={{ width: '100%' }} onClick={() => openCourseOrPreview(c)}>
                {isCreator ? (
                  <>
                    <BookOpen size={14} /> Manage &amp; Open Course
                  </>
                ) : c.is_enrolled ? (
                  <>
                    <PlayCircle size={14} /> Continue Learning ({c.my_progress_pct}%)
                  </>
                ) : (
                  <>
                    <BookOpen size={14} /> Preview &amp; Enroll
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {previewCourse && (
        <div className="modal-backdrop" onClick={() => setPreviewCourse(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <span className="badge badge-peer" style={{ marginBottom: 8 }}>{previewCourse.course.category}</span>
            <h3 style={{ fontSize: '1.3rem', marginBottom: 6 }}>{previewCourse.course.title}</h3>
            <p className="muted" style={{ fontSize: '0.88rem', marginTop: 0 }}>{previewCourse.course.description}</p>

            {previewCourse.course.preview_content && (
              <div style={{ background: 'var(--amber-soft)', border: '1px solid #fde68a', padding: 12, borderRadius: 8, fontSize: '0.85rem', marginBottom: 14 }}>
                <strong>Interactive Preview:</strong> {previewCourse.course.preview_content}
              </div>
            )}

            <h4 style={{ margin: '12px 0 8px' }}>Course Sections &amp; Lectures</h4>
            {previewCourse.modules.map((m) => (
              <div key={m.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10, marginBottom: 8 }}>
                <strong style={{ fontSize: '0.9rem' }}>{m.title}</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.84rem' }}>
                  {m.lessons.map((l) => (
                    <li key={l.id} style={{ marginBottom: 4 }}>
                      {l.is_preview ? <Unlock size={12} color="#047857" /> : <Lock size={12} color="#6b7280" />}{' '}
                      {l.title} <span className="muted">({l.lesson_type}, {l.duration_minutes}m)</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="btn" onClick={() => setPreviewCourse(null)}>Close</button>
              <button
                className="btn"
                onClick={() => {
                  const cid = previewCourse.course.id;
                  setPreviewCourse(null);
                  setActiveCourseId(cid);
                }}
              >
                Watch Free Preview
              </button>
              <button className="btn btn-primary" onClick={() => handleEnroll(previewCourse.course)}>
                Enroll Now ({previewCourse.course.pricing_model === 'free' ? 'Free' : `${previewCourse.course.price_credits} credits`})
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 12 }}>Publish a New Course</h3>
            <form onSubmit={handleCreate}>
              <div className="field">
                <label>Course Title</label>
                <input className="input" required value={newCourse.title} onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })} />
              </div>
              <div className="field">
                <label>Subtitle</label>
                <input className="input" value={newCourse.subtitle} onChange={(e) => setNewCourse({ ...newCourse, subtitle: e.target.value })} />
              </div>
              <div className="field">
                <label>Description</label>
                <textarea className="textarea" rows="2" required value={newCourse.description} onChange={(e) => setNewCourse({ ...newCourse, description: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="field">
                  <label>Category</label>
                  <select className="select" value={newCourse.category} onChange={(e) => setNewCourse({ ...newCourse, category: e.target.value })}>
                    <option value="Engineering">Engineering</option>
                    <option value="Design">Design</option>
                    <option value="Data Science">Data Science</option>
                    <option value="Communication">Communication</option>
                    <option value="Languages">Languages</option>
                  </select>
                </div>
                <div className="field">
                  <label>Pricing Model</label>
                  <select className="select" value={newCourse.pricing_model} onChange={(e) => setNewCourse({ ...newCourse, pricing_model: e.target.value })}>
                    <option value="credits">Credits</option>
                    <option value="free">Free</option>
                    <option value="exchange">Skill Exchange</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>
              </div>
              {newCourse.pricing_model === 'credits' && (
                <div className="field">
                  <label>Price (Credits)</label>
                  <input className="input" type="number" min="1" value={newCourse.price_credits} onChange={(e) => setNewCourse({ ...newCourse, price_credits: e.target.value })} />
                </div>
              )}
              <div className="field">
                <label>Primary Skill</label>
                <select className="select" value={newCourse.skill_id} onChange={(e) => setNewCourse({ ...newCourse, skill_id: e.target.value })}>
                  <option value="">Optional...</option>
                  {skillsCatalog.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>First Section Title</label>
                <input className="input" value={newCourse.section_title} onChange={(e) => setNewCourse({ ...newCourse, section_title: e.target.value })} required />
              </div>
              <div className="field">
                <label>Video Lecture Title</label>
                <input className="input" value={newCourse.video_title} onChange={(e) => setNewCourse({ ...newCourse, video_title: e.target.value })} required />
              </div>
              <div className="field">
                <label>Video URL (optional MP4/YouTube — blank uses built-in interactive lecture)</label>
                <input className="input" placeholder="https://..." value={newCourse.video_url} onChange={(e) => setNewCourse({ ...newCourse, video_url: e.target.value })} />
              </div>
              <div className="field">
                <label>Lecture Notes / Course Material</label>
                <textarea className="textarea" rows="2" value={newCourse.reading_content} onChange={(e) => setNewCourse({ ...newCourse, reading_content: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn btn-emerald">Publish Course</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
