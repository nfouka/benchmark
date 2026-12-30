const platformDoorEdges=[
  {id:'A1',axis:'x',fixed:9.1,side:-1,baseY:-14,builder:2,line:'A'},
  {id:'A2',axis:'x',fixed:-9.1,side:1,baseY:-14,builder:2,line:'A'},
  {id:'B1',axis:'z',fixed:9.1,side:-1,baseY:-22,builder:3,line:'B'},
  {id:'B2',axis:'z',fixed:-9.1,side:1,baseY:-22,builder:3,line:'B'}
];
const platformDoorCenters=[];
for(const center of LAYOUT.train.carCenters){
  for(const offset of LAYOUT.train.doors.offsets)platformDoorCenters.push(center+offset);
}
platformDoorCenters.sort((a,b)=>a-b);
const platformDoors={};
const platformDoorRecords=[];
const platformEdgeRecords=[];
const platformAtlasCells={};
let platformDoorsBuilt=false;
let platformMaterials=null;
let platformAtlasMaterial=null;

for(const edge of platformDoorEdges){
  edge.normal=edge.axis==='x'?new THREE.Vector3(0,0,edge.side):new THREE.Vector3(edge.side,0,0);
  edge.right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),edge.normal);
  edge.direction=edge.axis==='x'?Math.sign(edge.right.x):Math.sign(edge.right.z);
}

function platformEdgePoint(edge,t,y,n=0){
  const lateral=edge.fixed+edge.side*n;
  return edge.axis==='x'?[t,y,lateral]:[lateral,y,t];
}

function platformEdgeBox(edge,t0,t1,y0,y1,n0,n1){
  const a=platformEdgePoint(edge,t0,y0,n0);
  const b=platformEdgePoint(edge,t1,y1,n1);
  return [
    Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.min(a[2],b[2]),
    Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.max(a[2],b[2])
  ];
}

function platformEdgeMatrix(edge,t,y,n,horizontal=false){
  const up=new THREE.Vector3(0,1,0);
  const yAxis=horizontal?edge.normal.clone().negate():up;
  const zAxis=horizontal?up:edge.normal;
  const point=platformEdgePoint(edge,t,y,n);
  return new THREE.Matrix4().makeBasis(edge.right,yAxis,zAxis).setPosition(point[0],point[1],point[2]);
}

function platformAddBox(builder,edge,material,t0,t1,y0,y1,n0,n1,tag){
  return builder.box(material,...platformEdgeBox(edge,t0,t1,y0,y1,n0,n1),{solid:false,tag});
}

function platformAddSolid(edge,t0,t1,y0,y1,n0,n1,tag,dynamic=false){
  const box=platformEdgeBox(edge,t0,t1,y0,y1,n0,n1);
  return dynamic?addDynamicSolid(...box,{tag,enabled:true}):addSolid(...box,{tag});
}

function platformCloneMaterial(base,emissive=false){
  const material=base.clone();
  material.userData.noReflect=true;
  material.userData.receiveShadow=false;
  if(!emissive)material.userData.baseEmissive=0x000000;
  return material;
}

