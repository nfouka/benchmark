const audio={
  ctx:null,
  master:null,
  compressor:null,
  analyser:null,
  muted:false,
  volume:.72,
  unavailable:false,
  buses:{},
  reverbSend:null,
  reverbGains:[],
  noiseBuffers:{},
  sources:new Set(),
  loops:new Set(),
  panners:new Set(),
  trainLoops:{},
  escalatorLoops:[],
  rainLoop:null,
  ventilationLoop:null,
  electricalLoop:null,
  neonLoop:null,
  interiorLoop:null,
  jointLoop:null,
  ambienceBuilt:false,
  escalatorsBuilt:false,
  trainsBuilt:false,
  interiorBuilt:false,
  lastLevel:-1,
  announcementTimer:0,
  announcementUntil:0,
  announcementElement:null,
  lastTrainEvents:{},
  start(){return audioStart();},
  setVolume(value){audioSetVolume(value);},
  setMuted(value){audioSetMuted(value);},
  playNoise(opts){return playNoise(opts);},
  makeVoice(frequency,duration,opts){return makeVoice(frequency,duration,opts);},
  spatialSound(x,y,z,opts){return spatialSound(x,y,z,opts);},
  measure(){return audioMeasure();},
  get sourceCount(){return this.sources.size+this.loops.size;},
  get oneShotCount(){return this.sources.size;},
  get loopCount(){return this.loops.size;}
};

function audioSetParam(param,value,constant=.04){
  if(!param||!audio.ctx||!Number.isFinite(value))return;
  const now=audio.ctx.currentTime;
  try{
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value,now,constant);
  }catch{
    try{param.value=value;}catch{}
  }
}

function audioOutput(node,bus='effets',reverb=true){
  const target=audio.buses[bus]||audio.buses.effets||audio.master;
  if(target)node.connect(target);
  if(reverb&&audio.reverbSend)node.connect(audio.reverbSend);
}

function audioPosition(value){
  if(!value)return null;
  const source=Array.isArray(value)?value:[value.x,value.y,value.z];
  const result=[Number(source[0]),Number(source[1]),Number(source[2])];
  return result.every(Number.isFinite)?result:null;
}

function spatialSound(x,y,z,opts={}){
  if(!audio.ctx||!audio.ctx.createPanner)return null;
  const panner=audio.ctx.createPanner();
  try{panner.panningModel=Game.quality==='HAUTE'?'HRTF':'equalpower';}catch{panner.panningModel='equalpower';}
  panner.distanceModel='inverse';
  panner.refDistance=clamp(Number(opts.refDistance)||.8,.01,100);
  panner.maxDistance=clamp(Number(opts.maxDistance)||80,1,1000);
  panner.rolloffFactor=clamp(Number(opts.rolloffFactor)||1.2,0,10);
  const position=[Number(x),Number(y),Number(z)].map((value)=>Number.isFinite(value)?value:0);
  if(panner.positionX){
    panner.positionX.value=position[0];panner.positionY.value=position[1];panner.positionZ.value=position[2];
  }else panner.setPosition(...position);
  audioOutput(panner,opts.bus||'effets',opts.reverb!==false);
  audio.panners.add(panner);
  return panner;
}

function audioSetPanner(panner,position){
  if(!panner||!audio.ctx||!position)return;
  const now=audio.ctx.currentTime;
  if(panner.positionX){
    audioSetParam(panner.positionX,position.x,.03);
    audioSetParam(panner.positionY,position.y,.03);
    audioSetParam(panner.positionZ,position.z,.03);
  }else try{panner.setPosition(position.x,position.y,position.z);}catch{}
}

