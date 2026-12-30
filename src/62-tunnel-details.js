let tunnelDetailsBuilt=false;
let tunnelDetailBoxMesh=null;
let tunnelDetailCylinderMesh=null;
let tunnelDetailLedMesh=null;
let tunnelDetailHaloMesh=null;
let tunnelDetailLampMesh=null;
let tunnelDetailPlaqueMesh=null;
let tunnelDetailEmergencyMesh=null;
const tunnelDetailSegments=[
  {axis:'x',lateral:10.8,start:32,end:230,baseY:-15.1},
  {axis:'x',lateral:10.8,start:-230,end:-32,baseY:-15.1},
  {axis:'x',lateral:-10.8,start:32,end:230,baseY:-15.1},
  {axis:'x',lateral:-10.8,start:-230,end:-32,baseY:-15.1},
  {axis:'z',lateral:10.8,start:32,end:230,baseY:-23.1},
  {axis:'z',lateral:10.8,start:-230,end:-32,baseY:-23.1},
  {axis:'z',lateral:-10.8,start:32,end:230,baseY:-23.1},
  {axis:'z',lateral:-10.8,start:-230,end:-32,baseY:-23.1}
];
const tunnelDetailSignals=[];
const tunnelDetailPlaqueLabels=[];
const tunnelDetailBoxMatrices=[];
const tunnelDetailBoxColors=[];
const tunnelDetailCylinderMatrices=[];
const tunnelDetailCylinderColors=[];
const tunnelDetailLedMatrices=[];
const tunnelDetailHaloMatrices=[];
const tunnelDetailLampMatrices=[];
const tunnelDetailLampColors=[];
const tunnelDetailPlaqueMatrices=[];
const tunnelDetailPlaqueOffsets=[];
const tunnelDetailEmergencyMatrices=[];

function tunnelDetailPoint(spec,s,u,y){
  return spec.axis==='x'?[s,y,spec.lateral+u]:[spec.lateral+u,y,s];
}

function tunnelDetailNormal(spec,side){
  return spec.axis==='x'?new THREE.Vector3(0,0,-side):new THREE.Vector3(-side,0,0);
}

function tunnelDetailLongitudinalRotation(spec){
  return spec.axis==='x'?[0,0,-Math.PI/2]:[Math.PI/2,0,0];
}

function tunnelDetailBox(spec,s,u,y,along,vertical,lateral,color){
  const point=tunnelDetailPoint(spec,s,u,y);
  const scale=spec.axis==='x'?[along,vertical,lateral]:[lateral,vertical,along];
  tunnelDetailBoxMatrices.push(furnitureMatrix(point[0],point[1],point[2],0,0,0,scale[0],scale[1],scale[2]));
  tunnelDetailBoxColors.push(new THREE.Color(color));
}

function tunnelDetailCylinder(spec,s,u,y,r,length,color){
  const point=tunnelDetailPoint(spec,s,u,y);
  const rotation=tunnelDetailLongitudinalRotation(spec);
  tunnelDetailCylinderMatrices.push(furnitureMatrix(point[0],point[1],point[2],rotation[0],rotation[1],rotation[2],r,length,r));
  tunnelDetailCylinderColors.push(new THREE.Color(color));
}

function tunnelDetailPlaneMatrix(spec,s,u,y,normal,width,height){
  const up=new THREE.Vector3(0,1,0);
  const right=new THREE.Vector3().crossVectors(up,normal).normalize();
  const point=tunnelDetailPoint(spec,s,u,y);
  return new THREE.Matrix4().makeBasis(right.multiplyScalar(width),up.clone().multiplyScalar(height),normal.clone()).setPosition(point[0],point[1],point[2]);
}

function tunnelDetailAddLed(spec,s,side){
  const rotation=tunnelDetailLongitudinalRotation(spec);
  for(const ds of [-.65,.65]){
    const point=tunnelDetailPoint(spec,s+ds,side*1.52,spec.baseY+2.6);
    tunnelDetailLedMatrices.push(furnitureMatrix(point[0],point[1],point[2],rotation[0],rotation[1],rotation[2],.045,1.2,.045));
  }
  const normal=tunnelDetailNormal(spec,side);
  tunnelDetailHaloMatrices.push(tunnelDetailPlaneMatrix(spec,s,side*1.58,spec.baseY+2.6,normal,4.8,1.4));
}

