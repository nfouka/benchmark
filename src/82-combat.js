// Mode combat : règles, vagues, santé, score et objets à ramasser.
const COMBAT_MAX_ALIVE=24;
const COMBAT_MIN_SPAWN=12;
const COMBAT_BEST_KEY='verrière.combat.record';
const COMBAT_POINTS={marcheur:100,rapide:150,massif:350};
const COMBAT_COUNTDOWN=3;
const COMBAT_BREAK=8;
const COMBAT_DEATH_TIME=1.3;
const combatListeners=new Set();
const combatEye=new THREE.Vector3();
const combatRay=new THREE.Vector3();
const combatForward=new THREE.Vector3();
const combatSpawnOptions={speedMul:1,healthMul:1};
const combatPool=[];
const combatPickups=[];
let combatGroup=null;
let combatBoundZombies=null;
let combatBoundWeapons=null;
let combatVisit=null;
let combatState='arret';
let combatQueue=[];
let combatSpawnWait=0;
let combatTimer=0;
let combatLastHurt=-100;
let combatStreakUntil=0;
let combatShotHitTime=-1;
let combatAmmoWait=0;
let combatStuckWait=0;
let combatDeathTime=0;
let combatDeathY=0;
let combatAboard=false;
let combatCount=0;

const combat={
  wave:0,score:0,kills:0,headshots:0,time:0,health:100,best:0,
  streak:0,shots:0,shotsHit:0,countdown:0,newBest:false,deathDone:false,
  pickups:combatPickups,
  get state(){return combatState;},
  get remaining(){return combatState==='vague'?combatQueue.length+combatAlive():0;},
  get accuracy(){return this.shots?Math.min(1,this.shotsHit/this.shots):0;},
  get waitingNav(){return combatState==='preparation'&&!combatNavReady();},
  get aboard(){return combatAboard;},
  start(){combatStart();},
  stop(){combatStop();},
  restart(){combatRestart();},
  damagePlayer(amount,source){combatDamage(amount,source);},
  heal(amount){return combatHeal(amount);},
  onEvent(callback){combatListeners.add(callback);return ()=>combatListeners.delete(callback);}
};

try{combat.best=Math.max(0,Math.floor(Number(localStorage.getItem(COMBAT_BEST_KEY))||0));}catch{}

function combatEmit(name,data){
  if(window.STATION.combatAudio)window.STATION.combatAudio.event(name,data);
  for(const callback of combatListeners)callback(name,data);
}

function combatAnnounce(title,sub,duration=2.6){
  combatEmit('annonce',{titre:title,sous:sub||'',duree:duration});
}

function combatAlive(){
  const api=window.STATION.zombies;
  return api?api.aliveCount:0;
}

function combatNavReady(){
  const api=window.STATION.nav;
  return !api||(api.ready&&api.hasField&&api.targetReady);
}

// Pendant la préparation, rien ne bouge encore : on construit la navigation plus vite.
function combatPushNav(){
  if(combatState==='preparation'&&navBuildStarted&&!navBuildDone)navAdvanceBuild(17);
}

/* ---------- liaison avec les autres parties ---------- */

function combatBind(){
  const zombies=window.STATION.zombies;
  if(zombies&&zombies!==combatBoundZombies){
    combatBoundZombies=zombies;
    zombies.onDeath(combatZombieDeath);
    zombies.onAttack((z,damage)=>combatDamage(damage,z.pos));
    zombies.onVoice((z,name)=>{
      if(combatState!=='arret'&&window.STATION.combatAudio)window.STATION.combatAudio.voice(z,name);
    });
  }
  const weapons=window.STATION.weapons;
  if(weapons&&weapons!==combatBoundWeapons){
    combatBoundWeapons=weapons;
    weapons.onEvent(combatWeaponEvent);
  }
}

function combatWeaponEvent(name,data){
  if(combatState==='arret'||combatState==='mort')return;
  if(name==='tir')combat.shots++;
  else if(name==='touche'&&combatShotHitTime!==Game.time){
    // plusieurs plombs d'un même tir ne comptent qu'une fois dans la précision
    combatShotHitTime=Game.time;
    combat.shotsHit++;
  }
  combatEmit('arme',{nom:name,donnees:data});
}

