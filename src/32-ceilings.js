const ceilingUnitBox=new THREE.BoxGeometry(1,1,1);
let ceilingWood=null;
let ceilingsBuilt=false;

function ceilingAddBoxes(builder,material,boxes,opts={}){
  if(!boxes.length)return;
  const matrices=boxes.map((box)=>{
    const position=new THREE.Vector3((box.x0+box.x1)*.5,(box.y0+box.y1)*.5,(box.z0+box.z1)*.5);
    const scale=new THREE.Vector3(Math.max(.0001,box.x1-box.x0),Math.max(.0001,box.y1-box.y0),Math.max(.0001,box.z1-box.z0));
    return new THREE.Matrix4().compose(position,new THREE.Quaternion(),scale);
  });
  const mesh=builder.instances(ceilingUnitBox,material,matrices,{castShadow:false,...opts});
  mesh.userData.noReflect=true;
  mesh.receiveShadow=false;
  return mesh;
}

function ceilingRectSegments(x0,x1,z0,z1,holes){
  let rects=[{x0,x1,z0,z1}];
  for(const hole of holes){
    const next=[];
    for(const rect of rects){
      const ix0=Math.max(rect.x0,hole.x[0]);
      const ix1=Math.min(rect.x1,hole.x[1]);
      const iz0=Math.max(rect.z0,hole.z[0]);
      const iz1=Math.min(rect.z1,hole.z[1]);
      if(ix1<=ix0||iz1<=iz0){next.push(rect);continue;}
      if(rect.x0<ix0)next.push({x0:rect.x0,x1:ix0,z0:rect.z0,z1:rect.z1});
      if(ix1<rect.x1)next.push({x0:ix1,x1:rect.x1,z0:rect.z0,z1:rect.z1});
      if(rect.z0<iz0)next.push({x0:ix0,x1:ix1,z0:rect.z0,z1:iz0});
      if(iz1<rect.z1)next.push({x0:ix0,x1:ix1,z0:iz1,z1:rect.z1});
    }
    rects=next;
  }
  return rects.filter((rect)=>rect.x1-rect.x0>.001&&rect.z1-rect.z0>.001);
}

function ceilingZSegments(x,width,z0,z1,holes){
  let segments=[[z0,z1]];
  for(const hole of holes){
    const next=[];
    for(const [a,b] of segments){
      if(x+width*.5<=hole.x[0]||x-width*.5>=hole.x[1]){next.push([a,b]);continue;}
      const h0=Math.max(a,hole.z[0]);
      const h1=Math.min(b,hole.z[1]);
      if(h1<=h0){next.push([a,b]);continue;}
      if(a<h0)next.push([a,h0]);
      if(h1<b)next.push([h1,b]);
    }
    segments=next;
  }
  return segments.filter(([a,b])=>b-a>.001);
}

function ceilingZBoxes(x,width,y0,y1,z0,z1,holes){
  return ceilingZSegments(x,width,z0,z1,holes).map(([a,b])=>({
    x0:x-width*.5,x1:x+width*.5,y0,y1,z0:a,z1:b
  }));
}

function ceilingFrameBoxes(hole,y0,y1,thickness){
  const [x0,x1]=hole.x;
  const [z0,z1]=hole.z;
  const t=thickness;
  return [
    {x0:x0-t,x1:x0,y0,y1,z0:z0-t,z1:z1+t},
    {x0:x1,x1:x1+t,y0,y1,z0:z0-t,z1:z1+t},
    {x0:x0-t,x1:x1+t,y0,y1,z0:z0-t,z1:z0},
    {x0:x0-t,x1:x1+t,y0,y1,z0:z1,z1:z1+t}
  ];
}

function buildMezzanineCeiling(){
  const builder=builders[1];
  const holes=LAYOUT.levels[0].holes;
  const ledXs=[];
  for(let x=-30;x<=45;x+=5)ledXs.push(x);
  const slats=[];
  const count=Math.floor(80/.30);
  for(let i=0;i<count;i++){
    const x=-34+(i+.5)*.30;
    if(ledXs.some((led)=>Math.abs(x-led)<.15))continue;
    slats.push(...ceilingZBoxes(x,.05,-1.05,-.87,-16,16,holes));
  }
  const leds=[];
  for(const x of ledXs)leds.push(...ceilingZBoxes(x,.10,-1.05,-1.02,-16,16,holes));
  const steel=[];
  const white=[];
  const warm=[];
  for(const hole of holes){
    steel.push(...ceilingFrameBoxes(hole,-1.05,-.87,.12));
    white.push(...ceilingFrameBoxes(hole,-1.08,-1.05,.08));
    warm.push(...ceilingFrameBoxes(hole,-1.10,-1.08,.025));
  }
  ceilingAddBoxes(builder,'steel',steel);
  ceilingAddBoxes(builder,'concrete',white);
  ceilingAddBoxes(builder,'ledWarm',warm);
  const panels=[];
  const joints=[];
  for(const z of [-15.9,15.9]){
    for(let x=-34;x<46;x+=6){
      const x1=Math.min(x+3,46);
      panels.push({x0:x,x1,y0:-6.8,y1:-1.2,z0:z-.025,z1:z+.025});
    }
    for(let x=-34;x<=46;x+=3)joints.push({x0:x-.015,x1:x+.015,y0:-6.8,y1:-1.2,z0:z-.02,z1:z+.02});
  }
  if(!ceilingWood){
    ceilingWood=new THREE.MeshBasicMaterial({map:MAT.wood.map});
    ceilingWood.userData.noReflect=true;
    ceilingWood.userData.receiveShadow=false;
  }
  ceilingAddBoxes(builder,ceilingWood,[...slats,...panels]);
  ceilingAddBoxes(builder,'ledWhite',[...leds,...joints]);
}

