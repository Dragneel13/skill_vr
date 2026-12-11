'use strict';

window.createClassroomVoice = ({id,iceServers,send}) => {
  const join = document.getElementById('voice-join');
  const mic = document.getElementById('voice-mic');
  const status = document.getElementById('voice-status');
  const peers = new Map();
  const signaling = new Map();
  let ready=false, closed=false, self, permissions, roster=[];
  let stream, context, analyser, sampling, wanted=false, speaking=false, requesting=false;
  const allowed = () => !!self && !self.muted && (self.role!=='observer' || permissions.observerMic);
  function closePeer(peerId) {
    const peer = peers.get(peerId);
    if (!peer) return;
    peers.delete(peerId);
    peer.pc.close();
    peer.audio.remove();
  }
  async function createPeer(person, offer) {
    const existing = peers.get(person.id);
    if (existing) return existing;
    const pc=new RTCPeerConnection({iceServers});
    const audio=document.createElement('audio');
    audio.autoplay=true;
    document.body.append(audio);
    const transceiver=pc.addTransceiver('audio',{direction:'sendrecv'});
    const peer={pc,audio,transceiver,pending:[]};
    peers.set(person.id,peer);
    audio.muted=person.muted || (person.role==='observer' && !permissions.observerMic);
    pc.ontrack=({track,streams}) => {
      audio.srcObject=streams[0] || new MediaStream([track]);
      audio.play().catch(() => { status.textContent='Click Resume audio to enable playback.'; join.textContent='Resume audio'; });
    };
    pc.onicecandidate=({candidate}) => {
      if(candidate) send({type:'signal',to:person.id,candidate:candidate.toJSON()});
    };
    await transceiver.sender.replaceTrack(stream?.getAudioTracks()[0] || null);
    if (offer) {
      await pc.setLocalDescription(await pc.createOffer());
      send({type:'signal',to:person.id,description:pc.localDescription.toJSON()});
    }
    return peer;
  }
  function updateMic() {
    if (!allowed()) wanted=false;
    const track=stream?.getAudioTracks()[0];
    if (track) track.enabled=wanted && allowed();
    mic.disabled=!ready || !allowed() || requesting;
    mic.textContent=wanted ? 'Mute microphone' : 'Unmute microphone';
  }
  function update(participants,current,rules) {
    roster=participants; self=current; permissions=rules;
    updateMic();
    if (!ready) return;
    const available=participants.filter(person => person.id!==id && person.online && person.voiceReady);
    for (const peerId of peers.keys()) if (!available.some(person=>person.id===peerId)) closePeer(peerId);
    for (const person of available) {
      if (id < person.id && !peers.has(person.id))
        createPeer(person,true).catch(() => { closePeer(person.id); status.textContent='Could not establish an audio connection.'; });
      const peer=peers.get(person.id);
      if(peer) peer.audio.muted=person.muted || (person.role==='observer' && !rules.observerMic);
    }
  }
  join.textContent='Join audio';
  join.onclick=() => {
    if (!window.RTCPeerConnection) { status.textContent='This browser does not support WebRTC.'; return; }
    if (!ready) {
      ready=true;
      send({type:'voice-ready',value:true});
      status.textContent='Audio joined. Your microphone is muted.';
      join.textContent='Resume audio';
    }
    context?.resume().catch(()=>{});
    for (const peer of peers.values()) peer.audio.play().catch(()=>{});
    updateMic();
  };
  mic.onclick=async () => {
    if (!allowed() || !ready || requesting) return;
    if (wanted) { wanted=false; updateMic(); return; }
    if (!navigator.mediaDevices?.getUserMedia) {
      status.textContent='Microphone access requires HTTPS or localhost.';
      return;
    }
    requesting=true;
    mic.disabled=true;
    try {
      if (!stream) {
        const requested=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
        if (closed) { requested.getTracks().forEach(track=>track.stop()); return; }
        stream=requested;
        const track=stream.getAudioTracks()[0];
        track.enabled=false;
        await Promise.all([...peers.values()].map(peer=>peer.transceiver.sender.replaceTrack(track)));
        context=new AudioContext();
        analyser=context.createAnalyser();
        analyser.fftSize=256;
        context.createMediaStreamSource(stream).connect(analyser);
        const levels=new Float32Array(analyser.fftSize);
        sampling=setInterval(() => {
          analyser.getFloatTimeDomainData(levels);
          const loud=wanted && allowed() && Math.sqrt(levels.reduce((sum,x)=>sum+x*x,0)/levels.length)>0.024;
          if(loud!==speaking) { speaking=loud; send({type:'speaking',value:loud}); }
        },120);
      }
      wanted=allowed();
      context?.resume().catch(()=>{});
      status.textContent=wanted?'Microphone enabled.':'The teacher has disabled your microphone.';
    } catch { status.textContent='Microphone could not be opened. Check browser permissions and your input device.'; }
    finally { requesting=false; if (!closed) updateMic(); }
  };
  async function applySignal(message) {
    const person=roster.find(peer=>peer.id===message.from && peer.online && peer.voiceReady);
    if(!ready || !person) return;
    try {
      const peer=await createPeer(person,false);
      if(message.description) {
        await peer.pc.setRemoteDescription(message.description);
        for(const candidate of peer.pending.splice(0)) await peer.pc.addIceCandidate(candidate);
        if(message.description.type==='offer') {
          await peer.pc.setLocalDescription(await peer.pc.createAnswer());
          send({type:'signal',to:person.id,description:peer.pc.localDescription.toJSON()});
        }
      } else if(message.candidate) {
        if(peer.pc.remoteDescription) await peer.pc.addIceCandidate(message.candidate);
        else peer.pending.push(message.candidate);
      }
    } catch { status.textContent='An audio signaling exchange failed.'; }
  }
  function signal(message) {
    const previous = signaling.get(message.from) || Promise.resolve();
    const next = previous.then(() => { if (!closed) return applySignal(message); });
    signaling.set(message.from,next);
    next.finally(() => { if (signaling.get(message.from) === next) signaling.delete(message.from); });
  }
  return {update,signal,dispose() {
    closed=true;
    for(const peerId of peers.keys()) closePeer(peerId);
    clearInterval(sampling);
    stream?.getTracks().forEach(track=>track.stop());
    context?.close().catch(()=>{});
    mic.disabled=true;
    join.onclick=mic.onclick=null;
    status.textContent='';
  }};
};
