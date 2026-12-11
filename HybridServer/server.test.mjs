import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import WebSocket from 'ws';
import { createClassroomServer } from './server.mjs';

test('room authority, resume, signaling scope, eviction and end', async () => {
  const server = createClassroomServer({graceMs:2000});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin = `127.0.0.1:${server.address().port}`;
  const sockets = [];
  async function client() {
    const socket = new WebSocket(`ws://${origin}/classroom`,{origin:`http://${origin}`});
    sockets.push(socket);
    const messages = [];
    socket.on('message', raw=>messages.push(JSON.parse(raw)));
    await once(socket,'open');
    return {
      socket,messages,send: value=>socket.send(JSON.stringify(value)),
      async get(type,match=()=>true) {
        for (let i=0;i<150;i++) {
          const index=messages.findIndex(m=>m.type===type && match(m));
          if(index>=0) return messages.splice(index,1)[0];
          await new Promise(resolve=>setTimeout(resolve,10));
        }
        assert.fail(`Missing ${type}`);
      }
    };
  }
  try {
    const teacher=await client(), student=await client(), observer=await client(), outside=await client();
    teacher.send({type:'create',name:'Teacher'});
    const owner=await teacher.get('joined');
    assert.equal(owner.classroom,'anatomy');
    student.send({type:'join',room:owner.room,role:'teacher',name:'Student'});
    await student.get('error');
    student.send({type:'join',room:owner.room,role:'desktop-student',name:'Student'});
    const learner=await student.get('joined');
    observer.send({type:'join',room:owner.room,role:'observer',name:'Observer'});
    const watcher=await observer.get('joined');
    student.send({type:'anatomy',key:'selected',value:'brain'});
    await student.get('error');
    teacher.send({type:'permission',key:'students',value:true});
    teacher.send({type:'permission',key:'controller',value:learner.id});
    await student.get('snapshot',m=>m.permissions.controller===learner.id);
    observer.send({type:'anatomy',key:'selected',value:'brain'});
    await observer.get('error');
    student.send({type:'anatomy',key:'selected',value:'liver'});
    await teacher.get('snapshot',m=>m.state.selected==='liver');
    teacher.send({type:'anatomy',key:'rotate',organ:'liver',value:1});
    await observer.get('snapshot',m=>m.state.rotations.liver===1);
    student.socket.close();
    await teacher.get('snapshot',m=>m.participants.some(p=>p.id===learner.id&&!p.online));
    const resumed=await client();
    resumed.send({type:'resume',room:owner.room,token:learner.token});
    assert.equal((await resumed.get('joined')).id,learner.id);
    assert.equal((await resumed.get('snapshot')).state.selected,'liver');
    outside.send({type:'create',name:'Outside'});
    const other=await outside.get('joined');
    assert.notEqual(other.room,owner.room);
    outside.send({type:'voice-ready',value:true});
    teacher.send({type:'voice-ready',value:true});
    resumed.send({type:'voice-ready',value:true});
    await teacher.get('snapshot',m=>m.participants.some(p=>p.id===learner.id&&p.voiceReady));
    teacher.send({type:'signal',to:other.id,description:{type:'offer',sdp:'outside'}});
    teacher.send({type:'signal',to:learner.id,description:{type:'offer',sdp:'inside'}});
    assert.equal((await resumed.get('signal')).description.sdp,'inside');
    assert.ok(!outside.messages.some(m=>m.type==='signal'));
    teacher.send({type:'remove',id:watcher.id});
    await observer.get('ended');
    const old=await client();
    old.send({type:'resume',room:owner.room,token:watcher.token});
    await old.get('ended');
    const lab=await client(), labStudent=await client();
    lab.send({type:'create',name:'Lab teacher',classroom:'unknown',classroomProtocol:1});
    await lab.get('error');
    lab.send({type:'create',name:'Lab teacher',classroom:'science',classroomProtocol:1});
    const labOwner=await lab.get('joined');
    assert.equal(labOwner.classroom,'science');
    labStudent.send({type:'join',name:'Lab student',room:owner.room,role:'vr-student',expectedClassroom:'science',classroomProtocol:1});
    assert.match((await labStudent.get('error')).message,/matching classroom/);
    labStudent.send({type:'join',name:'Lab student',room:labOwner.room,role:'vr-student'});
    assert.match((await labStudent.get('error')).message,/Science Laboratory support/);
    labStudent.send({type:'join',name:'Lab student',room:labOwner.room,role:'desktop-student',classroom:'anatomy',classroomProtocol:1});
    const labLearner=await labStudent.get('joined');
    assert.equal(labLearner.classroom,'science');
    assert.equal((await labStudent.get('snapshot')).classroom,'science');
    lab.send({type:'permission',key:'students',value:true});
    await labStudent.get('snapshot',m=>m.permissions.students);
    lab.send({type:'anatomy',key:'selected',value:'heart'});
    assert.match((await lab.get('error')).message,/Anatomy Classroom/);
    labStudent.socket.close();
    await lab.get('snapshot',m=>m.participants.some(p=>p.id===labLearner.id&&!p.online));
    const labResume=await client();
    labResume.send({type:'resume',room:labOwner.room,token:labLearner.token});
    assert.equal((await labResume.get('joined')).classroom,'science');
    const resumedLab=await labResume.get('snapshot');
    assert.equal(resumedLab.classroom,'science');
    assert.equal(resumedLab.permissions.students,true);
    teacher.send({type:'end'});
    await resumed.get('ended');
  } finally {
    for(const socket of sockets) socket.terminate();
    await new Promise(resolve=>server.close(resolve));
  }
});
