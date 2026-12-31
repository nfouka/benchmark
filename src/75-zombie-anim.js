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
  z.stateTime=(z.stateTime||0)+dt;
  z.hitTime+=dt;
  if(z.state==='mort'){
    zombieAnimDeath(z);
    return;
  }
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
  if(z.state==='attaque'){
    zombieAnimAttack(z,spec,target);
  }else if(z.state==='attente'){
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
    const slope=z.slope||0;
    zombieAnimScratch.footL[1]-=slope*zombieAnimScratch.footL[2];
    zombieAnimScratch.footR[1]-=slope*zombieAnimScratch.footR[2];
    const stance=pL<.5?zombieAnimScratch.footL:zombieAnimScratch.footR;
    const reach=spec.thighL+spec.calfL;
    const desired=reach-.014*(spec.height/1.75);
    const vertical=Math.sqrt(Math.max(.0001,desired*desired-stance[2]*stance[2]));
    z.pelvisY=stance[1]+vertical;
    z.pelvisX=0;
    z.pelvisZ=0;
    const pitchR=z.type==='marcheur'&&pR>=.5?.1*Math.sin(Math.PI*(pR-.5)*2):0;
    zombieAnimLeg(spec,z.pelvisY,zombieAnimScratch.footL,target,7,9,11,0);
    zombieAnimLeg(spec,z.pelvisY,zombieAnimScratch.footR,target,8,10,12,pitchR);
  }
  if(z.state!=='attaque')zombieAnimUpper(z,spec,target);
  const blend=smoothstep(0,1,z.stateBlend);
  for(let i=0;i<z.angles.length;i++){
    if(i>=21&&i<=38)z.angles[i]=target[i];
    else z.angles[i]=z.previousAngles[i]+(target[i]-z.previousAngles[i])*blend;
  }
  zombieAnimHit(z);
}

// Gestes à images clés : {t, angles des articulations, px, py (abaissement), pz}
const zombieHitDuration=.38;
const zombieAttacks={
  marcheur:{duration:1.15,hit:.58,keys:[
    {t:0,1:[-.18,0,0],3:[1.1,0,-.12],4:[1.1,0,.12],5:[.25,0,0],6:[.25,0,0]},
    {t:.36,1:[.12,0,0],2:[.18,0,.1],3:[2.25,0,-.55],4:[2.25,0,.55],5:[.95,0,0],6:[.95,0,0],13:[.5,0,0],pz:.07},
    {t:.58,1:[-.6,0,0],2:[.42,0,-.08],3:[2.1,0,.16],4:[2.1,0,-.16],5:[.2,0,0],6:[.2,0,0],13:[.8,0,0],pz:-.24,py:.07},
    {t:.8,1:[-.55,.12,0],2:[.1,.15,.35],3:[1.3,0,.2],4:[1.3,0,-.2],5:[1.15,0,0],6:[1.15,0,0],13:[.05,0,0],pz:-.2,py:.06},
    {t:1.15,1:[-.18,0,0],3:[1.05,0,-.12],4:[1.05,0,.12],5:[.25,0,0],6:[.25,0,0]}
  ]},
  rapide:{duration:.78,hit:.34,keys:[
    {t:0,1:[-.42,0,0],3:[.8,0,-.2],4:[.8,0,.2],5:[.6,0,0],6:[.6,0,0]},
    {t:.2,1:[-.2,-.8,.08],2:[.05,.65,0],3:[1.2,0,-.25],4:[.75,0,1.6],5:[.9,0,0],6:[1.05,0,0],13:[.45,0,0],pz:.06},
    {t:.34,1:[-.5,.3,-.05],2:[.25,-.15,0],3:[.1,0,-.75],4:[1.95,0,.05],5:[1.1,0,0],6:[.2,0,0],13:[.85,0,0],pz:-.26,py:.09},
    {t:.48,1:[-.55,.85,-.1],2:[.2,-.6,0],3:[-.2,0,-.8],4:[1.35,0,-1],5:[1.1,0,0],6:[.55,0,0],13:[.6,0,0],pz:-.24,py:.09},
    {t:.78,1:[-.42,0,0],3:[.75,0,-.2],4:[.75,0,.2],5:[.55,0,0],6:[.55,0,0]}
  ]},
  massif:{duration:1.7,hit:.95,keys:[
    {t:0,1:[-.1,0,0],3:[.6,0,-.2],4:[.6,0,.2],5:[.3,0,0],6:[.3,0,0]},
    {t:.55,1:[.25,0,0],2:[-.05,0,0],3:[2.75,0,-.45],4:[2.75,0,.45],5:[.55,0,0],6:[.55,0,0],13:[.6,0,0],pz:.08},
    {t:.78,1:[.34,0,0],3:[3.05,0,-.22],4:[3.05,0,.22],5:[.8,0,0],6:[.8,0,0],13:[.75,0,0],pz:.1},
    {t:.95,1:[-.68,0,0],2:[.55,0,0],3:[1.55,0,.12],4:[1.55,0,-.12],5:[.15,0,0],6:[.15,0,0],13:[.9,0,0],pz:-.2,py:.2},
    {t:1.2,1:[-.72,0,0],2:[.45,0,0],3:[1.2,0,.1],4:[1.2,0,-.1],5:[.2,0,0],6:[.2,0,0],13:[.5,0,0],pz:-.2,py:.22},
    {t:1.7,1:[-.1,0,0],3:[.55,0,-.18],4:[.55,0,.18],5:[.25,0,0],6:[.25,0,0]}
  ]}
};

