import { useState, useEffect } from 'react';
import {
  FlaskConical,
  HeartPulse,
  Glasses,
  Sliders,
  Play,
  Square,
  RotateCw,
  Layers,
  ShieldCheck,
  PlugZap,
  CheckCircle2,
} from 'lucide-react';

const VR_MODULES = [
  {
    id: 'anat-cardio',
    discipline: 'anatomy',
    skill: 'Human Anatomy & Physiology',
    title: 'Cardiovascular & Thoracic Dissection Lab',
    level: 'Intermediate',
    duration: '35 min',
    sceneKey: 'scene_anatomy_cardio_v1',
    objectives: [
      'Inspect cardiac chambers, valves, and coronary vessels in 1:1 spatial scale',
      'Toggle vascular, muscular, and skeletal anatomical layers',
      'Practice guided valve-flow diagnosis before practical peer evaluation',
    ],
    layers: ['Cardiovascular', 'Muscular', 'Skeletal', 'Nervous'],
  },
  {
    id: 'anat-musculo',
    discipline: 'anatomy',
    skill: 'Musculoskeletal Anatomy',
    title: 'Joint Biomechanics & Tendon Mapping',
    level: 'Beginner',
    duration: '25 min',
    sceneKey: 'scene_anatomy_joint_v1',
    objectives: [
      'Examine shoulder and knee articulation ranges in 3D space',
      'Isolate ligaments, tendons, and bone landmarks',
    ],
    layers: ['Skeletal', 'Muscular', 'Ligaments & Tendons'],
  },
  {
    id: 'sci-titration',
    discipline: 'science_lab',
    skill: 'Analytical Chemistry Lab',
    title: 'Acid-Base Titration & Reagent Safety Bench',
    level: 'Beginner',
    duration: '30 min',
    sceneKey: 'scene_lab_titration_v1',
    objectives: [
      'Operate virtual burette stopcock and observe indicator pH transition',
      'Verify PPE, fume hood airflow, and stoichiometric endpoint calculation',
    ],
    layers: ['Burette & Flask', 'pH Telemetry HUD', 'Fume Hood Safety'],
  },
  {
    id: 'sci-microscopy',
    discipline: 'science_lab',
    skill: 'Cellular & Molecular Biology Lab',
    title: 'Fluorescence Microscopy & Pipetting Station',
    level: 'Intermediate',
    duration: '40 min',
    sceneKey: 'scene_lab_microscopy_v1',
    objectives: [
      'Calibrate micropipettes (10uL - 1000uL) and load sample slides',
      'Switch optical objectives and inspect stained cellular structures',
    ],
    layers: ['Optical Stage', 'Fluorescence Channels', 'Pipette Calibration'],
  },
];

const DEFAULT_CONFIG = {
  runtimeMode: 'external_bridge',
  endpointUrl: 'ws://localhost:8765/vr-bridge',
  headsetProfile: 'openxr_quest',
  trackingSpace: 'roomscale',
  customSceneOverride: '',
  extraParamsJson: '{\n  "haptics": true,\n  "scale": 1.0\n}',
};

/**
 * ScienceLaboratoryVR UI Interface
 * Scoped exclusively to Science Lab & Anatomy skills.
 * Dispatches `skillweave:vr-launch` and `skillweave:vr-stop` CustomEvents and
 * invokes optional `onLaunchVR` / `onStopVR` callbacks so external VR
 * configurations can bind directly without modifying core app state.
 */
