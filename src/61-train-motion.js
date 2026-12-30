let trainsBuilt=false;
let trainsRunning=true;
const trainMotionRecords={};
const trainMotionSpecs=[
  {id:'A1',line:'A',phase:0,position:[0,-14,10.8],rotation:0,direction:[1,0,0],platformSide:-1,destination:'Les Hauts-Vergers',level:2},
  {id:'A2',line:'A',phase:37,position:[0,-14,-10.8],rotation:Math.PI,direction:[-1,0,0],platformSide:-1,destination:'Port-Céleste',level:2},
  {id:'B1',line:'B',phase:18,position:[10.8,-22,0],rotation:-Math.PI/2,direction:[0,0,1],platformSide:1,destination:'Quai des Brumes',level:3},
  {id:'B2',line:'B',phase:56,position:[-10.8,-22,0],rotation:Math.PI/2,direction:[0,0,-1],platformSide:1,destination:'Observatoire',level:3}
];

function trainMotionPhase(t){
  const value=Number(t);
  const time=Number.isFinite(value)?value:0;
  return ((time%75)+75)%75;
}

function trainMotionEase(u){
  return u*u*(3-2*u);
}

function trainState(t){
  const phase=trainMotionPhase(t);
  if(phase<10)return {state:'approche',s:-200+16*phase,k:0,velocity:16,visible:true,phase};
  if(phase<15){
    const u=(phase-10)/5;
    return {state:'freinage',s:-40+80*(u-u*u*u+.5*u*u*u*u),k:0,velocity:16*(1-trainMotionEase(u)),visible:true,phase};
  }
  if(phase<15.9){
    const u=(phase-15)/.9;
    return {state:'ouverture',s:0,k:trainMotionEase(u),velocity:0,visible:true,phase};
  }
  if(phase<29.9)return {state:'arret',s:0,k:1,velocity:0,visible:true,phase};
  if(phase<31.1){
    const u=(phase-29.9)/1.2;
    return {state:'fermeture',s:0,k:1-trainMotionEase(u),velocity:0,visible:true,phase};
  }
  if(phase<46.1){
    const u=(phase-31.1)/15;
    return {state:'depart',s:200*trainMotionEase(u),k:0,velocity:200/15*6*u*(1-u),visible:true,phase};
  }
  const u=(phase-46.1)/(75-46.1);
  return {state:'absent',s:200-400*u,k:0,velocity:-400/(75-46.1),visible:false,phase};
}

function trainMotionArrivalSeconds(record,time){
  const phase=trainMotionPhase(time+record.phase+(record.motionPhaseOffset||0));
  if(phase<15){
    const first=15-phase;
    return [first,first+75];
  }
  if(phase<31.1)return [0,75+15-phase];
  const first=75+15-phase;
  return [first,first+75];
}

function trainMotionStats(group){
  let triangles=0;
  group.traverse((object)=>{
    if(!object.isMesh)return;
    const geometry=object.geometry;
    const count=geometry.index?geometry.index.count:geometry.attributes.position.count;
    triangles+=count/3*(object.isInstancedMesh?object.count:1);
  });
  group.userData.trainStats={calls:group.children.length,triangles};
}

let trainMotionHaloTexture=null;
let trainMotionHaloMaterial=null;
let trainMotionConeMaterial=null;

function trainMotionHeadlightMaterials(){
  if(!trainMotionHaloMaterial){
    trainMotionHaloTexture=makeCanvasTexture(128,128,(ctx,w,h)=>{
      ctx.clearRect(0,0,w,h);
      const gradient=ctx.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      gradient.addColorStop(0,'rgba(255,244,210,1)');
      gradient.addColorStop(.18,'rgba(255,230,170,.65)');
      gradient.addColorStop(.55,'rgba(255,210,140,.18)');
      gradient.addColorStop(1,'rgba(255,210,140,0)');
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,w,h);
    },{repeat:1});
    trainMotionHaloTexture.wrapS=trainMotionHaloTexture.wrapT=THREE.ClampToEdgeWrapping;
    trainMotionHaloMaterial=new THREE.SpriteMaterial({map:trainMotionHaloTexture,color:0xfff2d0,transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false,fog:false});
    trainMotionHaloMaterial.userData.noReflect=true;
    trainMotionHaloMaterial.userData.receiveShadow=false;
  }
  if(!trainMotionConeMaterial){
    trainMotionConeMaterial=new THREE.ShaderMaterial({
      uniforms:{uColor:{value:new THREE.Color(0xfff2d0)},uOpacity:{value:.025}},
      vertexShader:`
        varying vec3 vWorldPosition;
        varying vec3 vAxis;
        void main(){
          vec4 p=vec4(position,1.0);
          vec3 axis=vec3(0.0,1.0,0.0);
          #ifdef USE_INSTANCING
            p=instanceMatrix*p;
            axis=mat3(instanceMatrix)*axis;
          #endif
          vec4 world=modelMatrix*p;
          vWorldPosition=world.xyz;
          vAxis=normalize(mat3(modelMatrix)*axis);
          gl_Position=projectionMatrix*viewMatrix*world;
        }
      `,
      fragmentShader:`
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vWorldPosition;
        varying vec3 vAxis;
        void main(){
          vec3 viewDirection=normalize(cameraPosition-vWorldPosition);
          float facing=abs(dot(normalize(vAxis),viewDirection));
          float fade=1.0-smoothstep(.78,.98,facing);
          gl_FragColor=vec4(uColor,uOpacity*fade);
        }
      `,
      transparent:true,
      blending:THREE.AdditiveBlending,
      depthWrite:false,
      side:THREE.DoubleSide
    });
    trainMotionConeMaterial.userData.noReflect=true;
    trainMotionConeMaterial.userData.receiveShadow=false;
  }
  return {halo:trainMotionHaloMaterial,cone:trainMotionConeMaterial};
}