function zombieAnimKeyArray(spec,key){
  const data=new Float32Array(zombiePartCount*3+3);
  data.set(spec.rest);
  for(const name in key){
    if(name==='t'||name==='px'||name==='py'||name==='pz')continue;
    data.set(key[name],Number(name)*3);
  }
  data[zombiePartCount*3]=key.px||0;
  data[zombiePartCount*3+1]=key.py||0;
  data[zombiePartCount*3+2]=key.pz||0;
  return data;
}

for(const type of zombieTypeNames){
  const attack=zombieAttacks[type];
  attack.times=attack.keys.map((key)=>key.t);
  attack.data=attack.keys.map((key)=>zombieAnimKeyArray(zombieTypes[type],key));
}

// Spline de Hermite à temps inégaux : le mouvement ne s'arrête pas à chaque image clé.
function zombieAnimSample(times,data,time,out){
  const last=times.length-1;
  let i=0;
  while(i<last-1&&time>=times[i+1])i++;
  const span=times[i+1]-times[i];
  const u=clamp((time-times[i])/span,0,1);
  const u2=u*u;
  const u3=u2*u;
  const h0=2*u3-3*u2+1;
  const h1=u3-2*u2+u;
  const h2=-2*u3+3*u2;
  const h3=u3-u2;
  const a=data[i];
  const b=data[i+1];
  const before=data[Math.max(0,i-1)];
  const after=data[Math.min(last,i+2)];
  const da=i>0?span/(times[i+1]-times[i-1]):0;
  const db=i+1<last?span/(times[i+2]-times[i]):0;
  for(let k=0;k<out.length;k++)out[k]=h0*a[k]+h1*(b[k]-before[k])*da+h2*b[k]+h3*(after[k]-a[k])*db;
}

const zombieAnimSampled=new Float32Array(zombiePartCount*3+3);

function zombieAnimAttack(z,spec,target){
  const attack=zombieAttacks[z.type];
  const sample=zombieAnimSampled;
  zombieAnimSample(attack.times,attack.data,Math.min(z.stateTime,attack.duration),sample);
  for(let i=0;i<target.length;i++)target[i]=sample[i];
  const footHeight=spec.pivots[0][1]-spec.thighL-spec.calfL;
  const scale=spec.height/1.75;
  z.pelvisX=sample[zombiePartCount*3];
  z.pelvisZ=sample[zombiePartCount*3+2]*scale;
  z.pelvisY=footHeight+spec.thighL+spec.calfL-(.03+sample[zombiePartCount*3+1])*scale;
  // Appuis fixes pendant le coup : pied gauche devant, droit en retrait.
  const left=zombieAnimScratch.footL;
  const right=zombieAnimScratch.footR;
  const enter=smoothstep(0,.18,z.stateTime)*(1-smoothstep(attack.duration-.2,attack.duration,z.stateTime));
  left[0]=spec.pivots[7][0];
  left[1]=footHeight;
  left[2]=-.2*scale*enter-z.pelvisZ;
  right[0]=spec.pivots[8][0];
  right[1]=footHeight;
  right[2]=.14*scale*enter-z.pelvisZ;
  zombieAnimLeg(spec,z.pelvisY,left,target,7,9,11,0);
  zombieAnimLeg(spec,z.pelvisY,right,target,8,10,12,0);
}

