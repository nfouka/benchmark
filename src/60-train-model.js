const trainModelUnitBox=new THREE.BoxGeometry(1,1,1);

function trainModelGeometry(geometry,matrix){
  const g=geometry.index?geometry.toNonIndexed():geometry.clone();
  if(matrix)g.applyMatrix4(matrix);
  if(!g.attributes.normal)g.computeVertexNormals();
  if(!g.attributes.uv){
    const count=g.attributes.position.count;
    g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(count*2),2));
  }
  for(const name of Object.keys(g.attributes))if(name!=='position'&&name!=='normal'&&name!=='uv')g.deleteAttribute(name);
  g.clearGroups();
  return g;
}

function trainModelAdd(batch,geometry,material,matrix){
  const g=trainModelGeometry(geometry,matrix);
  if(!batch.has(material))batch.set(material,[]);
  batch.get(material).push(g);
}

function trainModelFinish(group,batch){
  const meshes=new Map();
  for(const [material,geometries] of batch){
    const merged=THREE.BufferGeometryUtils.mergeGeometries(geometries,false);
    if(!merged)continue;
    const mesh=new THREE.Mesh(merged,material);
    mesh.castShadow=false;
    mesh.receiveShadow=false;
    mesh.userData.noReflect=true;
    group.add(mesh);
    meshes.set(material,mesh);
    for(const geometry of geometries)geometry.dispose();
  }
  return meshes;
}

function trainModelCustom(positions){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.computeVertexNormals();
  return geometry;
}

function trainModelBox(batch,material,x,y,z,sx,sy,sz){
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion(),new THREE.Vector3(sx,sy,sz));
  trainModelAdd(batch,trainModelUnitBox,material,matrix);
}

function trainModelCylinder(batch,material,x,y,z,r,h,axis='y',segments=8){
  const geometry=new THREE.CylinderGeometry(1,1,1,segments);
  const quaternion=new THREE.Quaternion();
  if(axis==='x')quaternion.setFromEuler(new THREE.Euler(0,0,Math.PI/2));
  else if(axis==='z')quaternion.setFromEuler(new THREE.Euler(Math.PI/2,0,0));
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),quaternion,new THREE.Vector3(r,h,r));
  trainModelAdd(batch,geometry,material,matrix);
  geometry.dispose();
}

function trainModelSphere(batch,material,x,y,z,r){
  const geometry=new THREE.SphereGeometry(r,8,6);
  trainModelAdd(batch,geometry,material,new THREE.Matrix4().makeTranslation(x,y,z));
  geometry.dispose();
}

function trainModelPlane(batch,material,x,y,z,w,h,normal){
  const n=normal.clone().normalize();
  const up=new THREE.Vector3(0,1,0);
  const right=new THREE.Vector3().crossVectors(up,n).normalize();
  const matrix=new THREE.Matrix4().makeBasis(right,up,n).setPosition(x,y,z);
  const geometry=new THREE.PlaneGeometry(w,h);
  trainModelAdd(batch,geometry,material,matrix);
  geometry.dispose();
}

function trainModelProfile(batch,material,x0,x1,profile,closed=true){
  const positions=[];
  const count=closed?profile.length:profile.length-1;
  for(let i=0;i<count;i++){
    const a=profile[i];
    const b=profile[(i+1)%profile.length];
    const p0=[x0,a[1],a[0]];
    const p1=[x1,a[1],a[0]];
    const p2=[x1,b[1],b[0]];
    const p3=[x0,b[1],b[0]];
    positions.push(...p0,...p1,...p2,...p0,...p2,...p3);
  }
  trainModelAdd(batch,trainModelCustom(positions),material,null);
}

