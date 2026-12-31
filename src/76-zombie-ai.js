// IA des zombies : poursuite, coups, morts et tirs (window.STATION.zombies).
const zombieAiStats={
  marcheur:{speed:1.1,health:100,damage:10,range:1.3,turn:4.5,radius:.348,space:.34,cooldown:.55,stagger:.3,flinch:1},
  rapide:{speed:3.6,health:60,damage:8,range:1.35,turn:10,radius:.348,space:.3,cooldown:.3,stagger:.18,flinch:1.15},
  massif:{speed:.9,health:320,damage:25,range:1.7,turn:3.2,radius:.348,space:.48,cooldown:.8,stagger:.1,flinch:.55}
};
const zombieAiCorpseMax=8;
const zombieAiCorpseTime=6;
const zombieAiSinkTime=1.5;
const zombieAiSinkDepth=.8;
const zombieAiList=[];
const zombieAiCorpses=[];
const zombieAiDeathCallbacks=[];
const zombieAiAttackCallbacks=[];
const zombieAiVoiceCallbacks=[];
const zombieAiNavOut={x:0,y:0,z:0,link:null};
const zombieAiEye=new THREE.Vector3();
const zombieAiAim=new THREE.Vector3();
const zombieAiHit={z:null,zone:'torse',distance:0,point:new THREE.Vector3(),normal:new THREE.Vector3()};
const zombieAiResult={killed:false,zone:'torse'};
const zombieAiSegA=new THREE.Vector3();
const zombieAiSegB=new THREE.Vector3();
let zombieAiAlive=0;
let zombieAiWasCombat=false;

function zombieAiEmit(callbacks,a,b){
  for(let i=0;i<callbacks.length;i++)callbacks[i](a,b);
}

function zombieAiSubscribe(callbacks){
  return (cb)=>{
    callbacks.push(cb);
    return ()=>{const i=callbacks.indexOf(cb);if(i>=0)callbacks.splice(i,1);};
  };
}

function zombieAiGround(x,z,y){
  return groundHeightAt(x,z,y+.7,0);
}

// Les quais s'arrêtent avant les portes palières : ni voies ni rame pour les zombies.
function zombieAiConfine(pos){
  if(pos.y<-18.5){
    if(pos.y<-20)pos.x=clamp(pos.x,-8.75,8.75);
  }else if(pos.y<-12.5&&pos.x>-32.5&&pos.x<32.5&&Math.abs(pos.z)>4)pos.z=clamp(pos.z,-8.75,8.75);
}

function zombieAiLineOfSight(z){
  zombieAiEye.set(z.pos.x,z.pos.y+1.45,z.pos.z);
  zombieAiAim.set(player.pos.x-z.pos.x,player.pos.y+1.35-zombieAiEye.y,player.pos.z-z.pos.z);
  const distance=zombieAiAim.length();
  if(distance<.05)return true;
  zombieAiAim.multiplyScalar(1/distance);
  return !raycastWorld(zombieAiEye,zombieAiAim,distance);
}

function zombieAiClearWalk(z){
  zombieAiEye.set(z.pos.x,z.pos.y+.45,z.pos.z);
  zombieAiAim.set(player.pos.x-z.pos.x,player.pos.y-z.pos.y,player.pos.z-z.pos.z);
  const distance=zombieAiAim.length();
  if(distance<.05)return true;
  zombieAiAim.multiplyScalar(1/distance);
  const flat=Math.hypot(zombieAiAim.x,zombieAiAim.z)||1;
  const sx=-zombieAiAim.z/flat*z.radius;
  const sz=zombieAiAim.x/flat*z.radius;
  for(let side=-1;side<=1;side+=2){
    zombieAiEye.set(z.pos.x+sx*side,z.pos.y+.45,z.pos.z+sz*side);
    if(raycastWorld(zombieAiEye,zombieAiAim,Math.max(.05,distance-.3)))return false;
  }
  return true;
}

