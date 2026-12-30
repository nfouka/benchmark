const gatePassages=[];
const gateCabinets=[];
const gateLeafRecords=[];
let gateLeafMesh=null;
let gatesBuilt=false;
let gatesForceOpenState=false;
let gateGreenMaterial=null;
let gateRedMaterial=null;
let gateWhiteMaterial=null;

function gateMatrix(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),
    new THREE.Vector3(sx,sy,sz)
  );
}

function gateBox(builder,mat,x0,y0,z0,x1,y1,z1,tag,solid=true,opts={}){
  return builder.box(mat,x0,y0,z0,x1,y1,z1,{solid,tag,...opts});
}

function gateLedMaterial(color,intensity,dimmable=false){
  const material=new THREE.MeshStandardMaterial({color:0x000000,emissive:color,emissiveIntensity:intensity*(dimmable?Game.brightness:1),roughness:.4,metalness:0});
  material.userData.baseEmissive=color;
  material.userData.baseEmissiveIntensity=intensity;
  material.userData.dimmable=dimmable;
  material.userData.noReflect=true;
  return material;
}

function gateAddScreen(builder,draw,w,h,x,y,z,ry,tag){
  const sign=makeSign(draw,w,h,{emissive:.9,dimmable:true,pxPerM:256});
  sign.mesh.position.set(x,y,z);
  sign.mesh.rotation.y=ry;
  sign.mesh.name=tag;
  sign.mesh.castShadow=false;
  sign.mesh.receiveShadow=false;
  sign.mesh.userData.noReflect=true;
  builder.group.add(sign.mesh);
  return sign;
}

function gatePlayerInside(gate){
  const p=window.STATION.player;
  if(!p||p.level!==1||Math.abs(p.pos.y+7)>1)return false;
  return Math.abs(p.pos.x-22)<1&&p.pos.z>gate.z0-.4&&p.pos.z<gate.z1+.4;
}

function gatePlayerNear(gate){
  const p=window.STATION.player;
  if(!p||p.level!==1)return false;
  return Math.hypot(p.pos.x-22,p.pos.z-gate.center)<1.6;
}

function gateUpdateLeaves(){
  if(!gateLeafMesh)return;
  for(let i=0;i<gateLeafRecords.length;i++){
    const record=gateLeafRecords[i];
    const z=lerp(record.closedZ,record.openZ,record.gate.open);
    const ry=record.side*Math.PI/2*record.gate.open;
    gateLeafMesh.setMatrixAt(i,gateMatrix(22,-6.5,z,0,ry,0,.06,1,record.half));
  }
  gateLeafMesh.instanceMatrix.needsUpdate=true;
}

function gateUpdate(dt){
  if(!gatesBuilt)return;
  dt=clamp(dt||0,0,.1);
  for(const gate of gatePassages){
    const near=gatePlayerNear(gate);
    const inside=gatePlayerInside(gate);
    if(gatesForceOpenState||near||inside){
      gate.target=1;
      gate.closeTimer=0;
    }else if(gate.target===1){
      gate.closeTimer+=dt;
      if(gate.closeTimer>=.6)gate.target=0;
    }else gate.closeTimer=0;
    if(gate.target===1)gate.open=Math.min(1,gate.open+dt/.25);
    else gate.open=Math.max(0,gate.open-dt/.25);
    const state=gate.open>=.999?'open':gate.open<=.001?'closed':gate.target===1?'opening':'closing';
    if(state!==gate.state){
      gate.state=state;
      if(state==='open'||state==='closed')window.dispatchEvent(new CustomEvent('station:gate',{detail:{x:22,y:-7,z:gate.center}}));
    }
    for(const leaf of gate.leaves)leaf.solid.enabled=gate.open<=.001&&!inside;
  }
  gateUpdateLeaves();
}