// Sursaut superposé : dir dans le repère du zombie (x à droite, z vers l'arrière).
function zombieAnimHit(z){
  if(!(z.hitTime<zombieHitDuration))return;
  const u=z.hitTime/zombieHitDuration;
  const kick=Math.sin(Math.PI*Math.sqrt(u))*(1-u*.5)*z.hitPower;
  const angles=z.angles;
  angles[3]+=.42*kick*z.hitZ;
  angles[4]+=.35*kick*z.hitX;
  angles[5]-=.3*kick*z.hitX;
  angles[6]+=.6*kick*z.hitZ;
  angles[8]-=.4*kick*z.hitX;
  angles[9]-=.35*kick;
  angles[12]-=.5*kick;
  angles[18]+=.4*kick;
  angles[39]+=.5*kick;
}

// Chutes. side : -1 vers la gauche du zombie, +1 vers la droite.
const zombieFalls={};
(function(){
  const sideFall=(side)=>{
    // côté gauche (side=-1) : basculement rz positif, puis torsion qui laisse le corps de trois quarts sur le dos
    const tip=-side;
    return {times:[0,.2,.52,.82,1.15],keys:[
      null,
      {0:[0,0,.16*tip],1:[-.1,0,.35*tip],2:[0,0,.45*tip],3:[.5,0,-.7],4:[.5,0,.7],5:[.6,0,0],6:[.6,0,0],7:[.35,0,0],8:[.35,0,0],9:[-.8,0,0],10:[-.8,0,0],px:.05*side},
      {0:[0,-.25*tip,.8*tip],1:[0,0,.2*tip],2:[0,0,-.25*tip],3:[1.1,0,-.8],4:[1.1,0,.8],5:[.5,0,0],6:[.5,0,0],7:[.55,0,0],8:[.2,0,0],9:[-1,0,0],10:[-.5,0,0],13:[.4,0,0],px:.4*side},
      {0:[0,-1.05*tip,1.57*tip],1:[0,0,-.05*tip],2:[.1,0,.3*tip],3:[.7,0,-.6],4:[.7,0,.6],5:[.6,0,0],6:[.6,0,0],7:[.4,0,0],9:[-.6,0,0],10:[-.3,0,0],13:[.5,0,0],px:.72*side},
      {0:[0,-1.38*tip,1.57*tip],2:[-.1,-.4*tip,.1*tip],3:[.12,0,-.5],4:[.08,0,.75],5:[.35,0,0],6:[.6,0,0],7:[.3,0,-.1],9:[-.55,0,0],8:[0,0,.1],11:[-.5,0,0],12:[-.6,0,0],13:[.45,0,0],px:.78*side}
    ]};
  };
  zombieFalls.arriere={times:[0,.18,.46,.74,.92,1.2],keys:[
    null,
    {0:[.14,0,0],1:[.42,0,0],2:[.55,0,0],3:[1.4,0,-.9],4:[1.2,0,.9],5:[.6,0,0],6:[.6,0,0],7:[.4,0,0],8:[.2,0,0],9:[-.8,0,0],10:[-.55,0,0],13:[.6,0,0],pz:.12},
    {0:[.8,0,0],1:[.12,0,0],2:[0,0,0],3:[2.1,0,-.85],4:[1.9,0,.85],5:[.45,0,0],6:[.45,0,0],7:[.75,0,0],8:[.45,0,0],9:[-1.15,0,0],10:[-.8,0,0],13:[.7,0,0],pz:.48},
    {0:[1.57,0,0],2:[.4,0,0],3:[1.1,0,-.7],4:[.9,0,.7],5:[.5,0,0],6:[.5,0,0],7:[.55,0,0],8:[.3,0,0],9:[-.5,0,0],10:[-.3,0,0],13:[.55,0,0],pz:.78},
    {0:[1.57,0,0],2:[-.25,.3,0],3:[.25,0,-.62],4:[.2,0,.68],5:[.25,0,0],6:[.3,0,0],7:[.15,0,0],8:[.1,0,0],13:[.45,0,0],pz:.82},
    {0:[1.57,0,0],1:[0,0,.08],2:[-.05,.6,.12],3:[0,0,-.6],4:[.05,0,.9],5:[.2,0,0],6:[.5,0,0],7:[0,0,-.13],8:[0,0,.1],9:[-.05,0,0],10:[-.05,0,0],11:[-.55,0,0],12:[-.75,0,0],13:[.5,0,0],pz:.82}
  ]};
  zombieFalls.avant={times:[0,.24,.56,.9,1.12,1.45],keys:[
    null,
    {1:[-.05,0,0],2:[-.4,0,0],3:[.3,0,-.15],4:[.3,0,.15],5:[.2,0,0],6:[.2,0,0],7:[.55,0,0],8:[.45,0,0],9:[-1.15,0,0],10:[-.95,0,0],13:[.35,0,0]},
    {0:[-.12,0,0],1:[-.22,0,.1],2:[-.5,0,.15],3:[.15,0,-.2],4:[.15,0,.2],5:[.15,0,0],6:[.15,0,0],7:[.2,0,0],8:[.15,0,0],9:[-1.75,0,0],10:[-1.65,0,0],11:[.5,0,0],12:[.5,0,0],13:[.45,0,0],pz:-.08},
    {0:[-1.05,0,0],1:[-.15,0,0],2:[.3,.2,0],3:[1.7,0,-.35],4:[1.5,0,.35],5:[.8,0,0],6:[.8,0,0],7:[.15,0,0],8:[.1,0,0],9:[-1.2,0,0],10:[-1.1,0,0],13:[.3,0,0],pz:-.55},
    {0:[-1.57,0,0],2:[.35,.7,0],3:[2.4,0,-.45],4:[2.2,0,.45],5:[.5,0,0],6:[.6,0,0],9:[-.4,0,0],10:[-.55,0,0],13:[.3,0,0],pz:-.85},
    {0:[-1.57,0,0],2:[.15,1.05,0],3:[2.75,0,-.4],4:[.15,0,.35],5:[.35,0,0],6:[.15,0,0],7:[0,0,-.12],8:[0,0,.14],11:[-1.2,0,0],12:[-1.2,0,0],13:[.35,0,0],pz:-.87}
  ]};
  zombieFalls.gauche=sideFall(-1);
  zombieFalls.droite=sideFall(1);
})();
const zombieFallNames=['arriere','avant','gauche','droite'];