function tunnelDetailAddNiche(spec,s,side){
  const centerY=spec.baseY+1.75;
  tunnelDetailBox(spec,s,side*1.67,centerY,1.25,1.1,.08,0x20262b);
  for(const dy of [-.58,.58])tunnelDetailBox(spec,s,side*1.58,centerY+dy,1.35,.06,.12,0x7f8790);
  for(const ds of [-.64,.64])tunnelDetailBox(spec,s+ds,side*1.58,centerY,.06,1.1,.12,0x7f8790);
  const normal=tunnelDetailNormal(spec,side);
  tunnelDetailEmergencyMatrices.push(tunnelDetailPlaneMatrix(spec,s,side*1.50,centerY,normal,.72,.42));
}

function tunnelDetailAddSignal(spec,distance,side){
  const s=spec.portal+spec.dir*distance;
  const normal=tunnelDetailNormal(spec,side);
  tunnelDetailBox(spec,s,side*1.58,spec.baseY+1.55,.22,.72,.18,0x20262b);
  for(let lamp=0;lamp<3;lamp++){
    const point=tunnelDetailPoint(spec,s,side*1.42,spec.baseY+1.35+lamp*.2);
    tunnelDetailLampMatrices.push(furnitureMatrix(point[0],point[1],point[2],0,0,0,.09,.09,.09));
    tunnelDetailLampColors.push(new THREE.Color(lamp===0?0x38ff78:0x101418));
  }
  const index=tunnelDetailSignals.length;
  tunnelDetailSignals.push({spec,distance,trainId:spec.trainId,lampStart:index*3,occupied:null});
  const label=`${spec.trainId} · PK ${(distance/1000).toFixed(3).replace('.',',')}`;
  tunnelDetailPlaqueLabels.push(label);
  const col=index%4;
  const row=Math.floor(index/4);
  tunnelDetailPlaqueOffsets.push(new THREE.Vector2(col*.25,(3-row)*.25));
  tunnelDetailPlaqueMatrices.push(tunnelDetailPlaneMatrix(spec,s,side*1.60,spec.baseY+2.15,normal,.95,.38));
  tunnelDetailBox(spec,s,side*1.66,spec.baseY+2.15,1.0,.42,.06,0x111820);
}

function tunnelDetailTrainInside(record){
  const trains=window.STATION.trains||{};
  const train=trains[record.trainId];
  if(!train||!train.group||!train.group.visible)return false;
  const position=train.group.position;
  const spec=record.spec;
  const min=Math.min(spec.start,spec.end);
  const max=Math.max(spec.start,spec.end);
  if(spec.axis==='x')return Math.abs(position.z-spec.lateral)<1.9&&position.x>=min&&position.x<=max;
  return Math.abs(position.x-spec.lateral)<1.9&&position.z>=min&&position.z<=max;
}

function tunnelUpdateSignals(){
  if(!tunnelDetailLampMesh||!tunnelDetailLampMesh.instanceColor)return;
  let changed=false;
  for(const record of tunnelDetailSignals){
    const occupied=tunnelDetailTrainInside(record);
    if(occupied===record.occupied)continue;
    record.occupied=occupied;
    for(let lamp=0;lamp<3;lamp++){
      const color=occupied?(lamp===2?0xff3030:0x101418):(lamp===0?0x38ff78:0x101418);
      tunnelDetailLampMesh.setColorAt(record.lampStart+lamp,new THREE.Color(color));
    }
    changed=true;
  }
  if(changed)tunnelDetailLampMesh.instanceColor.needsUpdate=true;
}

function tunnelDetailInstances(geometry,material,matrices,colors,name){
  if(!matrices.length)return null;
  const mesh=furnitureInstances(worldBuilder,geometry,material,matrices,{colors});
  mesh.name=name;
  return mesh;
}

function tunnelDetailHaloTexture(){
  const texture=makeCanvasTexture(128,64,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    const gradient=ctx.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,Math.min(w,h)*.5);
    gradient.addColorStop(0,'rgba(220,240,255,.95)');
    gradient.addColorStop(.25,'rgba(180,220,255,.5)');
    gradient.addColorStop(1,'rgba(120,180,255,0)');
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,w,h);
  },{repeat:1});
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  return texture;
}

