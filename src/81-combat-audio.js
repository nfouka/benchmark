// Sons du mode combat : chaque son est calculé une fois dans un tampon, puis rejoué.
const combatAudioBuffers={};
const combatAudioActive=[];
const combatAudioVoices=[null,null,null,null,null];
const combatAudioVoicePanners=[];
const combatAudioHitPanners=[];
const combatAudioLoops=[];
const combatAudioListener=new THREE.Vector3();
let combatAudioOut=null;
let combatAudioContext=null;
let combatAudioOn=false;
let combatAudioHeart=0;
let combatAudioReload=0;
let combatAudioImpactPending=false;
let combatAudioHitTime=-1;
let combatAudioHitPanner=0;
let combatAudioFleshTime=-1;

function combatSynth(duration,peak,make){
  const rate=combatAudioContext.sampleRate;
  const length=Math.floor(rate*duration);
  const buffer=combatAudioContext.createBuffer(1,length,rate);
  const data=buffer.getChannelData(0);
  make(data,rate,length);
  let max=0;
  for(let i=0;i<length;i++)max=Math.max(max,Math.abs(data[i]));
  const scale=max>0?peak/max:0;
  const fade=Math.min(length,Math.floor(rate*.008));
  for(let i=0;i<length;i++)data[i]*=scale*Math.min(1,(length-i)/fade);
  return buffer;
}

// filtre passe-bas à un pôle
function combatLowpass(rate,frequency){
  const k=1-Math.exp(-2*Math.PI*frequency/rate);
  let value=0;
  return (input)=>(value+=k*(input-value));
}

function combatResonator(rate,frequency,q){
  const w=2*Math.PI*frequency/rate;
  const alpha=Math.sin(w)/(2*q);
  const a0=1+alpha;
  const b0=alpha/a0;
  const a1=-2*Math.cos(w)/a0;
  const a2=(1-alpha)/a0;
  let x1=0,x2=0,y1=0,y2=0;
  return (input)=>{
    const output=b0*(input-x2)-a1*y1-a2*y2;
    x2=x1;x1=input;y2=y1;y1=output;
    return output;
  };
}

const combatNoise=()=>Math.random()*2-1;

function combatGunshot(duration,peak,boom,crackDecay,tailDecay,tail){
  return combatSynth(duration,peak,(data,rate,length)=>{
    const bright=combatLowpass(rate,900);
    const dark=combatLowpass(rate,520);
    let phase=0;
    for(let i=0;i<length;i++){
      const t=i/rate;
      const white=combatNoise();
      const crack=(white-bright(white))*Math.exp(-t*crackDecay);
      phase+=2*Math.PI*(boom*(1+2.6*Math.exp(-t*45)))/rate;
      const body=Math.sin(phase)*Math.exp(-t*22);
      const rumble=dark(combatNoise())*Math.exp(-t*tailDecay)*tail;
      data[i]=Math.tanh((crack*1.5+body*1.3+rumble*3)*1.8);
    }
  });
}

// suite de chocs métalliques : [instant, fréquence, force]
function combatClicks(duration,peak,clicks){
  return combatSynth(duration,peak,(data,rate,length)=>{
    for(const [at,frequency,force] of clicks){
      const ring=combatResonator(rate,frequency,9);
      const start=Math.floor(at*rate);
      for(let i=start;i<length&&i<start+rate*.09;i++){
        const t=(i-start)/rate;
        data[i]+=(ring(combatNoise())*5+combatNoise()*.25)*Math.exp(-t*75)*force;
      }
    }
  });
}

function combatTones(duration,peak,notes){
  return combatSynth(duration,peak,(data,rate,length)=>{
    for(const [at,frequency,hold,force] of notes){
      const start=Math.floor(at*rate);
      for(let i=start;i<length&&i<start+rate*hold;i++){
        const t=(i-start)/rate;
        const env=Math.min(1,t/.012)*Math.exp(-t*3.2/hold);
        data[i]+=(Math.sin(2*Math.PI*frequency*t)+.3*Math.sin(4*Math.PI*frequency*t))*env*force;
      }
    }
  });
}

