'use strict';

(() => {
  const el = id => document.getElementById(id);
  let atlas;
  function loadAtlas() {
    atlas ??= ['three.min.js', 'anatomy-meshes.js', 'rocketbox-avatar.js', 'classroom.js'].reduce(
      (previous, source) => previous.then(() => new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = source;
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      })), Promise.resolve());
    return atlas;
  }
  if (location.protocol === 'file:') {
    el('anatomy-classroom').hidden = false;
    for (const link of document.querySelectorAll('[data-dashboard]')) link.href = './index.html';
    loadAtlas().catch(() => { el('message').textContent = 'The offline atlas files could not load.'; });
    return;
  }

  const status = (message, error = false) => {
    el('room-status').textContent = message;
    el('room-status').dataset.error = String(error);
  };
  const storageKey = 'skillshare-classroom-session-v1';
  const room = window.classroomRoom = { active:false, writable:false, send };
  const classrooms = { anatomy:'Anatomy Classroom', science:'Science Laboratory' };
  const requestedClassroom = () => {
    const value = new URLSearchParams(location.search).get('classroom');
    return Object.hasOwn(classrooms, value) ? value : null;
  };
  let selectedClassroom = requestedClassroom();
  let socket, session, retry, joining, attemptTimer, latestSnapshot, lastRevision = -1;
  let voice;
  try { session = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
  const form = el('room-form');
  const submitButtons = [...form.querySelectorAll('button[type=submit]')];

  function setPending(pending) {
    if (!pending) clearTimeout(attemptTimer);
    form.setAttribute('aria-busy', String(pending));
    for (const submit of submitButtons) submit.disabled = pending;
  }

  function showClassroom(classroom, focus = false) {
    const science = classroom === 'science';
    selectedClassroom = classroom;
    el('classroom-picker').hidden = Boolean(classroom);
    el('resume-room').hidden = !session;
    el('room').hidden = !classroom;
    el('classroom-status').hidden = !classroom;
    el('classroom-status').textContent = classrooms[classroom] ?? '';
    el('room-heading').textContent = classrooms[classroom] ?? '';
    el('anatomy-classroom').hidden = classroom !== 'anatomy';
    el('science-classroom').hidden = !science;
    if (focus) el(classroom ? 'room-heading' : 'welcome-title').focus();
    if (classroom === 'anatomy') {
      loadAtlas().then(() => {
        window.classroomView?.setWritable(!room.active || room.writable);
        if (latestSnapshot) window.classroomView?.apply(latestSnapshot.state);
        window.dispatchEvent(new Event('resize'));
      }).catch(() => { el('message').textContent = 'The anatomy viewer could not load. Reload to try again.'; });
    }
  }

  function navigate(classroom) {
    history.pushState(null, '', classroom ? '?classroom=' + classroom : location.pathname);
    showClassroom(classroom, true);
  }

  for (const link of document.querySelectorAll('[data-dashboard], [data-classroom]')) {
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (form.getAttribute('aria-busy') === 'true') return;
      const classroom = link.dataset.classroom;
      if (classroom && session) {
        navigate(session.classroom ?? 'anatomy');
        if (classroom !== session.classroom) status('Leave the active room before opening another classroom.');
      } else {
        if (!session) status('');
        navigate(classroom ?? null);
      }
    });
  }
  el('resume-room').onclick = () => navigate(session.classroom ?? 'anatomy');
  addEventListener('popstate', () => {
    const classroom = requestedClassroom();
    showClassroom(classroom && session ? session.classroom ?? 'anatomy' : classroom);
  });

  function send(payload) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
  }
  function sendPermission(key,value,id) { send({type:'permission',key,value,id}); }
  function disconnect(reason) {
    session = null;
    sessionStorage.removeItem(storageKey);
    room.active = room.writable = false;
    lastRevision = -1;
    latestSnapshot = null;
    joining = null;
    setPending(false);
    clearTimeout(retry);
    voice?.dispose();
    voice = null;
    el('room-live').hidden = true;
    el('room-form').hidden = false;
    showClassroom(selectedClassroom);
    window.classroomView?.setWritable(true);
    status(reason);
  }
  function button(label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.onclick = action;
    return element;
  }
  function applySnapshot(data) {
    if (!session || data.revision < lastRevision) return;
    lastRevision = data.revision;
    if (session.classroom !== 'science') latestSnapshot = data;
    const self = data.participants.find(person => person.id === session.id);
    if (!self) return;
    const {permissions} = data;
    const teacher = self.role === 'teacher';
    room.writable = teacher || (self.role !== 'observer' && permissions.students &&
      (!permissions.controller || permissions.controller === self.id));
    window.classroomView?.setWritable(room.writable);
    if (session.classroom !== 'science') window.classroomView?.apply(data.state);
    el('allow-students').checked = permissions.students;
    el('allow-observers').checked = permissions.observerMic;
    const controller = el('controller');
    controller.replaceChildren(new Option('Any permitted student',''));
    const labels = {teacher:'Teacher','desktop-student':'Desktop student','vr-student':'VR student',observer:'Observer'};
    const people = data.participants.map(person => {
      const item = document.createElement('li');
      item.textContent = `${person.name} · ${labels[person.role]}${person.id===self.id?' (you)':''}${person.online?'':' · Reconnecting'}${person.speaking?' · Speaking':''}${person.muted?' · Muted':''}`;
      if (teacher && person.id !== self.id) {
        item.append(button(person.muted ? 'Unmute' : 'Mute',()=>sendPermission('mute',!person.muted,person.id)),
          button('Remove',()=>send({type:'remove',id:person.id})));
      }
      if (person.role.endsWith('student')) controller.add(new Option(person.name,person.id));
      return item;
    });
    el('participants').replaceChildren(...people);
    controller.value = permissions.controller || '';
    voice?.update(data.participants,self,permissions);
  }
  function connect() {
    clearTimeout(retry);
    const connection = socket = new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/classroom`);
    connection.onopen = () => {
      if (socket !== connection) return;
      if (session) send({type:'resume',room:session.room,token:session.token});
      else if (joining) { send(joining); joining=null; }
    };
    connection.onmessage = event => {
      if (socket !== connection) return;
      const data = JSON.parse(event.data);
      if (data.type==='joined') {
        setPending(false);
        session = data;
        sessionStorage.setItem(storageKey,JSON.stringify(data));
        lastRevision = -1;
        room.active = true;
        el('room-live').hidden = false;
        el('room-form').hidden = true;
        showClassroom(session.classroom ?? 'anatomy');
        el('room-title').textContent = `${classrooms[session.classroom] ?? classrooms.anatomy} · Room ${session.room}`;
        const teacher = session.role==='teacher';
        for(const id of ['end-room','students-control','observer-control','controller-control']) el(id).hidden=!teacher;
        voice?.dispose();
        voice = window.createClassroomVoice?.({id:session.id,iceServers:data.iceServers,send});
        status(teacher ? 'Your room is ready. Share the room ID with your class.' : 'Connected to your classroom.');
      } else if (data.type==='snapshot') applySnapshot(data);
      else if (data.type==='signal') voice?.signal(data);
      else if (data.type==='ended') { connection.ended = true; disconnect(data.reason); }
      else if (data.type==='error') {
        setPending(false);
        const message = data.message === 'Room or participant role is invalid.'
          ? 'Room ID not found. Check the code with your teacher.'
          : data.message;
        status(message,true);
      }
    };
    connection.onclose = event => {
      if (socket !== connection) return;
      if (event.code===4000) {
        disconnect('This participant reconnected in another window.');
        return;
      }
      if (!session) {
        joining = null;
        setPending(false);
        if (!connection.ended) status('Classroom server disconnected. Try again.',true);
        return;
      }
      voice?.dispose();
      voice=null;
      room.active=true;
      room.writable=false;
      window.classroomView?.setWritable(false);
      status('Connection lost. Reconnecting…');
      retry=setTimeout(connect,1000);
    };
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (form.getAttribute('aria-busy') === 'true' || !selectedClassroom) return;
    const type = event.submitter?.value ?? 'join';
    const nameInput = el('participant-name');
    const codeInput = el('room-code');
    const name = nameInput.value.trim();
    const code = codeInput.value.trim().toUpperCase();
    for (const input of [nameInput,codeInput]) input.removeAttribute('aria-invalid');
    const invalid = (field, message) => {
      field.setAttribute('aria-invalid','true');
      status(message,true);
      field.focus();
    };
    if (!name) return invalid(nameInput,'Enter your name to continue.');
    if (type === 'join' && !/^[0-9A-F]{10}$/.test(code)) {
      return invalid(codeInput,'Enter the 10-character room ID using letters A–F and numbers.');
    }
    joining = type === 'create'
      ? { type, name, classroomProtocol:1, classroom:selectedClassroom }
      : { type, name, classroomProtocol:1, expectedClassroom:selectedClassroom, room:code, role:el('join-role').value };
    setPending(true);
    status(type === 'create' ? 'Creating your room…' : 'Joining your room…');
    attemptTimer = setTimeout(() => {
      const timedOut = socket;
      socket = null;
      joining = null;
      timedOut?.close();
      setPending(false);
      status('The classroom server took too long to respond. Try again.',true);
    }, 10000);
    if (socket?.readyState === WebSocket.OPEN) { send(joining); joining = null; }
    else if (socket?.readyState !== WebSocket.CONNECTING) connect();
  };
  el('room-code').addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    form.requestSubmit(form.querySelector('[value=join]'));
  });
  for (const input of [el('participant-name'),el('room-code')]) {
    input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
  }
  el('allow-students').onchange = event => sendPermission('students',event.target.checked);
  el('allow-observers').onchange = event => sendPermission('observerMic',event.target.checked);
  el('controller').onchange = event => sendPermission('controller',event.target.value || null);
  el('leave-room').onclick = () => send({type:'leave'});
  el('end-room').onclick = () => send({type:'end'});
  el('copy-room').onclick = async () => {
    try { await navigator.clipboard.writeText(session.room); status('Room ID copied'); }
    catch { status(`Room ID ${session.room}`); }
  };
  if(session) {
    room.active = true;
    el('room-form').hidden = true;
    showClassroom(session.classroom ?? 'anatomy');
    status('Reconnecting to your room…');
    window.classroomView?.setWritable(false);
    connect();
  } else showClassroom(selectedClassroom);
})();