function tunnelDetailEmergencyTexture(){
  const texture=makeCanvasTexture(256,128,(ctx,w,h)=>{
    ctx.fillStyle='#38ff78';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#07150d';
    ctx.strokeStyle='#07150d';
    ctx.lineWidth=10;
    ctx.lineCap='round';
    ctx.beginPath();ctx.arc(62,32,11,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.moveTo(62,48);ctx.lineTo(88,70);ctx.lineTo(118,70);ctx.stroke();
    ctx.beginPath();ctx.moveTo(88,70);ctx.lineTo(68,102);ctx.moveTo(88,70);ctx.lineTo(116,102);ctx.stroke();
    ctx.beginPath();ctx.moveTo(140,64);ctx.lineTo(214,64);ctx.lineTo(214,45);ctx.lineTo(242,64);ctx.lineTo(214,83);ctx.lineTo(214,64);ctx.stroke();
  },{repeat:1});
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  return texture;
}

function tunnelDetailPlaqueTexture(){
  const texture=makeCanvasTexture(1024,512,(ctx,w,h)=>{
    ctx.fillStyle='#111820';
    ctx.fillRect(0,0,w,h);
    const cellW=w/4;
    const cellH=h/4;
    for(let i=0;i<tunnelDetailPlaqueLabels.length;i++){
      const x=(i%4)*cellW;
      const y=Math.floor(i/4)*cellH;
      ctx.fillStyle='#111820';ctx.fillRect(x,y,cellW,cellH);
      ctx.strokeStyle='#7f8790';ctx.lineWidth=4;ctx.strokeRect(x+3,y+3,cellW-6,cellH-6);
      ctx.fillStyle='#f5f7f8';
      ctx.font=`700 25px ${FONT_FAMILY}`;
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(tunnelDetailPlaqueLabels[i],x+cellW*.5,y+cellH*.5,cellW-16);
    }
  },{repeat:1});
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  return texture;
}

function tunnelDetailPlaqueMaterial(texture){
  const material=new THREE.ShaderMaterial({
    uniforms:{uMap:{value:texture}},
    vertexShader:`
      attribute vec2 aUvOffset;
      varying vec2 vUv;
      void main(){
        vUv=uv*vec2(.25,.25)+aUvOffset;
        vec4 p=vec4(position,1.0);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        gl_Position=projectionMatrix*viewMatrix*modelMatrix*p;
      }
    `,
    fragmentShader:`
      uniform sampler2D uMap;
      varying vec2 vUv;
      void main(){gl_FragColor=texture2D(uMap,vUv);}
    `,
    side:THREE.DoubleSide
  });
  material.userData.noReflect=true;
  material.userData.receiveShadow=false;
  return material;
}

function buildTunnelDetails(){
  if(tunnelDetailsBuilt)return Game.world;
  tunnelDetailsBuilt=true;
  initMaterials();
  for(const spec of tunnelDetailSegments){
    spec.portal=Math.abs(spec.start)===32?spec.start:spec.end;
    spec.dir=spec.portal===spec.start?1:-1;
    spec.length=Math.abs(spec.end-spec.start);
    spec.trainId=spec.axis==='x'?(spec.lateral>0?'A1':'A2'):(spec.lateral>0?'B1':'B2');
  }
  const metal=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.68,metalness:.25});
  metal.userData.noReflect=true;
  metal.userData.receiveShadow=false;
  const led=new THREE.MeshStandardMaterial({color:0x000000,emissive:0xddeeff,emissiveIntensity:4.8,roughness:.4,metalness:0});
  led.userData.baseEmissive=0xddeeff;
  led.userData.baseEmissiveIntensity=4.8;
  led.userData.dimmable=false;
  led.userData.noReflect=true;
  led.userData.receiveShadow=false;
  ledMaterials.push(led);
  const halo=new THREE.MeshBasicMaterial({map:tunnelDetailHaloTexture(),transparent:true,opacity:.32,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  halo.userData.noReflect=true;
  halo.userData.receiveShadow=false;
  const lamp=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  lamp.userData.noReflect=true;
  lamp.userData.receiveShadow=false;
  let plaque=null;
  const emergency=new THREE.MeshBasicMaterial({map:tunnelDetailEmergencyTexture(),transparent:true,side:THREE.DoubleSide,toneMapped:false});
  emergency.userData.noReflect=true;
  emergency.userData.receiveShadow=false;
  for(const spec of tunnelDetailSegments){
    const mid=(spec.start+spec.end)*.5;
    const length=spec.length;
    const radii=[.025,.035,.045,.055,.065];
    const colors=[0x20262b,0x7f8790,0x9a6a3f,0x252b30,0x7f8790];
    for(let i=0;i<5;i++)tunnelDetailCylinder(spec,mid,-1.48,spec.baseY+.55+i*.11,radii[i],length,colors[i]);
    tunnelDetailCylinder(spec,mid,1.48,spec.baseY+.45,.09,length,0xc94b42);
    tunnelDetailBox(spec,mid,-1.52,spec.baseY+1.12,length,.08,.38,0x252b30);
    for(let d=3;d<spec.length;d+=3){
      const s=spec.portal+spec.dir*d;
      tunnelDetailBox(spec,s,-1.58,spec.baseY+.75,.12,.65,.18,0x7f8790);
      tunnelDetailBox(spec,s,1.58,spec.baseY+.45,.12,.35,.18,0x7f8790);
    }
    let ledIndex=0;
    for(let d=6;d<=spec.length;d+=12){
      tunnelDetailAddLed(spec,spec.portal+spec.dir*d,ledIndex%2===0?-1:1);
      ledIndex++;
    }
    let nicheIndex=0;
    for(let d=1.5;d<spec.length-1.5;d+=12){
      tunnelDetailAddNiche(spec,spec.portal+spec.dir*d,nicheIndex%2===0?-1:1);
      nicheIndex++;
    }
    tunnelDetailAddSignal(spec,6,1);
    tunnelDetailAddSignal(spec,80,1);
  }
  plaque=tunnelDetailPlaqueMaterial(tunnelDetailPlaqueTexture());
  tunnelDetailBoxMesh=tunnelDetailInstances(new THREE.BoxGeometry(1,1,1),metal,tunnelDetailBoxMatrices,tunnelDetailBoxColors,'Tunnel-details-boîtes');
  tunnelDetailCylinderMesh=tunnelDetailInstances(new THREE.CylinderGeometry(1,1,1,10),metal,tunnelDetailCylinderMatrices,tunnelDetailCylinderColors,'Tunnel-details-câbles');
  tunnelDetailLedMesh=tunnelDetailInstances(new THREE.CylinderGeometry(1,1,1,8),led,tunnelDetailLedMatrices,undefined,'Tunnel-details-LED');
  tunnelDetailHaloMesh=tunnelDetailInstances(new THREE.PlaneGeometry(1,1),halo,tunnelDetailHaloMatrices,undefined,'Tunnel-details-halos');
  tunnelDetailLampMesh=tunnelDetailInstances(new THREE.SphereGeometry(1,8,6),lamp,tunnelDetailLampMatrices,tunnelDetailLampColors,'Tunnel-details-signaux');
  const plaqueGeometry=new THREE.PlaneGeometry(1,1);
  const offsets=new Float32Array(tunnelDetailPlaqueOffsets.length*2);
  for(let i=0;i<tunnelDetailPlaqueOffsets.length;i++){
    offsets[i*2]=tunnelDetailPlaqueOffsets[i].x;
    offsets[i*2+1]=tunnelDetailPlaqueOffsets[i].y;
  }
  plaqueGeometry.setAttribute('aUvOffset',new THREE.InstancedBufferAttribute(offsets,2));
  tunnelDetailPlaqueMesh=tunnelDetailInstances(plaqueGeometry,plaque,tunnelDetailPlaqueMatrices,undefined,'Tunnel-details-plaques');
  tunnelDetailEmergencyMesh=tunnelDetailInstances(new THREE.PlaneGeometry(1,1),emergency,tunnelDetailEmergencyMatrices,undefined,'Tunnel-details-sorties');
  tunnelUpdateSignals();
  onUpdate(tunnelUpdateSignals);
  const meshes=[tunnelDetailBoxMesh,tunnelDetailCylinderMesh,tunnelDetailLedMesh,tunnelDetailHaloMesh,tunnelDetailLampMesh,tunnelDetailPlaqueMesh,tunnelDetailEmergencyMesh];
  window.STATION.tunnelDetails={period:12,segments:tunnelDetailSegments,signals:tunnelDetailSignals,meshes,callCount:meshes.filter(Boolean).length};
  window.STATION.tunnelSignals=tunnelDetailSignals;
  window.STATION.updateTunnelSignals=tunnelUpdateSignals;
  window.STATION.buildTunnelDetails=buildTunnelDetails;
  window.STATION.tunnelDetailsBuilt=true;
  return Game.world;
}

window.STATION.buildTunnelDetails=buildTunnelDetails;