// voix : dents de scie instable dans deux formants, avec un souffle râpeux
function combatGrowl(duration,peak,pitch,bend,f1,f2,rasp){
  return combatSynth(duration,peak,(data,rate,length)=>{
    const low=combatResonator(rate,f1,3.5);
    const high=combatResonator(rate,f2,5);
    const wobble=combatLowpass(rate,9);
    let phase=0;
    for(let i=0;i<length;i++){
      const u=i/length;
      const jitter=wobble(combatNoise())*5;
      phase+=pitch*(1+bend*u+jitter*.5+.05*Math.sin(u*duration*34))/rate;
      const saw=2*(phase%1)-1;
      const flutter=.65+.35*Math.sin(2*Math.PI*(phase*.5));
      const source=saw*flutter+combatNoise()*rasp;
      const env=Math.min(1,u*7)*Math.pow(1-u,.8);
      data[i]=Math.tanh((low(source)*3+high(source)*2+source*.08)*2)*env;
    }
  });
}

function combatThump(data,rate,length,at,frequency,force,decay){
  let phase=0;
  const start=Math.floor(at*rate);
  for(let i=start;i<length;i++){
    const t=(i-start)/rate;
    phase+=2*Math.PI*frequency*(1+1.4*Math.exp(-t*30))/rate;
    data[i]+=Math.sin(phase)*Math.exp(-t*decay)*force*Math.min(1,t/.004);
  }
}