function zombieAiSpawn(type,pos,options){
  const stats=zombieAiStats[type];
  const models=window.STATION.zombieModels;
  if(!stats||!pos||!models)return null;
  const x=pos.x??pos[0];
  const y=pos.y??pos[1];
  const zz=pos.z??pos[2];
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(zz))return null;
  const yaw=player?Math.atan2(-(player.pos.x-x),-(player.pos.z-zz)):0;
  zombieAiAim.set(x,zombieAiGround(x,zz,y)??y,zz);
  let z=models.spawn(type,zombieAiAim,yaw);
  if(!z){
    const corpse=zombieAiCorpses.find((body)=>body.type===type);
    if(!corpse)return null;
    zombieAiRemove(corpse);
    z=models.spawn(type,zombieAiAim,yaw);
    if(!z)return null;
  }
  const speedMul=options&&options.speedMul||1;
  const healthMul=options&&options.healthMul||1;
  z.maxHealth=Math.round(stats.health*healthMul);
  z.health=z.maxHealth;
  z.dead=false;
  z.topSpeed=stats.speed*speedMul;
  z.moveSpeed=0;
  z.radius=stats.radius;
  z.height=1.75;
  z.stepUp=.38;
  z.onGround=true;
  z.ramp=null;
  z.vy=0;
  if(!z.navAgent)z.navAgent={};
  z.navAgent.navFieldVersion=-1;
  z.navAgent.navNode=-1;
  z.navAgent.navDirX=0;
  z.navAgent.navDirZ=0;
  z.navTimer=0;
  z.dirX=0;
  z.dirZ=0;
  z.los=false;
  z.walkable=false;
  z.losTimer=Math.random()*.2;
  z.cooldown=.2;
  z.struck=false;
  z.stagger=0;
  z.voiceTimer=1+Math.random()*4;
  z.touchTimer=0;
  z.stuckTimer=0;
  z.stuckLevel=0;
  z.stuckX=z.pos.x;
  z.stuckZ=z.pos.z;
  z.detour=0;
  z.detourSide=1;
  z.deadTime=0;
  z.settled=false;
  z.sinking=false;
  z.settleTime=0;
  z.sinkDepth=0;
  z.liftGoal=0;
  z.tiltGoalX=0;
  z.tiltGoalZ=0;
  z.fallShift=0;
  zombieAiList.push(z);
  zombieAiAlive++;
  return z;
}

function zombieAiRemove(z){
  let index=zombieAiList.indexOf(z);
  if(index>=0){
    zombieAiList.splice(index,1);
    if(!z.dead)zombieAiAlive--;
  }
  index=zombieAiCorpses.indexOf(z);
  if(index>=0)zombieAiCorpses.splice(index,1);
  window.STATION.zombieModels.release(z);
}

function zombieAiClear(){
  while(zombieAiList.length)zombieAiRemove(zombieAiList[0]);
  while(zombieAiCorpses.length)zombieAiRemove(zombieAiCorpses[0]);
  zombieAiAlive=0;
}

// Distance libre pour s'étaler dans une direction (mur, vide, voies).
function zombieAiRoom(z,dx,dz,length){
  zombieAiEye.set(z.pos.x,z.pos.y+.45,z.pos.z);
  zombieAiAim.set(dx,0,dz);
  const hit=raycastWorld(zombieAiEye,zombieAiAim,length);
  let room=hit&&!hit.ramp?hit.dist:length;
  for(let d=.5;d<=room;d+=.5){
    const x=z.pos.x+dx*d;
    const zz=z.pos.z+dz*d;
    const ground=zombieAiGround(x,zz,z.pos.y+d*.6);
    zombieAiAim.set(x,z.pos.y,zz);
    zombieAiConfine(zombieAiAim);
    if(ground===null||Math.abs(ground-z.pos.y)>.25+d*.65||Math.abs(zombieAiAim.x-x)+Math.abs(zombieAiAim.z-zz)>.01)return d-.5;
  }
  return room;
}

const zombieAiFallAxes={arriere:[0,1],avant:[0,-1],gauche:[-1,0],droite:[1,0]};

function zombieAiChooseFall(z,zone,lx,lz){
  const side=lx>0?'droite':'gauche';
  const other=lx>0?'gauche':'droite';
  let order;
  if(Math.abs(lx)>Math.abs(lz)*1.2)order=[side,lz>0?'arriere':'avant',lz>0?'avant':'arriere',other];
  else if(lz>=0){
    const roll=Math.random();
    if(zone==='membre')order=roll<.5?['avant',side,other,'arriere']:[side,'avant','arriere',other];
    else if(zone==='tete')order=roll<.7?['arriere',side,'avant',other]:['avant','arriere',side,other];
    else order=roll<.65?['arriere',side,other,'avant']:[side,'arriere','avant',other];
  }else order=['avant',side,'arriere',other];
  const length=zombieTypes[z.type].height+.15;
  const cos=Math.cos(z.yaw);
  const sin=Math.sin(z.yaw);
  let best=order[0];
  let bestRoom=-1;
  for(let i=0;i<order.length;i++){
    const axis=zombieAiFallAxes[order[i]];
    const room=zombieAiRoom(z,axis[0]*cos+axis[1]*sin,-axis[0]*sin+axis[1]*cos,length);
    if(room>bestRoom+.01){best=order[i];bestRoom=room;}
    if(room>=length-.01)break;
  }
  const axis=zombieAiFallAxes[best];
  z.fallDirX=axis[0]*cos+axis[1]*sin;
  z.fallDirZ=-axis[0]*sin+axis[1]*cos;
  // faute de place, le corps glisse en arrière de ce qui lui manque
  z.fallShift=Math.max(0,length-Math.max(0,bestRoom));
  return best;
}