function platformBuildAtlas(){
  const cells=[];
  const addCell=(key,x,y,w,h,draw)=>{
    const cell={key,x,y,w,h,draw};
    cells.push(cell);
    platformAtlasCells[key]=cell;
  };
  let facadeIndex=0;
  for(const edge of platformDoorEdges){
    for(const direction of ['←','→']){
      const x=(facadeIndex%4)*512;
      const y=Math.floor(facadeIndex/4)*96;
      addCell(`${edge.id}-${direction==='←'?'left':'right'}`,x,y,512,96,(ctx,w,h)=>{
        ctx.fillStyle='#10232d';ctx.fillRect(0,0,w,h);
        ctx.strokeStyle=LINES[edge.line].css;ctx.lineWidth=6;ctx.strokeRect(3,3,w-6,h-6);
        ctx.fillStyle='#f4f1e8';ctx.textAlign='left';ctx.textBaseline='middle';
        ctx.font=`700 ${Math.round(h*.42)}px ${FONT_FAMILY}`;
        ctx.fillText('VERRIÈRE',w*.06,h*.5);
        ctx.fillStyle=LINES[edge.line].css;ctx.textAlign='right';
        ctx.font=`700 ${Math.round(h*.36)}px ${FONT_FAMILY}`;
        ctx.fillText(`${edge.line} ${direction}`,w*.94,h*.5);
      });
      facadeIndex++;
    }
  }
  for(let i=0;i<platformDoorCenters.length;i++){
    const number=i+1;
    const x=(i%8)*256;
    const y=192+Math.floor(i/8)*128;
    addCell(`door-${number}`,x,y,256,128,(ctx,w,h)=>{
      ctx.fillStyle='#10232d';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#f2c14e';ctx.lineWidth=5;ctx.strokeRect(4,4,w-8,h-8);
      ctx.fillStyle='#f2c14e';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font=`700 ${Math.round(h*.42)}px ${FONT_FAMILY}`;
      ctx.fillText(`← ${String(number).padStart(2,'0')} →`,w*.5,h*.5);
    });
  }
  const atlasWidth=2048;
  const atlasHeight=512;
  const texture=makeCanvasTexture(atlasWidth,atlasHeight,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    for(const cell of cells){
      ctx.save();ctx.translate(cell.x,cell.y);cell.draw(ctx,cell.w,cell.h);ctx.restore();
    }
  },{repeat:1});
  platformAtlasMaterial=new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide,depthWrite:false});
  platformAtlasMaterial.userData.noReflect=true;
  platformAtlasMaterial.userData.baseEmissive=0x000000;
  platformAtlasMaterial.userData.receiveShadow=false;
}

function platformAddAtlasPlane(builder,edge,key,t,y,n,width,height,horizontal,tag){
  const cell=platformAtlasCells[key];
  if(!cell)throw new Error(`Cellule d’affichage absente : ${key}`);
  const geometry=new THREE.PlaneGeometry(width,height);
  const uv=geometry.attributes.uv;
  const u0=cell.x/2048;
  const u1=(cell.x+cell.w)/2048;
  const v0=1-(cell.y+cell.h)/512;
  const v1=1-cell.y/512;
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i);
    const v=uv.getY(i);
    uv.setXY(i,u0+u*(u1-u0),v0+v*(v1-v0));
  }
  builder.add(platformAtlasMaterial,geometry,platformEdgeMatrix(edge,t,y,n,horizontal),{solid:false,tag});
}

function platformLeafMatrix(edge,door,side,k){
  const t=door.center+side*.4+side*.8*k;
  const point=platformEdgePoint(edge,t,edge.baseY+1.1,0);
  const scale=edge.axis==='x'?new THREE.Vector3(.8,1.9,.04):new THREE.Vector3(.04,1.9,.8);
  return new THREE.Matrix4().compose(new THREE.Vector3(point[0],point[1],point[2]),new THREE.Quaternion(),scale);
}

function platformUpdateEdge(record){
  for(const door of record.doors){
    for(let sideIndex=0;sideIndex<2;sideIndex++){
      const side=sideIndex===0?-1:1;
      record.leafMesh.setMatrixAt(door.index*2+sideIndex,platformLeafMatrix(record.edge,door,side,door.open));
    }
    let color=0xffffff;
    if(door.closing&&door.open>.001&&door.open<.999)color=Math.floor(Game.time*8)%2===0?0xffffff:0x111111;
    else if(door.open>=.999)color=0x38ff78;
    else if(door.open<=.001)color=0xff4f4f;
    record.indicatorMesh.setColorAt(door.index,new THREE.Color(color));
    door.solid.enabled=door.open<.85;
  }
  record.leafMesh.instanceMatrix.needsUpdate=true;
  if(record.indicatorMesh.instanceColor)record.indicatorMesh.instanceColor.needsUpdate=true;
}