function combatAudioBuild(){
  if(combatAudioContext===audio.ctx)return;
  combatAudioContext=audio.ctx;
  combatAudioOut=audio.ctx.createGain();
  combatAudioOut.gain.value=.8;
  audioOutput(combatAudioOut,'effets',true);
  for(let i=0;i<5;i++)combatAudioVoicePanners.push(spatialSound(0,0,0,{refDistance:3,rolloffFactor:1.1,bus:'effets'}));
  for(let i=0;i<3;i++)combatAudioHitPanners.push(spatialSound(0,0,0,{refDistance:3,rolloffFactor:1,bus:'effets'}));
  const b=combatAudioBuffers;
  b.pistolet=combatGunshot(.42,.62,105,70,13,.55);
  b.fusil=combatGunshot(.3,.5,85,95,19,.5);
  b.pompe=combatGunshot(.8,.85,58,38,6.5,.95);
  b.vide=combatClicks(.14,.22,[[0,2600,1],[.045,1700,.6]]);
  b.chargeurSorti=combatClicks(.26,.3,[[0,1500,.8],[.05,900,1],[.14,2300,.4]]);
  b.chargeurMis=combatClicks(.24,.36,[[0,800,1],[.03,520,1],[.11,2100,.5]]);
  b.culasse=combatClicks(.28,.34,[[0,2200,.8],[.04,1300,.7],[.15,2800,1]]);
  b.pompeGlissiere=combatClicks(.42,.38,[[0,1100,.9],[.035,700,.8],[.2,1500,1],[.23,850,.9]]);
  b.douille=combatTones(.34,.12,[[0,3900,.09,1],[.11,4600,.07,.7],[.2,4200,.1,.45]]);
  b.impact=combatSynth(.22,.3,(data,rate,length)=>{
    const ring=combatResonator(rate,3200,4);
    for(let i=0;i<length;i++){const t=i/rate;const n=combatNoise();data[i]=ring(n)*3*Math.exp(-t*26)+n*Math.exp(-t*90)*.6;}
  });
  b.chair=combatSynth(.16,.42,(data,rate,length)=>{
    const soft=combatLowpass(rate,700);
    for(let i=0;i<length;i++){const t=i/rate;data[i]=soft(combatNoise())*3*Math.exp(-t*34);}
    combatThump(data,rate,length,0,90,.8,30);
  });
  b.tete=combatSynth(.22,.45,(data,rate,length)=>{
    const ring=combatResonator(rate,1900,7);
    const soft=combatLowpass(rate,900);
    for(let i=0;i<length;i++){const t=i/rate;const n=combatNoise();data[i]=ring(n)*5*Math.exp(-t*40)+soft(n)*2*Math.exp(-t*25);}
  });
  b.confirme=combatTones(.2,.2,[[0,1180,.07,1],[.055,1560,.13,.9]]);
  b.coup=combatSynth(.45,.7,(data,rate,length)=>{
    const soft=combatLowpass(rate,380);
    for(let i=0;i<length;i++){const t=i/rate;data[i]=soft(combatNoise())*3*Math.exp(-t*14);}
    combatThump(data,rate,length,0,55,1,11);
  });
  b.coeur=combatSynth(.55,.55,(data,rate,length)=>{
    combatThump(data,rate,length,0,46,1,20);
    combatThump(data,rate,length,.21,40,.7,18);
  });
  b.munitions=combatClicks(.34,.4,[[0,1800,1],[.08,2400,.8],[.17,3100,1]]);
  b.soins=combatTones(.7,.3,[[0,523.25,.4,1],[.09,659.25,.4,.9],[.18,987.77,.5,.8]]);
  b.compte=combatTones(.18,.22,[[0,620,.15,1]]);
  b.vague=combatSynth(2.2,.5,(data,rate,length)=>{
    const soft=combatLowpass(rate,520);
    for(let i=0;i<length;i++){
      const t=i/rate;
      let v=0;
      for(const f of [55,82.5,110.7,116.5])v+=2*((t*f)%1)-1;
      data[i]=soft(v)*Math.min(1,t/.5)*Math.min(1,(2.2-t)/1.1);
    }
    combatThump(data,rate,length,0,40,2.2,3);
  });
  b.finVague=combatTones(1.6,.32,[[0,392,.8,1],[.16,523.25,.9,.9],[.32,783.99,1.2,.7]]);
  b.mort=combatSynth(2.4,.6,(data,rate,length)=>{
    const soft=combatLowpass(rate,600);
    let a=0,c=0;
    for(let i=0;i<length;i++){
      const t=i/rate;
      const f=130*Math.exp(-t*.65);
      a+=f/rate;c+=f*1.06/rate;
      data[i]=soft((2*(a%1)-1)+(2*(c%1)-1))*Math.min(1,t/.05)*Math.exp(-t*1.1);
    }
    combatThump(data,rate,length,.55,38,1.6,7);
  });
  const voices={marcheur:[92,480,1150,.35],rapide:[158,720,1900,.65],massif:[52,300,760,.45]};
  for(const [type,[pitch,f1,f2,rasp]] of Object.entries(voices)){
    const heavy=type==='massif'?1.3:type==='rapide'?.7:1;
    b[`${type}-grogne`]=[
      combatGrowl(1.05*heavy,.34,pitch,-.18,f1,f2,rasp),
      combatGrowl(.8*heavy,.3,pitch*1.12,.12,f1*.85,f2*1.1,rasp),
      combatGrowl(1.3*heavy,.32,pitch*.86,-.06,f1*1.2,f2*.9,rasp*1.3)
    ];
    b[`${type}-attaque`]=[combatGrowl(.55*heavy,.52,pitch*1.35,.45,f1*1.35,f2*1.2,rasp*1.5)];
    b[`${type}-touche`]=[combatGrowl(.24*heavy,.36,pitch*1.6,-.35,f1*1.1,f2,rasp)];
    b[`${type}-meurt`]=[combatGrowl(1.15*heavy,.46,pitch*1.2,-.6,f1*.9,f2*.8,rasp*1.2)];
  }
  // boucles d'ambiance : fréquences à nombre entier de périodes pour ne pas claquer
  b.nappe=combatSynth(8,.16,(data,rate,length)=>{
    for(let i=0;i<length;i++){
      const t=i/rate;
      const breathe=.75+.25*Math.sin(2*Math.PI*t/8);
      data[i]=(Math.sin(2*Math.PI*55*t)+.8*Math.sin(2*Math.PI*55.5*t)+.45*Math.sin(2*Math.PI*82.5*t)+.2*Math.sin(2*Math.PI*164.75*t))*breathe;
    }
  });
  b.tension=combatSynth(4,.2,(data,rate,length)=>{
    for(let i=0;i<length;i++){
      const t=i/rate;
      const beat=(t*2)%1;
      data[i]=(Math.sin(2*Math.PI*110*t)+.6*Math.sin(2*Math.PI*116.5*t)+.3*Math.sin(2*Math.PI*233*t))*Math.min(1,beat*40)*Math.exp(-beat*6);
    }
  });
}

function combatAudioReady(){
  if(!combatAudioOn||!audio.ctx||audio.ctx.state==='closed')return false;
  combatAudioBuild();
  return true;
}

function combatAudioRemove(item){
  const index=combatAudioActive.indexOf(item);
  if(index<0)return;
  combatAudioActive.splice(index,1);
  try{item.source.stop();}catch{}
  try{item.source.disconnect();item.gain.disconnect();}catch{}
}