const ceilingVaultRadius=(12.9*12.9+2.45*2.45)/(2*2.45);
const ceilingVaultCenterY=-7.75-ceilingVaultRadius;

function ceilingVaultY(z){
  const value=clamp(z,-12.9,12.9);
  return ceilingVaultCenterY+Math.sqrt(Math.max(0,ceilingVaultRadius*ceilingVaultRadius-value*value));
}

function ceilingCurvedSurface(x0,x1,z0,z1,offset){
  const segments=Math.max(2,Math.ceil((z1-z0)/.8));
  const positions=[];
  const uvs=[];
  const indices=[];
  for(let i=0;i<=segments;i++){
    const z=lerp(z0,z1,i/segments);
    const y=ceilingVaultY(z)+offset;
    for(const x of [x0,x1]){
      positions.push(x,y,z);
      uvs.push((x-x0)/Math.max(.0001,x1-x0),i/segments);
    }
  }
  for(let i=0;i<segments;i++){
    const a=i*2;
    const b=a+1;
    const c=a+2;
    const d=a+3;
    indices.push(a,b,c,b,d,c);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function ceilingCurvedSolid(x0,x1,z0,z1,offset,thickness){
  const segments=Math.max(2,Math.ceil((z1-z0)/.8));
  const positions=[];
  const uvs=[];
  const indices=[];
  for(let i=0;i<=segments;i++){
    const z=lerp(z0,z1,i/segments);
    const y=ceilingVaultY(z)+offset;
    const corners=[
      [x0,y-thickness*.5,z],
      [x1,y-thickness*.5,z],
      [x1,y+thickness*.5,z],
      [x0,y+thickness*.5,z]
    ];
    for(const [x,yy,zz] of corners){
      positions.push(x,yy,zz);
      uvs.push((x-x0)/Math.max(.0001,x1-x0),i/segments);
    }
  }
  const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
  for(let i=0;i<segments;i++){
    const a=i*4;
    const b=(i+1)*4;
    quad(a,a+1,b+1,b);
    quad(a+3,b+3,b+2,a+2);
    quad(a,a+3,b+3,b);
    quad(a+1,b+1,b+2,a+2);
  }
  quad(0,1,2,3);
  const last=segments*4;
  quad(last,last+3,last+2,last+1);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildQuayACeiling(){
  const builder=builders[2];
  const concrete=MAT.concrete.clone();
  concrete.side=THREE.DoubleSide;
  concrete.userData.baseEmissive=0;
  concrete.userData.noReflect=true;
  concrete.userData.receiveShadow=false;
  const holes=[
    ...LAYOUT.levels[1].holes.map((hole)=>({x:hole.x,z:hole.z})),
    {x:LAYOUT.levels[2].hole.x,z:LAYOUT.levels[2].hole.z}
  ];
  const ribXs=[];
  for(let x=-30;x<=30;x+=4)ribXs.push(x);
  const curved=[];
  for(const x of ribXs){
    const rects=ceilingRectSegments(x-.125,x+.125,-12.9,12.9,holes);
    for(const rect of rects)curved.push(ceilingCurvedSolid(rect.x0,rect.x1,rect.z0,rect.z1,0,.25));
  }
  const panelIntervals=[[-32,ribXs[0]-.125]];
  for(let i=0;i<ribXs.length-1;i++)panelIntervals.push([ribXs[i]+.125,ribXs[i+1]-.125]);
  panelIntervals.push([ribXs[ribXs.length-1]+.125,32]);
  for(const [x0,x1] of panelIntervals){
    const rects=ceilingRectSegments(x0,x1,-12.9,12.9,holes);
    for(const rect of rects)curved.push(ceilingCurvedSurface(rect.x0,rect.x1,rect.z0,rect.z1,.13));
  }
  const merged=THREE.BufferGeometryUtils.mergeGeometries(curved,false);
  if(merged)builder.add(concrete,merged,null,{solid:false});
  else for(const geometry of curved)builder.add(concrete,geometry,null,{solid:false});
  const white=[];
  for(const z of [-6.5,6.5]){
    const y=ceilingVaultY(z)-.18;
    white.push({x0:-32,x1:32,y0:y-.03,y1:y+.03,z0:z-.05,z1:z+.05});
  }
  ceilingAddBoxes(builder,'ledWhite',white);
  const accent=[];
  for(const z of [-12.9,12.9])accent.push({x0:-32,x1:32,y0:-10.25,y1:-10.17,z0:z-.04,z1:z+.04});
  ceilingAddBoxes(builder,'ledA',accent);
}

function buildQuayBCeiling(){
  const builder=builders[3];
  const hole={x:LAYOUT.levels[3].ceilingOpening.x,z:LAYOUT.levels[3].ceilingOpening.z};
  const holes=[hole];
  const panels=ceilingRectSegments(-13,13,-32,32,holes).map((rect)=>({
    x0:rect.x0,x1:rect.x1,y0:-15.98,y1:-15.90,z0:rect.z0,z1:rect.z1
  }));
  ceilingAddBoxes(builder,'grille',panels);
  const ledXs=[-6.5,6.5];
  const aluminium=[];
  const count=Math.floor(26/.30);
  for(let i=0;i<count;i++){
    const x=-13+(i+.5)*.30;
    if(ledXs.some((led)=>Math.abs(x-led)<.15))continue;
    aluminium.push(...ceilingZBoxes(x,.05,-16.16,-15.98,-32,32,holes));
  }
  aluminium.push(...ceilingFrameBoxes(hole,-16.16,-15.90,.10));
  ceilingAddBoxes(builder,'aluminium',aluminium);
  const leds=[];
  for(const x of ledXs)leds.push(...ceilingZBoxes(x,.10,-16.17,-16.14,-32,32,holes));
  ceilingAddBoxes(builder,'ledWhite',leds);
  const ribbons=[];
  ribbons.push(...ceilingZBoxes(-13,.08,-16.17,-16.09,-32,32,[]));
  ribbons.push(...ceilingZBoxes(13,.08,-16.17,-16.09,-32,32,holes));
  ribbons.push({x0:-13,x1:13,y0:-16.17,y1:-16.09,z0:-32,z1:-31.92});
  ribbons.push({x0:-13,x1:13,y0:-16.17,y1:-16.09,z0:31.92,z1:32});
  ceilingAddBoxes(builder,'ledB',ribbons);
}

function ceilingMakeLineSign(line){
  const badge=LINES[line];
  return makeSign((ctx,w,h)=>{
    ctx.fillStyle=badge.css;
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#f5f7f8';
    ctx.font=`700 ${Math.round(h*.58)}px ${FONT_FAMILY}`;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText('Verrière',w*.5,h*.52);
  },6,1.2,{emissive:.12,dimmable:true});
}

function ceilingSignMatrix(x,y,z,angle){
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0,angle,0)),
    new THREE.Vector3(1,1,1)
  );
}

