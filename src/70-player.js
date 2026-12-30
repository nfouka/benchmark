const playerParams=new URLSearchParams(window.location.search);
const playerCanvas=document.getElementById('scene');
const playerUI=document.getElementById('ui');
const playerFreeView=playerParams.has('view');
const playerAutoStart=playerParams.get('autostart')==='1';
const player={
  pos:new THREE.Vector3(36,0,24),
  vel:new THREE.Vector3(),
  yaw:0,
  pitch:0,
  radius:.32,
  height:1.75,
  eye:1.62,
  onGround:true,
  ramp:null,
  carry:new THREE.Vector3(),
  enabled:!playerFreeView,
  level:0,
  stepUp:.38,
  eyeY:1.62,
  eyeHeight:1.62,
  bobEnabled:playerParams.get('bob')!=='0',
  bobPhase:0,
  bob:0,
  tilt:0,
  lastYaw:0,
  jumpBuffer:0,
  coyote:0,
  spaceHeld:false,
  safePos:new THREE.Vector3(36,0,24),
  safeTimer:0,
  stuckTimer:0,
  trackTimer:0,
  footDistance:0,
  fade:0,
  freeView:playerFreeView,
  train:null
};
const input={down:new Set(),fire:false,aim:false};
const playerFootstepCallbacks=new Set();

const playerMenu=document.createElement('div');
playerMenu.textContent='Station en pause — cliquez sur la scène pour reprendre';
Object.assign(playerMenu.style,{
  position:'fixed',left:'50%',top:'50%',transform:'translate(-50%,-50%)',
  color:'#e8edf2',font:'14px "Segoe UI", Arial, sans-serif',padding:'12px 18px',
  background:'rgba(5,7,10,.72)',border:'1px solid #34404a',borderRadius:'4px',display:'none'
});
playerUI.appendChild(playerMenu);
const playerFade=document.createElement('div');
Object.assign(playerFade.style,{position:'fixed',inset:'0',background:'#000',opacity:'0',pointerEvents:'none'});
playerUI.appendChild(playerFade);

function playerSetPaused(value){
  const next=!!value;
  if(Game.paused!==next){
    Game.paused=next;
    window.dispatchEvent(new CustomEvent(next?'station:pause':'station:resume'));
  }
  playerMenu.style.display=next&&!player.freeView?'block':'none';
}

function playerClearInput(){
  input.down.clear();
  input.fire=false;
  input.aim=false;
}

function playerRequestLock(){
  if(player.freeView||!player.enabled)return;
  try{
    const request=playerCanvas.requestPointerLock();
    if(request&&typeof request.catch==='function')request.catch(()=>{});
  }catch{}
  playerSetPaused(false);
}

playerCanvas.addEventListener('click',playerRequestLock);
playerCanvas.addEventListener('mousedown',(event)=>{
  if(event.button===0)input.fire=true;
  if(event.button===2)input.aim=true;
});
playerCanvas.addEventListener('contextmenu',(event)=>event.preventDefault());
window.addEventListener('mouseup',(event)=>{
  if(event.button===0)input.fire=false;
  if(event.button===2)input.aim=false;
});
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===playerCanvas){
    playerSetPaused(false);
  }else{
    playerClearInput();
    playerSetPaused(true);
  }
});
document.addEventListener('mousemove',(event)=>{
  if(document.pointerLockElement!==playerCanvas||player.freeView)return;
  if(Math.abs(event.movementX)>250||Math.abs(event.movementY)>250)return;
  player.yaw+=event.movementX*.002;
  player.yaw=Math.atan2(Math.sin(player.yaw),Math.cos(player.yaw));
  player.pitch=clamp(player.pitch-event.movementY*.002,-1.45,1.45);
});

const playerControlCodes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space']);
window.addEventListener('keydown',(event)=>{
  if(event.code==='Escape'){
    try{
      if(document.pointerLockElement)document.exitPointerLock();
    }catch{}
    playerSetPaused(true);
    return;
  }
  if(playerControlCodes.has(event.code))event.preventDefault();
  input.down.add(event.code);
  if(event.code==='Space'&&!event.repeat)player.jumpBuffer=.12;
});
window.addEventListener('keyup',(event)=>{
  if(playerControlCodes.has(event.code))event.preventDefault();
  input.down.delete(event.code);
});
window.addEventListener('blur',playerClearInput);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)playerClearInput();
});

function playerOverlapAt(position){
  return overlapsSolid(
    position.x-player.radius,position.y,position.z-player.radius,
    position.x+player.radius,position.y+player.height,position.z+player.radius
  );
}

function playerOnTrack(){
  if(player.ramp&&player.ramp.info&&player.ramp.info.group)return false;
  if(player.level!==2&&player.level!==3)return false;
  return player.pos.y<LEVEL_Y[player.level]-.8;
}

function playerOutside(){
  return !Number.isFinite(player.pos.x)||!Number.isFinite(player.pos.y)||!Number.isFinite(player.pos.z)||
    Math.abs(player.pos.x)>240||Math.abs(player.pos.z)>240;
}