function audioUpdateListener(){
  if(!audio.ctx||!audio.ctx.listener)return;
  const camera=Game.camera;
  const position=camera&&camera.position?camera.position:player.pos;
  const quaternion=camera&&camera.quaternion?camera.quaternion:null;
  const forward=quaternion?new THREE.Vector3(0,0,-1).applyQuaternion(quaternion):new THREE.Vector3(Math.sin(player.yaw),0,-Math.cos(player.yaw));
  const up=quaternion?new THREE.Vector3(0,1,0).applyQuaternion(quaternion):new THREE.Vector3(0,1,0);
  const values=[position.x,position.y,position.z,forward.x,forward.y,forward.z,up.x,up.y,up.z];
  if(!values.every(Number.isFinite))return;
  const listener=audio.ctx.listener;
  const now=audio.ctx.currentTime;
  if(listener.positionX){
    audioSetParam(listener.positionX,position.x,.02);
    audioSetParam(listener.positionY,position.y,.02);
    audioSetParam(listener.positionZ,position.z,.02);
    audioSetParam(listener.forwardX,forward.x,.02);
    audioSetParam(listener.forwardY,forward.y,.02);
    audioSetParam(listener.forwardZ,forward.z,.02);
    audioSetParam(listener.upX,up.x,.02);
    audioSetParam(listener.upY,up.y,.02);
    audioSetParam(listener.upZ,up.z,.02);
  }else{
    try{listener.setPosition(position.x,position.y,position.z);listener.setOrientation(forward.x,forward.y,forward.z,up.x,up.y,up.z);}catch{}
  }
}

function audioSetReverb(level){
  const weights=level===0?[1,0,0]:level===1?[.12,1,.12]:[0,.18,1];
  const initial=audio.lastLevel===-1;
  for(let i=0;i<audio.reverbGains.length;i++){
    const param=audio.reverbGains[i].gain;
    if(initial)param.value=weights[i];
    else audioSetParam(param,weights[i],.25);
  }
  audio.lastLevel=level;
}

function audioMakeImpulse(duration,decay,filter){
  const length=Math.max(1,Math.floor(audio.ctx.sampleRate*duration));
  const buffer=audio.ctx.createBuffer(2,length,audio.ctx.sampleRate);
  for(let channel=0;channel<2;channel++){
    const data=buffer.getChannelData(channel);
    let filtered=0;
    for(let i=0;i<length;i++){
      const white=Math.random()*2-1;
      filtered+=filter*(white-filtered);
      data[i]=filtered*Math.exp(-decay*i/length);
    }
  }
  return buffer;
}

function audioBuildGraph(){
  const ctx=audio.ctx;
  audio.master=ctx.createGain();
  audio.master.gain.value=audio.muted?0:audio.volume;
  audio.analyser=ctx.createAnalyser();
  audio.analyser.fftSize=2048;
  audio.analyser.smoothingTimeConstant=.75;
  audio.compressor=ctx.createDynamicsCompressor();
  audio.compressor.threshold.value=-24;
  audio.compressor.knee.value=20;
  audio.compressor.ratio.value=4;
  audio.compressor.attack.value=.003;
  audio.compressor.release.value=.25;
  audio.master.connect(audio.analyser);
  audio.analyser.connect(audio.compressor);
  audio.compressor.connect(ctx.destination);
  for(const [name,value] of [['ambiance',.72],['effets',.82],['voix',.9]]){
    const bus=ctx.createGain();
    bus.gain.value=value;
    bus.connect(audio.master);
    audio.buses[name]=bus;
  }
  audio.reverbSend=ctx.createGain();
  audio.reverbSend.gain.value=.22;
  const specs=[[.16,5,.35],[1.8,4,.18],[3,3.5,.1]];
  for(const [duration,decay,filter] of specs){
    const convolver=ctx.createConvolver();
    convolver.buffer=audioMakeImpulse(duration,decay,filter);
    const gain=ctx.createGain();
    gain.gain.value=0;
    audio.reverbSend.connect(convolver);
    convolver.connect(gain);
    gain.connect(audio.master);
    audio.reverbGains.push(gain);
  }
  audioSetReverb(player.level);
}

function audioMakeNoiseBuffer(kind,duration){
  const length=Math.max(1,Math.floor(audio.ctx.sampleRate*duration));
  const buffer=audio.ctx.createBuffer(1,length,audio.ctx.sampleRate);
  const data=buffer.getChannelData(0);
  const clickPeriod=Math.max(1,Math.floor(audio.ctx.sampleRate*.25));
  const clickLength=Math.max(1,Math.floor(audio.ctx.sampleRate*.035));
  let brown=0;
  let filtered=0;
  for(let i=0;i<length;i++){
    const white=Math.random()*2-1;
    if(kind==='brown'){
      brown=(brown+.02*white)/1.02;
      data[i]=brown*3.2;
    }else if(kind==='rain'){
      filtered+=.18*(white-filtered);
      data[i]=filtered*.8;
    }else if(kind==='click'){
      const phase=i%clickPeriod;
      data[i]=phase<clickLength?white*(1-phase/clickLength):0;
    }else data[i]=white;
  }
  return buffer;
}