function trainModelLoft(batch,material,front){
  const direction=front?1:-1;
  const baseX=front?24.6:-24.6;
  const rings=[
    {d:0,w:1.4,h:2.7,cy:1.35},
    {d:.65,w:1.38,h:2.62,cy:1.35},
    {d:1.3,w:1.18,h:2.25,cy:1.35},
    {d:1.95,w:.82,h:1.65,cy:1.35},
    {d:2.6,w:.18,h:.65,cy:1.35}
  ];
  const segments=12;
  const positions=[];
  const point=(ring,theta)=>[baseX+direction*ring.d,ring.cy+ring.h*.5*Math.sin(theta),ring.w*Math.cos(theta)];
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<segments;j++){
    const a=point(rings[i],j/segments*Math.PI*2);
    const b=point(rings[i],(j+1)/segments*Math.PI*2);
    const c=point(rings[i+1],(j+1)/segments*Math.PI*2);
    const d=point(rings[i+1],j/segments*Math.PI*2);
    positions.push(...a,...b,...c,...a,...c,...d);
  }
  const last=rings[rings.length-1];
  const center=[baseX+direction*last.d,last.cy,0];
  for(let j=0;j<segments;j++){
    const a=point(last,j/segments*Math.PI*2);
    const b=point(last,(j+1)/segments*Math.PI*2);
    positions.push(...center,...a,...b);
  }
  trainModelAdd(batch,trainModelCustom(positions),material,null);
}

function trainModelEmissiveMaterial(color,intensity,texture=null){
  const options={color:0x000000,emissive:color,emissiveIntensity:intensity,roughness:.4,metalness:0};
  if(texture){options.map=texture;options.emissiveMap=texture;}
  const material=new THREE.MeshStandardMaterial(options);
  material.userData.baseEmissive=color;
  material.userData.baseEmissiveIntensity=intensity;
  material.userData.dimmable=false;
  material.userData.noReflect=true;
  material.userData.receiveShadow=false;
  ledMaterials.push(material);
  return material;
}

function trainModelDrawLinePlan(ctx,w,h,line){
  ctx.save();
  ctx.fillStyle='#111820';ctx.fillRect(0,0,w,h);
  drawLineBadge(ctx,42,h*.5,28,line);
  const badge=LINES[line];
  ctx.strokeStyle=badge.css;ctx.lineWidth=8;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(90,h*.5);ctx.lineTo(w-30,h*.5);ctx.stroke();
  const stations=mezzNetworkLines.find((item)=>item.id===line).stations;
  for(let i=0;i<stations.length;i++){
    const station=stations[i];
    const x=90+(w-120)*i/Math.max(1,stations.length-1);
    ctx.fillStyle=station.nom==='Verrière'?'#f2c14e':'#f5f7f8';
    ctx.beginPath();ctx.arc(x,h*.5,station.nom==='Verrière'?10:7,0,Math.PI*2);ctx.fill();
    if(i===0||i===stations.length-1||station.nom==='Verrière'){
      ctx.font=`600 16px ${FONT_FAMILY}`;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(station.nom,x,h*.82,100);
    }
  }
  ctx.fillStyle='#f5f7f8';ctx.font=`700 20px ${FONT_FAMILY}`;ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.fillText(`LIGNE ${line}`,90,25);
  ctx.restore();
}