function platformBuildEdge(edge){
  const builder=builders[edge.builder];
  const accent=edge.line==='A'?platformMaterials.accentA:platformMaterials.accentB;
  const led=edge.line==='A'?platformMaterials.ledA:platformMaterials.ledB;
  const openings=platformDoorCenters.map((center,index)=>({center,index,a:center-.8,b:center+.8}));
  const fixed=[];
  let cursor=-32;
  for(const opening of openings){
    if(opening.a>cursor)fixed.push([cursor,opening.a]);
    cursor=opening.b;
  }
  if(cursor<32)fixed.push([cursor,32]);
  for(let i=0;i<fixed.length;i++){
    const [a,b]=fixed[i];
    platformAddBox(builder,edge,platformMaterials.glass,a,b,edge.baseY+.15,edge.baseY+2.05,-.06,.06,`platform-${edge.id}-verre-${i}`);
    platformAddBox(builder,edge,platformMaterials.steelDark,a,b,edge.baseY,edge.baseY+.15,-.08,.08,`platform-${edge.id}-sabot-${i}`);
    platformAddSolid(edge,a,b,edge.baseY,edge.baseY+2.4,-.08,.08,`platform-${edge.id}-fixe-${i}`,false);
  }
  platformAddBox(builder,edge,accent,-32,32,edge.baseY+2.05,edge.baseY+2.4,-.08,.08,`platform-${edge.id}-bandeau`);
  platformAddBox(builder,edge,led,-32,32,edge.baseY+2.36,edge.baseY+2.4,-.1,.1,`platform-${edge.id}-led`);
  for(let t=-32;t<=32;t+=2.25){
    if(openings.some((opening)=>t>opening.a-.05&&t<opening.b+.05))continue;
    platformAddBox(builder,edge,platformMaterials.steel,t-.04,t+.04,edge.baseY+.15,edge.baseY+2.4,-.1,.1,`platform-${edge.id}-montant-${t}`);
  }
  const record={edge,doors:[],leafMesh:null,indicatorMesh:null};
  const leafMatrices=[];
  const indicatorMatrices=[];
  for(const opening of openings){
    const center=opening.center;
    const index=opening.index;
    platformAddBox(builder,edge,platformMaterials.steelDark,center-.84,center-.76,edge.baseY+.15,edge.baseY+2.05,-.1,.1,`platform-${edge.id}-porte-${index+1}-montant-gauche`);
    platformAddBox(builder,edge,platformMaterials.steelDark,center+.76,center+.84,edge.baseY+.15,edge.baseY+2.05,-.1,.1,`platform-${edge.id}-porte-${index+1}-montant-droit`);
    const solid=platformAddSolid(edge,opening.a,opening.b,edge.baseY,edge.baseY+2.4,-.08,.08,`platform-${edge.id}-porte-${index+1}`,true);
    const door={index,number:index+1,center,open:0,target:0,closing:false,solid,edge};
    door.setOpen=(value)=>{
      const numeric=Number(value);
      door.open=clamp(Number.isFinite(numeric)?numeric:0,0,1);
      door.target=door.open;
      door.closing=false;
      platformUpdateEdge(record);
    };
    door.close=()=>{door.target=0;door.closing=true;};
    door.openDoor=()=>{door.target=1;door.closing=false;};
    record.doors.push(door);
    platformDoorRecords.push(door);
    for(const side of [-1,1])leafMatrices.push(platformLeafMatrix(edge,door,side,0));
    indicatorMatrices.push(new THREE.Matrix4().makeTranslation(...platformEdgePoint(edge,center,edge.baseY+2.22,.12)));
  }
  record.leafMesh=builder.instances(new THREE.BoxGeometry(1,1,1),platformMaterials.glass,leafMatrices,{castShadow:false});
  record.leafMesh.name=`Portes-palières-${edge.id}-vantaux`;
  record.leafMesh.userData.noReflect=true;
  const indicatorMaterial=new THREE.MeshBasicMaterial({color:0xffffff});
  indicatorMaterial.userData.noReflect=true;
  indicatorMaterial.userData.baseEmissive=0x000000;
  indicatorMaterial.userData.receiveShadow=false;
  record.indicatorMesh=builder.instances(new THREE.SphereGeometry(.09,8,6),indicatorMaterial,indicatorMatrices,{castShadow:false});
  record.indicatorMesh.name=`Portes-palières-${edge.id}-voyants`;
  record.indicatorMesh.userData.noReflect=true;
  for(let i=0;i<record.doors.length;i++)record.indicatorMesh.setColorAt(i,new THREE.Color(0xff4f4f));
  if(record.indicatorMesh.instanceColor)record.indicatorMesh.instanceColor.needsUpdate=true;
  for(let t=-27;t<=27;t+=9){
    const key=`${edge.id}-${t<0?'left':'right'}`;
    platformAddAtlasPlane(builder,edge,key,t,edge.baseY+1.75,.08,2.4,.45,false,`platform-${edge.id}-enseigne-${t}`);
  }
  for(const door of record.doors){
    platformAddAtlasPlane(builder,edge,`door-${door.number}`,door.center,edge.baseY+.006,1.2,1.6,.8,true,`platform-${edge.id}-numero-${door.number}`);
  }
  platformAddBox(builder,edge,platformMaterials.tactile,-32,32,edge.baseY+.006,edge.baseY+.012,.4,.8,`platform-${edge.id}-podotactile`);
  platformAddBox(builder,edge,accent,-32,32,edge.baseY+.008,edge.baseY+.014,.84,.88,`platform-${edge.id}-accent-podotactile`);
  const api=record.doors.slice();
  api.doors=record.doors;
  api.edge=record;
  api.setOpen=(value)=>{
    for(const door of record.doors)door.setOpen(value);
    platformUpdateEdge(record);
    return api;
  };
  api.close=()=>{
    for(const door of record.doors)door.close();
    return api;
  };
  api.openAll=()=>{
    for(const door of record.doors)door.openDoor();
    return api;
  };
  platformDoors[edge.id]=api;
  platformEdgeRecords.push(record);
}

