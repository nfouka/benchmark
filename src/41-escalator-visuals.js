const escalatorVisualGroups=[];
let escalatorVisualsBuilt=false;
let escalatorVisualMaterialSet=null;

function escVisualBox(builder,frame,mat,s0,s1,u0,u1,y0,y1,tag,opts={}){
  const a=escPoint(frame,s0,u0,0);
  const b=escPoint(frame,s1,u1,0);
  return builder.box(mat,Math.min(a.x,b.x),frame.baseY+y0,Math.min(a.z,b.z),Math.max(a.x,b.x),frame.baseY+y1,Math.max(a.z,b.z),{solid:false,tag,...opts});
}

function escVisualQuad(builder,frame,mat,points,expectedLocal=[0,0,1]){
  const vertices=points.map((point)=>escPoint(frame,point[0],point[1],point[2]).toArray());
  const expected=frame.axis==='z'
    ?[expectedLocal[1],expectedLocal[2],expectedLocal[0]*frame.sign]
    :[expectedLocal[0]*frame.sign,expectedLocal[2],expectedLocal[1]];
  return builder._quad(builderMaterial(mat),vertices,expected);
}

function escSweep(builder, mat, frame, u0, u1, yLow, yHigh, sA, sB, opts={}){
  const clampBottom=!!opts.clampBottom;
  const start=Math.min(sA,sB);
  const end=Math.max(sA,sB);
  if(end-start<1e-6)return null;
  const landing=1.2;
  const transition=.4;
  const profileL=frame.H/Math.tan(Math.PI/6)+2.4;
  const samples=[start,end];
  const add=(s)=>{
    if(s>start+1e-6&&s<end-1e-6)samples.push(s);
  };
  for(const s of [0,landing,landing+transition,profileL-landing-transition,profileL-landing,profileL])add(s);
  const sampledIntervals=[
    [0,landing],
    [landing,landing+transition],
    [profileL-landing-transition,profileL-landing],
    [profileL-landing,profileL]
  ];
  for(const [a,b] of sampledIntervals){
    const from=Math.max(a,start);
    const to=Math.min(b,end);
    if(to-from<1e-6)continue;
    for(let s=from+.1;s<to-1e-6;s+=.1)add(s);
    add(to);
  }
  add(landing+transition);
  add(profileL-landing-transition);
  if(clampBottom){
    const addCrossing=(offset)=>{
      const target=-offset;
      if(target<=0||target>=frame.H)return;
      let a=0;
      let b=profileL;
      for(let i=0;i<24;i++){
        const mid=(a+b)*.5;
        if(escProfile(frame.H,mid)<target)a=mid;
        else b=mid;
      }
      add((a+b)*.5);
    };
    addCrossing(yLow);
    addCrossing(yHigh);
  }
  samples.sort((a,b)=>a-b);
  const unique=[];
  for(const s of samples){
    if(!unique.length||Math.abs(s-unique[unique.length-1])>1e-6)unique.push(s);
  }
  const S=frame.longDir.clone();
  const U=frame.axis==='z'?new THREE.Vector3(1,0,0):new THREE.Vector3(0,0,1);
  const Y=new THREE.Vector3(0,1,0);
  const leftNormal=U.clone().negate();
  const derivative=(s)=>{
    const epsilon=.001;
    const a=Math.max(0,s-epsilon);
    const b=Math.min(profileL,s+epsilon);
    if(b-a<1e-6)return 0;
    return (escProfile(frame.H,b)-escProfile(frame.H,a))/(b-a);
  };
  const normal=(s,top)=>{
    const tangent=S.clone().addScaledVector(Y,derivative(s));
    const n=Y.clone().addScaledVector(tangent,-Y.dot(tangent)/tangent.lengthSq()).normalize();
    return top?n:n.negate();
  };
  const positions=[];
  const normals=[];
  const uvs=[];
  const addVertex=(vertex)=>{
    positions.push(vertex.p.x,vertex.p.y,vertex.p.z);
    normals.push(vertex.n.x,vertex.n.y,vertex.n.z);
    uvs.push(vertex.uv[0],vertex.uv[1]);
  };
  const quad=(vertices,expected)=>{
    const a=vertices[0].p;
    const b=vertices[1].p;
    const c=vertices[2].p;
    const cross=new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a));
    if(cross.lengthSq()<1e-12)return;
    if(cross.dot(expected)<0)vertices.reverse();
    for(const index of [0,1,2,0,2,3])addVertex(vertices[index]);
  };
  const vertex=(s,u,y,n,uv)=>({p:escPoint(frame,s,u,y),n,uv});
  const distances=[0];
  for(let i=1;i<unique.length;i++){
    const ds=unique[i]-unique[i-1];
    const dh=escProfile(frame.H,unique[i])-escProfile(frame.H,unique[i-1]);
    distances.push(distances[i-1]+Math.hypot(ds,dh));
  }
  for(let i=0;i<unique.length-1;i++){
    const s0=unique[i];
    const s1=unique[i+1];
    const h0=escProfile(frame.H,s0);
    const h1=escProfile(frame.H,s1);
    const low0=clampBottom?Math.max(0,h0+yLow):h0+yLow;
    const low1=clampBottom?Math.max(0,h1+yLow):h1+yLow;
    const high0=h0+yHigh;
    const high1=h1+yHigh;
    if(high0<low0-1e-6||high1<low1-1e-6)continue;
    const d0=distances[i];
    const d1=distances[i+1];
    const top0=normal(s0,true);
    const top1=normal(s1,true);
    const bottom0=clampBottom&&h0+yLow<0?Y.clone().negate():normal(s0,false);
    const bottom1=clampBottom&&h1+yLow<0?Y.clone().negate():normal(s1,false);
    quad([
      vertex(s0,u0,low0,bottom0,[u0,d0]),
      vertex(s0,u1,low0,bottom0,[u1,d0]),
      vertex(s1,u1,low1,bottom1,[u1,d1]),
      vertex(s1,u0,low1,bottom1,[u0,d1])
    ],normal((s0+s1)*.5,false));
    quad([
      vertex(s0,u0,high0,top0,[u0,d0]),
      vertex(s0,u1,high0,top0,[u1,d0]),
      vertex(s1,u1,high1,top1,[u1,d1]),
      vertex(s1,u0,high1,top1,[u0,d1])
    ],normal((s0+s1)*.5,true));
    quad([
      vertex(s0,u1,low0,U,[d0,low0]),
      vertex(s0,u1,high0,U,[d0,high0]),
      vertex(s1,u1,high1,U,[d1,high1]),
      vertex(s1,u1,low1,U,[d1,low1])
    ],U);
    quad([
      vertex(s0,u0,low0,leftNormal,[d0,low0]),
      vertex(s0,u0,high0,leftNormal,[d0,high0]),
      vertex(s1,u0,high1,leftNormal,[d1,high1]),
      vertex(s1,u0,low1,leftNormal,[d1,low1])
    ],leftNormal);
  }
  const cap=(s,sign)=>{
    const h=escProfile(frame.H,s);
    const low=clampBottom?Math.max(0,h+yLow):h+yLow;
    const high=h+yHigh;
    if(high<low-1e-6)return;
    const n=S.clone().multiplyScalar(sign);
    quad([
      vertex(s,u0,low,n,[u0,low]),
      vertex(s,u1,low,n,[u1,low]),
      vertex(s,u1,high,n,[u1,high]),
      vertex(s,u0,high,n,[u0,high])
    ],n);
  };
  cap(start,-1);
  cap(end,1);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  return builder.add(builderMaterial(mat),geometry,null,{worldUV:false,solid:false});
}