function gateBuildPartitions(builder){
  const intervals=[];
  let cursor=-16;
  for(const passage of gatePassages){
    if(passage.z0>cursor)intervals.push([cursor,passage.z0]);
    cursor=Math.max(cursor,passage.z1);
  }
  if(cursor<16)intervals.push([cursor,16]);
  for(let i=0;i<intervals.length;i++){
    const [z0,z1]=intervals[i];
    gateBox(builder,'glass',21.94,-6.85,z0,22.06,-5.85,z1,`gate-partition-${i}-verre`,true);
    gateBox(builder,'steelDark',21.90,-7,z0,22.10,-6.85,z1,`gate-partition-${i}-sabot`,true);
    gateBox(builder,'steel',21.90,-5.85,z0,22.10,-5.7,z1,`gate-partition-${i}-lisse`,true);
  }
}

function gateBuildCabinets(builder){
  for(let i=0;i<gateCabinets.length;i++){
    const cabinet=gateCabinets[i];
    const z=(cabinet.z0+cabinet.z1)*.5;
    gateBox(builder,'steel',21.25,-7,cabinet.z0,22.75,-6,cabinet.z1,`gate-cabinet-${i}`,true,{bevel:.08});
    gateBox(builder,'steelDark',21.22,-6.95,cabinet.z0+.025,21.27,-6.05,cabinet.z1-.025,`gate-cabinet-${i}-flanc`,false);
    builder.cyl('ledWhite',22,-6,z,.11,.018,{solid:false,segments:24,tag:`gate-cabinet-${i}-lecteur`});
    gateBox(builder,gateRedMaterial,21.23,-6.35,cabinet.z0+.025,21.26,-6.25,cabinet.z1-.025,`gate-cabinet-${i}-rouge`,false);
    gateBox(builder,gateGreenMaterial,22.74,-6.35,cabinet.z0+.025,22.77,-6.25,cabinet.z1-.025,`gate-cabinet-${i}-vert`,false);
  }
}

function gateBuildLeaves(builder){
  const matrices=[];
  for(const gate of gatePassages){
    gate.leaves=[];
    for(const side of [-1,1]){
      const half=gate.width*.5;
      const closedZ=side<0?gate.z0+gate.width*.25:gate.z1-gate.width*.25;
      const z0=side<0?gate.z0:gate.center;
      const z1=side<0?gate.center:gate.z1;
      const solid=addDynamicSolid(21.96,-7,z0,22.04,-6,z1,{tag:`gate-${gate.index}-vantail-${side<0?'bas':'haut'}`,enabled:true});
      const record={gate,side,half,closedZ,openZ:side<0?gate.z0-.1:gate.z1+.1,solid,z0,z1};
      gate.leaves.push(record);
      gateLeafRecords.push(record);
      matrices.push(gateMatrix(22,-6.5,closedZ,0,0,0,.06,1,half));
    }
  }
  gateLeafMesh=builder.instances(new THREE.BoxGeometry(1,1,1),MAT.glass,matrices,{castShadow:false});
  gateLeafMesh.name='Portillons-vantaux';
}