function audioBuildBuffers(){
  if(Object.keys(audio.noiseBuffers).length)return;
  audio.noiseBuffers.white=audioMakeNoiseBuffer('white',2);
  audio.noiseBuffers.brown=audioMakeNoiseBuffer('brown',4);
  audio.noiseBuffers.rain=audioMakeNoiseBuffer('rain',4);
  audio.noiseBuffers.click=audioMakeNoiseBuffer('click',2);
}

function audioBufferSource(buffer,rate=1){
  const source=audio.ctx.createBufferSource();
  source.buffer=buffer;
  source.loop=true;
  source.playbackRate.value=rate;
  return source;
}

function audioCleanup(record){
  if(!record||record.cleaned)return;
  record.cleaned=true;
  try{record.source.stop(0);}catch{}
  for(const node of record.nodes){
    audio.panners.delete(node);
    try{node.disconnect();}catch{}
  }
  if(record.loop)audio.loops.delete(record);
  else audio.sources.delete(record);
}

function audioRegisterLoop(source,nodes){
  if(audio.sourceCount>=32){
    const oldest=audio.sources.values().next().value;
    if(oldest)audioCleanup(oldest);
  }
  if(audio.sourceCount>=32)return null;
  const record={source,nodes,loop:true,cleaned:false};
  audio.loops.add(record);
  source.onended=()=>audioCleanup(record);
  return record;
}

function audioRegisterOneShot(source,nodes,duration,delay){
  if(audio.sourceCount>=32){
    const oldest=audio.sources.values().next().value;
    if(!oldest)return null;
    audioCleanup(oldest);
  }
  const record={source,nodes,loop:false,cleaned:false,duration,delay,endTime:(Number(Game.time)||0)+delay+duration};
  audio.sources.add(record);
  source.onended=()=>audioCleanup(record);
  return record;
}

function audioMakeLoop(source,opts={}){
  if(!audio.ctx)return null;
  const gain=audio.ctx.createGain();
  gain.gain.value=clamp(Number(opts.gain)||0,0,1);
  const nodes=[source,gain];
  let filter=null;
  if(opts.filter){
    filter=audio.ctx.createBiquadFilter();
    filter.type=opts.filter.type||'lowpass';
    filter.frequency.value=clamp(Number(opts.filter.frequency)||1000,20,audio.ctx.sampleRate/2);
    filter.Q.value=clamp(Number(opts.filter.Q)||1,0,20);
    source.connect(filter);
    filter.connect(gain);
    nodes.push(filter);
  }else source.connect(gain);
  let panner=null;
  const position=audioPosition(opts.pos);
  if(position){
    panner=spatialSound(position[0],position[1],position[2],{bus:opts.bus||'effets',reverb:opts.reverb!==false});
    if(panner){gain.connect(panner);nodes.push(panner);}
    else audioOutput(gain,opts.bus||'effets',opts.reverb!==false);
  }else audioOutput(gain,opts.bus||'effets',opts.reverb!==false);
  const record=audioRegisterLoop(source,nodes);
  if(!record){
    audio.panners.delete(panner);
    for(const node of nodes)try{node.disconnect();}catch{}
    return null;
  }
  record.gain=gain;
  record.filter=filter;
  record.panner=panner;
  try{source.start();}catch{audioCleanup(record);return null;}
  return record;
}