// Incline le corps selon la pente sous lui.
function zombieAiLieOnSlope(z){
  const half=zombieTypes[z.type].height*.5;
  const cx=z.pos.x+z.fallDirX*half;
  const cz=z.pos.z+z.fallDirZ*half;
  const sample=(dx,dz,fallback)=>{
    const h=zombieAiGround(cx+dx,cz+dz,z.pos.y+.6);
    return h===null||Math.abs(h-fallback)>1?fallback:h;
  };
  const center=sample(0,0,z.pos.y);
  const fx=-Math.sin(z.yaw);
  const fz=-Math.cos(z.yaw);
  const front=sample(fx*.6,fz*.6,center);
  const back=sample(-fx*.6,-fz*.6,center);
  const right=sample(-fz*.35,fx*.35,center);
  const left=sample(fz*.35,-fx*.35,center);
  const slopeF=clamp((front-back)/1.2,-.6,.6);
  const slopeR=clamp((right-left)/.7,-.6,.6);
  z.tiltGoalX=Math.atan(slopeF);
  z.tiltGoalZ=Math.atan(slopeR);
  const along=(cx-z.pos.x)*fx+(cz-z.pos.z)*fz;
  const across=-(cx-z.pos.x)*fz+(cz-z.pos.z)*fx;
  z.liftGoal=center-(z.pos.y+slopeF*along+slopeR*across);
}

function zombieAiDie(z,zone,lx,lz){
  z.dead=true;
  z.health=0;
  zombieAiAlive--;
  z.moveSpeed=0;
  const fall=zombieAiChooseFall(z,zone,lx,lz);
  window.STATION.zombieModels.death(z,fall);
  zombieAiLieOnSlope(z);
  z.deadTime=0;
  zombieAiCorpses.push(z);
  let lying=0;
  for(let i=0;i<zombieAiCorpses.length;i++)if(!zombieAiCorpses[i].sinking)lying++;
  for(let i=0;i<zombieAiCorpses.length&&lying>zombieAiCorpseMax;i++){
    if(!zombieAiCorpses[i].sinking){zombieAiCorpses[i].sinking=true;lying--;}
  }
  zombieAiEmit(zombieAiVoiceCallbacks,z,'meurt');
  for(let i=0;i<zombieAiDeathCallbacks.length;i++)zombieAiDeathCallbacks[i](z,{zone});
}

function zombieAiDamage(z,amount,zone,dir,point){
  zombieAiResult.zone=zone||'torse';
  zombieAiResult.killed=false;
  if(!z||!z.active||z.dead||!(amount>0))return zombieAiResult;
  let lx=0;
  let lz=1;
  if(dir){
    const cos=Math.cos(z.yaw);
    const sin=Math.sin(z.yaw);
    const x=cos*dir.x-sin*dir.z;
    const zz=sin*dir.x+cos*dir.z;
    const length=Math.hypot(x,zz);
    if(length>.001){lx=x/length;lz=zz/length;}
  }
  z.health-=amount;
  if(z.health<=0){
    zombieAiDie(z,zombieAiResult.zone,lx,lz);
    zombieAiResult.killed=true;
    return zombieAiResult;
  }
  const stats=zombieAiStats[z.type];
  z.hitTime=0;
  z.hitX=lx;
  z.hitZ=lz;
  z.hitPower=clamp(amount/45,.55,1.25)*stats.flinch;
  z.stagger=stats.stagger*(zone==='tete'?1.5:1);
  if(z.touchTimer<=0){
    z.touchTimer=.5;
    zombieAiEmit(zombieAiVoiceCallbacks,z,'touche');
  }
  return zombieAiResult;
}

