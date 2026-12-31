const zombieParts=[
  {nom:'bassin',parent:-1,pivot:[0,.90,0]},
  {nom:'torse',parent:0,pivot:[0,.10,0]},
  {nom:'tête',parent:1,pivot:[0,.48,0]},
  {nom:'bras G',parent:1,pivot:[-.22,.40,0]},
  {nom:'bras D',parent:1,pivot:[.22,.40,0]},
  {nom:'avant-bras G',parent:3,pivot:[0,-.28,0]},
  {nom:'avant-bras D',parent:4,pivot:[0,-.28,0]},
  {nom:'cuisses G',parent:0,pivot:[-.10,0,0]},
  {nom:'cuisses D',parent:0,pivot:[.10,0,0]},
  {nom:'mollets G',parent:7,pivot:[0,-.40,0]},
  {nom:'mollets D',parent:8,pivot:[0,-.40,0]},
  {nom:'pieds G',parent:9,pivot:[0,-.40,0]},
  {nom:'pieds D',parent:10,pivot:[0,-.40,0]},
  {nom:'mâchoire',parent:2,pivot:[0,.10,-.08]}
];
const zombiePartCount=14;
const zombieMaxInstances=40;
const zombieTypeNames=['marcheur','rapide','massif'];

function zombieMakePivots(spec){
  const footHeight=.10*(spec.height/1.75);
  const hipHeight=spec.thighL+spec.calfL+footHeight;
  const pelvisOffset=spec.height-hipHeight-spec.headPivotOffset-spec.headTop;
  const shoulderY=spec.shoulderY??spec.torsoL*.83;
  const headYScale=spec.headYScale??spec.headScale;
  return [
    [0,hipHeight,0],
    [0,pelvisOffset,0],
    [0,spec.headPivotOffset,0],
    [-.22*spec.width,shoulderY,0],
    [.22*spec.width,shoulderY,0],
    [0,-spec.upperL,0],
    [0,-spec.upperL,0],
    [-.10*spec.width,0,0],
    [.10*spec.width,0,0],
    [0,-spec.thighL,0],
    [0,-spec.thighL,0],
    [0,-spec.calfL,0],
    [0,-spec.calfL,0],
    [0,.10*headYScale,-.08*spec.headScale]
  ];
}

