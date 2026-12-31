const zombieAnimScratch={
  target:new Float32Array(zombiePartCount*3),
  footL:[0,0,0],
  footR:[0,0,0]
};
const zombieCycleLengths={marcheur:1.2,rapide:1.4,massif:.9};

function longueurDeCycle(type){
  return zombieCycleLengths[type]||1.2;
}

function zombieAnimFoot(out,p,cycle,footHeight,lift,x){
  out[0]=x;
  if(p<.5){
    out[1]=footHeight;
    out[2]=cycle*(p-.25);
  }else{
    const u=(p-.5)*2;
    out[1]=footHeight+lift*Math.sin(Math.PI*u);
    out[2]=cycle*(.75-p);
  }
}

function zombieAnimLeg(spec,pelvisY,foot,target,thighIndex,calfIndex,footIndex,pitch){
  const l1=spec.thighL;
  const l2=spec.calfL;
  let dy=foot[1]-pelvisY;
  let dz=foot[2];
  let distance=Math.hypot(dy,dz);
  const maxReach=l1+l2-.00001;
  const minReach=Math.abs(l1-l2)+.00001;
  if(!Number.isFinite(distance)||distance<.000001){
    dy=-minReach;
    dz=0;
    distance=minReach;
  }else if(distance>maxReach){
    const scale=maxReach/distance;
    dy*=scale;
    dz*=scale;
    distance=maxReach;
  }else if(distance<minReach){
    const scale=minReach/distance;
    dy*=scale;
    dz*=scale;
    distance=minReach;
  }
  const cosine=clamp((distance*distance-l1*l1-l2*l2)/(2*l1*l2),-1,1);
  const knee=-Math.acos(cosine);
  const direction=Math.atan2(-dz,-dy);
  const offset=Math.atan2(l2*Math.sin(knee),l1+l2*Math.cos(knee));
  const thigh=direction-offset;
  target[thighIndex*3]=thigh;
  target[thighIndex*3+1]=0;
  target[thighIndex*3+2]=0;
  target[calfIndex*3]=knee;
  target[calfIndex*3+1]=0;
  target[calfIndex*3+2]=0;
  target[footIndex*3]=-(thigh+knee)+(pitch||0);
  target[footIndex*3+1]=0;
  target[footIndex*3+2]=0;
}

function zombieAnimUpper(z,spec,target){
  const time=z.animTime;
  const phase=z.phase*Math.PI*2;
  if(z.state==='attente'){
    const breath=Math.sin(time*2.2);
    target[3]=spec.rest[3]+.025*breath;
    target[4]=0;
    target[5]=.025*Math.sin(time*.7);
    target[6]=spec.rest[6]+.02*breath;
    target[7]=.35*Math.sin(time*.45);
    target[8]=.08*Math.sin(time*.31);
    target[9]=spec.rest[9]+.04*breath;
    target[12]=spec.rest[12]+.04*breath;
    return;
  }
  if(z.type==='marcheur'){
    target[3]=-.18+.08*Math.sin(phase);
    target[4]=.04*Math.sin(phase+.7);
    target[5]=.14*Math.sin(phase);
    target[6]=-.12+.05*Math.sin(phase+.4);
    target[7]=.12*Math.sin(time*.3);
    target[8]=.18;
    target[9]=1.05+.22*Math.sin(phase);
    target[10]=0;
    target[11]=-.12;
    target[12]=1.05+.22*Math.sin(phase+Math.PI);
    target[13]=0;
    target[14]=.12;
    target[15]=.25+.12*Math.sin(phase+.5);
    target[16]=0;
    target[17]=0;
    target[18]=.25+.12*Math.sin(phase+Math.PI+.5);
    target[19]=0;
    target[20]=0;
  }else if(z.type==='rapide'){
    target[3]=-.42+.06*Math.sin(phase*2);
    target[4]=.05*Math.sin(phase);
    target[5]=.08*Math.sin(phase);
    target[6]=-.22;
    target[7]=.15*Math.sin(phase*.5);
    target[8]=-.08;
    target[9]=.75+.35*Math.sin(phase);
    target[10]=0;
    target[11]=-.25*Math.sin(phase);
    target[12]=.75+.35*Math.sin(phase+Math.PI);
    target[13]=0;
    target[14]=.25*Math.sin(phase+Math.PI);
    target[15]=.45+.2*Math.cos(phase);
    target[16]=0;
    target[17]=0;
    target[18]=.45+.2*Math.cos(phase+Math.PI);
    target[19]=0;
    target[20]=0;
  }else{
    target[3]=-.10+.04*Math.sin(phase);
    target[4]=.03*Math.sin(phase+.4);
    target[5]=.18*Math.sin(phase);
    target[6]=-.08;
    target[7]=.1*Math.sin(phase*.5);
    target[8]=.08*Math.sin(phase);
    target[9]=.55+.12*Math.sin(phase);
    target[10]=0;
    target[11]=-.18*Math.sin(phase);
    target[12]=.55+.12*Math.sin(phase+Math.PI);
    target[13]=0;
    target[14]=.18*Math.sin(phase+Math.PI);
    target[15]=.25;
    target[16]=0;
    target[17]=0;
    target[18]=.25;
    target[19]=0;
    target[20]=0;
  }
}