function zombieAiRelocate(z){
  const nav=window.STATION.nav;
  if(!nav||!nav.hasField)return false;
  const own=levelOf(z.pos.y);
  for(let attempt=0;attempt<12;attempt++){
    const point=nav.randomPoint(attempt<8?own:player.level,8);
    if(!point)continue;
    const dx=point.x-player.pos.x;
    const dz=point.z-player.pos.z;
    const distance=Math.hypot(dx,dz);
    if(Math.abs(point.y-player.pos.y)<3){
      if(distance<9)continue;
      zombieAiEye.set(player.pos.x,player.pos.y+1.6,player.pos.z);
      zombieAiAim.set(dx,point.y+1.2-zombieAiEye.y,dz);
      const length=zombieAiAim.length();
      zombieAiAim.multiplyScalar(1/length);
      const facing=(dx*Math.sin(player.yaw)-dz*Math.cos(player.yaw))/distance;
      if(facing>.25&&!raycastWorld(zombieAiEye,zombieAiAim,length))continue;
    }
    z.pos.set(point.x,point.y,point.z);
    z.navAgent.navFieldVersion=-1;
    z.navAgent.navDirX=0;
    z.navAgent.navDirZ=0;
    z.vy=0;
    z.onGround=true;
    z.ramp=null;
    z.stuckLevel=0;
    z.detour=0;
    return true;
  }
  return false;
}

function zombieAiOpenGate(z){
  if(typeof gatePassages==='undefined'||Math.abs(z.pos.x-22)>1.4||Math.abs(z.pos.y+7)>1)return;
  for(let i=0;i<gatePassages.length;i++){
    const gate=gatePassages[i];
    if(z.pos.z<gate.z0||z.pos.z>gate.z1)continue;
    gate.target=1;
    gate.closeTimer=0;
  }
}

function zombieAiMove(z,dx,dz,dt){
  const nx=z.pos.x+dx;
  const nz=z.pos.z+dz;
  if(z.onGround&&(dx||dz)){
    // jamais dans le vide : bord de quai, trémie, atrium
    const length=Math.hypot(dx,dz);
    const ground=zombieAiGround(nx+dx/length*.15,nz+dz/length*.15,z.pos.y);
    if(ground===null||ground<z.pos.y-.6){dx=0;dz=0;}
  }
  if(z.onGround&&!dx&&!dz)return;
  z.vy=z.onGround?0:z.vy-14*dt;
  moveBody(z,dx,z.vy*dt,dz);
  zombieAiConfine(z.pos);
}

