'use strict';

const organs = [
  { name: 'Brain', color: '#cf94cc', system: 'Nervous system', text: 'The brain processes sensory information and coordinates movement, thought and memory.', fact: 'Ask the learner to name a sense the brain helps interpret.' },
  { name: 'Lungs', color: '#fa928d', system: 'Respiratory system', text: 'The lungs transfer oxygen into the bloodstream and remove carbon dioxide as you exhale.', fact: 'Follow the path of air from the trachea to the lungs.' },
  { name: 'Heart', color: '#e84667', system: 'Circulatory system', text: 'The heart pumps blood to the lungs and the rest of the body. Its four chambers receive and send blood through two linked circuits.', fact: 'Point to the lungs, then explain why the heart sends blood there.' },
  { name: 'Liver', color: '#ab664d', system: 'Digestive system', text: 'The liver processes nutrients, makes bile and helps remove substances from the bloodstream.', fact: 'The liver sits mostly on the body’s right side.' },
  { name: 'Stomach', color: '#f3b16e', system: 'Digestive system', text: 'The stomach churns food and mixes it with acid and enzymes before passing it to the small intestine.', fact: 'Compare the stomach’s position with the liver.' },
  { name: 'Kidneys', color: '#b4608a', system: 'Urinary system', text: 'The kidneys filter blood, regulate water and salts, and produce urine.', fact: 'Rotate the model to find the paired kidneys toward the back.' },
  { name: 'Intestines', color: '#d99777', system: 'Digestive system', text: 'The small intestine absorbs most nutrients. The large intestine absorbs more water and forms stool.', fact: 'Trace the route from the stomach into the intestines.' }
];
const byId = id => document.getElementById(id);
const stage = byId('viewport');
const message = byId('message');
const organIds = ['brain','lungs','heart','liver','stomach','kidneys','intestines'];
const chips = [];
let highlight = true;
let applyShared = () => {};
const act = (key, value, local, extra = {}) => {
  if (window.classroomRoom?.active) window.classroomRoom.send({type:'anatomy',key,value,...extra});
  else local();
};
for (const [index, organ] of organs.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  const dot = document.createElement('span');
  dot.className = 'swatch';
  dot.style.background = organ.color;
  button.append(dot, document.createTextNode(organ.name));
  button.addEventListener('click', () => act('selected', organIds[index], () => select(index)));
  byId('organs').append(button);
  chips.push(button);
}

const surfaces = [];
let selected = -1;
let updateModels = () => {};
function select(index) {
  const organ = organs[index];
  selected = index;
  byId('system').textContent = organ.system.toUpperCase();
  byId('organName').textContent = organ.name;
  byId('description').textContent = organ.text;
  byId('fact').textContent = organ.fact;
  chips.forEach((button, id) => button.setAttribute('aria-pressed', String(id === selected)));
  surfaces.forEach((surface, id) => {
    surface.emissiveIntensity = highlight && id === selected ? 0.45 : 0.03;
  });
  updateModels();
}
select(2);