function audioBuildAmbience(){
  if(audio.ambienceBuilt)return;
  audio.ambienceBuilt=true;
  audio.rainLoop=audioMakeLoop(audioBufferSource(audio.noiseBuffers.rain),{gain:0,filter:{type:'lowpass',frequency:1800},bus:'ambiance',reverb:false});
  audio.ventilationLoop=audioMakeLoop(audioBufferSource(audio.noiseBuffers.brown,.7),{gain:0,filter:{type:'bandpass',frequency:420,Q:.7},bus:'ambiance',reverb:false});
  const electrical=audio.ctx.createOscillator();
  electrical.type='sine';electrical.frequency.value=50;
  audio.electricalLoop=audioMakeLoop(electrical,{gain:.018,bus:'ambiance',reverb:false});
  const neon=audio.ctx.createOscillator();
  neon.type='square';neon.frequency.value=120;
  audio.neonLoop=audioMakeLoop(neon,{gain:.006,filter:{type:'bandpass',frequency:240,Q:2},bus:'ambiance',reverb:false});
}

function audioBuildEscalators(){
  if(audio.escalatorsBuilt||!escalatorRecords.length)return;
  audio.escalatorsBuilt=true;
  const ids=[...new Set(escalatorRecords.map((record)=>record.group))];
  for(const id of ids){
    const records=escalatorRecords.filter((record)=>record.group===id);
    const up=records.find((record)=>record.kind==='up')||records[0];
    const position=up.bottom.clone().add(up.top).multiplyScalar(.5);
    const hum=audioMakeLoop(audioBufferSource(audio.noiseBuffers.brown,.65),{pos:position.toArray(),gain:0,filter:{type:'lowpass',frequency:180},bus:'ambiance'});
    const click=audioMakeLoop(audioBufferSource(audio.noiseBuffers.click),{pos:position.toArray(),gain:0,filter:{type:'bandpass',frequency:1800,Q:1.2},bus:'effets'});
    audio.escalatorLoops.push({id,position,hum,click});
  }
}

function audioBuildTrains(){
  if(audio.trainsBuilt||!trainsBuilt)return;
  audio.trainsBuilt=true;
  for(const record of Object.values(trainMotionRecords)){
    const roll=audioMakeLoop(audioBufferSource(audio.noiseBuffers.brown,.8),{pos:record.group.position.toArray(),gain:0,filter:{type:'lowpass',frequency:120},bus:'effets'});
    const oscillator=audio.ctx.createOscillator();
    oscillator.type='triangle';oscillator.frequency.value=45;
    const harmonic=audioMakeLoop(oscillator,{pos:record.group.position.toArray(),gain:0,bus:'effets'});
    audio.trainLoops[record.id]={record,roll,harmonic};
  }
}

function audioBuildInterior(){
  if(audio.interiorBuilt)return;
  audio.interiorBuilt=true;
  audio.interiorLoop=audioMakeLoop(audioBufferSource(audio.noiseBuffers.brown,.65),{gain:0,filter:{type:'lowpass',frequency:160},bus:'effets',reverb:false});
  audio.jointLoop=audioMakeLoop(audioBufferSource(audio.noiseBuffers.click,.8),{gain:0,filter:{type:'bandpass',frequency:650,Q:1},bus:'effets',reverb:false});
}

function audioBuildLoops(){
  if(!audio.ctx)return;
  audioBuildAmbience();
  audioBuildEscalators();
  audioBuildTrains();
  audioBuildInterior();
}

function playNoise(opts={}){
  if(!audio.ctx||audio.muted)return null;
  const duration=clamp(Number(opts.duration)||.2,.05,5);
  const delay=clamp(Number(opts.delay)||0,0,10);
  const gainValue=clamp(Number(opts.gain??.08),0,1);
  const buffer=opts.buffer||audio.noiseBuffers[opts.noise==='brown'?'brown':'white'];
  if(!buffer)return null;
  const source=audio.ctx.createBufferSource();
  source.buffer=buffer;
  source.loop=true;
  source.playbackRate.value=clamp(Number(opts.playbackRate)||1,.1,4);
  const filter=audio.ctx.createBiquadFilter();
  const spec=opts.filter||{};
  filter.type=spec.type||'lowpass';
  filter.frequency.value=clamp(Number(spec.frequency)||1000,20,audio.ctx.sampleRate/2);
  filter.Q.value=clamp(Number(spec.Q)||1,0,20);
  const gain=audio.ctx.createGain();
  const start=audio.ctx.currentTime+delay;
  const end=start+duration;
  gain.gain.setValueAtTime(0,start);
  gain.gain.linearRampToValueAtTime(gainValue,start+Math.min(.015,duration*.2));
  gain.gain.setValueAtTime(gainValue,Math.max(start+.015,end-.03));
  gain.gain.linearRampToValueAtTime(0,end);
  source.connect(filter);
  filter.connect(gain);
  const nodes=[source,filter,gain];
  let panner=null;
  const position=audioPosition(opts.pos);
  if(position){
    panner=spatialSound(position[0],position[1],position[2],{bus:opts.bus||'effets',reverb:opts.reverb!==false});
    if(panner){gain.connect(panner);nodes.push(panner);}
    else audioOutput(gain,opts.bus||'effets',opts.reverb!==false);
  }else audioOutput(gain,opts.bus||'effets',opts.reverb!==false);
  const record=audioRegisterOneShot(source,nodes,duration,delay);
  if(!record){
    audio.panners.delete(panner);
    for(const node of nodes)try{node.disconnect();}catch{}
    return null;
  }
  record.panner=panner;
  try{source.start(start);source.stop(end);}catch{audioCleanup(record);return null;}
  return record;
}