function combatZombieDeath(z,info){
  if(combatState!=='vague'&&combatState!=='pause-vague')return;
  if(z.combatCounted)return;
  z.combatCounted=true;
  const head=!!info&&info.zone==='tete';
  combat.streak=combat.time<=combatStreakUntil?combat.streak+1:1;
  combatStreakUntil=combat.time+4;
  combat.kills++;
  if(head)combat.headshots++;
  const base=COMBAT_POINTS[z.type]||100;
  const multiplier=1+Math.min(10,combat.streak-1)*.1;
  const points=Math.round((base+(head?base*.5:0))*multiplier/5)*5;
  combat.score+=points;
  combatEmit('abattu',{points,head,type:z.type});
  const roll=Math.random();
  if(z.type==='massif')combatPlacePickup(roll<.5?'soins':'munitions',z.pos,30);
  else if(roll<.05)combatPlacePickup('soins',z.pos,30);
  else if(roll<.19)combatPlacePickup('munitions',z.pos,30);
}

/* ---------- santé ---------- */

function combatDamage(amount,source){
  if(combatState!=='vague'&&combatState!=='pause-vague')return;
  const value=Math.max(0,Number(amount)||0);
  if(!value)return;
  combat.health=Math.max(0,combat.health-value);
  combatLastHurt=combat.time;
  combatEmit('coup',{degats:value,source:source||null});
  if(combat.health<=0)combatDie();
}

function combatHeal(amount){
  if(combatState==='arret'||combatState==='mort')return 0;
  const before=combat.health;
  combat.health=clamp(before+Math.max(0,Number(amount)||0),0,100);
  return combat.health-before;
}

function combatSaveBest(){
  combat.newBest=combat.score>combat.best;
  if(!combat.newBest)return;
  combat.best=combat.score;
  try{localStorage.setItem(COMBAT_BEST_KEY,String(combat.best));}catch{}
}

function combatDie(){
  combatState='mort';
  combatDeathTime=0;
  combat.deathDone=false;
  combatSaveBest();
  if(window.STATION.weapons)window.STATION.weapons.setEnabled(false);
  player.enabled=false;
  player.vel.set(0,0,0);
  playerClearInput();
  combatDeathY=Game.camera?Game.camera.position.y:player.eyeY;
  combatEmit('mort');
}

function combatDeathUpdate(dt){
  if(combat.deathDone)return;
  combatDeathTime+=dt;
  const t=Math.min(1,combatDeathTime/COMBAT_DEATH_TIME);
  const fall=1-(1-t)*(1-t);
  if(Game.camera){
    Game.camera.position.y=combatDeathY-1.15*fall;
    Game.camera.rotateZ(dt/COMBAT_DEATH_TIME*(1-t)*.9);
  }
  if(t<1)return;
  combat.deathDone=true;
  try{if(document.pointerLockElement)document.exitPointerLock();}catch{}
  playerSetPaused(true);
  window.dispatchEvent(new CustomEvent('station:combat-fin'));
}

/* ---------- objets à ramasser ---------- */

function combatMaterial(color,emissive,intensity,extra){
  const material=new THREE.MeshStandardMaterial(Object.assign({color,emissive,emissiveIntensity:intensity,roughness:.45,metalness:.35},extra));
  material.userData.noReflect=true;
  return material;
}