function zombieAiSteer(z,stats,dt){
  const px=player.pos.x-z.pos.x;
  const pz=player.pos.z-z.pos.z;
  const distance=Math.hypot(px,pz);
  const sameFloor=Math.abs(player.pos.y-z.pos.y)<1.2;
  z.losTimer-=dt;
  if(z.losTimer<=0){
    z.losTimer=.18;
    z.los=distance<14&&sameFloor&&zombieAiLineOfSight(z);
    z.walkable=z.los&&distance<6&&zombieAiClearWalk(z);
  }
  z.cooldown-=dt;
  z.stagger-=dt;
  z.touchTimer-=dt;
  z.voiceTimer-=dt;
  if(z.voiceTimer<=0){
    z.voiceTimer=3+Math.random()*6;
    zombieAiEmit(zombieAiVoiceCallbacks,z,'grogne');
  }
  const facePlayer=Math.atan2(-px,-pz);
  let goalYaw=z.yaw;
  let speed=0;
  if(z.state==='attaque'){
    const attack=zombieAttacks[z.type];
    if(z.stateTime<attack.hit*.85)goalYaw=facePlayer;
    if(!z.struck&&z.stateTime>=attack.hit){
      z.struck=true;
      const error=Math.atan2(Math.sin(facePlayer-z.yaw),Math.cos(facePlayer-z.yaw));
      if(distance<=stats.range&&sameFloor&&Math.abs(error)<1&&zombieAiLineOfSight(z))zombieAiEmit(zombieAiAttackCallbacks,z,stats.damage);
    }
    if(z.stateTime>=attack.duration){
      z.cooldown=stats.cooldown;
      z.setState('attente');
    }
  }else if(distance<stats.range-.2&&sameFloor&&z.los){
    goalYaw=facePlayer;
    const error=Math.atan2(Math.sin(facePlayer-z.yaw),Math.cos(facePlayer-z.yaw));
    if(z.cooldown<=0&&z.stagger<=0&&Math.abs(error)<.5){
      z.setState('attaque');
      z.struck=false;
      zombieAiEmit(zombieAiVoiceCallbacks,z,'attaque');
    }
    z.stuckTimer=0;
  }else{
    const nav=window.STATION.nav;
    if(distance<6&&sameFloor&&z.walkable){
      z.dirX=px/distance;
      z.dirZ=pz/distance;
      z.navTimer=0;
    }else{
      z.navTimer-=dt;
      if(z.navTimer<=0){
        // moins de 0,2 m entre deux calculs : au-delà il dépasse les points de passage et tourne autour
        z.navTimer=Math.min(.2,.18/z.topSpeed)*(.85+Math.random()*.3);
        if(nav){
          nav.direction(z.pos,zombieAiNavOut,z.navAgent);
          z.dirX=zombieAiNavOut.x;
          z.dirZ=zombieAiNavOut.z;
        }
      }
    }
    let x=z.dirX;
    let zz=z.dirZ;
    if(z.detour>0){
      z.detour-=dt;
      x=z.dirX*.35-z.dirZ*z.detourSide;
      zz=z.dirZ*.35+z.dirX*z.detourSide;
    }
    const moving=x*x+zz*zz>.01;
    if(moving){
      // évitement doux des voisins
      for(let i=0;i<zombieAiList.length;i++){
        const other=zombieAiList[i];
        if(other===z||other.dead||Math.abs(other.pos.y-z.pos.y)>1)continue;
        const ox=z.pos.x-other.pos.x;
        const oz=z.pos.z-other.pos.z;
        const gap=Math.hypot(ox,oz);
        const near=stats.space+zombieAiStats[other.type].space+.25;
        if(gap<near&&gap>.001){
          const weight=(near-gap)/near*.9/gap;
          x+=ox*weight;
          zz+=oz*weight;
        }
      }
      // un autre devant, près du joueur : le contourner au lieu de piétiner derrière
      if(distance<4&&sameFloor){
        for(let i=0;i<zombieAiList.length;i++){
          const other=zombieAiList[i];
          if(other===z||other.dead)continue;
          const ox=other.pos.x-z.pos.x;
          const oz=other.pos.z-z.pos.z;
          const gap=Math.hypot(ox,oz);
          if(gap>1.15||gap<.001||(ox*px+oz*pz)<.6*gap*distance)continue;
          const turnSide=px*oz-pz*ox>0?1:-1;
          x+=pz/distance*turnSide*1.1;
          zz-=px/distance*turnSide*1.1;
          break;
        }
      }
      goalYaw=Math.atan2(-x,-zz);
      speed=z.topSpeed;
    }
    // coincé ?
    z.stuckTimer+=dt;
    if(z.stuckTimer>=2.5){
      z.stuckTimer=0;
      const moved=Math.hypot(z.pos.x-z.stuckX,z.pos.z-z.stuckZ);
      z.stuckX=z.pos.x;
      z.stuckZ=z.pos.z;
      if(nav&&nav.hasField&&(distance>stats.range+.2||!sameFloor)&&moved<Math.min(1.6,z.topSpeed*.55)){
        z.stuckLevel++;
        if(z.stuckLevel<3){
          z.detour=.8;
          z.detourSide=z.stuckLevel===1?(Math.random()<.5?-1:1):-z.detourSide;
          z.navAgent.navFieldVersion=-1;
        }else if(distance>5||!sameFloor)zombieAiRelocate(z);
        else z.stuckLevel=0;
      }else z.stuckLevel=0;
    }
  }
  const error=Math.atan2(Math.sin(goalYaw-z.yaw),Math.cos(goalYaw-z.yaw));
  const turn=stats.turn*dt;
  z.yaw+=clamp(error,-turn,turn);
  if(speed>0){
    // presque à l'arrêt pour les grands écarts : sinon il tourne autour du point visé
    const align=clamp(Math.cos(error)*1.1,0,1);
    speed*=align*align;
    if(z.stagger>0)speed*=.25;
  }
  z.moveSpeed=damp(z.moveSpeed,speed,speed<z.moveSpeed?14:6,dt);
  if(z.state==='attaque')z.moveSpeed=0;
  let carryX=0;
  let carryZ=0;
  const info=z.ramp&&z.ramp.info;
  if(z.onGround&&info&&(info.kind==='up'||info.kind==='down')){
    carryX=info.longDir.x*.5*info.direction*dt;
    carryZ=info.longDir.z*.5*info.direction*dt;
  }
  const beforeX=z.pos.x;
  const beforeZ=z.pos.z;
  // petit écart de cap : on suit le chemin exactement, le corps finit de pivoter ensuite
  const moveYaw=z.yaw+(speed>0?clamp(Math.atan2(Math.sin(goalYaw-z.yaw),Math.cos(goalYaw-z.yaw)),-.45,.45):0);
  const fx=-Math.sin(moveYaw);
  const fz=-Math.cos(moveYaw);
  zombieAiMove(z,fx*z.moveSpeed*dt+carryX,fz*z.moveSpeed*dt+carryZ,dt);
  // vitesse réellement parcourue vers l'avant, hors tapis : c'est elle qui anime les jambes
  const real=dt>0?((z.pos.x-beforeX-carryX)*fx+(z.pos.z-beforeZ-carryZ)*fz)/dt:0;
  z.speed=z.state==='attaque'?0:clamp(real,0,z.topSpeed*1.1);
  // la pente n'existe que sur les rampes (escaliers, escalators)
  const ahead=z.ramp?zombieAiGround(z.pos.x+fx*.3,z.pos.z+fz*.3,z.pos.y):null;
  const behind=z.ramp?zombieAiGround(z.pos.x-fx*.3,z.pos.z-fz*.3,z.pos.y):null;
  const slope=ahead!==null&&behind!==null&&Math.abs(ahead-behind)<.6?(ahead-behind)/.6:0;
  z.slope=damp(z.slope,slope,12,dt);
  if(z.state!=='attaque'){
    const gait=z.speed<(z.state==='attente'?.16:.07)?'attente':z.type==='rapide'&&z.speed>1.8?'course':'marche';
    z.setState(gait);
  }
  zombieAiOpenGate(z);
}