function makeVoice(frequency,duration,opts={}){
  if(typeof frequency==='object'){
    opts=frequency;
    frequency=opts.frequency??opts.freq??440;
    duration=opts.duration??.2;
  }
  if(!audio.ctx||audio.muted)return null;
  const freq=clamp(Number(frequency)||440,20,12000);
  const length=clamp(Number(duration)||.2,.05,5);
  const delay=clamp(Number(opts.delay)||0,0,10);
  const gainValue=clamp(Number(opts.gain??.07),0,1);
  const oscillator=audio.ctx.createOscillator();
  oscillator.type=opts.type||'sine';
  oscillator.frequency.value=freq;
  const gain=audio.ctx.createGain();
  const start=audio.ctx.currentTime+delay;
  const end=start+length;
  gain.gain.setValueAtTime(0,start);
  gain.gain.linearRampToValueAtTime(gainValue,start+Math.min(.02,length*.2));
  gain.gain.setValueAtTime(gainValue,Math.max(start+.02,end-.04));
  gain.gain.linearRampToValueAtTime(0,end);
  oscillator.connect(gain);
  const nodes=[oscillator,gain];
  let panner=null;
  const position=audioPosition(opts.pos);
  if(position){
    panner=spatialSound(position[0],position[1],position[2],{bus:opts.bus||'voix',reverb:opts.reverb!==false});
    if(panner){gain.connect(panner);nodes.push(panner);}
    else audioOutput(gain,opts.bus||'voix',opts.reverb!==false);
  }else audioOutput(gain,opts.bus||'voix',opts.reverb!==false);
  const record=audioRegisterOneShot(oscillator,nodes,length,delay);
  if(!record){
    audio.panners.delete(panner);
    for(const node of nodes)try{node.disconnect();}catch{}
    return null;
  }
  record.panner=panner;
  try{oscillator.start(start);oscillator.stop(end);}catch{audioCleanup(record);return null;}
  return record;
}

function audioMeasure(){
  if(!audio.analyser)return {rms:0,peak:0};
  const analyser=audio.analyser;
  let data;
  if(typeof analyser.getFloatTimeDomainData==='function'){
    data=new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
  }else{
    const bytes=new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(bytes);
    data=new Float32Array(bytes.length);
    for(let i=0;i<bytes.length;i++)data[i]=(bytes[i]-128)/128;
  }
  let sum=0;
  let peak=0;
  for(const value of data){sum+=value*value;peak=Math.max(peak,Math.abs(value));}
  return {rms:Math.sqrt(sum/data.length),peak};
}

function audioSyncState(){
  if(!audio.ctx)return;
  const run=!Game.paused&&!document.hidden;
  try{
    const result=run?audio.ctx.resume():audio.ctx.suspend();
    if(result&&typeof result.catch==='function')result.catch(()=>{});
  }catch{}
}

function audioStart(){
  if(audio.ctx){
    audioSyncState();
    return audio.ctx.state!=='closed';
  }
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context){audio.unavailable=true;return false;}
  try{
    audio.ctx=new Context();
    audioBuildGraph();
    audioBuildBuffers();
    audioBuildLoops();
    audioSyncState();
    return true;
  }catch{
    audio.unavailable=true;
    if(audio.ctx&&audio.ctx.close)try{audio.ctx.close();}catch{}
    audio.ctx=null;
    audio.master=null;
    return false;
  }
}