function combatPlay(name,opts={}){
  if(!combatAudioReady()||audio.muted)return null;
  const stored=combatAudioBuffers[name];
  if(!stored)return null;
  const buffer=Array.isArray(stored)?stored[Math.floor(Math.random()*stored.length)]:stored;
  while(combatAudioActive.length>=22)combatAudioRemove(combatAudioActive[0]);
  const source=audio.ctx.createBufferSource();
  source.buffer=buffer;
  source.playbackRate.value=opts.rate||1;
  const gain=audio.ctx.createGain();
  gain.gain.value=opts.gain??1;
  source.connect(gain);
  gain.connect(opts.panner||combatAudioOut);
  const item={source,gain,name};
  combatAudioActive.push(item);
  source.onended=()=>combatAudioRemove(item);
  source.start(audio.ctx.currentTime+(opts.delay||0));
  return item;
}

function combatPlacePanner(panner,x,y,z){
  if(!panner)return null;
  if(panner.positionX){
    panner.positionX.value=x;panner.positionY.value=y;panner.positionZ.value=z;
  }else panner.setPosition(x,y,z);
  return panner;
}

function combatPlayAt(name,pos,opts={}){
  if(!combatAudioReady())return null;
  combatAudioHitPanner=(combatAudioHitPanner+1)%3;
  opts.panner=combatPlacePanner(combatAudioHitPanners[combatAudioHitPanner],pos.x,pos.y,pos.z);
  return combatPlay(name,opts);
}

function combatVoiceSound(z,kind){
  if(!combatAudioReady()||!z)return;
  const priority={grogne:0,touche:1,attaque:2,meurt:3}[kind];
  if(priority===undefined)return;
  const now=audio.ctx.currentTime;
  const focus=Game.camera?Game.camera.position:player.pos;
  const distance=combatAudioListener.copy(z.pos).distanceTo(focus);
  if(distance>(kind==='grogne'?32:45))return;
  const score=priority*20-distance;
  let slot=-1;
  let weakest=Infinity;
  for(let i=0;i<5;i++){
    const voice=combatAudioVoices[i];
    if(!voice||voice.until<=now){slot=i;weakest=-Infinity;break;}
    if(voice.score<weakest){weakest=voice.score;slot=i;}
  }
  if(score<=weakest)return;
  const old=combatAudioVoices[slot];
  if(old)combatAudioRemove(old.item);
  const panner=combatPlacePanner(combatAudioVoicePanners[slot],z.pos.x,z.pos.y+1.5,z.pos.z);
  const rate=.9+Math.random()*.2;
  const item=combatPlay(`${z.type}-${kind}`,{panner,rate});
  combatAudioVoices[slot]=item?{item,z,score,until:now+item.source.buffer.duration/rate}:null;
}

function combatAudioLoop(name){
  const source=audio.ctx.createBufferSource();
  source.buffer=combatAudioBuffers[name];
  source.loop=true;
  const gain=audio.ctx.createGain();
  gain.gain.value=0;
  source.connect(gain);
  audioOutput(gain,'ambiance',false);
  source.start();
  combatAudioLoops.push({name,source,gain});
}

function combatAudioSilence(){
  while(combatAudioActive.length)combatAudioRemove(combatAudioActive[0]);
  for(const loop of combatAudioLoops){
    try{loop.source.stop();loop.source.disconnect();loop.gain.disconnect();}catch{}
  }
  combatAudioLoops.length=0;
  combatAudioVoices.fill(null);
}

function combatWeaponSound(name,data){
  const weapons=window.STATION.weapons;
  const weapon=weapons?weapons.list[weapons.index]||weapons.current:null;
  const id=weapon&&weapon.id||'pistolet';
  if(name==='tir'){
    combatPlay(id,{rate:.96+Math.random()*.08});
    if(id==='pompe')combatPlay('pompeGlissiere',{delay:.38});
    combatPlay('douille',{delay:id==='pompe'?.75:.32,rate:(id==='pompe'?.7:.9)+Math.random()*.2,gain:.8});
    combatAudioImpactPending=combatAudioHitTime!==Game.time;
  }else if(name==='touche'){
    combatAudioHitTime=Game.time;
    combatAudioImpactPending=false;
    // un seul son de chair par image, même avec une gerbe de plombs
    if(combatAudioFleshTime===Game.time)return;
    combatAudioFleshTime=Game.time;
    if(data&&data.point)combatPlayAt(data.zone==='tete'?'tete':'chair',data.point,{});
    if(data&&data.killed)combatPlay('confirme',{delay:.05});
  }else if(name==='vide')combatPlay('vide');
  else if(name==='rechargement'){combatPlay('chargeurSorti',{delay:.08});combatAudioReload=1;}
  else if(name==='change')combatPlay('culasse',{gain:.6,rate:1.25});
}