// Points d'appui de chaque partie (sommets extrêmes dans 26 directions) pour poser le corps au sol.
const zombieSupport={};
const zombieSupportChildren=(function(){
  return zombieParts.map((part,index)=>{
    const list=[index];
    for(let i=index+1;i<zombiePartCount;i++)if(list.includes(zombieParts[i].parent))list.push(i);
    return list;
  });
})();

function zombieSupportBuild(type){
  zombieSupport[type]=zombieMeshes[type].map((mesh)=>{
    const positions=mesh.geometry.attributes.position;
    const chosen=new Set();
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
      if(!dx&&!dy&&!dz)continue;
      let best=-Infinity;
      let index=0;
      for(let i=0;i<positions.count;i++){
        const value=positions.getX(i)*dx+positions.getY(i)*dy+positions.getZ(i)*dz;
        if(value>best){best=value;index=i;}
      }
      chosen.add(index);
    }
    const points=[];
    for(const index of chosen)points.push(positions.getX(index),positions.getY(index),positions.getZ(index));
    return new Float32Array(points);
  });
}

// Hauteur la plus basse (repère local) des parties données, d'après les matrices courantes.
function zombieLowest(type,parts){
  const support=zombieSupport[type];
  let lowest=Infinity;
  const count=parts?parts.length:zombiePartCount;
  for(let p=0;p<count;p++){
    const i=parts?parts[p]:p;
    const e=zombieScratch.world[i].elements;
    const points=support[i];
    for(let k=0;k<points.length;k+=3){
      const y=e[1]*points[k]+e[5]*points[k+1]+e[9]*points[k+2]+e[13];
      if(y<lowest)lowest=y;
    }
  }
  return lowest;
}

