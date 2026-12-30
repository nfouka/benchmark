const trainSchedule={provider:null};
let infoScreensBuilt=false;
let infoScreenAccumulator=0;
let infoScreenBoxMaterial=null;
let infoScreenCableMaterial=null;
const infoScreenTextures={};
const infoScreenRecords=[];
const infoScreenBoxMatrices={1:[],2:[],3:[]};
const infoScreenCableMatrices={1:[],2:[],3:[]};
const infoScreenFaceMatrices={1:{},2:{},3:{}};
const infoScreenQuays=[
  {id:'A',builder:2,baseY:-14,axis:'x',line:'A',ceilingY:LAYOUT.levels[2].ceilingY},
  {id:'B',builder:3,baseY:-22,axis:'z',line:'B',ceilingY:LAYOUT.levels[3].ceilingY}
];
const infoScreenMezz={id:'M',builder:1,baseY:-7,axis:'x',ceilingY:-1.05};

function infoDirection(dir){
  if(typeof dir==='number')return dir>=0?1:-1;
  const value=String(dir).toLowerCase();
  return ['+','1','up','north','est','positive'].includes(value)?1:-1;
}

function getNextTrains(line,dir){
  if(typeof trainSchedule.provider==='function'){
    const provided=trainSchedule.provider(line,dir);
    if(Array.isArray(provided)&&provided.length>=2)return provided.slice(0,2);
  }
  const badge=LINES[line]||LINES.A;
  const destination=badge.termini[infoDirection(dir)>0?1:0];
  const time=Number(Game.time)||0;
  const phase=((time%75)+75)%75;
  const seconds=75-phase;
  return [{dest:destination,seconds},{dest:destination,seconds:seconds+75}];
}

function infoCountdown(seconds){
  const value=Number(seconds);
  if(!Number.isFinite(value)||value<1)return 'À quai';
  if(value<60)return `${Math.floor(value)} s`;
  return `${Math.ceil(value/60)} min`;
}

function infoScreenContent(line,dir){
  const trains=getNextTrains(line,dir);
  const now=new Date();
  const time=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  const rows=trains.map((train)=>{
    const item=train||{};
    return {dest:String(item.dest??''),label:infoCountdown(item.seconds)};
  });
  return {line,dir,rows,time,signature:JSON.stringify({line,dir,rows,time})};
}

function infoDrawScreen(ctx,w,h,content){
  ctx.save();
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#111820';ctx.fillRect(0,0,w,h);
  ctx.fillStyle=LINES[content.line].css;ctx.fillRect(0,0,12,h);
  drawLineBadge(ctx,64,58,38,content.line);
  ctx.fillStyle='#f5f7f8';
  ctx.font=`700 30px ${FONT_FAMILY}`;
  ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.fillText('PROCHAINS TRAINS',125,48);
  ctx.font=`500 24px ${FONT_FAMILY}`;
  ctx.textAlign='right';
  ctx.fillText(content.time,960,48);
  for(let i=0;i<content.rows.length;i++){
    const row=content.rows[i];
    const y=140+i*88;
    ctx.fillStyle='#f5f7f8';
    ctx.font=`700 38px ${FONT_FAMILY}`;
    ctx.textAlign='left';
    ctx.fillText(row.dest,150,y,650);
    ctx.fillStyle=i===0?'#f2c14e':'#8fc8ff';
    ctx.font=`700 38px ${FONT_FAMILY}`;
    ctx.textAlign='right';
    ctx.fillText(row.label,950,y,220);
  }
  ctx.restore();
}

function infoScreenMaterial(texture){
  const material=new THREE.MeshStandardMaterial({map:texture,color:0x000000,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.9,roughness:.95,metalness:0,envMapIntensity:0});
  material.userData.baseEmissive=0xffffff;
  material.userData.baseEmissiveIntensity=.9;
  material.userData.dimmable=false;
  material.userData.noReflect=true;
  material.userData.receiveShadow=false;
  return material;
}

function infoScreenCreate(line,dir){
  const record={line,dir,texture:null,material:null,signature:null};
  record.texture=makeCanvasTexture(1024,296,(ctx,w,h)=>{
    const content=infoScreenContent(line,dir);
    record.signature=content.signature;
    infoDrawScreen(ctx,w,h,content);
  },{repeat:1});
  record.material=infoScreenMaterial(record.texture);
  return record;
}

function infoScreenRefresh(record){
  const content=infoScreenContent(record.line,record.dir);
  if(content.signature===record.signature)return;
  record.signature=content.signature;
  const canvas=record.texture.image;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.clearRect(0,0,canvas.width,canvas.height);
  infoDrawScreen(ctx,canvas.width,canvas.height,content);
  record.texture.needsUpdate=true;
}