function trainModelDrawPoster(ctx,w,h,line){
  ctx.save();
  ctx.fillStyle='#10232d';ctx.fillRect(0,0,w,h);
  ctx.fillStyle=LINES[line].css;ctx.fillRect(0,0,w,12);
  ctx.fillStyle='#f2c14e';ctx.beginPath();ctx.arc(w*.72,h*.28,48,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#1fb8a6';ctx.beginPath();ctx.arc(w*.28,h*.42,34,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#f5f7f8';ctx.font=`700 30px ${FONT_FAMILY}`;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('ONDÉA',w*.5,h*.22);
  ctx.fillText('LA NUIT AUSSI',w*.5,h*.62);
  ctx.font=`500 20px ${FONT_FAMILY}`;ctx.fillStyle='#8fc8ff';ctx.fillText('VERRIÈRE',w*.5,h*.88);
  ctx.restore();
}

function trainModelDrawDestination(ctx,w,h,line,destination){
  ctx.save();
  ctx.fillStyle='#111820';ctx.fillRect(0,0,w,h);
  drawLineBadge(ctx,48,64,32,line);
  ctx.fillStyle='#f5f7f8';ctx.font=`700 28px ${FONT_FAMILY}`;ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.fillText(`LIGNE ${line} · ${destination}`,100,52,400);
  ctx.fillStyle=LINES[line].css;ctx.font=`500 20px ${FONT_FAMILY}`;ctx.fillText('VERRIÈRE',100,94);
  ctx.restore();
}

function trainModelFrameGeometry(){
  const parts=[];
  const add=(x,y,sx,sy)=>{
    const geometry=new THREE.BoxGeometry(sx,sy,.035);
    geometry.translate(x,y,0);
    geometry.clearGroups();
    parts.push(geometry.toNonIndexed());
    geometry.dispose();
  };
  add(0,1.02,.72,.06);
  add(0,-1.02,.72,.06);
  add(-.33,0,.06,2.1);
  add(.33,0,.06,2.1);
  const merged=THREE.BufferGeometryUtils.mergeGeometries(parts,false);
  for(const geometry of parts)geometry.dispose();
  return merged;
}

function createTrain(line){
  initMaterials();
  const badge=LINES[line]||LINES.A;
  const group=new THREE.Group();
  group.name=`Train-${line}`;
  const carCenters=LAYOUT.train.carCenters.slice();
  const batch=new Map();
  const body=new THREE.MeshStandardMaterial({color:0xf4f1e8,roughness:.28,metalness:.15,envMapIntensity:1.1,side:THREE.DoubleSide});
  const dark=new THREE.MeshStandardMaterial({color:0x252b30,roughness:.65,metalness:.35,side:THREE.DoubleSide});
  const accent=new THREE.MeshStandardMaterial({color:badge.color,roughness:.3,metalness:.2,side:THREE.DoubleSide});
  const glass=new THREE.MeshPhysicalMaterial({color:0x26332f,transparent:true,opacity:.32,roughness:.08,metalness:0,depthWrite:false,envMapIntensity:1.4,side:THREE.DoubleSide});
  glass.userData.noReflect=true;glass.userData.receiveShadow=false;
  const floorTexture=makeCanvasTexture(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#20262b';ctx.fillRect(0,0,w,h);
    for(let i=0;i<900;i++){
      ctx.fillStyle=i%3?'#3a4145':'#111820';
      ctx.fillRect((i*73)%w,(i*151)%h,2,2);
    }
  },{repeat:4});
  const floor=new THREE.MeshStandardMaterial({map:floorTexture,roughness:.85,metalness:0,side:THREE.DoubleSide});
  floor.userData.noReflect=true;floor.userData.receiveShadow=false;
  const wall=new THREE.MeshStandardMaterial({color:0xe8e4d8,roughness:.8,metalness:0,side:THREE.DoubleSide});
  wall.userData.noReflect=true;wall.userData.receiveShadow=false;
  const led=trainModelEmissiveMaterial(0xffffff,2);
  const steel=MAT.steel;
  const fabricA=MAT.fabricA;
  const fabricB=MAT.fabricB;
  const screenTexture=makeCanvasTexture(512,192,(ctx,w,h)=>trainModelDrawLinePlan(ctx,w,h,line),{repeat:1});
  const screen=trainModelEmissiveMaterial(0xffffff,.65,screenTexture);
  screen.side=THREE.DoubleSide;
  const posterTexture=makeCanvasTexture(256,384,(ctx,w,h)=>trainModelDrawPoster(ctx,w,h,line),{repeat:1});
  const poster=new THREE.MeshStandardMaterial({map:posterTexture,roughness:.8,metalness:0,side:THREE.DoubleSide});
  poster.userData.noReflect=true;poster.userData.receiveShadow=false;
  const destination=trainModelEmissiveMaterial(0xffffff,.9,makeCanvasTexture(512,128,(ctx,w,h)=>trainModelDrawDestination(ctx,w,h,line,badge.termini[1]),{repeat:1}));
  destination.side=THREE.DoubleSide;
  const headlight=trainModelEmissiveMaterial(0xffffff,3);
  const red=trainModelEmissiveMaterial(0xff3030,2.5);

  for(let index=0;index<carCenters.length;index++){
    const center=carCenters[index];
    const x0=center-9+(index===0?2.6:0);
    const x1=center+9-(index===2?2.6:0);
    const length=x1-x0;
    const mid=(x0+x1)/2;
    trainModelProfile(batch,body,x0,x1,[[1.4,.65],[1.4,.35],[1.25,0],[-1.25,0],[-1.4,.35],[-1.4,.65]],false);
    trainModelProfile(batch,body,x0,x1,[[1.4,2.25],[1.35,2.5],[1.1,2.7],[-1.1,2.7],[-1.35,2.5],[-1.4,2.25]],false);
    for(const side of [-1,1]){
      trainModelBox(batch,dark,mid,.18,side*1.38,length,.36,.08);
      trainModelBox(batch,accent,mid,.58,side*1.4,length,.08,.04);
      trainModelBox(batch,glass,mid,1.45,side*1.4,length,1.6,.025);
      trainModelBox(batch,wall,mid,.32,side*1.30,length,.64,.04);
      trainModelBox(batch,wall,mid,2.48,side*1.30,length,.44,.04);
      for(const offset of [-6.75,-2.25,2.25,6.75]){
        for(const dx of [-.78,.78])trainModelBox(batch,body,center+offset+dx,1.45,side*1.4,.08,1.6,.08);
        trainModelBox(batch,led,center+offset,.025,side*1.4,1.5,.035,.08);
        trainModelPlane(batch,screen,center+offset,2.35,side*1.30,.9,.28,new THREE.Vector3(0,0,-side));
      }
      for(const dx of [-8.95,8.95])trainModelBox(batch,body,center+dx,1.45,side*1.4,.08,1.6,.08);
      trainModelPlane(batch,poster,center+4.5,1.55,side*1.30,.45,.65,new THREE.Vector3(0,0,-side));
    }
    trainModelBox(batch,floor,mid,.02,0,length,.04,2.5);
    trainModelBox(batch,wall,mid,2.66,0,length,.06,2.5);
    for(const z of [-.65,.65])trainModelBox(batch,led,mid,2.58,z,length,.035,.06);
    const seatOffsets=[-5.5,-3.5,-1,1,3.5,5.5];
    const fabric=line==='B'?fabricB:fabricA;
    for(const x of seatOffsets){
      for(const side of [-1,1]){
        trainModelBox(batch,dark,center+x,.42,side*1.02,.72,.18,.58);
        trainModelBox(batch,fabric,center+x,.52,side*.98,.68,.12,.52);
        trainModelBox(batch,dark,center+x,.88,side*1.27,.76,.72,.16);
        trainModelBox(batch,fabric,center+x,.88,side*1.17,.68,.62,.10);
        trainModelCylinder(batch,steel,center+x,1.25,side*.72,.025,2.3,'y',8);
        const handle=new THREE.TorusGeometry(.08,.012,5,10);
        const matrix=new THREE.Matrix4().compose(new THREE.Vector3(center+x,1.48,side*.72),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.PI/2,0)),new THREE.Vector3(1,1,1));
        trainModelAdd(batch,handle,steel,matrix);
        handle.dispose();
      }
    }
    const barCenter=mid;
    const barLength=Math.max(4,length-2);
    for(const side of [-1,1])trainModelCylinder(batch,steel,barCenter,1.65,side*.72,.025,barLength,'x',8);
    for(const bx of [center-5.5,center+5.5]){
      trainModelBox(batch,dark,bx,-.45,0,3,.35,1.8);
      for(const z of [-1.1,1.1])trainModelCylinder(batch,steel,bx,-.7,z,.25,.12,'z',12);
    }
    trainModelBox(batch,dark,center,-.25,0,4,.3,1.2);
    for(const x of [center-4.5,center+4.5]){
      trainModelBox(batch,body,x,2.78,0,3,.16,1.2);
      trainModelBox(batch,dark,x,2.87,0,2.2,.04,.8);
    }
  }

  for(const x of [-9.1,9.1]){
    for(const side of [-1,1]){
      trainModelBox(batch,dark,x,1.35,side*1.25,.22,2.7,.12);
      for(const dx of [-.07,0,.07])trainModelBox(batch,dark,x+dx,1.35,side*1.25,.025,2.7,.14);
    }
    trainModelBox(batch,dark,x,2.64,0,.22,.12,2.5);
  }
  for(const z of [-1.1,1.1])trainModelBox(batch,steel,0,-.95,z,54.4,.08,.08);
  trainModelLoft(batch,body,false);
  trainModelLoft(batch,body,true);
  for(const front of [false,true]){
    const direction=front?1:-1;
    trainModelPlane(batch,dark,direction*27.15,1.65,0,1.5,.8,new THREE.Vector3(direction,0,0));
    for(const z of [-.65,.65])trainModelSphere(batch,front?headlight:red,direction*27.18,.75,z,.12);
    trainModelPlane(batch,destination,direction*27.19,2.15,0,1.4,.35,new THREE.Vector3(direction,0,0));
  }

  const meshes=trainModelFinish(group,batch);
  const doorRecords=[];
  for(const center of carCenters)for(const side of [-1,1])for(const offset of [-6.75,-2.25,2.25,6.75])for(const leaf of [-1,1])doorRecords.push({center,offset,side,leaf,index:doorRecords.length});
  const doorGlass=new THREE.InstancedMesh(new THREE.BoxGeometry(.68,2.02,.025),glass,doorRecords.length);
  const doorFrame=new THREE.InstancedMesh(trainModelFrameGeometry(),dark,doorRecords.length);
  for(const mesh of [doorGlass,doorFrame]){
    mesh.castShadow=false;
    mesh.receiveShadow=false;
    mesh.userData.noReflect=true;
  }
  const setDoors=(k,côté)=>{
    const value=clamp(Number(k)||0,0,1);
    let selected=null;
    if(côté!==undefined&&côté!==null){
      const side=String(côté).toLowerCase();
      if(côté===1||['1','+','right','north','positive'].includes(side))selected=1;
      else if(côté===-1||['-1','-','left','south','negative'].includes(side))selected=-1;
      else return;
    }
    for(const record of doorRecords){
      if(selected!==null&&record.side!==selected)continue;
      const x=record.center+record.offset+record.leaf*(.36+.72*value);
      const matrix=furnitureMatrix(x,1.05,record.side*1.4);
      doorGlass.setMatrixAt(record.index,matrix);
      doorFrame.setMatrixAt(record.index,matrix);
    }
    doorGlass.instanceMatrix.needsUpdate=true;
    doorFrame.instanceMatrix.needsUpdate=true;
  };
  setDoors(0);
  group.add(doorGlass,doorFrame);
  const whiteMesh=meshes.get(headlight);
  const redMesh=meshes.get(red);
  const headlights=[whiteMesh,redMesh].filter(Boolean);
  headlights.white=whiteMesh;
  headlights.red=redMesh;
  let triangles=0;
  group.traverse((object)=>{
    if(!object.isMesh)return;
    const geometry=object.geometry;
    const count=geometry.index?geometry.index.count:geometry.attributes.position.count;
    triangles+=count/3*(object.isInstancedMesh?object.count:1);
  });
  group.userData.trainStats={calls:group.children.length,triangles};
  group.userData.carCenters=carCenters;
  return {group,line,setDoors,carCenters,headlights};
}

window.STATION.createTrain=createTrain;
