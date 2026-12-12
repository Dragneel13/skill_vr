import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  PlayCircle,
  FileText,
  Download,
  Video,
  ClipboardCheck,
  CheckCircle2,
  Circle,
  Lock,
  Plus,
  Star,
  MessageSquare,
} from 'lucide-react';
import { api } from '../api.js';
import { VideoLecturePlayer } from './VideoLecturePlayer.jsx';

const TYPE_ICON = {
  video: PlayCircle,
  article: FileText,
  resource: Download,
  live_session: Video,
  assignment: ClipboardCheck,
};

export function CoursePlayer({ courseId, user, onBack, onNotice, onOpenChat, onRequireAuth }) {
  const [data, setData] = useState(null);
  const [activeLesson, setActiveLesson] = useState(null);
  const [showManage, setShowManage] = useState(false);
  const [newSection, setNewSection] = useState({ title: '', description: '' });
  const [newLesson, setNewLesson] = useState({
    module_id: '',
    title: '',
    lesson_type: 'video',
    duration_minutes: 15,
    content: '',
    video_url: '',
    resource_content: '',
    resource_filename: '',
    is_preview: false,
  });
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [assignForm, setAssignForm] = useState({ artifact_url: '', summary: '' });

  async function loadCourse(keepLessonId = null) {
    try {
      const res = await api(`/courses/${courseId}`);
      setData(res);
      const allLessons = res.modules.flatMap((m) => m.lessons);
      if (keepLessonId) {
        const found = allLessons.find((l) => l.id === keepLessonId);
        if (found) setActiveLesson(found);
      } else if (!activeLesson && allLessons.length > 0) {
        setActiveLesson(allLessons[0]);
      }
      if (res.modules.length > 0 && !newLesson.module_id) {
        setNewLesson((prev) => ({ ...prev, module_id: String(res.modules[0].id) }));
      }
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  useEffect(() => {
    loadCourse();
  }, [courseId, user?.id]);

  if (!data) return <div className="card">Loading course workspace...</div>;

  const { course, modules, enrollment, reviews = [], assessments = [] } = data;
  const isCreator = user && user.id === course.creator_id;
  const completedSet = new Set((enrollment?.completed_lesson_ids || []).map(Number));
  const allLessons = modules.flatMap((m) => m.lessons);
  const canAccessLesson = (l) => Boolean(l.is_preview || enrollment || isCreator);

  async function toggleLessonComplete(lesson) {
    if (!user) return onRequireAuth();
    if (!enrollment) return onNotice('Please enroll in the course to track progress.', 'error');
    try {
      const done = !completedSet.has(lesson.id);
      await api(`/courses/${course.id}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({ lesson_id: lesson.id, completed: done }),
      });
      await loadCourse(lesson.id);
      onNotice(done ? `Completed "${lesson.title}"` : 'Lesson marked incomplete', 'success');
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function enrollNow() {
    if (!user) return onRequireAuth();
    try {
      await api(`/courses/${course.id}/enroll`, {
        method: 'POST',
        body: JSON.stringify({ payment_mode: course.pricing_model }),
      });
      onNotice(`Enrolled in "${course.title}"!`, 'success');
      await loadCourse(activeLesson?.id);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function addSection(e) {
    e.preventDefault();
    try {
      const res = await api(`/courses/${course.id}/modules`, {
        method: 'POST',
        body: JSON.stringify(newSection),
      });
      setNewSection({ title: '', description: '' });
      setNewLesson((prev) => ({ ...prev, module_id: String(res.module.id) }));
      onNotice('Section added!', 'success');
      loadCourse(activeLesson?.id);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function addLesson(e) {
    e.preventDefault();
    try {
      const res = await api(`/courses/modules/${newLesson.module_id}/lessons`, {
        method: 'POST',
        body: JSON.stringify(newLesson),
      });
      setNewLesson({
        ...newLesson,
        title: '',
        content: '',
        video_url: '',
        resource_content: '',
        resource_filename: '',
      });
      onNotice('Lecture/material added!', 'success');
      await loadCourse(res.lesson.id);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    try {
      await api(`/courses/${course.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify(reviewForm),
      });
      setReviewForm({ rating: 5, comment: '' });
      onNotice('Course review submitted!', 'success');
      loadCourse(activeLesson?.id);
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  async function submitCourseAssignment(e, assessmentId) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    try {
      await api(`/assessments/${assessmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify(assignForm),
      });
      setAssignForm({ artifact_url: '', summary: '' });
      onNotice('Practical assignment submitted for rubric verification!', 'success');
    } catch (err) {
      onNotice(err.message, 'error');
    }
  }

  const currentIdx = allLessons.findIndex((l) => l.id === activeLesson?.id);
  const nextLesson = currentIdx >= 0 && currentIdx < allLessons.length - 1 ? allLessons[currentIdx + 1] : null;

  return (
    <div>
      {/* Header Bar */}
      <div className="card" style={{ marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <button className="btn btn-sm" onClick={onBack} style={{ marginBottom: 8 }}>
            <ArrowLeft size={14} /> Back to Marketplace
          </button>
          <h2 className="serif-display" style={{ fontSize: '1.85rem' }}>{course.title}</h2>
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            Instructor: <strong>{course.creator_name}</strong> · {course.category} ·{' '}
            <Star size={12} style={{ color: '#d97706', verticalAlign: '-2px' }} /> {course.rating_avg} ({course.rating_count} reviews)
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {enrollment ? (
            <div style={{ minWidth: 180 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>
                <span>Course Progress</span>
                <span className="mono">{enrollment.progress_pct}%</span>
              </div>
              <div style={{ height: 8, background: 'var(--surface-muted)', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ width: `${enrollment.progress_pct}%`, height: '100%', background: 'var(--emerald)' }} />
              </div>
            </div>
          ) : (
            !isCreator && (
              <button className="btn btn-primary" onClick={enrollNow}>
                Enroll ({course.pricing_model === 'free' ? 'Free' : `${course.price_credits} credits`})
              </button>
            )
          )}

          {user && !isCreator && onOpenChat && (
            <button className="btn" onClick={() => onOpenChat(course.creator_id)}>
              <MessageSquare size={14} /> Message Instructor
            </button>
          )}

          {isCreator && (
            <button className="btn btn-emerald" onClick={() => setShowManage(!showManage)}>
              <Plus size={14} /> {showManage ? 'Close Curriculum Editor' : 'Add Sections & Lectures'}
            </button>
          )}
        </div>
      </div>

      {/* Instructor Curriculum Editor */}
      {showManage && isCreator && (
        <div className="card card-highlight" style={{ marginBottom: 18 }}>
          <h3 style={{ marginBottom: 10 }}>Curriculum Builder</h3>
          <div className="grid-2">
            <form onSubmit={addSection}>
              <h4 style={{ marginBottom: 8 }}>1. Add Course Section</h4>
              <div className="field">
                <label>Section Title</label>
                <input className="input" required placeholder="e.g. Section 3: Deployment & Monitoring" value={newSection.title} onChange={(e) => setNewSection({ ...newSection, title: e.target.value })} />
              </div>
              <div className="field">
                <label>Section Overview</label>
                <input className="input" value={newSection.description} onChange={(e) => setNewSection({ ...newSection, description: e.target.value })} />
              </div>
              <button className="btn btn-primary btn-sm" type="submit">Add Section</button>
            </form>

            <form onSubmit={addLesson}>
              <h4 style={{ marginBottom: 8 }}>2. Add Lecture / Material to Section</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="field">
                  <label>Target Section</label>
                  <select className="select" value={newLesson.module_id} onChange={(e) => setNewLesson({ ...newLesson, module_id: e.target.value })} required>
                    {modules.map((m) => (
                      <option key={m.id} value={m.id}>{m.title}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Content Type</label>
                  <select className="select" value={newLesson.lesson_type} onChange={(e) => setNewLesson({ ...newLesson, lesson_type: e.target.value })}>
                    <option value="video">Video Lecture</option>
                    <option value="article">Course Reading / Material</option>
                    <option value="resource">Downloadable Resource</option>
                    <option value="live_session">Live Session</option>
                    <option value="assignment">Practical Assignment</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Lesson Title</label>
                <input className="input" required value={newLesson.title} onChange={(e) => setNewLesson({ ...newLesson, title: e.target.value })} />
              </div>
              {newLesson.lesson_type === 'video' && (
                <div className="field">
                  <label>Video URL (MP4 / YouTube, or leave blank for interactive slide lecture)</label>
                  <input className="input" placeholder="https://..." value={newLesson.video_url} onChange={(e) => setNewLesson({ ...newLesson, video_url: e.target.value })} />
                </div>
              )}
              <div className="field">
                <label>Lecture Notes / Material Content</label>
                <textarea className="textarea" rows="2" value={newLesson.content} onChange={(e) => setNewLesson({ ...newLesson, content: e.target.value })} />
              </div>
              {newLesson.lesson_type === 'resource' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input className="input" placeholder="Filename (e.g. guide.md)" value={newLesson.resource_filename} onChange={(e) => setNewLesson({ ...newLesson, resource_filename: e.target.value })} />
                  <input className="input" placeholder="Downloadable file text..." value={newLesson.resource_content} onChange={(e) => setNewLesson({ ...newLesson, resource_content: e.target.value })} />
                </div>
              )}
              <button className="btn btn-emerald btn-sm" style={{ marginTop: 8 }} type="submit">Add Lecture / Material</button>
            </form>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Left Sections Sidebar + Right Lecture Stage */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 330px) 1fr', gap: 18, alignItems: 'start' }}>
        <aside className="card" style={{ padding: 14 }}>
          <h3 style={{ fontSize: '1rem', marginBottom: 10 }}>Course Sections</h3>
          {modules.map((m) => (
            <div key={m.id} style={{ marginBottom: 14 }}>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: 4 }}>{m.title}</div>
              {m.description && <div className="muted" style={{ fontSize: '0.76rem', marginBottom: 6 }}>{m.description}</div>}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {m.lessons.map((l) => {
                  const Icon = TYPE_ICON[l.lesson_type] || FileText;
                  const isDone = completedSet.has(l.id);
                  const isActive = activeLesson?.id === l.id;
                  const unlocked = canAccessLesson(l);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setActiveLesson(l)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        textAlign: 'left',
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: isActive ? '1px solid var(--accent)' : '1px solid var(--border)',
                        background: isActive ? 'var(--accent-soft)' : '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        {isDone ? (
                          <CheckCircle2 size={15} color="#047857" />
                        ) : unlocked ? (
                          <Icon size={15} color="#1d4ed8" />
                        ) : (
                          <Lock size={14} color="#6b7280" />
                        )}
                        <span style={{ fontSize: '0.82rem', fontWeight: isActive ? 700 : 500 }}>{l.title}</span>
                      </div>
                      <span className="muted mono" style={{ fontSize: '0.72rem', flexShrink: 0 }}>{l.duration_minutes}m</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {activeLesson ? (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <div>
                  <span className="badge badge-peer" style={{ textTransform: 'uppercase' }}>{activeLesson.lesson_type.replace('_', ' ')}</span>
                  <h3 style={{ fontSize: '1.3rem', marginTop: 6 }}>{activeLesson.title}</h3>
                </div>
                {enrollment && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className={`btn btn-sm ${completedSet.has(activeLesson.id) ? 'btn-emerald' : ''}`}
                      onClick={() => toggleLessonComplete(activeLesson)}
                    >
                      {completedSet.has(activeLesson.id) ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                      {completedSet.has(activeLesson.id) ? 'Completed' : 'Mark Complete'}
                    </button>
                    {nextLesson && (
                      <button className="btn btn-sm btn-primary" onClick={() => setActiveLesson(nextLesson)}>
                        Next Lesson →
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!canAccessLesson(activeLesson) ? (
                <div style={{ padding: 32, textAlign: 'center', background: 'var(--surface-muted)', borderRadius: 12 }}>
                  <Lock size={28} color="#6b7280" />
                  <h4 style={{ margin: '8px 0 4px' }}>Enroll to unlock this lesson</h4>
                  <p className="muted" style={{ fontSize: '0.88rem' }}>
                    Preview lessons are open to everyone. Enroll to unlock all videos, downloadable kits, and assignments.
                  </p>
                  <button className="btn btn-primary" onClick={enrollNow}>Enroll Now</button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {activeLesson.lesson_type === 'video' && (
                    <VideoLecturePlayer
                      title={activeLesson.title}
                      videoUrl={activeLesson.video_url}
                      content={activeLesson.content}
                      durationMinutes={activeLesson.duration_minutes}
                    />
                  )}

                  {activeLesson.content && (
                    <div style={{ background: 'var(--surface-muted)', padding: 16, borderRadius: 10, whiteSpace: 'pre-wrap', fontSize: '0.92rem' }}>
                      {activeLesson.content}
                    </div>
                  )}

                  {(activeLesson.resource_content || activeLesson.resource_filename) && (
                    <div style={{ border: '1px solid #a7f3d0', background: 'var(--emerald-soft)', padding: 14, borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <div>
                        <strong>Course Material Attachment:</strong>{' '}
                        <span className="mono">{activeLesson.resource_filename || 'study-material.md'}</span>
                      </div>
                      <a
                        className="btn btn-sm btn-emerald"
                        href={`/api/courses/lessons/${activeLesson.id}/download`}
                        download
                      >
                        <Download size={14} /> Download Material
                      </a>
                    </div>
                  )}

                  {activeLesson.lesson_type === 'live_session' && (
                    <div style={{ border: '1px solid #bfdbfe', background: 'var(--accent-soft)', padding: 16, borderRadius: 10 }}>
                      <strong>Live Interactive Session Room</strong>
                      <p className="muted" style={{ fontSize: '0.86rem', margin: '6px 0 10px' }}>
                        Coordinate directly with {course.creator_name} in real-time chat and shared session notes.
                      </p>
                      {onOpenChat && (
                        <button className="btn btn-primary btn-sm" onClick={() => (user ? onOpenChat(course.creator_id) : onRequireAuth())}>
                          <MessageSquare size={14} /> Open Instructor Chat Room
                        </button>
                      )}
                    </div>
                  )}

                  {activeLesson.lesson_type === 'assignment' && assessments.length > 0 && (
                    <div style={{ border: '1px solid var(--border)', padding: 16, borderRadius: 10 }}>
                      <h4 style={{ marginBottom: 6 }}>Practical Milestone Submission: {assessments[0].title}</h4>
                      <p className="muted" style={{ fontSize: '0.85rem', marginTop: 0 }}>{assessments[0].project_brief}</p>
                      <form onSubmit={(e) => submitCourseAssignment(e, assessments[0].id)}>
                        <div className="field">
                          <label>Project / GitHub URL</label>
                          <input className="input" placeholder="https://github.com/..." value={assignForm.artifact_url} onChange={(e) => setAssignForm({ ...assignForm, artifact_url: e.target.value })} />
                        </div>
                        <div className="field">
                          <label>Implementation Summary</label>
                          <textarea className="textarea" rows="3" required value={assignForm.summary} onChange={(e) => setAssignForm({ ...assignForm, summary: e.target.value })} />
                        </div>
                        <button className="btn btn-primary btn-sm" type="submit">Submit for Rubric Verification</button>
                      </form>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="card">No lessons in this course yet.</div>
          )}

          {/* Course Reviews Section */}
          <div className="card">
            <h3 style={{ marginBottom: 10 }}>Learner Reviews &amp; Ratings</h3>
            {enrollment && !isCreator && (
              <form onSubmit={submitReview} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 14, marginBottom: 14 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Your Rating:</label>
                  <select className="select" style={{ width: 120 }} value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}>
                    <option value={5}>5 Stars</option>
                    <option value={4}>4 Stars</option>
                    <option value={3}>3 Stars</option>
                    <option value={2}>2 Stars</option>
                    <option value={1}>1 Star</option>
                  </select>
                </div>
                <textarea className="textarea" rows="2" placeholder="Share concrete feedback on the course content..." value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} required />
                <button className="btn btn-sm btn-primary" style={{ marginTop: 8 }} type="submit">Post Verified Review</button>
              </form>
            )}
            {reviews.length === 0 ? (
              <p className="muted">No reviews yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {reviews.map((r) => (
                  <div key={r.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                      <strong>{r.reviewer_name}</strong>
                      <span className="mono" style={{ color: '#d97706' }}>{'★'.repeat(r.rating)}</span>
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
