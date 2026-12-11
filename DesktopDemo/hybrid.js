'use strict';

(() => {
  if (!['http:', 'https:'].includes(location.protocol)) return;
  const el = id => document.getElementById(id);
  const status = message => { el('room-status').textContent = message; };
  const storageKey = 'skillshare-classroom-session-v1';
  const room = window.classroomRoom = { active:false, writable:false, send };
  const classrooms = {anatomy:'Anatomy Classroom', science:'Science Laboratory'};
  const cards = [...document.querySelectorAll('[data-classroom]')];
  let selectedClassroom = 'anatomy';
  let socket, session, retry, joining, lastRevision = -1;
  let voice;
  try { session = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
  el('room').hidden = false;
  el('classroom-picker').hidden = false;
  function showClassroom(classroom) {
    const science = classroom === 'science';
    el('anatomy-classroom').hidden = science;
    el('science-classroom').hidden = !science;
    el('classroom-status').textContent = classrooms[science?'science':'anatomy'];
    for (const card of cards) card.setAttribute('aria-pressed',String(card.dataset.classroom===classroom));
    if (!science) window.dispatchEvent(new Event('resize'));
  }
  for (const card of cards) card.onclick = () => {
    selectedClassroom = card.dataset.classroom;
    showClassroom(selectedClassroom);
  };

  function send(payload) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
  }
  function sendPermission(key,value,id) { send({type:'permission',key,value,id}); }
  function disconnect(reason) {
    session = null;
    sessionStorage.removeItem(storageKey);
    room.active = room.writable = false;
    lastRevision = -1;
    clearTimeout(retry);
    voice?.dispose();
    voice = null;
    el('room-live').hidden = true;
    el('room-form').hidden = false;
    el('classroom-picker').hidden = false;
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
        session = data;
        sessionStorage.setItem(storageKey,JSON.stringify(data));
        lastRevision = -1;
        room.active = true;
        el('room-live').hidden = false;
        el('room-form').hidden = true;
        el('classroom-picker').hidden = true;
        showClassroom(session.classroom ?? 'anatomy');
        el('room-title').textContent = `${classrooms[session.classroom] ?? classrooms.anatomy} · Room ${session.room}`;
        const teacher = session.role==='teacher';
        for(const id of ['end-room','students-control','observer-control','controller-control']) el(id).hidden=!teacher;
        voice?.dispose();
        voice = window.createClassroomVoice?.({id:session.id,iceServers:data.iceServers,send});
        status('Connected');
      } else if (data.type==='snapshot') applySnapshot(data);
      else if (data.type==='signal') voice?.signal(data);
      else if (data.type==='ended') { connection.ended = true; disconnect(data.reason); }
      else if (data.type==='error') status(data.message);
    };
    connection.onclose = event => {
      if (socket !== connection) return;
      if (event.code===4000) {
        disconnect('This participant reconnected in another window.');
        return;
      }
      if (!session) { if (!connection.ended) status('Classroom server disconnected. Try joining again.'); return; }
      voice?.dispose();
      voice=null;
      room.active=true;
      room.writable=false;
      window.classroomView?.setWritable(false);
      status('Connection lost. Reconnecting…');
      retry=setTimeout(connect,1000);
    };
  }
  el('room-form').onsubmit = event => {
    event.preventDefault();
    joining={type:event.submitter.value,name:el('participant-name').value,classroomProtocol:1,classroom:selectedClassroom,
      room:el('room-code').value,role:event.submitter.value==='join'?el('join-role').value:undefined};
    status('Connecting…');
    if(socket?.readyState===WebSocket.OPEN) { send(joining); joining=null; }
    else if(socket?.readyState!==WebSocket.CONNECTING) connect();
  };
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
    el('classroom-picker').hidden = true;
    showClassroom(session.classroom ?? 'anatomy');
    window.classroomView?.setWritable(false);
    connect();
  } else status('Create a classroom or join with a room ID.');
})();