function combatBuildPickups(){
  if(combatGroup||!Game.scene)return;
  combatGroup=new THREE.Group();
  combatGroup.name='combat-objets';
  Game.scene.add(combatGroup);
  const box=new THREE.BoxGeometry(1,1,1);
  const round=new THREE.CylinderGeometry(.5,.5,1,12);
  const tip=new THREE.ConeGeometry(.5,1,12);
  const ring=new THREE.RingGeometry(.34,.46,40);
  ring.rotateX(-Math.PI/2);
  const glow=(color,opacity)=>{
    const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
    material.userData.noReflect=true;
    return material;
  };
  const materials={
    olive:combatMaterial(0x37443a,0x151d16,.8),
    dark:combatMaterial(0x161c20,0x070a0c,.6),
    amber:combatMaterial(0xf2c14e,0xf2a52e,1.5),
    brass:combatMaterial(0xc99a45,0x8a5a14,.9,{metalness:.7}),
    white:combatMaterial(0xdfe8ea,0x55666a,.7),
    green:combatMaterial(0x5dffa0,0x2ee87f,1.6),
    ringAmmo:glow(0xf2c14e,.45),
    ringCare:glow(0x5dffa0,.45)
  };
  const part=(parent,geometry,material,x,y,z,sx,sy,sz)=>{
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.scale.set(sx,sy,sz);
    mesh.userData.noReflect=true;
    parent.add(mesh);
    return mesh;
  };
  const make=(kind)=>{
    const root=new THREE.Group();
    const body=new THREE.Group();
    body.scale.setScalar(1.15);
    root.add(body);
    if(kind==='munitions'){
      part(body,box,materials.olive,0,0,0,.46,.22,.28);
      part(body,box,materials.dark,0,.125,0,.48,.04,.30);
      part(body,box,materials.amber,0,.02,0,.47,.045,.29);
      for(const x of [-.13,0,.13]){
        part(body,round,materials.brass,x,.21,0,.07,.13,.07);
        part(body,tip,materials.amber,x,.31,0,.07,.07,.07);
      }
    }else{
      part(body,box,materials.white,0,0,0,.44,.3,.2);
      part(body,box,materials.dark,0,.175,0,.18,.05,.06);
      for(const side of [-1,1]){
        part(body,box,materials.green,0,0,side*.105,.2,.07,.012);
        part(body,box,materials.green,0,0,side*.106,.07,.2,.012);
      }
    }
    const halo=part(root,ring,kind==='munitions'?materials.ringAmmo:materials.ringCare,0,-.4,0,1,1,1);
    root.visible=false;
    combatGroup.add(root);
    combatPool.push({kind,root,body,halo,pos:new THREE.Vector3(),age:0,life:0,active:false});
  };
  for(let i=0;i<8;i++)make('munitions');
  for(let i=0;i<5;i++)make('soins');
}

function combatPlacePickup(kind,pos,life){
  combatBuildPickups();
  let item=null;
  let oldest=null;
  for(const candidate of combatPool){
    if(candidate.kind!==kind)continue;
    if(!candidate.active){item=candidate;break;}
    if(!oldest||candidate.age/candidate.life>oldest.age/oldest.life)oldest=candidate;
  }
  if(!item){item=oldest;if(item)combatRemovePickup(item);}
  if(!item)return null;
  item.pos.set(pos.x,pos.y,pos.z);
  item.age=0;
  item.life=life;
  item.active=true;
  item.root.position.set(pos.x,pos.y+.45,pos.z);
  item.root.visible=true;
  combatPickups.push(item);
  return item;
}

function combatRemovePickup(item){
  item.active=false;
  item.root.visible=false;
  const index=combatPickups.indexOf(item);
  if(index>=0)combatPickups.splice(index,1);
}

function combatClearPickups(){
  for(const item of combatPool){item.active=false;item.root.visible=false;}
  combatPickups.length=0;
}

function combatGiveAmmo(){
  const weapons=window.STATION.weapons;
  if(!weapons)return 0;
  let total=0;
  for(const weapon of weapons.list){
    if(!weapon.unlocked)continue;
    total+=weapons.addAmmo(weapon.id,weapon.id==='pistolet'?weapon.magSize*2:weapon.magSize)||0;
  }
  return total;
}

function combatPickupUpdate(dt){
  for(let i=combatPickups.length-1;i>=0;i--){
    const item=combatPickups[i];
    item.age+=dt;
    const left=item.life-item.age;
    if(left<=0){combatRemovePickup(item);continue;}
    item.body.rotation.y+=dt*1.5;
    item.body.position.y=Math.sin(item.age*2.4)*.05;
    item.halo.rotation.y+=dt*.4;
    item.root.visible=left>6||Math.floor(left*(left>2.5?4:9))%2===0;
    const dx=player.pos.x-item.pos.x;
    const dz=player.pos.z-item.pos.z;
    if(dx*dx+dz*dz>.81||Math.abs(player.pos.y-item.pos.y)>1.1)continue;
    let amount=0;
    if(item.kind==='soins'){if(combat.health<100)amount=combatHeal(35);}
    else amount=combatGiveAmmo();
    if(amount<=0)continue;
    combatRemovePickup(item);
    combatEmit('ramassage',{type:item.kind,quantite:Math.round(amount)});
  }
}

function combatRandomNear(minimum,maximum){
  const nav=window.STATION.nav;
  if(!nav||!nav.hasField)return null;
  for(let i=0;i<16;i++){
    const level=i<12?player.level:clamp(player.level+(i%2?1:-1),0,3);
    const point=nav.randomPoint(level,minimum);
    if(!point)continue;
    const distance=Math.hypot(point.x-player.pos.x,point.y-player.pos.y,point.z-player.pos.z);
    if(distance>=minimum&&distance<=maximum)return point;
  }
  return null;
}

