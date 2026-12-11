import http from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';

const organs = ['brain','lungs','heart','liver','stomach','kidneys','intestines'];
const defaults = { selected:'heart', highlight:true, shell:true, muscles:true, bones:false,
  isolate:false, yaw:0, tilt:0, rotations:{} };
const roles = new Set(['desktop-student','vr-student','observer']);
const layers = ['highlight','shell','muscles','bones','isolate'];
const files = new Map([
  ['/', ['index.html','text/html']],
  ['/anatomy-preview.png', ['anatomy-preview.png','image/png']],
  ['/science-preview.png', ['science-preview.png','image/png']],
  ...['classroom','hybrid'].map(x => [`/${x}.css`,[`${x}.css`,'text/css']]),
  ...['three.min','anatomy-meshes','rocketbox-avatar','classroom','hybrid','voice'].map(x => [`/${x}.js`,[`${x}.js`,'text/javascript']])
]);

export function createClassroomServer({graceMs = 60_000, iceServers = []} = {}) {
  const rooms = new Map();
  const server = http.createServer((req,res) => {
    const file = files.get(req.url?.split('?')[0]);
    if (!file || !['GET','HEAD'].includes(req.method)) return res.writeHead(404).end();
    const path = fileURLToPath(new URL(`../DesktopDemo/${file[0]}`,import.meta.url));
    if (!existsSync(path)) return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type':file[1], 'X-Content-Type-Options':'nosniff'});
    if (req.method === 'HEAD') return res.end();
    createReadStream(path).on('error', () => res.destroy()).pipe(res);
  });
  const ws = new WebSocketServer({ noServer:true, maxPayload:32_768 });
  server.on('upgrade',(req,socket,head) => {
    let allowed = false;
    try { allowed = ['http:', 'https:'].includes(new URL(req.headers.origin).protocol) &&
      new URL(req.headers.origin).host === req.headers.host; } catch {}
    if (req.url !== '/classroom' || !allowed) return socket.destroy();
    ws.handleUpgrade(req,socket,head,client => ws.emit('connection',client));
  });
  const send = (socket,message) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
  const broadcast = (room,message) => {
    for (const member of room.members.values()) send(member.socket,message);
  };
  const publicMember = ({id,name,role,device,socket,muted,voiceReady,speaking}) =>
    ({id,name,role,device,online:!!socket,muted,voiceReady,speaking});
  const snapshot = room => ({ type:'snapshot', classroom:room.classroom, revision:room.revision, state:room.state,
    permissions:room.permissions, participants:[...room.members.values()].map(publicMember) });
  const publish = room => { room.revision++; broadcast(room,snapshot(room)); };
  const end = (room,reason) => {
    rooms.delete(room.id);
    for (const member of room.members.values()) {
      clearTimeout(member.timer);
      send(member.socket,{type:'ended',reason});
      member.socket?.close();
    }
    room.members.clear();
  };
  const remove = (room,member,reason) => {
    clearTimeout(member.timer);
    room.members.delete(member.id);
    if (room.permissions.controller === member.id) room.permissions.controller = null;
    send(member.socket,{type:'ended',reason});
    member.socket?.close();
    publish(room);
  };
  const canSpeak = (room,member) => !member.muted &&
    (member.role !== 'observer' || room.permissions.observerMic);
  const finiteIn = (v,min,max) => Number.isFinite(v) && v >= min && v <= max;

  ws.on('connection',socket => {
    let room, member, budget = 90, last = Date.now();
    socket.alive = true;
    socket.on('pong', () => { socket.alive = true; });
    const error = message => send(socket,{type:'error',message});
    socket.on('error', () => {});
    socket.on('message',raw => {
      const now = Date.now();
      budget = Math.min(90,budget + (now-last)/25); last=now;
      if (--budget < 0) return socket.close(1008,'Too many messages');
      let m;
      try { m=JSON.parse(raw); } catch { return error('Invalid message.'); }
      if (!m || typeof m.type !== 'string') return error('Invalid message.');
      if (!member) {
        if (m.type === 'resume') {
          room = rooms.get(m.room);
          member = room && [...room.members.values()].find(item => item.token === m.token);
          if (!member) { send(socket,{type:'ended',reason:'This session is no longer available.'}); return; }
        } else if (m.type === 'create' || m.type === 'join') {
          const name = typeof m.name === 'string' ? m.name.trim().slice(0,40) : '';
          if (!name) return error('Enter your name.');
          if (m.type === 'create') {
            const classroom = m.classroom ?? 'anatomy';
            if (classroom !== 'anatomy' && classroom !== 'science') return error('Unknown classroom type.');
            if (classroom === 'science' && m.classroomProtocol !== 1) return error('This client needs Science Laboratory support.');
            let id;
            do { id=randomBytes(5).toString('hex').toUpperCase(); } while (rooms.has(id));
            room={id,classroom,members:new Map(),revision:0,state:classroom==='anatomy'?structuredClone(defaults):null,
              permissions:{students:false,observerMic:false,controller:null}};
            rooms.set(id,room);
          } else {
            room = rooms.get(typeof m.room === 'string' ? m.room.trim().toUpperCase() : '');
            if (!room || !roles.has(m.role)) return error('Room or participant role is invalid.');
            if (m.expectedClassroom && m.expectedClassroom !== room.classroom) return error('Open the matching classroom before joining.');
            if (room.classroom === 'science' && m.classroomProtocol !== 1) return error('This client needs Science Laboratory support.');
            if (room.members.size >= 8) return error('This classroom is full.');
          }
          member={id:randomUUID(),token:randomBytes(32).toString('hex'),name,
            role:m.type==='create'?'teacher':m.role,
            device:m.role==='vr-student' || m.device==='vr'?'vr':'desktop',
            muted:false,voiceReady:false,speaking:false};
          room.members.set(member.id,member);
        } else return error('Join a classroom first.');
        clearTimeout(member.timer);
        const previous=member.socket;
        member.socket=socket;
        previous?.close(4000,'Reconnected elsewhere');
        member.voiceReady=false;
        member.speaking=false;
        send(socket,{type:'joined',classroom:room.classroom,room:room.id,id:member.id,token:member.token,role:member.role,iceServers});
        return publish(room);
      }
      if (!rooms.has(room.id) || member.socket !== socket || !room.members.has(member.id)) return;
      const teacher=member.role==='teacher';
      if (m.type==='leave') return teacher ? end(room,'Teacher ended the classroom.') : remove(room,member,'You left the classroom.');
      if (m.type==='end' && teacher) return end(room,'Teacher ended the classroom.');
      if (m.type==='remove' && teacher && m.id!==member.id && room.members.has(m.id))
        return remove(room,room.members.get(m.id),'The teacher removed you.');
      if (m.type==='permission' && teacher) {
        if (['students','observerMic'].includes(m.key) && typeof m.value==='boolean') room.permissions[m.key]=m.value;
        else if (m.key==='controller' && (m.value===null || ['desktop-student','vr-student'].includes(room.members.get(m.value)?.role)))
          room.permissions.controller=m.value;
        else if (m.key==='mute' && typeof m.value==='boolean' && m.id!==member.id && room.members.has(m.id))
          room.members.get(m.id).muted=m.value;
        else return error('Invalid permission.');
        for (const peer of room.members.values()) if (!canSpeak(room,peer)) peer.speaking=false;
        return publish(room);
      }
      if (m.type==='anatomy') {
        if (room.classroom !== 'anatomy') return error('Anatomy controls require an Anatomy Classroom.');
        const permitted = teacher || (member.role!=='observer' && room.permissions.students &&
          (!room.permissions.controller || room.permissions.controller===member.id));
        if (!permitted) return error('The teacher controls the anatomy.');
        if (m.key==='selected' && organs.includes(m.value)) room.state.selected=m.value;
        else if (layers.includes(m.key) && typeof m.value==='boolean') room.state[m.key]=m.value;
        else if (m.key==='view' && finiteIn(m.yaw,-Math.PI*2,Math.PI*2) && finiteIn(m.tilt,-0.25,0.25))
          Object.assign(room.state,{yaw:m.yaw,tilt:m.tilt});
        else if (m.key==='rotate' && organs.includes(m.organ) && finiteIn(m.value,-Math.PI*2,Math.PI*2))
          room.state.rotations[m.organ]=m.value;
        else return error('Invalid anatomy command.');
        return publish(room);
      }
      if(m.type==='voice-ready' && typeof m.value==='boolean') {
        member.voiceReady=m.value;
        if(!m.value) member.speaking=false;
        return publish(room);
      }
      if(m.type==='speaking' && typeof m.value==='boolean') {
        const next=member.voiceReady && canSpeak(room,member) && m.value;
        if(member.speaking!==next) { member.speaking=next; publish(room); }
        return;
      }
      if(m.type==='signal') {
        const peer=room.members.get(m.to);
        const d=m.description, c=m.candidate;
        const valid = (d && ['offer','answer'].includes(d.type) && typeof d.sdp==='string') ||
          (c && typeof c.candidate==='string');
        if(peer && peer!==member && peer.voiceReady && member.voiceReady && valid)
          send(peer.socket,{type:'signal',from:member.id,description:d,candidate:c});
        return;
      }
      return error('This action is unavailable.');
    });
    socket.on('close',() => {
      if (!member || member.socket !== socket || !room.members.has(member.id) || !rooms.has(room.id)) return;
      member.socket=null; member.voiceReady=false; member.speaking=false;
      member.timer=setTimeout(() => member.role==='teacher' ? end(room,'Teacher disconnected.') :
        remove(room,member,'Reconnect window expired.'),graceMs);
      member.timer.unref();
      publish(room);
    });
  });
  const pulse=setInterval(() => {
    for (const socket of ws.clients) {
      if (!socket.alive) socket.terminate();
      else { socket.alive=false; socket.ping(); }
    }
  },15_000);
  pulse.unref();
  server.on('close', () => { clearInterval(pulse); for(const room of rooms.values()) end(room,'Server stopped.'); });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port=Number(process.env.PORT || 8080);
  const host=process.env.HOST || '127.0.0.1';
  const iceServers=process.env.ICE_SERVERS ? JSON.parse(process.env.ICE_SERVERS) : [];
  createClassroomServer({iceServers}).listen(port,host,()=>console.log(`SkillShare classroom: http://${host}:${port}`));
}