function audioSetVolume(value){
  const numeric=Number(value);
  audio.volume=clamp(Number.isFinite(numeric)?numeric:0,0,1);
  if(audio.master)audioSetParam(audio.master.gain,audio.muted?0:audio.volume,.03);
}

function audioSetMuted(value){
  audio.muted=!!value;
  if(audio.master)audioSetParam(audio.master.gain,audio.muted?0:audio.volume,.03);
}

function audioTrainEvent(event){
  if(!audio.ctx)return;
  const detail=event.detail||{};
  const trains=window.STATION.trains||trainMotionRecords;
  const record=trains[detail.id];
  if(!record)return;
  const state=detail.state;
  const now=Number(Game.time)||0;
  const key=`${detail.id}:${state}`;
  if(audio.lastTrainEvents[key]!==undefined&&now-audio.lastTrainEvents[key]<.2)return;
  audio.lastTrainEvents[key]=now;
  const position=record.group.position.toArray();
  if(state==='freinage')playNoise({pos:position,duration:.7,gain:.07,noise:'white',filter:{type:'bandpass',frequency:1700,Q:2}});
  if(state==='fermeture'){
    [660,550,440].forEach((frequency,index)=>makeVoice(frequency,.18,{delay:index*.22,gain:.07,bus:'voix',pos:position}));
    playNoise({pos:position,duration:.5,delay:.45,gain:.08,noise:'brown',filter:{type:'lowpass',frequency:500}});
  }
  if(state==='ouverture')playNoise({pos:position,duration:.45,gain:.08,noise:'brown',filter:{type:'lowpass',frequency:500}});
}

function audioGateEvent(event){
  if(!audio.ctx)return;
  const detail=event.detail||{};
  const position=[detail.x,detail.y,detail.z];
  makeVoice(920,.12,{gain:.05,bus:'effets',pos:position});
  playNoise({pos:position,duration:.35,gain:.04,filter:{type:'bandpass',frequency:1400,Q:1}});
}

function audioFootstep(type,position){
  if(!audio.ctx)return;
  const label=String(type).toLowerCase();
  let profile={type:'bandpass',frequency:900,gain:.07,duration:.09,noise:'white'};
  if(label.includes('bois'))profile={type:'lowpass',frequency:650,gain:.06,duration:.1,noise:'brown'};
  else if(label.includes('métal')||label.includes('metal')||label==='rampe')profile={type:'bandpass',frequency:1800,gain:.08,duration:.12,noise:'white'};
  else if(label.includes('bitume')||label.includes('mouill')||type==='asphalt'||type==='ballast')profile={type:'lowpass',frequency:450,gain:.09,duration:.12,noise:'brown'};
  playNoise({pos:position,duration:profile.duration,gain:profile.gain,noise:profile.noise,filter:{type:profile.type,frequency:profile.frequency,Q:1}});
}

function audioAnnounce(){
  const text='Annonce : prochain train à Verrière';
  if(!audio.announcementElement){
    const ui=document.getElementById('ui');
    if(ui){
      audio.announcementElement=document.createElement('div');
      Object.assign(audio.announcementElement.style,{
        position:'fixed',left:'50%',bottom:'54px',transform:'translateX(-50%)',
        color:'#e8edf2',font:'13px "Segoe UI", Arial, sans-serif',padding:'6px 10px',
        background:'rgba(5,7,10,.65)',border:'1px solid #34404a',borderRadius:'4px',display:'none'
      });
      ui.appendChild(audio.announcementElement);
    }
  }
  if(audio.announcementElement){
    audio.announcementElement.textContent=text;
    audio.announcementElement.style.display='block';
  }
  audio.announcementUntil=(Number(Game.time)||0)+5;
  window.dispatchEvent(new CustomEvent('station:message',{detail:{text}}));
  [523.25,659.25,783.99,659.25].forEach((frequency,index)=>makeVoice(frequency,.22,{delay:index*.24,gain:.06,bus:'voix'}));
}