export function ScienceLabVR({ onLaunchVR, onStopVR, onNotice }) {
  const [disciplineFilter, setDisciplineFilter] = useState('all');
  const [selectedModuleId, setSelectedModuleId] = useState(VR_MODULES[0].id);
  const [activeLayers, setActiveLayers] = useState(new Set(VR_MODULES[0].layers));
  const [rotationDeg, setRotationDeg] = useState(0);
  const [zoomPct, setZoomPct] = useState(100);
  const [xrSupported, setXrSupported] = useState(null);
  const [sessionState, setSessionState] = useState('idle'); // idle | connecting | active
  const [showConfig, setShowConfig] = useState(true);
  const [config, setConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('skillweave_vr_config');
      return saved ? { ...DEFAULT_CONFIG, ...JSON.parse(saved) } : DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });

  const filteredModules = VR_MODULES.filter((m) =>
    disciplineFilter === 'all' ? true : m.discipline === disciplineFilter
  );

  const selectedModule =
    VR_MODULES.find((m) => m.id === selectedModuleId) || filteredModules[0] || VR_MODULES[0];

  useEffect(() => {
    setActiveLayers(new Set(selectedModule.layers));
  }, [selectedModule.id]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.xr?.isSessionSupported) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((ok) => setXrSupported(ok))
        .catch(() => setXrSupported(false));
    } else {
      setXrSupported(false);
    }
  }, []);

  function saveConfig(next) {
    setConfig(next);
    try {
      localStorage.setItem('skillweave_vr_config', JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }

  function toggleLayer(layer) {
    const next = new Set(activeLayers);
    if (next.has(layer)) next.delete(layer);
    else next.add(layer);
    setActiveLayers(next);
  }

  function buildSessionPayload() {
    let parsedExtra = {};
    try {
      parsedExtra = config.extraParamsJson ? JSON.parse(config.extraParamsJson) : {};
    } catch {
      parsedExtra = { raw: config.extraParamsJson };
    }
    return {
      moduleId: selectedModule.id,
      discipline: selectedModule.discipline,
      skill: selectedModule.skill,
      sceneKey: config.customSceneOverride.trim() || selectedModule.sceneKey,
      activeLayers: Array.from(activeLayers),
      runtimeMode: config.runtimeMode,
      endpointUrl: config.endpointUrl,
      headsetProfile: config.headsetProfile,
      trackingSpace: config.trackingSpace,
      extraParams: parsedExtra,
    };
  }

  function handleLaunchSession() {
    const payload = buildSessionPayload();
    setSessionState('active');
    window.dispatchEvent(new CustomEvent('skillweave:vr-launch', { detail: payload }));
    if (onLaunchVR) onLaunchVR(payload);
    if (onNotice) {
      onNotice(
        `VR interface ready for "${selectedModule.title}" (${payload.runtimeMode} -> ${payload.sceneKey}).`,
        'success'
      );
    }
  }

  function handleStopSession() {
    setSessionState('idle');
    window.dispatchEvent(new CustomEvent('skillweave:vr-stop', { detail: { moduleId: selectedModule.id } }));
    if (onStopVR) onStopVR(selectedModule.id);
    if (onNotice) onNotice('VR session interface reset to standby.', 'info');
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <span className="badge badge-verified">
              <Glasses size={12} /> Science Lab &amp; Anatomy Skills Only
            </span>
            <span className="badge badge-self mono">
              WebXR: {xrSupported === null ? 'Checking...' : xrSupported ? 'Detected' : 'Bridge / Config Mode'}
            </span>
          </div>
          <h2 className="serif-display" style={{ fontSize: '2rem' }}>
            Science Laboratory VR Section
          </h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Dedicated spatial learning interface restricted to Science Lab and Anatomy skills, ready to bind to your custom VR configuration.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className={`btn btn-sm ${disciplineFilter === 'all' ? 'btn-primary' : ''}`}
            onClick={() => setDisciplineFilter('all')}
          >
            All Science &amp; Anatomy
          </button>
          <button
            className={`btn btn-sm ${disciplineFilter === 'science_lab' ? 'btn-primary' : ''}`}
            onClick={() => setDisciplineFilter('science_lab')}
          >
            <FlaskConical size={14} /> Science Lab
          </button>
          <button
            className={`btn btn-sm ${disciplineFilter === 'anatomy' ? 'btn-primary' : ''}`}
            onClick={() => setDisciplineFilter('anatomy')}
          >
            <HeartPulse size={14} /> Anatomy
          </button>
          <button className="btn btn-sm" onClick={() => setShowConfig(!showConfig)}>
            <Sliders size={14} /> {showConfig ? 'Hide VR Config' : 'VR Config'}
          </button>
        </div>
      </div>

      {/* Main Layout: Left Module Selector + Right Spatial Viewport & Custom Config Interface */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(270px, 340px) 1fr', gap: 18, alignItems: 'start' }}>
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card" style={{ padding: 14 }}>
            <h3 style={{ fontSize: '1rem', marginBottom: 10 }}>Eligible VR Modules</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filteredModules.map((mod) => {
                const isSelected = mod.id === selectedModule.id;
                const Icon = mod.discipline === 'anatomy' ? HeartPulse : FlaskConical;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setSelectedModuleId(mod.id)}
                    style={{
                      textAlign: 'left',
                      padding: 12,
                      borderRadius: 10,
                      border: isSelected ? '1px solid var(--accent)' : '1px solid var(--border)',
                      background: isSelected ? 'var(--accent-soft)' : '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span className={`badge ${mod.discipline === 'anatomy' ? 'badge-rose' : 'badge-verified'}`}>
                        <Icon size={11} /> {mod.discipline === 'anatomy' ? 'Anatomy' : 'Science Lab'}
                      </span>
                      <span className="muted mono" style={{ fontSize: '0.72rem' }}>{mod.duration}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{mod.title}</div>
                    <div className="muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>{mod.skill} · {mod.level}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.88rem', marginBottom: 6 }}>
              <ShieldCheck size={16} color="#047857" /> Scope Guardrail
            </div>
            <p className="muted" style={{ fontSize: '0.8rem', margin: 0 }}>
              VR environments are enabled exclusively for hands-on <strong>Science Lab</strong> and <strong>Anatomy</strong> modules to keep spatial learning purposeful and lightweight.
            </p>
          </div>
        </aside>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Spatial VR Viewport UI */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div
              style={{
                background: 'radial-gradient(circle at 30% 20%, #1e3a8a 0%, #0b1120 68%, #020617 100%)',
                color: '#f8fafc',
                padding: '22px 24px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                <div>
                  <div className="mono" style={{ fontSize: '0.74rem', color: '#93c5fd', textTransform: 'uppercase' }}>
                    {selectedModule.discipline === 'anatomy' ? '3D Spatial Anatomy Rig' : 'Virtual Science Bench'} · Scene: {config.customSceneOverride.trim() || selectedModule.sceneKey}
                  </div>
                  <h3 style={{ fontSize: '1.35rem', marginTop: 4 }}>{selectedModule.title}</h3>
                </div>
                <span className={`badge ${sessionState === 'active' ? 'badge-verified' : 'badge-amber'} mono`}>
                  {sessionState === 'active' ? 'VR SESSION ACTIVE' : 'STANDBY / READY'}
                </span>
              </div>

              {/* Interactive Spatial Stage Placeholder for User's VR Canvas/Stream */}
              <div
                id="vr-viewport-mount"
                data-vr-scene={config.customSceneOverride.trim() || selectedModule.sceneKey}
                data-vr-runtime={config.runtimeMode}
                style={{
                  minHeight: 240,
                  borderRadius: 12,
                  border: '1px dashed rgba(148, 163, 184, 0.45)',
                  background: 'rgba(15, 23, 42, 0.65)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 24,
                  textAlign: 'center',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    transform: `rotate(${rotationDeg}deg) scale(${zoomPct / 100})`,
                    transition: 'transform 0.2s ease',
                    width: 84,
                    height: 84,
                    borderRadius: 20,
                    background: selectedModule.discipline === 'anatomy'
                      ? 'linear-gradient(135deg, #be123c, #1d4ed8)'
                      : 'linear-gradient(135deg, #047857, #1d4ed8)',
                    display: 'grid',
                    placeItems: 'center',
                    boxShadow: '0 12px 30px rgba(0,0,0,0.4)',
                  }}
                >
                  {selectedModule.discipline === 'anatomy' ? <HeartPulse size={38} /> : <FlaskConical size={38} />}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                    {sessionState === 'active'
                      ? `Streaming to ${config.headsetProfile} (${config.trackingSpace})`
                      : 'VR Viewport Mount (#vr-viewport-mount)'}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#cbd5e1', marginTop: 4 }}>
                    Active Layers: {Array.from(activeLayers).join(' · ') || 'None'} · Yaw {rotationDeg}° · Scale {zoomPct}%
                  </div>
                </div>
              </div>

              {/* Spatial Controls & Launch Trigger */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ background: '#1e293b', color: '#fff', borderColor: '#334155' }}
                    onClick={() => setRotationDeg((r) => (r + 45) % 360)}
                  >
                    <RotateCw size={13} /> Rotate 45°
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ background: '#1e293b', color: '#fff', borderColor: '#334155' }}
                    onClick={() => setZoomPct((z) => (z >= 130 ? 80 : z + 15))}
                  >
                    Zoom ({zoomPct}%)
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {sessionState === 'active' ? (
                    <button type="button" className="btn btn-sm" style={{ background: '#be123c', color: '#fff', borderColor: '#be123c' }} onClick={handleStopSession}>
                      <Square size={13} /> End VR Session
                    </button>
                  ) : (
                    <button type="button" className="btn btn-emerald" onClick={handleLaunchSession}>
                      <Play size={14} /> Launch VR Session
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Layer Toggles & Objectives */}
            <div style={{ padding: 18 }}>
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Layers size={14} /> {selectedModule.discipline === 'anatomy' ? 'Anatomical Layers' : 'Lab Bench Instruments'}
                </div>
                <div className="pill-row">
                  {selectedModule.layers.map((layer) => {
                    const active = activeLayers.has(layer);
                    return (
                      <button
                        key={layer}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                        onClick={() => toggleLayer(layer)}
                      >
                        {active && <CheckCircle2 size={13} />} {layer}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Lab Learning Objectives
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.88rem' }}>
                  {selectedModule.objectives.map((obj, idx) => (
                    <li key={idx} style={{ marginBottom: 4 }}>{obj}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Plug-in Configuration Interface for User's Custom VR Setup */}
          {showConfig && (
            <div className="card card-highlight">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <PlugZap size={18} color="#1d4ed8" /> Custom VR Configuration Interface
                </h3>
                <span className="muted mono" style={{ fontSize: '0.75rem' }}>
                  Event: skillweave:vr-launch
                </span>
              </div>
              <p className="muted" style={{ fontSize: '0.84rem', marginTop: 0 }}>
                Bind your own WebXR runtime, Unity/Unreal WebSocket bridge, or headset profile. Settings persist locally in <span className="mono">skillweave_vr_config</span>.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label>VR Runtime / Bridge Mode</label>
                  <select
                    className="select"
                    value={config.runtimeMode}
                    onChange={(e) => saveConfig({ ...config, runtimeMode: e.target.value })}
                  >
                    <option value="external_bridge">External WebSocket / HTTP Bridge</option>
                    <option value="webxr">Browser WebXR (immersive-vr)</option>
                    <option value="unity_webgl">Unity / Three.js Embedded Mount</option>
                    <option value="headset_deeplink">Standalone Headset Deep Link</option>
                  </select>
                </div>

                <div className="field">
                  <label>Target Headset / Device Profile</label>
                  <select
                    className="select"
                    value={config.headsetProfile}
                    onChange={(e) => saveConfig({ ...config, headsetProfile: e.target.value })}
                  >
                    <option value="openxr_quest">Meta Quest / OpenXR</option>
                    <option value="steamvr_vive">PCVR / SteamVR / Vive</option>
                    <option value="vision_spatial">Spatial WebXR Headset</option>
                    <option value="desktop_3d">Desktop 3D Simulation Fallback</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                <div className="field">
                  <label>Bridge Endpoint / Scene Host URL</label>
                  <input
                    className="input mono"
                    value={config.endpointUrl}
                    onChange={(e) => saveConfig({ ...config, endpointUrl: e.target.value })}
                    placeholder="ws://localhost:8765/vr-bridge"
                  />
                </div>
                <div className="field">
                  <label>Tracking Space</label>
                  <select
                    className="select"
                    value={config.trackingSpace}
                    onChange={(e) => saveConfig({ ...config, trackingSpace: e.target.value })}
                  >
                    <option value="roomscale">Room-Scale (6DoF)</option>
                    <option value="seated">Seated Lab Bench</option>
                    <option value="bounded">Bounded Floor</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Custom Scene ID Override (optional)</label>
                <input
                  className="input mono"
                  value={config.customSceneOverride}
                  onChange={(e) => saveConfig({ ...config, customSceneOverride: e.target.value })}
                  placeholder={selectedModule.sceneKey}
                />
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label>Custom Configuration Parameters (JSON)</label>
                <textarea
                  className="textarea mono"
                  rows="3"
                  style={{ fontSize: '0.82rem' }}
                  value={config.extraParamsJson}
                  onChange={(e) => saveConfig({ ...config, extraParamsJson: e.target.value })}
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
