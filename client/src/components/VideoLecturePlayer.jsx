import { useState, useEffect, useMemo } from 'react';
import { Play, Pause, RotateCcw, Volume2, Maximize2 } from 'lucide-react';

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VideoLecturePlayer({ title, videoUrl, content, durationMinutes = 15 }) {
  const isYoutube = videoUrl && (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be'));
  const isDirectVideo = videoUrl && (videoUrl.startsWith('http://') || videoUrl.startsWith('https://')) && !isYoutube;

  const slides = useMemo(() => {
    const lines = (content || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      return [
        { heading: title, body: 'Interactive lecture walkthrough and architecture breakdown.' },
        { heading: 'Key Concepts', body: 'Apply modular patterns, accessibility, and practical verification.' },
      ];
    }
    return lines.map((line, idx) => ({
      heading: idx === 0 ? title : `Chapter ${idx + 1}`,
      body: line,
    }));
  }, [title, content]);

  const totalSeconds = Math.max(30, slides.length * 12);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    setPlaying(false);
    setElapsed(0);
  }, [title, videoUrl]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 0.5 * speed;
        if (next >= totalSeconds) {
          setPlaying(false);
          return totalSeconds;
        }
        return next;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [playing, speed, totalSeconds]);

  if (isDirectVideo) {
    return (
      <div style={{ borderRadius: 12, overflow: 'hidden', background: '#0f172a' }}>
        <video src={videoUrl} controls style={{ width: '100%', maxHeight: 420, display: 'block' }} />
      </div>
    );
  }

  if (isYoutube) {
    const embedUrl = videoUrl
      .replace('watch?v=', 'embed/')
      .replace('youtu.be/', 'www.youtube.com/embed/');
    return (
      <div style={{ borderRadius: 12, overflow: 'hidden', background: '#0f172a', aspectRatio: '16 / 9' }}>
        <iframe
          src={embedUrl}
          title={title}
          style={{ width: '100%', height: '100%', border: 0 }}
          allowFullScreen
        />
      </div>
    );
  }

  const activeSlideIndex = Math.min(
    slides.length - 1,
    Math.floor((elapsed / totalSeconds) * slides.length)
  );
  const currentSlide = slides[activeSlideIndex];
  const progressPct = Math.round((elapsed / totalSeconds) * 100);

  return (
    <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid #1e293b', background: '#0f172a', color: '#f8fafc' }}>
      <div
        style={{
          minHeight: 280,
          padding: '28px 32px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'radial-gradient(circle at top right, #1e3a8a 0%, #0f172a 70%)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', opacity: 0.85 }}>
          <span className="mono">LECTURE SLIDE {activeSlideIndex + 1} / {slides.length}</span>
          <span className="mono">~{durationMinutes} min module</span>
        </div>

        <div style={{ margin: '20px 0' }}>
          <div style={{ fontSize: '0.8rem', color: '#93c5fd', fontWeight: 700, textTransform: 'uppercase', marginBottom: 6 }}>
            {currentSlide.heading}
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 600, lineHeight: 1.45 }}>
            {currentSlide.body}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {slides.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setElapsed((idx / slides.length) * totalSeconds)}
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                border: '1px solid rgba(255,255,255,0.2)',
                background: idx === activeSlideIndex ? '#2563eb' : 'rgba(255,255,255,0.08)',
                color: '#fff',
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              Ch {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Player Controls Bar */}
      <div style={{ background: '#020617', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => {
            if (elapsed >= totalSeconds) setElapsed(0);
            setPlaying(!playing);
          }}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {playing ? 'Pause' : 'Play'}
        </button>

        <button
          type="button"
          className="btn btn-sm"
          style={{ background: '#1e293b', color: '#fff', borderColor: '#334155' }}
          onClick={() => {
            setElapsed(0);
            setPlaying(false);
          }}
          title="Restart lecture"
        >
          <RotateCcw size={13} />
        </button>

        <input
          type="range"
          min="0"
          max={totalSeconds}
          step="0.5"
          value={elapsed}
          onChange={(e) => setElapsed(Number(e.target.value))}
          style={{ flex: 1, minWidth: 120 }}
          aria-label="Lecture progress"
        />

        <span className="mono" style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
          {formatTime(elapsed)} / {formatTime(totalSeconds)} ({progressPct}%)
        </span>

        <button
          type="button"
          className="btn btn-sm"
          style={{ background: '#1e293b', color: '#fff', borderColor: '#334155' }}
          onClick={() => setSpeed(speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1)}
        >
          {speed}x
        </button>

        <Volume2 size={15} color="#94a3b8" />
        <Maximize2 size={14} color="#94a3b8" />
      </div>
    </div>
  );
}