function platformMergeStaticBatches(builder){
  const isPlatform=(geometry)=>/^platform-/.test(geometry.userData.tag||'');
  for(const tileMap of builder.batches.values()){
    const entries=[...tileMap.entries()];
    if(entries.length<2)continue;
    let target=entries[0][0];
    for(const [tile,geometries] of entries)if(geometries.length>tileMap.get(target).length)target=tile;
    const platform=[];
    for(const [tile,geometries] of entries){
      const remaining=[];
      for(const geometry of geometries){
        if(isPlatform(geometry))platform.push(geometry);else remaining.push(geometry);
      }
      if(remaining.length)tileMap.set(tile,remaining);else tileMap.delete(tile);
    }
    if(platform.length)tileMap.set(target,[...(tileMap.get(target)||[]),...platform]);
  }
}

function platformUpdate(dt){
  if(!platformDoorsBuilt)return;
  dt=clamp(dt||0,0,.1);
  for(const record of platformEdgeRecords){
    for(const door of record.doors){
      if(Math.abs(door.open-door.target)>1e-6){
        const direction=Math.sign(door.target-door.open);
        door.open=clamp(door.open+direction*dt*2,0,1);
        door.closing=door.target<door.open;
      }
    }
    platformUpdateEdge(record);
  }
}

function buildPlatformDoors(){
  if(platformDoorsBuilt)return platformDoors;
  platformDoorsBuilt=true;
  platformMaterials={
    glass:platformCloneMaterial(MAT.glass),
    steel:platformCloneMaterial(MAT.steel),
    steelDark:platformCloneMaterial(MAT.steelDark),
    accentA:platformCloneMaterial(MAT.accentA),
    accentB:platformCloneMaterial(MAT.accentB),
    ledA:platformCloneMaterial(MAT.ledA,true),
    ledB:platformCloneMaterial(MAT.ledB,true),
    tactile:platformCloneMaterial(MAT.tactile)
  };
  platformBuildAtlas();
  for(const edge of platformDoorEdges)platformBuildEdge(edge);
  platformMergeStaticBatches(builders[2]);
  platformMergeStaticBatches(builders[3]);
  for(const record of platformEdgeRecords)platformUpdateEdge(record);
  window.STATION.platformDoors=platformDoors;
  window.STATION.platformDoorRecords=platformDoorRecords;
  window.STATION.platformDoorsBuilt=true;
  window.STATION.buildPlatformDoors=buildPlatformDoors;
  return platformDoors;
}

onUpdate((dt)=>platformUpdate(dt));