function infoScreenTrackDirection(quay,t,n,line){
  if(line==='A'){
    const z=quay.axis==='x'?n:t;
    return z>=0?1:-1;
  }
  const x=quay.axis==='z'?n:t;
  return x>=0?1:-1;
}

function infoScreenAdd(quay,t,n,line,index){
  const baseY=quay.baseY;
  const centerY=baseY+2.875;
  const top=baseY+3.15;
  const ceiling=quay.ceilingY;
  const tNormal=quay.axis==='x'?new THREE.Vector3(1,0,0):new THREE.Vector3(0,0,1);
  const direction=infoScreenTrackDirection(quay,t,n,line);
  const key=`${line}:${direction}`;
  infoScreenBoxMatrices[quay.builder].push(platformFurnitureBoxMatrix(quay,t,n,centerY,.08,1.9,.55));
  if(!infoScreenFaceMatrices[quay.builder][key])infoScreenFaceMatrices[quay.builder][key]=[];
  for(const side of [1,-1]){
    const normal=tNormal.clone().multiplyScalar(side);
    infoScreenFaceMatrices[quay.builder][key].push(platformFurniturePlaneMatrix(quay,t+side*.05,n,centerY,normal));
  }
  for(const offset of [-.75,.75]){
    const cableY=(top+ceiling)/2;
    const height=ceiling-top;
    const point=platformFurniturePoint(quay,t,n+offset,cableY);
    infoScreenCableMatrices[quay.builder].push(furnitureMatrix(point[0],point[1],point[2],0,0,0,.018,height,.018));
  }
  infoScreenRecords.push({id:`${quay.id}-${index}`,line,position:platformFurniturePoint(quay,t,n,centerY),bottom:baseY+2.6,dimensions:[1.9,.55,.08],ceilingY:ceiling,direction,track:line==='A'?(direction>0?'A1':'A2'):(direction>0?'B1':'B2')});
}

function infoScreenBuildMeshes(){
  for(const builderIndex of [1,2,3]){
    const builder=builders[builderIndex];
    if(infoScreenBoxMatrices[builderIndex].length){
      furnitureInstances(builder,new THREE.BoxGeometry(1,1,1),infoScreenBoxMaterial,infoScreenBoxMatrices[builderIndex],{castShadow:false}).name=`Écrans-${builderIndex}-caissons`;
    }
    if(infoScreenCableMatrices[builderIndex].length){
      furnitureInstances(builder,new THREE.CylinderGeometry(1,1,1,8),infoScreenCableMaterial,infoScreenCableMatrices[builderIndex],{castShadow:false}).name=`Écrans-${builderIndex}-câbles`;
    }
    for(const key of Object.keys(infoScreenTextures)){
      const matrices=infoScreenFaceMatrices[builderIndex][key]||[];
      if(!matrices.length)continue;
      furnitureInstances(builder,new THREE.PlaneGeometry(1.9,.55),infoScreenTextures[key].material,matrices,{castShadow:false}).name=`Écrans-${key}-${builderIndex}`;
    }
  }
}

function buildInfoScreens(){
  if(infoScreensBuilt)return;
  infoScreensBuilt=true;
  for(const line of ['A','B'])for(const dir of [-1,1])infoScreenTextures[`${line}:${dir}`]=infoScreenCreate(line,dir);
  infoScreenBoxMaterial=furnitureMaterial(0x111820,.8,.1);
  infoScreenCableMaterial=furnitureMaterial(0x7f8790,.5,.5);
  for(const quay of infoScreenQuays){
    let index=0;
    for(const t of [-24,22])for(const n of [-5,5])infoScreenAdd(quay,t,n,quay.line,++index);
  }
  infoScreenAdd(infoScreenMezz,17,-3,'A',1);
  infoScreenAdd(infoScreenMezz,17,3,'B',2);
  infoScreenBuildMeshes();
  onUpdate((dt)=>{
    infoScreenAccumulator+=dt;
    if(infoScreenAccumulator<1)return;
    infoScreenAccumulator%=1;
    for(const record of Object.values(infoScreenTextures))infoScreenRefresh(record);
  });
  window.STATION.infoScreens=infoScreenRecords;
  window.STATION.infoScreenTextures=infoScreenTextures;
  window.STATION.infoScreensBuilt=true;
  window.STATION.buildInfoScreens=buildInfoScreens;
  window.STATION.getNextTrains=getNextTrains;
  window.STATION.trainSchedule=trainSchedule;
}