function zombieAiSeparate(dt){
  const push=Math.min(1,dt*9);
  for(let i=0;i<zombieAiList.length;i++){
    const a=zombieAiList[i];
    if(a.dead)continue;
    const space=zombieAiStats[a.type].space;
    for(let j=i+1;j<zombieAiList.length;j++){
      const b=zombieAiList[j];
      if(b.dead||Math.abs(a.pos.y-b.pos.y)>1)continue;
      let x=a.pos.x-b.pos.x;
      let zz=a.pos.z-b.pos.z;
      let gap=Math.hypot(x,zz);
      const minimum=space+zombieAiStats[b.type].space;
      if(gap>=minimum)continue;
      if(gap<.001){x=Math.cos(i*2.4);zz=Math.sin(i*2.4);gap=1;}
      const amount=(minimum-gap)*.5*push/gap;
      zombieAiMove(a,x*amount,zz*amount,0);
      zombieAiMove(b,-x*amount,-zz*amount,0);
    }
    const x=a.pos.x-player.pos.x;
    const zz=a.pos.z-player.pos.z;
    const gap=Math.hypot(x,zz);
    const minimum=space+player.radius;
    if(gap<minimum&&gap>.001&&Math.abs(a.pos.y-player.pos.y)<1){
      const amount=(minimum-gap)*push/gap;
      zombieAiMove(a,x*amount,zz*amount,0);
    }
  }
}

function zombieAiUpdateCorpse(z,dt){
  z.deadTime+=dt;
  const k=smoothstep(0,.9,z.deadTime);
  z.tiltX=z.tiltGoalX*k;
  z.tiltZ=z.tiltGoalZ*k;
  if(z.fallShift>0&&z.deadTime<.8){
    const amount=z.fallShift*dt/.8;
    moveBody(z,-z.fallDirX*amount,0,-z.fallDirZ*amount);
  }
  const info=z.ramp&&z.ramp.info;
  if(info&&(info.kind==='up'||info.kind==='down')){
    const x=z.pos.x+info.longDir.x*.5*info.direction*dt;
    const zz=z.pos.z+info.longDir.z*.5*info.direction*dt;
    const height=z.ramp.heightAt(x,zz);
    if(height!==null){
      z.pos.set(x,height,zz);
      zombieAiLieOnSlope(z);
    }
  }
  if(z.settled){
    z.settleTime+=dt;
    if(z.settleTime>=zombieAiCorpseTime)z.sinking=true;
  }
  if(z.sinking&&z.settled)z.sinkDepth=(z.sinkDepth||0)+zombieAiSinkDepth*dt/zombieAiSinkTime;
  z.sink=(z.sinkDepth||0)-z.liftGoal*k;
  if((z.sinkDepth||0)>=zombieAiSinkDepth){
    z.sinkDepth=0;
    zombieAiRemove(z);
    return true;
  }
  return false;
}