function escVisualBasis(frame,direction){
  const longitudinal=frame.longDir.clone().multiplyScalar(direction);
  const up=new THREE.Vector3(0,1,0);
  const lateral=frame.axis==='z'?new THREE.Vector3(1,0,0):new THREE.Vector3(0,0,1);
  let basis=new THREE.Matrix4().makeBasis(longitudinal,up,lateral);
  if(basis.determinant()<0){
    lateral.negate();
    basis=new THREE.Matrix4().makeBasis(longitudinal,up,lateral);
  }
  return new THREE.Quaternion().setFromRotationMatrix(basis);
}

function escVisualHandrailPoints(frame,u){
  const points=[];
  const count=Math.max(12,Math.ceil(frame.L/.35));
  const radius=.2;
  const center=.88;
  const upper=center+radius;
  const lower=center-radius;
  const arcSegments=16;
  for(let i=0;i<=count;i++){
    const s=frame.L*i/count;
    points.push(escPoint(frame,s,u,escProfile(frame.H,s)+upper));
  }
  for(let j=1;j<=arcSegments;j++){
    const angle=Math.PI/2-Math.PI*j/arcSegments;
    points.push(escPoint(frame,frame.L+radius*Math.cos(angle),u,escProfile(frame.H,frame.L)+center+radius*Math.sin(angle)));
  }
  for(let i=count-1;i>=0;i--){
    const s=frame.L*i/count;
    points.push(escPoint(frame,s,u,escProfile(frame.H,s)+lower));
  }
  for(let j=1;j<arcSegments;j++){
    const angle=-Math.PI/2-Math.PI*j/arcSegments;
    points.push(escPoint(frame,radius*Math.cos(angle),u,escProfile(frame.H,0)+center+radius*Math.sin(angle)));
  }
  return points;
}