function audioUpdateAmbience(){
  const level=player.level;
  const near=level===1&&Math.hypot(player.pos.x-36,player.pos.z-7)<14;
  if(audio.rainLoop){
    const gain=level===0?.12:level===1?(near?.055:.018):0;
    const frequency=level===0?1800:near?450:700;
    audioSetParam(audio.rainLoop.gain.gain,gain,.15);
    if(audio.rainLoop.filter)audioSetParam(audio.rainLoop.filter.frequency,frequency,.15);
  }
  if(audio.ventilationLoop)audioSetParam(audio.ventilationLoop.gain.gain,level>=1?.04+level*.012:0,.15);
}

function audioUpdateEscalators(){
  const focus=Game.camera?Game.camera.position:player.pos;
  for(const item of audio.escalatorLoops){
    const factor=clamp(1-focus.distanceTo(item.position)/30,0,1);
    if(item.hum)audioSetParam(item.hum.gain.gain,.09*factor,.08);
    if(item.click)audioSetParam(item.click.gain.gain,.05*factor,.08);
  }
}

function audioUpdateTrains(){
  const focus=Game.camera?Game.camera.position:player.pos;
  for(const item of Object.values(audio.trainLoops)){
    const record=item.record;
    const visible=record.group.visible&&trainsRunning;
    const speed=Math.abs(record.velocity||0);
    const speedFactor=clamp(speed/20,0,1);
    const spatial=clamp(1-focus.distanceTo(record.group.position)/50,0,1);
    const position=record.group.position;
    if(item.roll){
      audioSetPanner(item.roll.panner,position);
      audioSetParam(item.roll.gain.gain,visible?(.02+.12*speedFactor)*spatial:0,.06);
      if(item.roll.filter)audioSetParam(item.roll.filter.frequency,90+speed*35,.06);
      audioSetParam(item.roll.source.playbackRate,.65+speed/20,.06);
    }
    if(item.harmonic){
      audioSetPanner(item.harmonic.panner,position);
      audioSetParam(item.harmonic.gain.gain,visible?(.008+.025*speedFactor)*spatial:0,.06);
      audioSetParam(item.harmonic.source.frequency,42+speed*5,.06);
    }
  }
  const trains=window.STATION.trains||trainMotionRecords;
  const aboard=player.train?trains[player.train]:null;
  const visible=!!(aboard&&aboard.group.visible&&trainsRunning);
  const speed=aboard?Math.abs(aboard.velocity||0):0;
  if(audio.interiorLoop)audioSetParam(audio.interiorLoop.gain.gain,visible?.055:0,.08);
  if(audio.jointLoop){
    audioSetParam(audio.jointLoop.gain.gain,visible?.04*clamp(speed/16,0,1):0,.06);
    audioSetParam(audio.jointLoop.source.playbackRate,.5+speed/16,.06);
  }
}

function audioUpdate(dt){
  dt=clamp(dt||0,0,.05);
  if(!audio.ctx)return;
  const now=Number(Game.time)||0;
  for(const record of [...audio.sources])if(now>=record.endTime)audioCleanup(record);
  audioBuildLoops();
  audioUpdateListener();
  if(player.level!==audio.lastLevel)audioSetReverb(player.level);
  if(Game.paused||document.hidden||audio.ctx.state!=='running')return;
  audio.announcementTimer+=dt;
  if(audio.announcementTimer>=90){
    audio.announcementTimer=0;
    audioAnnounce();
  }
  if(audio.announcementElement&&now>=audio.announcementUntil)audio.announcementElement.style.display='none';
  audioUpdateAmbience();
  audioUpdateEscalators();
  audioUpdateTrains();
}

for(const type of ['pointerdown','mousedown','touchstart','click','keydown'])window.addEventListener(type,()=>{audioStart();},{passive:true});
window.addEventListener('station:pause',audioSyncState);
window.addEventListener('station:resume',audioSyncState);
document.addEventListener('visibilitychange',audioSyncState);
window.addEventListener('station:train',audioTrainEvent);
window.addEventListener('station:gate',audioGateEvent);
onFootstep(audioFootstep);
onUpdate(audioUpdate);
window.STATION.audio=audio;
window.STATION.playNoise=playNoise;
window.STATION.makeVoice=makeVoice;
window.STATION.spatialSound=spatialSound;