function buildCeilingWalls(){
  const bandA=[];
  for(const z of [-13,13])bandA.push({x0:-32,x1:32,y0:-11.2,y1:-10,z0:z-.04,z1:z+.04});
  ceilingAddBoxes(builders[2],'accentA',bandA);
  const signA=ceilingMakeLineSign('A');
  const matricesA=[];
  for(const x of [-30,-18,-6,6,18,30]){
    matricesA.push(ceilingSignMatrix(x,-10.6,-12.94,0));
    matricesA.push(ceilingSignMatrix(x,-10.6,12.94,Math.PI));
  }
  const signMeshA=builders[2].instances(signA.mesh.geometry,signA.material,matricesA,{castShadow:false});
  signMeshA.userData.noReflect=true;
  signMeshA.receiveShadow=false;
  const hole={x:LAYOUT.levels[3].ceilingOpening.x,z:LAYOUT.levels[3].ceilingOpening.z};
  const bandB=[];
  bandB.push(...ceilingZBoxes(-13,.08,-19.1,-17.9,-32,32,[]));
  bandB.push(...ceilingZBoxes(13,.08,-19.1,-17.9,-32,32,[hole]));
  ceilingAddBoxes(builders[3],'accentB',bandB);
  const signB=ceilingMakeLineSign('B');
  const matricesB=[];
  for(const z of [-30,-18,-6,6,18,30]){
    matricesB.push(ceilingSignMatrix(-12.94,-18.5,z,Math.PI/2));
    matricesB.push(ceilingSignMatrix(12.94,-18.5,z,-Math.PI/2));
  }
  const signMeshB=builders[3].instances(signB.mesh.geometry,signB.material,matricesB,{castShadow:false});
  signMeshB.userData.noReflect=true;
  signMeshB.receiveShadow=false;
}

function buildCeilings(){
  if(ceilingsBuilt)return;
  ceilingsBuilt=true;
  buildMezzanineCeiling();
  buildQuayACeiling();
  buildQuayBCeiling();
  buildCeilingWalls();
}

window.STATION.buildCeilings=buildCeilings;