function escVisualHandrailGeometry(frame,u){
  const points=escVisualHandrailPoints(frame,u);
  const curve=new THREE.CatmullRomCurve3(points,true,'centripetal');
  const segments=Math.max(96,points.length*3);
  const radial=8;
  const geometry=new THREE.TubeGeometry(curve,segments,.04,radial,true);
  const positions=geometry.attributes.position;
  const uvs=geometry.attributes.uv;
  for(let i=0;i<=segments;i++){
    const center=curve.getPointAt(i/segments);
    for(let j=0;j<=radial;j++){
      const index=i*(radial+1)+j;
      if(index>=positions.count)continue;
      positions.setY(index,center.y+(positions.getY(index)-center.y)*.625);
    }
  }
  const length=curve.getLength();
  for(let i=0;i<uvs.count;i++){
    uvs.setX(i,uvs.getX(i)*length);
    uvs.setY(i,uvs.getY(i)*Math.PI*2*.04);
  }
  positions.needsUpdate=true;
  uvs.needsUpdate=true;
  geometry.computeVertexNormals();
  return geometry;
}

function escVisualScreen(builder,frame,material,s,u,y0,y1,width=.12){
  const points=[
    escPoint(frame,s,u-width*.5,y0),
    escPoint(frame,s,u+width*.5,y0),
    escPoint(frame,s,u+width*.5,y1),
    escPoint(frame,s,u-width*.5,y1)
  ];
  const positions=[];
  for(const point of points)positions.push(point.x,point.y,point.z);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.computeVertexNormals();
  builder.add(material,geometry,null,{worldUV:false,solid:false});
}

function escVisualTotem(builder,frame,s,u,material,forward){
  const h=escProfile(frame.H,s);
  escVisualBox(builder,frame,'steel',s-.05,s+.05,u-.07,u+.07,h,h+.95,'escalator-borne',{bevel:.012});
  escVisualScreen(builder,frame,material,s+(forward>0?-.0505:.0505),u,h+.55,h+.75,.12);
}