function startClassroom() {
  const { Scene, Color, Fog, PerspectiveCamera, WebGLRenderer, Vector2, Vector3,
    Mesh, Group, MeshStandardMaterial, MeshBasicMaterial, BoxGeometry,
    CylinderGeometry, BufferGeometry, BufferAttribute, Line, LineBasicMaterial, HemisphereLight, DirectionalLight,
    Raycaster, GridHelper } = THREE;
  const scene = new Scene();
  scene.background = new Color('#182737');
  scene.fog = new Fog('#182737', 11, 24);
  const camera = new PerspectiveCamera(37, 1, 0.05, 35);
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Interactive 3D classroom');
  stage.append(canvas);
  message.hidden = true;

  const mat = (color, options) => new MeshStandardMaterial({ color, roughness: 0.45, ...options });
  const box = new BoxGeometry();
  const cylinder = new CylinderGeometry(1, 1, 1, 64);
  function mesh(parent, geometry, material, x, y, z, sx, sy, sz) {
    const item = new Mesh(geometry, material);
    item.position.set(x, y, z);
    item.scale.set(sx, sy, sz);
    parent.add(item);
    return item;
  }

  scene.add(new HemisphereLight('#d8eeff', '#465169', 2.35));
  const key = new DirectionalLight('#ffffff', 3.0);
  key.position.set(1, 6, 4);
  scene.add(key);
  const rim = new DirectionalLight('#88dfff', 2.2);
  rim.position.set(-4, 4, -4);
  scene.add(rim);

  const charcoal = mat('#22364b');
  const panels = mat('#314a5d', { metalness: 0.32 });
  const trim = new MeshBasicMaterial({ color: '#57958e' });
  mesh(scene, box, charcoal, 0, -0.05, 0, 18, 0.1, 18);
  const grid = new GridHelper(18, 24, '#344d62', '#293f53');
  grid.position.y = 0.008;
  scene.add(grid);
  mesh(scene, box, charcoal, 0, 3, -4.2, 17, 6, 0.2);
  for (let x = -7; x <= 7; x += 2) {
    mesh(scene, box, panels, x, 2.25, -4.04, 1.86, 4.3, 0.08);
    mesh(scene, box, trim, x, 0.17, -3.98, 1.86, 0.025, 0.022);
  }
  mesh(scene, cylinder, panels, 0, 0.17, 0, 1.48, 0.34, 1.48);
  mesh(scene, cylinder, trim, 0, 0.30, 0, 1.49, 0.035, 1.49);

  // Keep both viewpoints visible as labels in the room, even when only one is active locally.
  function station(x, color, title) {
    const table = mat(color, { metalness: 0.25 });
    mesh(scene, box, table, x, 0.065, -0.58, 0.72, 0.13, 0.9);
    const label = document.createElement('canvas');
    label.width = 512;
    label.height = 96;
    const pen = label.getContext('2d');
    pen.fillStyle = '#132634';
    pen.fillRect(0, 0, label.width, label.height);
    pen.font = 'bold 48px sans-serif';
    pen.fillStyle = '#edf8ff';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(title, 256, 48);
    const texture = new THREE.CanvasTexture(label);
    texture.colorSpace = THREE.SRGBColorSpace;
    const display = new Mesh(new THREE.PlaneGeometry(0.68, 0.14),
      new MeshBasicMaterial({ map: texture }));
    display.position.set(x, 0.21, -0.115);
    scene.add(display);
  }
  station(-2.12, '#438a7c', 'TEACHER');
  station(2.12, '#706eb3', 'LEARNER');

  const model = new Group();
  model.position.y = 0.36;
  scene.add(model);
  function unpack(value, Type) {
    return new Type(Uint8Array.from(atob(value), char => char.charCodeAt(0)).buffer);
  }
  const avatarGeometry = new BufferGeometry();
  avatarGeometry.setAttribute('position', new BufferAttribute(unpack(classroomAvatar.positions, Float32Array), 3));
  avatarGeometry.setAttribute('color', new BufferAttribute(unpack(classroomAvatar.colors, Uint8Array), 3, true));
  avatarGeometry.computeVertexNormals();
  const avatarMaterial = mat('#ffffff', { vertexColors: true, roughness: 0.75 });
  for (const x of [-2.1, 2.1]) {
    const avatar = new Mesh(avatarGeometry, avatarMaterial);
    avatar.position.set(x, 0, -0.82);
    avatar.rotation.y = x * -0.16;
    scene.add(avatar);
  }

  function atlasMesh(key, material) {
    const source = anatomyMeshes[key];
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(unpack(source.positions, Float32Array), 3));
    geometry.setIndex(new BufferAttribute(unpack(source.indices, Uint32Array), 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const surface = new Mesh(geometry, material);
    model.add(surface);
    return surface;
  }
  const shell = atlasMesh('body', mat('#abc4d1', {
    transparent: true, opacity: 0.19, depthWrite: false, side: THREE.FrontSide
  }));
  shell.renderOrder = 2;
  const bones = atlasMesh('skeleton', mat('#e9d7b7'));
  const muscles = atlasMesh('muscles', mat('#a74042', {
    transparent: true, opacity: 0.65, depthWrite: false, side: THREE.FrontSide
  }));
  muscles.renderOrder = 1;
  const keysByOrgan = ['brain', 'lungs', 'heart', 'liver', 'stomach', 'kidneys', 'intestines'];
  const pivots = [];
  const targets = organs.map((organ, index) => {
    const surface = mat(organ.color, {
      emissive: organ.color, roughness: 0.63, side: THREE.DoubleSide
    });
    surfaces.push(surface);
    const organMesh = atlasMesh(keysByOrgan[index], surface);
    organMesh.userData.organ = index;
    organMesh.geometry.computeBoundingBox();
    const center = organMesh.geometry.boundingBox.getCenter(new Vector3());
    const pivot = new Group();
    pivot.position.copy(center);
    model.add(pivot);
    pivot.add(organMesh);
    organMesh.position.copy(center).negate();
    pivots.push(pivot);
    return organMesh;
  });
  const options = { shell: true, muscles: true, bones: false, isolate: false };
  updateModels = () => {
    shell.visible = options.shell && !options.isolate;
    muscles.visible = options.muscles && !options.isolate;
    bones.visible = options.bones && !options.isolate;
    targets.forEach((target, index) => { target.visible = !options.isolate || index === selected; });
  };
  for (const [id, key] of [['showSkin', 'shell'], ['showMuscles', 'muscles'], ['showBones', 'bones'], ['isolate', 'isolate']]) {
    byId(id).onclick = () => {
      act(key, !options[key], () => {
        options[key] = !options[key];
        byId(id).setAttribute('aria-pressed', String(options[key]));
        updateModels();
      });
    };
  }
  select(selected);

  const positions = { teacher: new Vector3(-0.12, 2.18, 7.7), learner: new Vector3(1.02, 1.82, 6.7) };
  let role = 'teacher';
  let goal = 0;
  let tilt = 0;
  let rotations = {};
  const wrap = value => ((value + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  const localHighlight = value => {
    highlight = value;
    byId('highlight').setAttribute('aria-pressed', String(value));
    select(selected);
  };
  byId('highlight').onclick = () => act('highlight', !highlight, () => localHighlight(!highlight));
  applyShared = state => {
    goal = state.yaw;
    tilt = state.tilt;
    rotations = state.rotations;
    highlight = state.highlight;
    byId('highlight').setAttribute('aria-pressed', String(highlight));
    for (const [id, key] of [['showSkin','shell'],['showMuscles','muscles'],['showBones','bones'],['isolate','isolate']]) {
      options[key] = state[key];
      byId(id).setAttribute('aria-pressed', String(state[key]));
    }
    select(organIds.indexOf(state.selected));
  };
  window.classroomView = { apply: state => applyShared(state), setWritable: enabled => {
    [...chips, ...['showSkin','showMuscles','showBones','isolate','highlight','rotateLeft','rotateRight'].map(byId)]
      .forEach(button => { button.disabled = !enabled; });
  }};
  const look = new Vector3(0, 1.8, 0);
  const reset = () => {
    camera.position.copy(positions[role]);
    camera.lookAt(look);
    if (!window.classroomRoom?.active) {
      goal = 0; tilt = 0; rotations = {}; model.rotation.set(0, 0, 0);
    }
  };
  reset();
  surfaces.forEach((surface, id) => { surface.emissiveIntensity = id === selected ? 0.55 : 0.06; });
  document.querySelectorAll('[data-role]').forEach(button => button.addEventListener('click', () => {
    role = button.dataset.role;
    document.querySelectorAll('[data-role]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    reset();
  }));
  const turnOrgan = amount => {
    const organ = organIds[selected];
    const value = wrap((rotations[organ] || 0) + amount);
    act('rotate', value, () => { rotations[organ] = value; }, {organ});
  };
  byId('rotateLeft').onclick = () => turnOrgan(-Math.PI / 4);
  byId('rotateRight').onclick = () => turnOrgan(Math.PI / 4);
  byId('reset').onclick = reset;
  byId('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.querySelector('main').requestFullscreen();
    } catch (error) {
      byId('full').title = error.message;
    }
  };

  const ray = new Raycaster();
  const aim = new Vector2();
  const beam = new Line(new BufferGeometry().setFromPoints([new Vector3(), new Vector3()]),
    new LineBasicMaterial({ color: '#71efdc', transparent: true, opacity: 0.78, depthTest: false }));
  beam.visible = false;
  beam.frustumCulled = false;
  beam.renderOrder = 4;
  scene.add(beam);
  function screenPoint(event, vector) {
    const rect = canvas.getBoundingClientRect();
    return vector.set(2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height);
  }
  canvas.addEventListener('pointerleave', () => { beam.visible = false; });
  let drag = null;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.focus();
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, yaw:goal, tilt };
  });
  canvas.addEventListener('pointermove', event => {
    screenPoint(event, aim);
    beam.visible = !drag;
    if (!drag) return;
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 5) {
      drag.yaw = wrap(drag.yaw + (event.clientX - drag.x) * 0.009);
      drag.tilt = Math.max(-0.25, Math.min(0.25, drag.tilt + (event.clientY - drag.y) * 0.003));
      if (!window.classroomRoom?.active) { goal = drag.yaw; tilt = drag.tilt; }
      else if (window.classroomRoom.writable && performance.now() - (drag.sent || 0) > 55) {
        drag.sent = performance.now();
        act('view', null, () => {}, {yaw:drag.yaw,tilt:drag.tilt});
      }
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  canvas.addEventListener('pointerup', event => {
    if (!drag) return;
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) {
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(new Vector2(2 * (event.clientX - rect.left) / rect.width - 1,
        1 - 2 * (event.clientY - rect.top) / rect.height), camera);
      const [hit] = ray.intersectObjects(targets.filter(target => target.visible));
      if (hit) {
        const index = hit.object.userData.organ;
        if (!window.classroomRoom?.active || window.classroomRoom.writable)
          act('selected', organIds[index], () => select(index));
      }
    }
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 5 && window.classroomRoom?.writable)
      act('view', null, () => {}, {yaw:drag.yaw,tilt:drag.tilt});
    drag = null;
    beam.visible = true;
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  const keys = new Set();
  const directions = new Set(['w', 'a', 's', 'd']);
  window.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if (!directions.has(key) || event.ctrlKey || event.metaKey || event.altKey) return;
    keys.add(key);
    event.preventDefault();
  });
  window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = stage;
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  new ResizeObserver(resize).observe(stage);
  resize();
  let previous = performance.now();
  renderer.setAnimationLoop(now => {
    const step = Math.max(0, Math.min(0.05, (now - previous) / 1000));
    previous = now;
    const dx = Number(keys.has('d')) - Number(keys.has('a'));
    const dz = Number(keys.has('s')) - Number(keys.has('w'));
    if (dx || dz) {
      camera.position.x = Math.max(-3, Math.min(3, camera.position.x + dx * step * 2.2));
      camera.position.z = Math.max(3.4, Math.min(10, camera.position.z + dz * step * 2.2));
      camera.lookAt(look);
    }
    model.rotation.y += (goal - model.rotation.y) * Math.min(1, step * 13);
    model.rotation.x += (tilt - model.rotation.x) * Math.min(1, step * 13);
    pivots.forEach((pivot,index) => { pivot.rotation.y = rotations[organIds[index]] || 0; });
    if (beam.visible) {
      scene.updateMatrixWorld();
      ray.setFromCamera(aim, camera);
      const [hit] = ray.intersectObjects(targets.filter(target => target.visible));
      const point = hit ? hit.point : ray.ray.at(12, new Vector3());
      const origin = new Vector3(0.78, -0.79, 0.5).unproject(camera);
      const attribute = beam.geometry.getAttribute('position');
      attribute.setXYZ(0, origin.x, origin.y, origin.z);
      attribute.setXYZ(1, point.x, point.y, point.z);
      attribute.needsUpdate = true;
    }
    renderer.render(scene, camera);
  });
}
try {
  startClassroom();
} catch (error) {
  message.hidden = false;
  message.textContent = 'The 3D classroom could not start. Open this demo in Edge or Chrome with WebGL enabled.';
  console.error(error);
}