function trainMotionAddCones(model){
  const materials=trainMotionHeadlightMaterials();
  const halos=[];
  for(const z of [-.65,.65]){
    const sprite=new THREE.Sprite(materials.halo);
    sprite.position.set(27.18,.75,z);
    sprite.scale.set(2.4,2.4,1);
    sprite.name='Phare-halo';
    sprite.userData.noReflect=true;
    model.group.add(sprite);
    halos.push(sprite);
  }
  const mesh=new THREE.InstancedMesh(new THREE.ConeGeometry(.75,18,16,1,true),materials.cone,2);
  for(let i=0;i<2;i++){
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(36.2,.75,i===0?-.65:.65),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,Math.PI/2)),new THREE.Vector3(1,1,1));
    mesh.setMatrixAt(i,matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;
  mesh.castShadow=false;
  mesh.receiveShadow=false;
  mesh.userData.noReflect=true;
  mesh.name='Phares-cônes-fondu';
  model.group.add(mesh);
  model.headlights.cones=mesh;
  model.headlights.halos=halos;
  trainMotionStats(model.group);
}

function trainMotionUpdate(){
  if(!trainsBuilt||!trainsRunning)return;
  const time=Number(Game.time)||0;
  for(const record of Object.values(trainMotionRecords)){
    const state=trainState(time+record.phase+(record.motionPhaseOffset||0));
    record.state=state.state;
    record.s=state.s;
    record.k=state.k;
    record.velocity=state.velocity;
    record.group.visible=state.visible;
    record.group.position.set(record.base.x+record.direction.x*state.s,record.base.y,record.base.z+record.direction.z*state.s);
    if(record.lastState!==state.state){
      record.lastState=state.state;
      window.dispatchEvent(new CustomEvent('station:train',{detail:{id:record.id,state:state.state}}));
    }
    const api=platformDoors[record.id];
    const current=api&&api.doors.length?api.doors[0].open:0;
    if(record.lastK!==state.k||(api&&Math.abs(current-state.k)>1e-6)){
      record.model.setDoors(state.k,record.platformSide);
      if(api)api.setOpen(state.k);
      record.lastK=state.k;
    }
  }
}

function setTrainsRunning(value){
  const next=!!value;
  if(next===trainsRunning)return trainsRunning;
  trainsRunning=next;
  if(!trainsRunning){
    for(const record of Object.values(trainMotionRecords)){
      record.group.visible=false;
      record.k=0;
      record.lastK=0;
      record.model.setDoors(0,record.platformSide);
      const api=platformDoors[record.id];
      if(api)api.setOpen(0);
    }
  }else trainMotionUpdate();
  return trainsRunning;
}

function buildTrains(){
  if(trainsBuilt)return trainMotionRecords;
  trainsBuilt=true;
  for(const spec of trainMotionSpecs){
    const model=createTrain(spec.line);
    model.group.position.set(...spec.position);
    model.group.rotation.y=spec.rotation;
    Game.levels[spec.level].add(model.group);
    trainMotionAddCones(model);
    trainMotionRecords[spec.id]={
      id:spec.id,
      group:model.group,
      model,
      line:spec.line,
      phase:spec.phase,
      base:new THREE.Vector3(...spec.position),
      direction:new THREE.Vector3(...spec.direction),
      platformSide:spec.platformSide,
      destination:spec.destination,
      state:'absent',
      s:0,
      k:0,
      velocity:0,
      lastState:null,
      lastK:null
    };
  }
  trainSchedule.provider=(line,dir)=>{
    const direction=infoDirection(dir);
    const id=line==='A'?(direction>0?'A1':'A2'):(direction>0?'B1':'B2');
    const record=trainMotionRecords[id];
    if(!record)return null;
    const [first,second]=trainMotionArrivalSeconds(record,Game.time);
    return [{dest:record.destination,seconds:first},{dest:record.destination,seconds:second}];
  };
  window.STATION.trains=trainMotionRecords;
  window.STATION.train=trainMotionRecords.A1;
  window.STATION.trainState=trainState;
  window.STATION.buildTrains=buildTrains;
  window.STATION.trainSchedule=trainSchedule;
  for(const record of Object.values(infoScreenTextures))infoScreenRefresh(record);
  trainMotionUpdate();
  return trainMotionRecords;
}

window.STATION.buildTrains=buildTrains;
window.STATION.trainState=trainState;
window.STATION.setTrainsRunning=setTrainsRunning;
onUpdate(trainMotionUpdate);