function zombieGround(z){
  z.pelvisY=0;
  zombieComputeWorld(z,true);
  z.pelvisY=-zombieLowest(z.type,null)+.004;
}

// Une fois par type : ajuste les membres de la pose couchée pour qu'ils reposent au sol.
function zombieSettle(type,data){
  const offset=zombiePartCount*3;
  const probe={type,angles:data.subarray(0,offset),pelvisX:data[offset],pelvisY:0,pelvisZ:data[offset+2]};
  const core=[0,1];
  zombieComputeWorld(probe,true);
  probe.pelvisY=.004-zombieLowest(type,core);
  for(const joint of [2,3,5,4,6,7,9,11,8,10,12]){
    const parts=zombieSupportChildren[joint];
    const startX=probe.angles[joint*3];
    const startZ=probe.angles[joint*3+2];
    const cost=()=>{
      zombieComputeWorld(probe,true);
      const low=zombieLowest(type,parts);
      return Math.abs(low-.008)*(low<0?3:1)+.035*(Math.abs(probe.angles[joint*3]-startX)+Math.abs(probe.angles[joint*3+2]-startZ));
    };
    let best=cost();
    for(let step=.32;step>.015;step*=.6){
      for(let pass=0;pass<4;pass++){
        let moved=false;
        for(const axis of [0,2])for(const sign of [1,-1]){
          const k=joint*3+axis;
          const old=probe.angles[k];
          probe.angles[k]=old+sign*step;
          const value=cost();
          if(value<best-.0005){best=value;moved=true;}
          else probe.angles[k]=old;
        }
        if(!moved)break;
      }
    }
  }
}

const zombieFallData={};
function zombieFallBuild(type){
  zombieSupportBuild(type);
  const spec=zombieTypes[type];
  const scale=spec.pivots[0][1]/.9;
  zombieFallData[type]={};
  for(const name of zombieFallNames){
    const fall=zombieFalls[name];
    const data=fall.keys.map((key)=>{
      const array=zombieAnimKeyArray(spec,key||{});
      array[zombiePartCount*3]*=scale;
      array[zombiePartCount*3+2]*=scale;
      return array;
    });
    zombieSettle(type,data[data.length-1]);
    // image clé 0 = pose au moment de la mort, propre à chaque instance
    zombieFallData[type][name]={times:fall.times,data};
  }
}

function zombieDeathStart(z,variant){
  if(!zombieFallData[z.type])zombieFallBuild(z.type);
  if(!z.deathPose)z.deathPose=new Float32Array(zombiePartCount*3+3);
  z.deathPose.set(z.angles);
  z.deathPose[zombiePartCount*3]=z.pelvisX;
  z.deathPose[zombiePartCount*3+2]=z.pelvisZ;
  z.fall=zombieFallData[z.type][variant]?variant:'arriere';
  z.speed=0;
  z.settled=false;
  z.hitTime=9;
  z.setState('mort');
}

function zombieAnimDeath(z){
  if(z.settled||!z.deathPose)return;
  const fall=zombieFallData[z.type][z.fall];
  const duration=fall.times[fall.times.length-1];
  const time=Math.min(z.stateTime,duration);
  const data=fall.data;
  const shared=data[0];
  data[0]=z.deathPose;
  zombieAnimSample(fall.times,data,time,zombieAnimSampled);
  data[0]=shared;
  for(let i=0;i<z.angles.length;i++)z.angles[i]=zombieAnimSampled[i];
  z.pelvisX=zombieAnimSampled[zombiePartCount*3];
  z.pelvisZ=zombieAnimSampled[zombiePartCount*3+2];
  zombieGround(z);
  if(z.stateTime>=duration)z.settled=true;
}

window.STATION.zombieModels.death=zombieDeathStart;
window.STATION.zombieModels.attacks=zombieAttacks;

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