function playerSurfaceType(){
  if(player.ramp)return 'rampe';
  if(player.level===0)return player.pos.z>=20&&player.pos.z<=30?'asphalt':'sidewalk';
  if(player.level===1){
    const band=(player.pos.x>=1&&player.pos.x<=4)||(player.pos.x>=20&&player.pos.x<=24);
    return band?'stoneDark':'terrazzo';
  }
  if(player.level===2&&Math.abs(Math.abs(player.pos.z)-10.8)<1.7)return 'ballast';
  if(player.level===3&&Math.abs(Math.abs(player.pos.x)-10.8)<1.7)return 'ballast';
  return 'stone';
}

function emitFootsteps(distance){
  if(!player.onGround||distance<=0)return;
  player.footDistance+=distance;
  while(player.footDistance>=.75){
    player.footDistance-=.75;
    const type=playerSurfaceType();
    player.lastFootstep={type,position:player.pos.clone()};
    for(const callback of playerFootstepCallbacks)callback(type,player.pos.clone());
  }
}

function onFootstep(callbacks){
  const list=Array.isArray(callbacks)?callbacks:[callbacks];
  const added=[];
  for(const callback of list){
    if(typeof callback==='function'){
      playerFootstepCallbacks.add(callback);
      added.push(callback);
    }
  }
  return ()=>{
    for(const callback of added)playerFootstepCallbacks.delete(callback);
  };
}

function syncPlayerCamera(dt,snap=false){
  if(player.freeView||!Game.camera)return;
  const camera=Game.camera;
  const running=input.down.has('ShiftLeft')||input.down.has('ShiftRight');
  const speed=Math.hypot(player.vel.x,player.vel.z);
  const targetFov=72+(running&&speed>.2?4:0);
  if(snap){
    player.eyeY=player.pos.y+player.eye;
    camera.fov=targetFov;
  }else{
    player.eyeY=damp(player.eyeY,player.pos.y+player.eye,12,dt);
    camera.fov=damp(camera.fov,targetFov,8,dt);
  }
  player.eyeHeight=player.eyeY-player.pos.y;
  camera.position.set(player.pos.x,player.eyeY+player.bob,player.pos.z);
  const cosPitch=Math.cos(player.pitch);
  const direction=new THREE.Vector3(Math.sin(player.yaw)*cosPitch,Math.sin(player.pitch),-Math.cos(player.yaw)*cosPitch);
  camera.lookAt(camera.position.clone().add(direction));
  if(Math.abs(player.tilt)>.0001)camera.rotateZ(player.tilt);
  camera.updateProjectionMatrix();
}

function teleportTo(level=0){
  const index=clamp(Math.round(level),0,3);
  const spawns=[
    {x:36,y:0,z:24,yaw:0},
    {x:28,y:-7,z:0,yaw:-Math.PI/2},
    {x:-28,y:-14,z:6,yaw:Math.PI/2},
    {x:5,y:-22,z:26,yaw:0}
  ];
  const spawn=spawns[index];
  player.pos.set(spawn.x,spawn.y,spawn.z);
  player.train=null;
  player.vel.set(0,0,0);
  player.carry.set(0,0,0);
  player.yaw=spawn.yaw;
  player.pitch=0;
  player.lastYaw=player.yaw;
  player.level=index;
  player.onGround=true;
  player.ramp=null;
  player.eyeY=player.pos.y+player.eye;
  player.eyeHeight=player.eye;
  player.safePos.copy(player.pos);
  player.safeTimer=0;
  player.stuckTimer=0;
  player.trackTimer=0;
  player.jumpBuffer=0;
  player.coyote=0;
  player.spaceHeld=input.down.has('Space');
  player.footDistance=0;
  player.bobPhase=0;
  player.bob=0;
  player.tilt=0;
  player.fade=0;
  syncPlayerCamera(0,true);
  if(Game.scene&&Game.camera)streetUpdateAtmosphere(0);
}

player.spawn=function(level=player.level){
  teleportTo(level);
};

function returnToSafe(){
  if(player.train){
    teleportTo(player.level);
    return;
  }
  if(playerOverlapAt(player.safePos)){
    teleportTo(player.level);
    return;
  }
  player.pos.copy(player.safePos);
  player.vel.set(0,0,0);
  player.carry.set(0,0,0);
  player.onGround=true;
  player.ramp=null;
  player.level=levelOf(player.pos.y);
  player.eyeY=player.pos.y+player.eye;
  player.eyeHeight=player.eye;
  player.safeTimer=0;
  player.stuckTimer=0;
  player.trackTimer=0;
  player.jumpBuffer=0;
  player.coyote=0;
  player.fade=.65;
  syncPlayerCamera(0,true);
}