function zombieAiUpdate(dt){
  if(Game.mode!=='combat'){
    if(zombieAiWasCombat){zombieAiClear();zombieAiWasCombat=false;}
    return;
  }
  zombieAiWasCombat=true;
  if(!(dt>0))return;
  for(let i=zombieAiCorpses.length-1;i>=0;i--)zombieAiUpdateCorpse(zombieAiCorpses[i],dt);
  for(let i=zombieAiList.length-1;i>=0;i--){
    const z=zombieAiList[i];
    if(z.dead){
      // le corps quitte la liste dès qu'il a fini de tomber
      if(z.settled)zombieAiList.splice(i,1);
      continue;
    }
    zombieAiSteer(z,zombieAiStats[z.type],dt);
    if(z.pos.y<-24||!Number.isFinite(z.pos.x+z.pos.y+z.pos.z))zombieAiRelocate(z);
  }
  zombieAiSeparate(dt);
}

// Rayon contre capsule (sphère si les deux bouts sont confondus). Renvoie la distance ou Infinity.
function zombieAiRayCapsule(o,d,a,b,r){
  const bax=b.x-a.x,bay=b.y-a.y,baz=b.z-a.z;
  const oax=o.x-a.x,oay=o.y-a.y,oaz=o.z-a.z;
  const baba=bax*bax+bay*bay+baz*baz;
  const bard=bax*d.x+bay*d.y+baz*d.z;
  const baoa=bax*oax+bay*oay+baz*oaz;
  const rdoa=d.x*oax+d.y*oay+d.z*oaz;
  const oaoa=oax*oax+oay*oay+oaz*oaz;
  const qa=baba-bard*bard;
  let y=baoa;
  if(qa>1e-9){
    const qb=baba*rdoa-baoa*bard;
    const qc=baba*oaoa-baoa*baoa-r*r*baba;
    const h=qb*qb-qa*qc;
    if(h<0)return Infinity;
    const t=(-qb-Math.sqrt(h))/qa;
    y=baoa+t*bard;
    if(y>0&&y<baba)return t>=0?t:Infinity;
  }else y=bard>0?0:baba;
  const end=y<=0?a:b;
  const ox=o.x-end.x,oy=o.y-end.y,oz=o.z-end.z;
  const half=d.x*ox+d.y*oy+d.z*oz;
  const h=half*half-(ox*ox+oy*oy+oz*oz-r*r);
  if(h<0)return Infinity;
  const t=-half-Math.sqrt(h);
  return t>=0?t:Infinity;
}

let zombieAiRayOrigin=null;
let zombieAiRayDir=null;
let zombieAiRayHead=Infinity;
let zombieAiRayBody=Infinity;
let zombieAiRayZone='torse';
const zombieAiHeadPoint=new THREE.Vector3();
const zombieAiHeadAxis=new THREE.Vector3();
const zombieAiBodyPoint=new THREE.Vector3();
const zombieAiBodyAxis=new THREE.Vector3();

function zombieAiVolume(matrix,ax,ay,az,bx,by,bz,r,zone){
  zombieAiSegA.set(ax,ay,az).applyMatrix4(matrix);
  zombieAiSegB.set(bx,by,bz).applyMatrix4(matrix);
  const t=zombieAiRayCapsule(zombieAiRayOrigin,zombieAiRayDir,zombieAiSegA,zombieAiSegB,r);
  const head=zone==='tete';
  if(t>=(head?zombieAiRayHead:zombieAiRayBody))return;
  // point de l'axe le plus proche de l'impact, pour la normale
  const point=zombieAiEye.copy(zombieAiRayDir).multiplyScalar(t).add(zombieAiRayOrigin);
  zombieAiSegB.sub(zombieAiSegA);
  const length=zombieAiSegB.lengthSq();
  const u=length>1e-9?clamp(zombieAiAim.copy(point).sub(zombieAiSegA).dot(zombieAiSegB)/length,0,1):0;
  zombieAiSegA.addScaledVector(zombieAiSegB,u);
  if(head){
    zombieAiRayHead=t;
    zombieAiHeadPoint.copy(point);
    zombieAiHeadAxis.copy(zombieAiSegA);
  }else{
    zombieAiRayBody=t;
    zombieAiRayZone=zone;
    zombieAiBodyPoint.copy(point);
    zombieAiBodyAxis.copy(zombieAiSegA);
  }
}