function zombieAnimate(z,dt){
  if(!z||!z.angles)return;
  dt=Number.isFinite(dt)&&dt>0?dt:0;
  const spec=zombieTypes[z.type]||zombieTypes['marcheur'];
  const speed=Number.isFinite(z.speed)?Math.max(0,z.speed):0;
  const cycle=longueurDeCycle(z.type);
  if(!Number.isFinite(z.phase))z.phase=0;
  z.phase=(z.phase+dt*speed/cycle)%1;
  if(z.phase<0)z.phase+=1;
  z.animTime+=dt;
  z.stateBlend=Math.min(1,(Number.isFinite(z.stateBlend)?z.stateBlend:1)+dt/.15);
  const target=zombieAnimScratch.target;
  target.set(spec.rest);
  if(z.state==='attente'){
    z.pelvisY=spec.pivots[0][1];
    z.pelvisX=0;
    z.pelvisZ=0;
  }else{
    const footHeight=spec.pivots[0][1]-spec.thighL-spec.calfL;
    const lift=z.state==='course'?.16:.06;
    const pL=z.phase;
    const pR=(pL+.5)%1;
    zombieAnimFoot(zombieAnimScratch.footL,pL,cycle,footHeight,lift,spec.pivots[7][0]);
    zombieAnimFoot(zombieAnimScratch.footR,pR,cycle,footHeight,lift,spec.pivots[8][0]);
    const stance=pL<.5?zombieAnimScratch.footL:zombieAnimScratch.footR;
    const reach=spec.thighL+spec.calfL;
    const desired=reach-.04*(spec.height/1.75);
    const vertical=Math.sqrt(Math.max(.0001,desired*desired-stance[2]*stance[2]));
    z.pelvisY=footHeight+vertical;
    z.pelvisX=0;
    z.pelvisZ=0;
    const pitchR=z.type==='marcheur'&&pR>=.5?.1*Math.sin(Math.PI*(pR-.5)*2):0;
    zombieAnimLeg(spec,z.pelvisY,zombieAnimScratch.footL,target,7,9,11,0);
    zombieAnimLeg(spec,z.pelvisY,zombieAnimScratch.footR,target,8,10,12,pitchR);
  }
  zombieAnimUpper(z,spec,target);
  const blend=smoothstep(0,1,z.stateBlend);
  for(let i=0;i<z.angles.length;i++){
    if(i>=21&&i<=38)z.angles[i]=target[i];
    else z.angles[i]=z.previousAngles[i]+(target[i]-z.previousAngles[i])*blend;
  }
}

const zombieZoo2Requested=new URLSearchParams(window.location.search).get('zoo')==='2';
const zombieZoo2=[];
let zombieZoo2Done=false;

function zombieZooUpdate(dt){
  if(!zombieZoo2Requested||!Game||!Game.scene)return;
  const loading=document.getElementById('loading');
  if(loading&&!loading.classList.contains('is-hidden'))return;
  dt=Number.isFinite(dt)&&dt>0?dt:0;
  if(!zombieZoo2Done){
    zombieZoo2Done=true;
    const zombies=[zombieSpawn('marcheur',new THREE.Vector3(-26,-14,6),-Math.PI/2),zombieSpawn('rapide',new THREE.Vector3(-22,-14,6),-Math.PI/2),zombieSpawn('massif',new THREE.Vector3(-18,-14,6),-Math.PI/2)];
    for(const z of zombies){
      if(!z)continue;
      z.speed=z.type==='rapide'?3.4:(z.type==='massif'?.8:.9);
      z.setState(z.type==='rapide'?'course':'marche');
      z.zooDirection=1;
      zombieZoo2.push(z);
    }
  }
  for(let i=0;i<zombieZoo2.length;i++){
    const z=zombieZoo2[i];
    if(!z.active)continue;
    const speed=Number.isFinite(z.speed)?z.speed:0;
    z.pos.x+=z.zooDirection*speed*dt;
    if(z.pos.x>=-14){
      z.pos.x=-14;
      z.zooDirection=-1;
      z.yaw=Math.PI/2;
    }else if(z.pos.x<=-26){
      z.pos.x=-26;
      z.zooDirection=1;
      z.yaw=-Math.PI/2;
    }
    z.pos.y=-14;
    z.pos.z=6;
  }
}

window.STATION.zombieModels.animate=zombieAnimate;
window.STATION.zombieModels.longueurDeCycle=longueurDeCycle;
window.STATION.zombieModels.zoo2=zombieZoo2;
