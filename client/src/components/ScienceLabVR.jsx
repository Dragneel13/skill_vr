import { useEffect, useState } from 'react';

const dashboardUrl = '/skillshare-vr/';

export function ScienceLabVR() {
  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    fetch(dashboardUrl, { method: 'HEAD', signal: request.signal })
      .then(response => setState(response.ok ? 'ready' : 'unavailable'))
      .catch(error => {
        if (error.name !== 'AbortError') setState('unavailable');
      });
    return () => request.abort();
  }, [attempt]);

  return (
    <section className="skillshare-vr" aria-label="SkillWeave VR classrooms">
      <div className="skillshare-vr-heading">
        <h2>SkillWeave VR</h2>
        {state === 'ready' && <a href={dashboardUrl} target="_blank" rel="noreferrer">Open dashboard in a new tab ↗</a>}
      </div>
      {state === 'loading' && <p role="status">Connecting to the VR classroom service…</p>}
      {state === 'unavailable' && (
        <div role="status">
          <p>The VR classroom service is unavailable.</p>
          <button type="button" onClick={() => {
            setState('loading');
            setAttempt(previous => previous + 1);
          }}>Try again</button>
        </div>
      )}
      {state === 'ready' && (
        <iframe
          className="skillshare-vr-frame"
          title="SkillWeave VR classroom dashboard"
          src={dashboardUrl}
          allow="microphone; fullscreen"
        />
      )}
    </section>
  );
}