function zombieAiRayZombie(z){
  const spec=zombieTypes[z.type];
  const world=zombieComputeWorld(z,false);
  const limb=spec.limbWidth;
  const head=spec.headScale;
  const headY=spec.headYScale??spec.headScale;
  const sy=spec.torsoL/.48;
  const wide=spec.torsoWidth*(1+(spec.belly-1)*.7);
  zombieAiRayHead=Infinity;
  zombieAiRayBody=Infinity;
  // la capuche du rapide élargit la tête visible vers l'arrière
  const skull=z.type==='rapide'?.088:.086*head+.004;
  const back=z.type==='rapide'?.008:0;
  zombieAiVolume(world[2],0,.04*headY+skull,-.012*head+back*.5,0,(z.type==='massif'?.278:.261)*headY-skull,.008*head+back,skull,'tete');
  zombieAiVolume(world[1],-.062*wide,.03,0,-.062*wide,.29*sy,.02,.135*wide,'torse');
  zombieAiVolume(world[1],.062*wide,.03,0,.062*wide,.29*sy,.02,.135*wide,'torse');
  zombieAiVolume(world[1],-.13*spec.torsoWidth,.37*sy,.03,.13*spec.torsoWidth,.37*sy,.03,.085*wide,'torse');
  zombieAiVolume(world[0],-.05*spec.width,0,0,.05*spec.width,0,0,.11*spec.width,'torse');
  for(let side=0;side<2;side++){
    zombieAiVolume(world[3+side],0,0,0,0,-spec.upperL,0,.057*limb,'membre');
    zombieAiVolume(world[5+side],0,0,0,0,-spec.foreL-.08*limb,0,.044*limb,'membre');
    zombieAiVolume(world[7+side],0,0,0,0,-spec.thighL,0,.078*limb,'membre');
    zombieAiVolume(world[9+side],0,0,0,0,-spec.calfL,0,.056*limb,'membre');
    zombieAiVolume(world[11+side],0,-.05,.01,0,-.05,-.15,.062*spec.width,'membre');
  }
}

function zombieAiRaycast(origin,dir,maxDist){
  let best=maxDist===undefined?200:maxDist;
  let found=false;
  zombieAiRayOrigin=origin;
  zombieAiRayDir=dir;
  for(let i=0;i<zombieAiList.length;i++){
    const z=zombieAiList[i];
    if(z.dead||!z.active)continue;
    const cx=z.pos.x-origin.x;
    const cy=z.pos.y+1-origin.y;
    const cz=z.pos.z-origin.z;
    const along=cx*dir.x+cy*dir.y+cz*dir.z;
    if(along<-1.8||along>best+1.8||cx*cx+cy*cy+cz*cz-along*along>2.9)continue;
    zombieAiRayZombie(z);
    // la tête l'emporte sur l'épaule ou le cou qui la frôlent
    const isHead=zombieAiRayHead<zombieAiRayBody+.07;
    const t=isHead?zombieAiRayHead:zombieAiRayBody;
    if(!(t<best))continue;
    best=t;
    found=true;
    zombieAiHit.z=z;
    zombieAiHit.zone=isHead?'tete':zombieAiRayZone;
    zombieAiHit.distance=t;
    zombieAiHit.point.copy(isHead?zombieAiHeadPoint:zombieAiBodyPoint);
    zombieAiHit.normal.copy(zombieAiHit.point).sub(isHead?zombieAiHeadAxis:zombieAiBodyAxis).normalize();
  }
  return found?zombieAiHit:null;
}

window.STATION.zombies={
  types:zombieTypeNames,
  list:zombieAiList,
  corpses:zombieAiCorpses,
  get aliveCount(){return zombieAiAlive;},
  spawn:zombieAiSpawn,
  clear:zombieAiClear,
  raycast:zombieAiRaycast,
  damage:zombieAiDamage,
  onDeath:zombieAiSubscribe(zombieAiDeathCallbacks),
  onAttack:zombieAiSubscribe(zombieAiAttackCallbacks),
  onVoice:zombieAiSubscribe(zombieAiVoiceCallbacks)
};

// Géométries et poses couchées préparées au chargement : pas d'à-coup à la première mort.
let zombieAiWarm=false;
onUpdate(()=>{
  if(zombieAiWarm||!Game.scene)return;
  zombieAiWarm=true;
  zombieModelsInit();
  for(let i=0;i<zombieTypeNames.length;i++)if(!zombieFallData[zombieTypeNames[i]])zombieFallBuild(zombieTypeNames[i]);
});