// un tir sans ennemi touché fait sonner la paroi visée
function combatWallImpact(){
  combatAudioImpactPending=false;
  const api=window.STATION.collision;
  if(!api||!api.raycastWorld||!Game.camera)return;
  Game.camera.getWorldDirection(combatAudioListener);
  const hit=api.raycastWorld(Game.camera.position,combatAudioListener,60);
  if(hit)combatPlayAt('impact',hit.point,{delay:.03,rate:.85+Math.random()*.3});
}

function combatAudioUpdate(dt,force){
  if(!combatAudioOn||(Game.paused&&!force)||!combatAudioReady())return;
  const combatApi=window.STATION.combat;
  if(!combatApi)return;
  dt=clamp(dt||0,0,.05);
  if(combatAudioImpactPending)combatWallImpact();
  const weapons=window.STATION.weapons;
  if(weapons&&weapons.reloading){
    const progress=weapons.reloadProgress;
    if(combatAudioReload===0)combatAudioReload=1;
    if(combatAudioReload===1&&progress>=.55){combatPlay('chargeurMis');combatAudioReload=2;}
    if(combatAudioReload===2&&progress>=.85){combatPlay('culasse');combatAudioReload=3;}
  }else combatAudioReload=0;

  for(let i=0;i<5;i++){
    const voice=combatAudioVoices[i];
    if(voice&&voice.until>audio.ctx.currentTime)combatPlacePanner(combatAudioVoicePanners[i],voice.z.pos.x,voice.z.pos.y+1.5,voice.z.pos.z);
  }

  const alive=combatApi.state!=='mort';
  const health=combatApi.health;
  if(alive&&health<30){
    combatAudioHeart-=dt;
    if(combatAudioHeart<=0){
      combatPlay('coeur');
      combatAudioHeart=.6+health*.015;
    }
  }else combatAudioHeart=0;

  if(!combatAudioLoops.length){combatAudioLoop('nappe');combatAudioLoop('tension');}
  let near=0;
  const zombies=window.STATION.zombies;
  if(zombies)for(const z of zombies.list){
    if(z.dead)continue;
    const dx=z.pos.x-player.pos.x,dy=z.pos.y-player.pos.y,dz=z.pos.z-player.pos.z;
    const d=Math.sqrt(dx*dx+dy*dy*4+dz*dz);
    if(d<18)near+=1-d/18;
  }
  const danger=alive?clamp(near/3+(health<40?(40-health)/60:0),0,1):0;
  const fighting=combatApi.state==='vague';
  audioSetParam(combatAudioLoops[0].gain.gain,alive?(fighting?.75:.45):0,.6);
  audioSetParam(combatAudioLoops[1].gain.gain,fighting?danger*.85:0,.5);
}

function combatAudioEvent(name,data){
  if(name==='stop'){combatAudioOn=false;combatAudioSilence();return;}
  if(name==='arme')combatWeaponSound(data.nom,data.donnees);
  else if(name==='coup')combatPlay('coup',{rate:.9+Math.random()*.2});
  else if(name==='mort')combatPlay('mort');
  else if(name==='ramassage')combatPlay(data.type);
  else if(name==='vague')combatPlay('vague');
  else if(name==='fin-vague')combatPlay('finVague');
  else if(name==='compte')combatPlay('compte');
}

window.STATION.combatAudio={
  buffers:combatAudioBuffers,
  begin(){combatAudioSilence();combatAudioOn=true;combatAudioHeart=0;combatAudioReload=0;combatAudioImpactPending=false;},
  stop(){combatAudioOn=false;combatAudioSilence();},
  event:combatAudioEvent,
  voice:combatVoiceSound,
  get on(){return combatAudioOn;},
  get playing(){return combatAudioActive.length+combatAudioLoops.length;},
  get voiceCount(){return audio.ctx?combatAudioVoices.filter((voice)=>voice&&voice.until>audio.ctx.currentTime).length:0;},
  get output(){return combatAudioOut;},
  names(){return combatAudioActive.map((item)=>item.name);}
};
onUpdate((dt,t,force)=>combatAudioUpdate(dt,force));