function combatScatterPickups(){
  const care=combat.health<55?2:1;
  for(let i=0;i<2+care;i++){
    const point=combatRandomNear(6,30);
    if(point)combatPlacePickup(i<2?'munitions':'soins',point,60);
  }
}

function combatOutOfAmmo(){
  const weapons=window.STATION.weapons;
  if(!weapons)return false;
  for(const weapon of weapons.list)if(weapon.unlocked&&(weapon.mag>0||weapon.reserve>0))return false;
  return true;
}

/* ---------- vagues et apparitions ---------- */

function combatWaveSpec(wave){
  const count=Math.min(90,Math.round(5+wave*3+wave*wave*.3));
  return {
    count,
    rapid:wave<2?0:Math.max(2,Math.round(count*Math.min(.42,.16+.05*(wave-2)))),
    heavy:wave<3?0:Math.max(1,Math.round(count*Math.min(.22,.07+.025*(wave-3)))),
    speedMul:Math.min(1.6,1+(wave-1)*.05),
    healthMul:1+(wave-1)*.12,
    alive:Math.min(COMBAT_MAX_ALIVE,6+wave*3),
    interval:Math.max(.3,1.5-wave*.13)
  };
}

function combatBuildQueue(spec){
  const queue=[];
  for(let i=0;i<spec.count;i++)queue.push(i<spec.heavy?'massif':i<spec.heavy+spec.rapid?'rapide':'marcheur');
  for(let i=queue.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    const value=queue[i];queue[i]=queue[j];queue[j]=value;
  }
  // la file est consommée par la fin : les massifs n'ouvrent jamais la vague
  const tail=Math.min(3,queue.length-spec.heavy);
  for(let i=0;i<tail;i++){
    const at=queue.length-1-i;
    if(queue[at]!=='massif')continue;
    for(let j=0;j<queue.length-tail;j++)if(queue[j]!=='massif'){queue[at]=queue[j];queue[j]='massif';break;}
  }
  return queue;
}

function combatBlocked(point,height){
  const api=window.STATION.collision;
  if(!api||!api.raycastWorld)return false;
  combatRay.set(point.x-combatEye.x,point.y+height-combatEye.y,point.z-combatEye.z);
  const distance=combatRay.length();
  const hit=api.raycastWorld(combatEye,combatRay,distance-.2);
  if(!hit)return false;
  const tag=hit.solid&&hit.solid.tag;
  return !(tag&&/verre|vitre|glass|rail|porte|door|gate/i.test(tag));
}

function combatHidden(point){
  if(Game.camera)combatEye.copy(Game.camera.position);
  else combatEye.set(player.pos.x,player.eyeY,player.pos.z);
  combatForward.set(Math.sin(player.yaw),0,-Math.cos(player.yaw));
  const dx=point.x-combatEye.x;
  const dz=point.z-combatEye.z;
  const length=Math.hypot(dx,dz)||1;
  if((dx*combatForward.x+dz*combatForward.z)/length<.3)return true;
  return combatBlocked(point,1.6)&&combatBlocked(point,.9);
}

function combatSpawnLevel(){
  const own=player.level;
  const roll=Math.random();
  if(roll<.56)return own;
  if(roll<.94){
    if(own===0)return 1;
    if(own===3)return 2;
    return roll<.75?own-1:own+1;
  }
  return Math.floor(Math.random()*4);
}

function combatSpawnPoint(){
  const nav=window.STATION.nav;
  if(!nav||!nav.hasField)return null;
  for(let attempt=0;attempt<10;attempt++){
    const level=attempt<6?combatSpawnLevel():Math.floor(Math.random()*4);
    const point=nav.randomPoint(level,COMBAT_MIN_SPAWN);
    if(!point)continue;
    if(Math.hypot(point.x-player.pos.x,point.y-player.pos.y,point.z-player.pos.z)<COMBAT_MIN_SPAWN)continue;
    if(nav.distance(point)>(attempt<7?65:110))continue;
    if(!combatHidden(point))continue;
    return point;
  }
  return null;
}