function playerUpdate(dt,force=false){
  dt=clamp(dt,0,.05);
  playerFade.style.opacity=String(player.fade*.65);
  playerMenu.style.display=Game.paused&&!player.freeView?'block':'none';
  if(!player.enabled||player.freeView)return;
  if(Game.paused&&!force)return;

  const forward=(input.down.has('KeyW')||input.down.has('ArrowUp')?1:0)-(input.down.has('KeyS')||input.down.has('ArrowDown')?1:0);
  const strafe=(input.down.has('KeyD')||input.down.has('ArrowRight')?1:0)-(input.down.has('KeyA')||input.down.has('ArrowLeft')?1:0);
  let wishX=forward*Math.sin(player.yaw)+strafe*Math.cos(player.yaw);
  let wishZ=-forward*Math.cos(player.yaw)+strafe*Math.sin(player.yaw);
  const wishLength=Math.hypot(wishX,wishZ);
  if(wishLength>1){
    wishX/=wishLength;
    wishZ/=wishLength;
  }
  const running=input.down.has('ShiftLeft')||input.down.has('ShiftRight');
  const speed=running?6:3.2;
  const lambda=player.onGround?12:2.5;
  if(wishLength>0||player.onGround){
    player.vel.x=damp(player.vel.x,wishX*speed,lambda,dt);
    player.vel.z=damp(player.vel.z,wishZ*speed,lambda,dt);
  }

  const spaceHeld=input.down.has('Space');
  if(spaceHeld&&!player.spaceHeld)player.jumpBuffer=.12;
  player.spaceHeld=spaceHeld;
  player.jumpBuffer=Math.max(0,player.jumpBuffer-dt);
  player.coyote=Math.max(0,player.coyote-dt);
  let jumped=false;
  if(player.jumpBuffer>0&&(player.onGround||player.coyote>0)){
    player.vel.y=4.6;
    player.onGround=false;
    player.jumpBuffer=0;
    player.coyote=0;
    jumped=true;
  }
  if(!player.onGround&&!jumped)player.vel.y-=14*dt;
  else if(player.onGround&&!jumped)player.vel.y=0;

  const wasOnGround=player.onGround;
  const moveBefore=player.pos.clone();
  const hit=moveBody(
    player,
    (player.vel.x+player.carry.x)*dt,
    (player.vel.y+player.carry.y)*dt,
    (player.vel.z+player.carry.z)*dt
  );
  if(wasOnGround&&!player.onGround&&!jumped)player.coyote=.1;
  else if(player.onGround)player.coyote=0;
  if(hit.hitCeil&&player.vel.y>0)player.vel.y=0;
  if(!player.train)player.level=levelOf(player.pos.y);
  emitFootsteps(Math.hypot(player.vel.x,player.vel.z)*dt);

  const yawDelta=Math.atan2(Math.sin(player.yaw-player.lastYaw),Math.cos(player.yaw-player.lastYaw));
  player.lastYaw=player.yaw;
  player.tilt=damp(player.tilt,clamp(-yawDelta*3,-.035,.035),8,dt);
  const horizontalSpeed=Math.hypot(player.vel.x,player.vel.z);
  const actualHorizontal=Math.hypot(player.pos.x-moveBefore.x,player.pos.z-moveBefore.z);
  const rideRecord=player.train?trainMotionRecords[player.train]:null;
  const rideStuck=!!rideRecord&&player.pos.distanceTo(rideRecord.base)>35&&wishLength>0&&actualHorizontal<.02;
  if(player.onGround&&horizontalSpeed>.1&&player.bobEnabled){
    player.bobPhase+=horizontalSpeed*dt*8;
    player.bob=damp(player.bob,Math.sin(player.bobPhase)*.018*Math.min(horizontalSpeed/3.2,1),12,dt);
  }else player.bob=damp(player.bob,0,12,dt);

  const overlap=playerOverlapAt(player.pos);
  const track=playerOnTrack();
  if(overlap||rideStuck)player.stuckTimer+=dt;
  else player.stuckTimer=0;
  if(track&&player.onGround)player.trackTimer+=dt;
  else player.trackTimer=0;
  if(player.onGround&&!overlap&&!track&&!player.train){
    player.safeTimer+=dt;
    if(player.safeTimer>=.5){
      player.safePos.copy(player.pos);
      player.safeTimer=0;
    }
  }else player.safeTimer=0;

  if(player.pos.y<-30||player.stuckTimer>1||playerOutside())returnToSafe();
  else if(player.trackTimer>=1.5){
    teleportTo(player.level);
    player.fade=.8;
  }
  player.fade=Math.max(0,player.fade-dt*3);
  syncPlayerCamera(dt);
}

function step(dt,n=1,force=false){
  dt=clamp(dt,0,.05);
  const count=Math.max(0,Math.floor(n));
  for(let i=0;i<count;i++){
    Game.time+=dt;
    for(const update of Game.updaters)update(dt,Game.time,force);
  }
  return player.pos.clone();
}

if(playerAutoStart&&!playerFreeView)playerSetPaused(false);
else playerSetPaused(true);
onUpdate((dt,t,force)=>playerUpdate(dt,force));

window.STATION.player=player;
window.STATION.teleportTo=teleportTo;
window.STATION.input=input;
window.STATION.step=step;
window.STATION.onFootstep=onFootstep;