function escVisualMaterials(){
  if(escalatorVisualMaterialSet)return escalatorVisualMaterialSet;
  const tread=makeSurfaceTextures(256,1,(u,v,x,y,out)=>{
    const groove=(v*8)%1;
    const line=Math.min(groove,1-groove);
    const dark=line<.09;
    const shade=dark?-35:12;
    out.r=105+shade;
    out.g=110+shade;
    out.b=114+shade;
    out.height=dark?.2:.8;
  },{normal:true,normalForce:1.2});
  const treadMaterial=new THREE.MeshStandardMaterial({map:tread.map,normalMap:tread.normal,roughness:.42,metalness:.75,envMapIntensity:1});
  const riser=makeSurfaceTextures(256,1,(u,v,x,y,out)=>{
    const groove=(u*8)%1;
    const line=Math.min(groove,1-groove);
    const dark=line<.1;
    const shade=dark?-30:10;
    out.r=95+shade;
    out.g=100+shade;
    out.b=104+shade;
    out.height=dark?.25:.75;
  },{normal:true,normalForce:1});
  riser.map.repeat.set(8,1);
  riser.normal.repeat.set(8,1);
  const riserMaterial=new THREE.MeshStandardMaterial({map:riser.map,normalMap:riser.normal,roughness:.48,metalness:.7,side:THREE.DoubleSide});
  const handrail=makeCanvasTexture(128,128,(ctx,w,h)=>{
    ctx.fillStyle='#17191b';
    ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#34383b';
    ctx.lineWidth=3;
    for(let y=16;y<h;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    ctx.fillStyle='#c7c9c8';
    ctx.beginPath();
    ctx.moveTo(w*.5,h*.35);ctx.lineTo(w*.62,h*.5);ctx.lineTo(w*.5,h*.65);ctx.lineTo(w*.38,h*.5);ctx.closePath();ctx.fill();
  },{repeat:1});
  const green=makeCanvasTexture(128,256,(ctx,w,h)=>{
    ctx.fillStyle='#10171b';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#55ff88';ctx.lineWidth=12;ctx.lineCap='round';ctx.lineJoin='round';
    for(let y=220;y>=28;y-=48){
      ctx.beginPath();ctx.moveTo(20,y+26);ctx.lineTo(w*.5,y);ctx.lineTo(w-20,y+26);ctx.stroke();
    }
  },{repeat:1});
  const red=makeCanvasTexture(128,128,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#d83b32';ctx.beginPath();ctx.arc(w*.5,h*.5,55,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ffffff';ctx.fillRect(25,h*.5-7,w-50,14);
  },{repeat:1});
  const greenMaterial=new THREE.MeshBasicMaterial({map:green,side:THREE.DoubleSide,transparent:true});
  const redMaterial=new THREE.MeshBasicMaterial({map:red,side:THREE.DoubleSide,transparent:true});
  greenMaterial.userData.baseEmissive=0;
  redMaterial.userData.baseEmissive=0;
  escalatorVisualMaterialSet={tread:treadMaterial,riser:riserMaterial,handrail,green:greenMaterial,red:redMaterial};
  return escalatorVisualMaterialSet;
}

function escVisualHandrailMaterial(base,direction){
  const texture=base.clone();
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(1/1.2,1);
  texture.needsUpdate=true;
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.72,metalness:.05});
  material.userData.direction=direction;
  return material;
}

function escVisualStepGeometry(materials){
  const stepWidth=1.24;
  const base=new THREE.BoxGeometry(.4,.20,stepWidth);
  base.translate(0,-.14,0);
  const top=new THREE.BoxGeometry(.38,.04,stepWidth);
  top.translate(0,-.02,0);
  const yellowParts=[];
  for(const z of [-stepWidth*.5,stepWidth*.5]){
    const strip=new THREE.BoxGeometry(.38,.006,.018);
    strip.translate(0,-.003,z);
    yellowParts.push(strip);
  }
  const endStrip=new THREE.BoxGeometry(.018,.006,stepWidth);
  endStrip.translate(.19,-.003,0);
  yellowParts.push(endStrip);
  const yellow=THREE.BufferGeometryUtils.mergeGeometries(yellowParts,false);
  const positions=[];
  const uvs=[];
  const indices=[];
  for(let j=0;j<=8;j++){
    const t=j/8;
    const y=-.24+.24*t;
    const x=-.2+.025*Math.sin(Math.PI*t);
    positions.push(x,y,-stepWidth*.5,x,y,stepWidth*.5);
    uvs.push(0,y,1,y);
  }
  for(let j=0;j<8;j++){
    const a=j*2;
    indices.push(a,a+1,a+3,a,a+3,a+2);
  }
  const riser=new THREE.BufferGeometry();
  riser.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  riser.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  riser.setIndex(indices);
  riser.computeVertexNormals();
  const geometry=THREE.BufferGeometryUtils.mergeGeometries([base,top,yellow,riser],true);
  return {geometry,materials:[MAT.steelDark,materials.tread,MAT.paintYellow,materials.riser]};
}