function gateBuildKiosks(builder){
  const zs=[4,6,8,10,12];
  for(let i=0;i<zs.length;i++){
    const z=zs[i];
    const tag=`borne-${i+1}`;
    builder.add('aluminium',new THREE.BoxGeometry(1,1,1),gateMatrix(45.25,-6.075,z,0,0,.08,.7,1.8,.75),{solid:true,tag:`${tag}-corps`});
    builder.add(gateWhiteMaterial,new THREE.BoxGeometry(1,1,1),gateMatrix(44.80,-6.075,z,0,0,.08,.06,1.55,.68),{solid:false,tag:`${tag}-face`});
    gateAddScreen(builder,(ctx,w,h)=>{
      ctx.fillStyle='#10232d';
      ctx.fillRect(0,0,w,h);
      drawLogo(ctx,w*.16,h*.14,Math.min(w,h)*.09);
      ctx.fillStyle='#f5f7f8';
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.font=`700 ${Math.round(h*.12)}px ${FONT_FAMILY}`;
      ctx.fillText(`BORNE ${i+1}`,w*.5,h*.25);
      ctx.font=`500 ${Math.round(h*.09)}px ${FONT_FAMILY}`;
      ctx.fillText('LIGNE A  1,80 €',w*.5,h*.47);
      ctx.fillText('LIGNE B  1,80 €',w*.5,h*.63);
      ctx.fillStyle='#7de2b0';
      ctx.font=`500 ${Math.round(h*.065)}px ${FONT_FAMILY}`;
      ctx.fillText('CHOIX DES BILLETS',w*.5,h*.84);
    },.52,.72,44.72,-5.85,z,-Math.PI/2,`${tag}-ecran`);
    gateBox(builder,'steelDark',44.68,-6.45,z+.18,44.76,-6.25,z+.30,`${tag}-lecteur`,false);
    gateBox(builder,'ledWhite',44.67,-6.40,z+.21,44.69,-6.30,z+.27,`${tag}-lecteur-led`,false);
    gateBox(builder,'steelDark',44.67,-6.75,z-.25,44.75,-6.65,z+.25,`${tag}-fente`,false);
    gateBox(builder,gateGreenMaterial,44.70,-5.25,z-.34,44.74,-5.18,z+.34,`${tag}-lisere`,false);
  }
  gateBox(builder,'wood',44.7,-7,13.2,45.6,-6.1,15.2,'info-comptoir-bois',true);
  gateBox(builder,'stone',44.65,-6.1,13.15,45.6,-5.95,15.25,'info-comptoir-pierre',true);
  gateBox(builder,'steelDark',44.68,-5.95,13.9,44.74,-5.0,14.5,'info-enseigne-support',false);
  gateAddScreen(builder,(ctx,w,h)=>{
    ctx.fillStyle='#10232d';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#f5f7f8';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font=`700 ${Math.round(h*.72)}px ${FONT_FAMILY}`;
    ctx.fillText('i',w*.5,h*.52);
  },.45,.55,44.62,-5.45,14.2,-Math.PI/2,'info-enseigne');
}

function gateMergeStaticBatches(builder){
  const isGate=(geometry)=>/^(gate-|borne-|info-)/.test(geometry.userData.tag||'');
  for(const tileMap of builder.batches.values()){
    const entries=[...tileMap.entries()];
    if(entries.length<2)continue;
    let target=entries[0][0];
    for(const [tile,geometries] of entries)if(geometries.length>tileMap.get(target).length)target=tile;
    const gates=[];
    for(const [tile,geometries] of entries){
      const remaining=[];
      for(const geometry of geometries){
        if(isGate(geometry))gates.push(geometry);else remaining.push(geometry);
      }
      if(remaining.length)tileMap.set(tile,remaining);else tileMap.delete(tile);
    }
    if(gates.length)tileMap.set(target,[...(tileMap.get(target)||[]),...gates]);
  }
}

function buildGates(){
  if(gatesBuilt)return gatePassages;
  gatesBuilt=true;
  gateGreenMaterial=gateLedMaterial(0x38ff78,2.8,false);
  gateRedMaterial=gateLedMaterial(0xff4f4f,2.8,false);
  gateWhiteMaterial=new THREE.MeshStandardMaterial({color:0xe7ecef,roughness:.5,metalness:.15});
  gateWhiteMaterial.userData.noReflect=true;
  const builder=builders[1];
  const widths=[1,1,1.2,1,1,1,1,1];
  let cursor=-5.2+.2;
  for(let i=0;i<widths.length;i++){
    gateCabinets.push({z0:cursor,z1:cursor+.2});
    cursor+=.2;
    const width=widths[i];
    gatePassages.push({index:i,z0:cursor,z1:cursor+width,center:cursor+width*.5,width,open:0,target:0,closeTimer:0,state:'closed',leaves:[]});
    cursor+=width;
  }
  gateCabinets.push({z0:cursor,z1:cursor+.2});
  gateBuildPartitions(builder);
  gateBuildCabinets(builder);
  gateBuildLeaves(builder);
  gateBuildKiosks(builder);
  gateMergeStaticBatches(builder);
  gateUpdateLeaves();
  window.STATION.gates=gatePassages;
  window.STATION.gatesBuilt=true;
  window.STATION.buildGates=buildGates;
  window.STATION.gatesForceOpen=(value)=>{gatesForceOpenState=!!value;};
  gateUpdate(0);
  return gatePassages;
}

onUpdate((dt)=>gateUpdate(dt));