function combatSpawnUpdate(dt){
  const zombies=window.STATION.zombies;
  if(!zombies||!combatQueue.length)return;
  combatSpawnWait-=dt;
  if(combatSpawnWait>0)return;
  const spec=combatWaveSpec(combat.wave);
  if(combatAlive()>=spec.alive){combatSpawnWait=.25;return;}
  const point=combatSpawnPoint();
  if(!point){combatSpawnWait=.2;return;}
  combatSpawnOptions.speedMul=spec.speedMul;
  combatSpawnOptions.healthMul=spec.healthMul;
  const z=zombies.spawn(combatQueue[combatQueue.length-1],point,combatSpawnOptions);
  if(!z){combatSpawnWait=.5;return;}
  z.combatCounted=false;
  z.combatX=point.x;z.combatY=point.y;z.combatZ=point.z;z.combatStill=0;
  combatQueue.pop();
  combatSpawnWait=spec.interval*(.7+Math.random()*.6);
}

// Un ennemi immobile loin du joueur bloquerait la vague : on le replace.
function combatUnstick(dt){
  combatStuckWait+=dt;
  if(combatStuckWait<2)return;
  const step=combatStuckWait;
  combatStuckWait=0;
  const zombies=window.STATION.zombies;
  if(!zombies)return;
  for(const z of zombies.list){
    if(z.dead||z.combatX===undefined)continue;
    const moved=Math.hypot(z.pos.x-z.combatX,z.pos.y-z.combatY,z.pos.z-z.combatZ);
    const far=Math.hypot(z.pos.x-player.pos.x,z.pos.y-player.pos.y,z.pos.z-player.pos.z);
    if(moved>1||far<6){
      z.combatX=z.pos.x;z.combatY=z.pos.y;z.combatZ=z.pos.z;z.combatStill=0;
    }else z.combatStill+=step;
    if((z.combatStill>=16||z.pos.y<-30)&&combatHidden(z.pos)){
      const point=combatSpawnPoint();
      if(!point)continue;
      z.pos.copy(point);
      z.combatX=point.x;z.combatY=point.y;z.combatZ=point.z;z.combatStill=0;
    }
  }
}

function combatUnlock(wave){
  const weapons=window.STATION.weapons;
  if(!weapons)return;
  const index=wave===2?1:wave===3?2:-1;
  const weapon=index>0?weapons.list[index]:null;
  if(!weapon||weapon.unlocked)return;
  weapon.unlocked=true;
  combatEmit('deblocage',{index,nom:weapon.nom});
}

function combatBeginWave(){
  combat.wave++;
  combatState='vague';
  const spec=combatWaveSpec(combat.wave);
  combatQueue=combatBuildQueue(spec);
  combatSpawnWait=.6;
  combatUnlock(combat.wave);
  let sub=`${spec.count} ennemis`;
  const weapons=window.STATION.weapons;
  if(combat.wave===2)sub+=' · les rapides arrivent';
  if(combat.wave===3)sub+=' · les massifs arrivent';
  if(weapons&&(combat.wave===2||combat.wave===3)){
    const weapon=weapons.list[combat.wave-1];
    if(weapon)sub+=` — ${weapon.nom} débloqué, touche ${combat.wave}`;
  }
  combatAnnounce(`Vague ${combat.wave}`,sub,3.2);
  combatScatterPickups();
  combatEmit('vague',{vague:combat.wave});
}

function combatEndWave(){
  const bonus=250*combat.wave;
  combat.score+=bonus;
  combatState='pause-vague';
  combatTimer=COMBAT_BREAK;
  combat.countdown=COMBAT_BREAK;
  combatAnnounce('Vague repoussée',`Bonus +${bonus} points`,2.6);
  combatEmit('fin-vague',{vague:combat.wave,bonus});
}

/* ---------- cycle de vie ---------- */

function combatReset(){
  const station=window.STATION;
  if(station.zombies)station.zombies.clear();
  if(station.effects)station.effects.clear();
  combatClearPickups();
  combat.wave=0;combat.score=0;combat.kills=0;combat.headshots=0;combat.time=0;
  combat.health=100;combat.streak=0;combat.shots=0;combat.shotsHit=0;
  combat.newBest=false;combat.deathDone=false;combat.countdown=COMBAT_COUNTDOWN;
  combatQueue=[];
  combatLastHurt=-100;
  combatStreakUntil=0;
  combatShotHitTime=-1;
  combatAmmoWait=0;
  combatStuckWait=0;
  combatAboard=false;
  combatCount=0;
}