function escVisualGlassCap(builder,frame,u,top){
  const s=top?frame.L:0;
  const h=escProfile(frame.H,s);
  const radius=.39;
  const centerY=h+.53;
  const start=top?Math.PI/2:-Math.PI/2;
  const end=top?-Math.PI/2:-3*Math.PI/2;
  const segments=16;
  const center=(offset)=>[s,u+offset,centerY];
  const point=(angle,offset)=>[s+radius*Math.cos(angle),u+offset,centerY+radius*Math.sin(angle)];
  for(let j=0;j<segments;j++){
    const a=start+(end-start)*j/segments;
    const b=start+(end-start)*(j+1)/segments;
    const a0=point(a,-.012);
    const a1=point(a,.012);
    const b0=point(b,-.012);
    const b1=point(b,.012);
    escVisualQuad(builder,frame,'glass',[center(-.012),a0,b0],[0,1,0]);
    escVisualQuad(builder,frame,'glass',[center(.012),a1,b1],[0,1,0]);
    escVisualQuad(builder,frame,'glass',[a0,b0,b1,a1],[0,1,0]);
  }
}

function escVisualBatchKeys(builder){
  const keys=new Set();
  for(const [material,tileMap] of builder.batches){
    for(const tile of tileMap.keys())keys.add(`${material.id}/${tile}`);
  }
  return keys;
}

function escVisualBuildGroup(spec){
  const frame=escFrame(spec);
  const builder=builders[frame.topLevel];
  const materials=escVisualMaterials();
  const before=escVisualBatchKeys(builder);
  const stepStart=.2;
  const stepEnd=frame.L-.2;
  const group={frame,builder,stepMesh:null,stepCorridors:[],handrailMaterials:{},drawCalls:0,stepStart,stepEnd};
  const step=escVisualStepGeometry(materials);
  const range=stepEnd-stepStart;
  const count=Math.ceil(range/.4)+1;
  const mesh=new THREE.InstancedMesh(step.geometry,step.materials,count*2);
  mesh.name=`escalator-steps-${spec.id}`;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  builder.group.add(mesh);
  group.stepMesh=mesh;
  group.handrailMaterials.up=escVisualHandrailMaterial(materials.handrail,1);
  group.handrailMaterials.down=escVisualHandrailMaterial(materials.handrail,-1);
  const corridors=[
    {kind:'up',u:spec.corridors.up},
    {kind:'down',u:spec.corridors.down}
  ];
  const led=spec.id==='G0'?'ledWhite':spec.id==='G1'?'ledA':'ledB';
  const landing=1.2;
  const slope=Math.tan(Math.PI/6);
  const profileL=frame.H/slope+2.4;
  const caissonEnd=Math.min(frame.L,profileL-landing);
  const ledStart=landing+(.97+.0001)/slope;
  escSweep(builder,'steelDark',frame,-2.98,.58,-.30,-.24,0,frame.L);
  escSweep(builder,'aluminium',frame,-2.98,.58,-.95,-.30,0,caissonEnd,{clampBottom:true});
  for(const u of [-2.98,.58])escSweep(builder,'steel',frame,u-.03,u+.03,-.95,.05,0,caissonEnd,{clampBottom:true});
  if(ledStart<caissonEnd){
    for(const u of [-2,-.4])escSweep(builder,led,frame,u-.03,u+.03,-.97,-.95,ledStart,caissonEnd);
  }
  for(const corridor of corridors){
    const [u0,u1]=corridor.u;
    const center=(u0+u1)*.5;
    group.stepCorridors.push({kind:corridor.kind,center,count,offset:corridor.kind==='up'?0:count,phase:0,quaternion:escVisualBasis(frame,corridor.kind==='up'?1:-1)});
    for(const end of [.45,frame.L-.45]){
      const bottom=end<frame.L*.5;
      const sA=bottom?0:frame.L-.45;
      const sB=bottom?.45:frame.L;
      const teethS=bottom?.45:frame.L-.45;
      const h=escProfile(frame.H,teethS);
      escSweep(builder,'steelDark',frame,u0,u1,-.02,.005,sA,sB);
      escVisualBox(builder,frame,'steel',sA,sB,u0,u1,h+.005,h+.022,'escalator-comb');
      const toothS0=bottom?teethS-.04:teethS;
      const toothS1=bottom?teethS:teethS+.04;
      for(let u=u0+.014;u<u1-.014;u+=.028){
        escVisualBox(builder,frame,'steel',toothS0,toothS1,u,u+.014,h+.022,h+.035,'escalator-comb-tooth');
      }
      escVisualBox(builder,frame,'paintYellow',teethS-.01,teethS+.01,u0,u1,h+.022,h+.027,'escalator-comb-yellow');
      const backingA=bottom?.45:frame.L-1.3;
      const backingB=bottom?1.3:frame.L-.45;
      escSweep(builder,'steelDark',frame,u0,u1,.004,.008,backingA,backingB);
    }
    for(const u of [u0+.08,u1-.08]){
      const geometry=escVisualHandrailGeometry(frame,u);
      builder.add(corridor.kind==='up'?group.handrailMaterials.up:group.handrailMaterials.down,geometry,null,{worldUV:false,solid:false});
    }
    const entry=corridor.kind==='up'?0:frame.L;
    const exit=corridor.kind==='up'?frame.L:0;
    const totemU=corridor.kind==='up'?u0-.18:u1+.18;
    const entryDirection=corridor.kind==='up'?1:-1;
    escVisualTotem(builder,frame,entry,totemU,materials.green,entryDirection);
    escVisualTotem(builder,frame,exit,totemU,materials.red,-entryDirection);
  }
  for(const u of [-2.8,-1.2,.4]){
    escSweep(builder,'steel',frame,u-.18,u+.18,-.30,.14,0,frame.L);
    escSweep(builder,'glass',frame,u-.012,u+.012,.14,.92,0,frame.L);
    escSweep(builder,led,frame,u-.18,u-.15,.14,.16,0,frame.L);
    escSweep(builder,led,frame,u+.15,u+.18,.14,.16,0,frame.L);
    escVisualGlassCap(builder,frame,u,false);
    escVisualGlassCap(builder,frame,u,true);
  }
  const after=escVisualBatchKeys(builder);
  group.drawCalls=[...after].filter((key)=>!before.has(key)).length+step.materials.length;
  escalatorVisualGroups.push(group);
}