function zombieMakeRestAngles(type){
  const angles=new Float32Array(zombiePartCount*3);
  const rest=[
    [0,0,0],[-.18,0,0],[-.12,0,0],[.65,0,-.08],[.65,0,.08],[.35,0,0],[.35,0,0],
    [0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[.08,0,0]
  ];
  for(let i=0;i<zombiePartCount;i++){
    angles[i*3]=rest[i][0];
    angles[i*3+1]=rest[i][1];
    angles[i*3+2]=rest[i][2];
  }
  if(type==='rapide'){
    angles[3]=-.436332;
    angles[6]=.12;
    angles[12]=-.55;
    angles[15]=-.55;
    angles[18]=-.25;
    angles[21]=-.25;
  }else if(type==='massif'){
    angles[3]=-.12;
    angles[6]=.18;
    angles[12]=.35;
    angles[15]=.35;
    angles[18]=.25;
    angles[21]=.25;
  }
  return angles;
}

const zombieTypes={
  marcheur:{
    height:1.75,width:1,torsoWidth:1,limbWidth:1,headScale:1,belly:1,
    torsoL:.48,headPivotOffset:.48,headTop:.27,upperL:.28,foreL:.28,thighL:.40,calfL:.40,shoulderY:.40
  },
  rapide:{
    height:1.65,width:.78,torsoWidth:.78,limbWidth:.78,headScale:.9,belly:1,
    torsoL:.38,headPivotOffset:.38,headTop:.23,upperL:.30,foreL:.30,thighL:.44,calfL:.44
  },
  massif:{
    height:2.05,width:1.45,torsoWidth:1.45,limbWidth:1.45,headScale:.75,headYScale:1,belly:1.25,
    torsoL:.63,headPivotOffset:.58,headTop:.30,upperL:.36,foreL:.34,thighL:.46,calfL:.46
  }
};
for(const name of zombieTypeNames){
  const spec=zombieTypes[name];
  spec.pivots=zombieMakePivots(spec);
  spec.rest=zombieMakeRestAngles(name);
}

let zombieInitialized=false;
let zombieMaterial=null;
const zombieMeshes={marcheur:[],rapide:[],massif:[]};
const zombieLooks={};
const zombiePools={marcheur:[],rapide:[],massif:[]};
const zombieActive={marcheur:[],rapide:[],massif:[]};
const zombieFree={marcheur:[],rapide:[],massif:[]};
let zombieScratch=null;
let zombieSpawnSerial=0;

function zombiePartGeometry(nom,type='marcheur'){
  const name=zombieTypes[type]?type:'marcheur';
  const spec=zombieTypes[name];
  const geometry=zombieLookGeometry(nom,name);
  if(nom==='tête'||nom==='tete'||nom==='mâchoire'){
    geometry.scale(spec.headScale,spec.headYScale??spec.headScale,spec.headScale);
    // les normales sont déjà unitaires : scale() les a recalculées
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
  return geometry;
}

// La mâchoire s'ouvre autour d'une charnière située sous l'oreille (l'angle animé reste le même).
function zombieJawMatrix(matrix,z,pivot){
  const spec=zombieTypes[z.type];
  const hy=.012*(spec.headYScale??spec.headScale),hz=.075*spec.headScale;
  const angle=-z.angles[39]*.55;
  matrix.makeRotationX(angle);
  matrix.setPosition(pivot[0],pivot[1]+hy-(hy*Math.cos(angle)-hz*Math.sin(angle)),pivot[2]+hz-(hy*Math.sin(angle)+hz*Math.cos(angle)));
}

function zombieComposeMatrix(matrix,pivot,angles,offset,order){
  zombieScratch.position.set(pivot[0],pivot[1],pivot[2]);
  zombieScratch.euler.set(angles[offset],angles[offset+1],angles[offset+2],order||'XYZ');
  zombieScratch.quaternion.setFromEuler(zombieScratch.euler);
  zombieScratch.scale.set(1,1,1);
  matrix.compose(zombieScratch.position,zombieScratch.quaternion,zombieScratch.scale);
}

function zombieSetState(nom){
  if(nom!=='attente'&&nom!=='marche'&&nom!=='course'&&nom!=='attaque'&&nom!=='mort')return;
  if(this.state===nom&&nom!=='attaque')return;
  this.stateTime=0;
  this.previousState=this.state||'attente';
  this.state=nom;
  this.stateBlend=0;
  if(this.previousAngles&&this.angles)this.previousAngles.set(this.angles);
}

// Remplit zombieScratch.world ; local=true : repère du zombie (origine aux pieds, sans lacet ni pente).
function zombieComputeWorld(z,local){
  const pivots=zombieTypes[z.type].pivots;
  if(local)zombieScratch.root.identity();
  else{
    zombieScratch.position.copy(z.pos);
    zombieScratch.position.y-=z.sink||0;
    zombieScratch.euler.set(z.tiltX||0,z.yaw,z.tiltZ||0,'YXZ');
    zombieScratch.quaternion.setFromEuler(zombieScratch.euler);
    zombieScratch.scale.set(1,1,1);
    zombieScratch.root.compose(zombieScratch.position,zombieScratch.quaternion,zombieScratch.scale);
  }
  for(let i=0;i<zombiePartCount;i++){
    const part=zombieParts[i];
    if(i===0){
      zombieScratch.pivot[0]=Number.isFinite(z.pelvisX)?z.pelvisX:0;
      zombieScratch.pivot[1]=Number.isFinite(z.pelvisY)?z.pelvisY:pivots[0][1];
      zombieScratch.pivot[2]=Number.isFinite(z.pelvisZ)?z.pelvisZ:0;
      zombieComposeMatrix(zombieScratch.local,zombieScratch.pivot,z.angles,i*3,'ZXY');
    }else if(i===13)zombieJawMatrix(zombieScratch.local,z,pivots[i]);
    else zombieComposeMatrix(zombieScratch.local,pivots[i],z.angles,i*3);
    if(part.parent<0)zombieScratch.world[i].multiplyMatrices(zombieScratch.root,zombieScratch.local);
    else zombieScratch.world[i].multiplyMatrices(zombieScratch.world[part.parent],zombieScratch.local);
  }
  return zombieScratch.world;
}

function zombieWritePose(z,index){
  if(!zombieInitialized||index<0||index>=zombieMaxInstances)return;
  zombieComputeWorld(z,false);
  for(let i=0;i<zombiePartCount;i++){
    zombieMeshes[z.type][i].setMatrixAt(index,zombieScratch.world[i]);
    zombieMeshes[z.type][i].instanceMatrix.needsUpdate=true;
  }
}

function zombieModelsInit(){
  if(zombieInitialized)return window.STATION.zombieModels;
  zombieScratch={
    root:new THREE.Matrix4(),local:new THREE.Matrix4(),world:[],position:new THREE.Vector3(),pivot:[0,0,0],
    quaternion:new THREE.Quaternion(),euler:new THREE.Euler(),scale:new THREE.Vector3(1,1,1),
    zero:new THREE.Matrix4().makeScale(0,0,0),color:new THREE.Color(1,1,1)
  };
  for(let i=0;i<zombiePartCount;i++)zombieScratch.world.push(new THREE.Matrix4());
  zombieMaterial=zombieLookMaterial();
  for(const type of zombieTypeNames){
    const spec=zombieTypes[type];
    zombieMeshes[type]=[];
    zombiePools[type]=[];
    zombieActive[type]=[];
    zombieFree[type]=[];
    for(let i=0;i<zombieMaxInstances;i++){
      const z={
        pos:new THREE.Vector3(),yaw:0,angles:new Float32Array(zombiePartCount*3),previousAngles:new Float32Array(zombiePartCount*3),
        active:false,slot:-1,type,look:null,skin:null,state:'attente',previousState:'attente',stateBlend:1,speed:0,
        phase:(i*.61803398875)%1,animTime:i*.37,pelvisY:spec.pivots[0][1],pelvisX:0,pelvisZ:0,zooDirection:1,
        setState:zombieSetState,stateTime:0,sink:0,tiltX:0,tiltZ:0,slope:0,hitTime:9,hitX:0,hitZ:0,hitPower:0
      };
      z.angles.set(spec.rest);
      z.previousAngles.set(spec.rest);
      zombieLookRoll(z,i);
      zombiePools[type].push(z);
      zombieFree[type].push(z);
    }
    const looks=new THREE.InstancedBufferAttribute(new Float32Array(zombieMaxInstances*4).fill(1),4);
    looks.setUsage(THREE.DynamicDrawUsage);
    zombieLooks[type]=looks;
    for(let i=0;i<zombiePartCount;i++){
      const mesh=new THREE.InstancedMesh(zombiePartGeometry(zombieParts[i].nom,type),zombieMaterial,zombieMaxInstances);
      mesh.geometry.setAttribute('iLook',looks);
      mesh.name=`zombie-${type}-${zombieParts[i].nom}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled=false;
      mesh.castShadow=false;
      mesh.receiveShadow=false;
      mesh.visible=false;
      mesh.count=0;
      mesh.userData.noReflect=true;
      mesh.userData.zombiePart=zombieParts[i].nom;
      mesh.userData.zombieType=type;
      for(let j=0;j<zombieMaxInstances;j++){
        mesh.setMatrixAt(j,zombieScratch.zero);
        mesh.setColorAt(j,zombieScratch.color);
      }
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.needsUpdate=true;
      zombieMeshes[type].push(mesh);
      if(Game&&Game.scene)Game.scene.add(mesh);
    }
  }
  zombieInitialized=true;
  return window.STATION.zombieModels;
}

// Teinte de peau, vêtements et visage de l'instance placée à cet emplacement.
function zombieApplyLook(z,slot){
  zombieScratch.color.setRGB(z.skin[0],z.skin[1],z.skin[2]);
  const meshes=zombieMeshes[z.type];
  for(let i=0;i<meshes.length;i++){
    meshes[i].setColorAt(slot,zombieScratch.color);
    meshes[i].instanceColor.needsUpdate=true;
  }
  const looks=zombieLooks[z.type];
  looks.array.set(z.look,slot*4);
  looks.needsUpdate=true;
}

function zombieCompactType(type){
  const active=zombieActive[type];
  let write=0;
  for(let i=0;i<active.length;i++){
    const z=active[i];
    if(!z.active)continue;
    if(write!==i){
      active[write]=z;
      z.slot=write;
      zombieApplyLook(z,write);
      zombieWritePose(z,write);
    }
    write++;
  }
  active.length=write;
  for(const mesh of zombieMeshes[type]){
    mesh.count=write;
    mesh.visible=write>0;
  }
}

function zombieSpawn(type,pos,yaw){
  if(!zombieTypes[type])return null;
  zombieModelsInit();
  zombieCompactType(type);
  const free=zombieFree[type];
  if(!free.length)return null;
  const z=free.pop();
  const slot=zombieActive[type].length;
  const serial=zombieSpawnSerial++;
  z.active=true;
  z.slot=slot;
  z.type=type;
  z.yaw=Number.isFinite(yaw)?yaw:0;
  if(pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.y)&&Number.isFinite(pos.z))z.pos.set(pos.x,pos.y,pos.z);
  else if(pos&&pos.length>=3)z.pos.set(pos[0],pos[1],pos[2]);
  else z.pos.set(0,0,0);
  z.angles.set(zombieTypes[type].rest);
  z.previousAngles.set(z.angles);
  z.state='attente';
  z.previousState='attente';
  z.stateBlend=1;
  z.speed=0;
  z.phase=(serial*.61803398875)%1;
  z.animTime=(serial*.37)%20;
  z.pelvisY=zombieTypes[type].pivots[0][1];
  z.pelvisX=0;
  z.pelvisZ=0;
  z.zooDirection=1;
  z.stateTime=0;
  z.sink=0;
  z.tiltX=0;
  z.tiltZ=0;
  z.slope=0;
  z.hitTime=9;
  zombieLookRoll(z,serial);
  zombieActive[type].push(z);
  zombieApplyLook(z,slot);
  for(const mesh of zombieMeshes[type]){
    mesh.count=zombieActive[type].length;
    mesh.visible=true;
  }
  zombieWritePose(z,slot);
  return z;
}

function zombieRelease(z){
  if(!zombieInitialized||!z||!z.active||!zombieActive[z.type]||zombieActive[z.type][z.slot]!==z)return;
  const type=z.type;
  const active=zombieActive[type];
  const slot=z.slot;
  const lastIndex=active.length-1;
  const last=active[lastIndex];
  if(slot!==lastIndex){
    active[slot]=last;
    last.slot=slot;
    zombieWritePose(last,slot);
    zombieApplyLook(last,slot);
  }
  active.pop();
  z.active=false;
  z.slot=-1;
  zombieFree[type].push(z);
  for(const mesh of zombieMeshes[type]){
    mesh.setMatrixAt(lastIndex,zombieScratch.zero);
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
    mesh.count=active.length;
    mesh.visible=active.length>0;
  }
}

function zombieUpdate(dt){
  if(!zombieInitialized)return;
  for(const type of zombieTypeNames){
    zombieCompactType(type);
    const active=zombieActive[type];
    for(let i=0;i<active.length;i++){
      const z=active[i];
      if(typeof zombieAnimate==='function')zombieAnimate(z,dt);
      zombieWritePose(z,i);
    }
  }
}

window.STATION.zombieModels={init:zombieModelsInit,spawn:zombieSpawn,release:zombieRelease,update:zombieUpdate,meshes:zombieMeshes,active:zombieActive,pools:zombiePools,free:zombieFree};

const zombieZooRequested=new URLSearchParams(window.location.search).get('zoo')==='1';
let zombieZooDone=false;
onUpdate(()=>{
  if(!zombieZooRequested||zombieZooDone||!Game||!Game.scene)return;
  const loading=document.getElementById('loading');
  if(loading&&!loading.classList.contains('is-hidden'))return;
  zombieZooDone=true;
  zombieSpawn('marcheur',new THREE.Vector3(-20,-14,6),-Math.PI/2);
  zombieSpawn('rapide',new THREE.Vector3(-18,-14,6),-Math.PI/2);
  zombieSpawn('massif',new THREE.Vector3(-16,-14,6),-Math.PI/2);
  zombieSpawn('marcheur',new THREE.Vector3(-26,-14,6),0);
  zombieSpawn('rapide',new THREE.Vector3(-24,-14,6),0);
  zombieSpawn('massif',new THREE.Vector3(-22,-14,6),0);
});
onUpdate((dt,t,force)=>{
  if(Game.paused&&!force)return;
  if(typeof zombieZooUpdate==='function')zombieZooUpdate(dt);
  if(typeof zombieAiUpdate==='function')zombieAiUpdate(dt);
  zombieUpdate(dt);
});