function combatArm(){
  const weapons=window.STATION.weapons;
  if(!weapons)return;
  weapons.reset();
  weapons.list.forEach((weapon,index)=>{weapon.unlocked=index===0;});
  weapons.select(0);
  weapons.setEnabled(true);
}

function combatEnter(){
  combatBind();
  combatBuildPickups();
  combatReset();
  player.enabled=!player.freeView;
  playerClearInput();
  teleportTo(1);
  combatArm();
  combatState='preparation';
  combatTimer=COMBAT_COUNTDOWN;
  if(window.STATION.combatAudio)window.STATION.combatAudio.begin();
  combatEmit('debut');
}

function combatStart(){
  if(combatState!=='arret'){combatRestart();return;}
  combatVisit={x:player.pos.x,y:player.pos.y,z:player.pos.z,yaw:player.yaw,pitch:player.pitch,level:player.level,train:!!player.train};
  Game.mode='combat';
  window.dispatchEvent(new CustomEvent('station:mode',{detail:{mode:'combat'}}));
  combatEnter();
}

function combatRestart(){
  if(combatState==='arret'){combatStart();return;}
  if(window.STATION.combatAudio)window.STATION.combatAudio.stop();
  combatEnter();
}

function combatStop(){
  if(combatState==='arret')return;
  combatState='arret';
  combatReset();
  combat.countdown=0;
  const weapons=window.STATION.weapons;
  if(weapons){weapons.setEnabled(false);weapons.reset();}
  if(window.STATION.combatAudio)window.STATION.combatAudio.stop();
  Game.mode='visite';
  player.enabled=!player.freeView;
  playerClearInput();
  const visit=combatVisit;
  teleportTo(visit?visit.level:0);
  if(visit&&!visit.train){
    player.pos.set(visit.x,visit.y,visit.z);
    player.safePos.copy(player.pos);
    player.yaw=player.lastYaw=visit.yaw;
    player.pitch=visit.pitch;
    syncPlayerCamera(0,true);
  }
  combatVisit=null;
  window.dispatchEvent(new CustomEvent('station:mode',{detail:{mode:'visite'}}));
  combatEmit('stop');
}

function combatUpdate(dt,force){
  if(combatState==='arret'||(Game.paused&&!force))return;
  dt=clamp(dt||0,0,.05);
  if(combatState==='mort'){combatDeathUpdate(dt);return;}
  combat.time+=dt;
  combatPushNav();

  const aboard=!!player.train;
  if(aboard&&!combatAboard&&combatState!=='preparation')combatAnnounce('À bord','Le combat attend votre retour sur le quai',3);
  combatAboard=aboard;

  if(combatState==='preparation'){
    if(!combatNavReady()&&combatCount===0)return;
    const n=Math.ceil(combatTimer);
    if(n!==combatCount&&n>0){combatCount=n;combatEmit('compte',{n});}
    combatTimer-=dt;
    combat.countdown=Math.max(0,combatTimer);
    if(combatTimer<=0)combatBeginWave();
    return;
  }

  if(combat.time-combatLastHurt>=6&&combat.health<40)combat.health=Math.min(40,combat.health+5*dt);
  if(combat.streak&&combat.time>combatStreakUntil)combat.streak=0;
  combatPickupUpdate(dt);
  if(combatState==='mort'||aboard)return;

  if(combatState==='vague'){
    combatSpawnUpdate(dt);
    combatUnstick(dt);
    if(!combatQueue.length&&combatAlive()===0&&window.STATION.zombies)combatEndWave();
  }else{
    combatTimer-=dt;
    combat.countdown=Math.max(0,combatTimer);
    if(combatTimer<=0)combatBeginWave();
  }

  // plus aucune cartouche : une caisse finit toujours par arriver
  if(combatOutOfAmmo()){
    combatAmmoWait-=dt;
    if(combatAmmoWait<=0){
      const point=combatRandomNear(4,18);
      if(point){
        combatPlacePickup('munitions',point,45);
        combatAnnounce('Munitions épuisées','Une caisse est posée près de vous',2.4);
        combatAmmoWait=14;
      }else combatAmmoWait=.3;
    }
  }else combatAmmoWait=0;
}

onUpdate((dt,t,force)=>combatUpdate(dt,force));
window.STATION.combat=combat;