function escVisualUpdateSteps(dt){
  for(const group of escalatorVisualGroups){
    const range=group.stepEnd-group.stepStart;
    for(const corridor of group.stepCorridors){
      corridor.phase=(corridor.phase+(corridor.kind==='up'?1:-1)*.5*dt)%range;
      if(corridor.phase<0)corridor.phase+=range;
      for(let i=0;i<corridor.count;i++){
        const s=((i*.4+corridor.phase)%range+range)%range+group.stepStart;
        const landing=1.2;
        const transition=.4;
        const lift=.015*Math.max(
          1-smoothstep(landing,landing+transition,s),
          smoothstep(group.frame.L-landing-transition,group.frame.L-landing,s)
        );
        const bottomDrop=.03*(1-smoothstep(0,.45,s));
        const topDrop=.03*(1-smoothstep(0,.45,group.frame.L-s));
        const position=escPoint(group.frame,s,corridor.center,escProfile(group.frame.H,s)+lift-Math.max(bottomDrop,topDrop));
        const matrix=new THREE.Matrix4().compose(position,corridor.quaternion,new THREE.Vector3(1,1,1));
        group.stepMesh.setMatrixAt(corridor.offset+i,matrix);
      }
    }
    group.stepMesh.instanceMatrix.needsUpdate=true;
    const upPhase=group.stepCorridors[0].phase;
    const downPhase=group.stepCorridors[1].phase;
    group.handrailMaterials.up.map.offset.x=((upPhase/1.2)%1+1)%1;
    group.handrailMaterials.down.map.offset.x=((downPhase/1.2)%1+1)%1;
  }
  if(escalatorVisualMaterialSet)escalatorVisualMaterialSet.green.map.offset.y=((-Game.time*.5)%1+1)%1;
}

function buildEscalatorVisuals(){
  if(escalatorVisualsBuilt)return escalatorVisualGroups;
  escalatorVisualsBuilt=true;
  for(const spec of LAYOUT.escalators)escVisualBuildGroup(spec);
  escVisualUpdateSteps(0);
  onUpdate((dt)=>escVisualUpdateSteps(dt));
  window.STATION.escalatorVisuals=escalatorVisualGroups;
  return escalatorVisualGroups;
}

window.STATION.buildEscalatorVisuals=buildEscalatorVisuals;
window.STATION.escalatorVisuals=escalatorVisualGroups;
