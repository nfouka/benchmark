// Effets de combat : impacts, sang, fumée, douilles, traçantes. Pools fixes, aucune allocation en jeu.
const fxMaxDecals=80;
const fxMaxStains=60;
let fxBuilt=false;
let fxGroup=null;
let fxHoles=null;
let fxStains=null;
let fxDust=null;
let fxGlow=null;
let fxDebris=null;
let fxBrass=null;
let fxShells=null;
let fxTracers=null;
let fxHoleCursor=0;
let fxStainCursor=0;
let fxSeed=0x2f6b;
const fxLight={value:1};
const fxM=new THREE.Matrix4();
const fxQ=new THREE.Quaternion();
const fxQ2=new THREE.Quaternion();
const fxE=new THREE.Euler();
const fxP=new THREE.Vector3();
const fxS=new THREE.Vector3();
const fxV=new THREE.Vector3();
const fxZ=new THREE.Vector3(0,0,1);
const fxColor=new THREE.Color();
const fxZero=new THREE.Matrix4().makeScale(0,0,0);
const fxDown=new THREE.Vector3(0,-1,0);

function fxRand(){
  fxSeed=(Math.imul(fxSeed,1664525)+1013904223)|0;
  return (fxSeed>>>0)/4294967296;
}
function fxSpread(a){return (fxRand()*2-1)*a;}

function fxCanvas(size,draw){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  draw(canvas.getContext('2d'),size);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

function fxHoleTexture(){
  return fxCanvas(128,(g,s)=>{
    const c=s/2;
    const halo=g.createRadialGradient(c,c,6,c,c,54);
    halo.addColorStop(0,'rgba(20,18,16,.9)');
    halo.addColorStop(.35,'rgba(45,40,36,.55)');
    halo.addColorStop(1,'rgba(60,55,50,0)');
    g.fillStyle=halo;g.fillRect(0,0,s,s);
    g.strokeStyle='rgba(15,13,12,.75)';
    for(let i=0;i<9;i++){
      const a=i*.7+fxRand()*.5;
      let r=12;
      g.lineWidth=1.2+fxRand()*1.6;
      g.beginPath();g.moveTo(c+Math.cos(a)*r,c+Math.sin(a)*r);
      for(let k=0;k<3;k++){r+=6+fxRand()*7;g.lineTo(c+Math.cos(a+fxSpread(.22))*r,c+Math.sin(a+fxSpread(.22))*r);}
      g.stroke();
    }
    g.fillStyle='rgba(175,165,150,.55)';
    g.beginPath();
    for(let i=0;i<=20;i++){const a=i/20*Math.PI*2,r=17+fxRand()*7;g.lineTo(c+Math.cos(a)*r,c+Math.sin(a)*r);}
    g.fill();
    g.fillStyle='#060505';
    g.beginPath();
    for(let i=0;i<=20;i++){const a=i/20*Math.PI*2,r=10+fxRand()*3;g.lineTo(c+Math.cos(a)*r,c+Math.sin(a)*r);}
    g.fill();
  });
}

function fxStainTexture(){
  return fxCanvas(128,(g,s)=>{
    const c=s/2;
    g.fillStyle='rgba(74,6,8,.92)';
    g.beginPath();
    for(let i=0;i<=28;i++){const a=i/28*Math.PI*2,r=22+fxRand()*13;g.lineTo(c+Math.cos(a)*r,c+Math.sin(a)*r);}
    g.fill();
    for(let i=0;i<34;i++){
      const a=fxRand()*Math.PI*2,r=28+fxRand()*30;
      g.beginPath();g.arc(c+Math.cos(a)*r,c+Math.sin(a)*r,.8+fxRand()*3.4*(1-(r-28)/40),0,Math.PI*2);g.fill();
    }
  });
}

function fxDecalMesh(texture,count,roughness){
  const material=new THREE.MeshStandardMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,roughness,metalness:0});
  material.userData.noReflect=true;
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),material,count);
  mesh.userData.noReflect=true;
  mesh.frustumCulled=false;
  for(let i=0;i<count;i++)mesh.setMatrixAt(i,fxZero);
  return mesh;
}

// Particules face caméra : position, taille et couleur par instance.
function fxParticles(count,additive){
  const geometry=new THREE.InstancedBufferGeometry();
  const quad=new THREE.PlaneGeometry(2,2);
  geometry.index=quad.index;
  geometry.setAttribute('position',quad.attributes.position);
  const place=new THREE.InstancedBufferAttribute(new Float32Array(count*4),4);
  const color=new THREE.InstancedBufferAttribute(new Float32Array(count*4),4);
  place.setUsage(THREE.DynamicDrawUsage);
  color.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('iPlace',place);
  geometry.setAttribute('iColor',color);
  geometry.instanceCount=count;
  const material=new THREE.ShaderMaterial({
    uniforms:{uLight:additive?{value:1}:fxLight},
    vertexShader:`attribute vec4 iPlace;attribute vec4 iColor;varying vec4 vColor;varying vec2 vUv;
      void main(){vColor=iColor;vUv=position.xy;vec4 mv=viewMatrix*vec4(iPlace.xyz,1.0);
      mv.xy+=position.xy*iPlace.w;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float uLight;varying vec4 vColor;varying vec2 vUv;
      void main(){float a=max(0.0,1.0-dot(vUv,vUv));a*=a*vColor.a;if(a<.004)discard;
      gl_FragColor=vec4(vColor.rgb*uLight,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    transparent:true,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending
  });
  material.userData.noReflect=true;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.userData.noReflect=true;
  mesh.frustumCulled=false;
  mesh.visible=false;
  const items=[];
  for(let i=0;i<count;i++)items.push({life:0,max:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,grow:0,r:1,g:1,b:1,a:1,drag:0,gravity:0});
  return {mesh,items,place,color,cursor:0,alive:0};
}

function fxEmit(pool,x,y,z,vx,vy,vz,life,size,grow,r,g,b,a,drag,gravity){
  const p=pool.items[pool.cursor];
  pool.cursor=(pool.cursor+1)%pool.items.length;
  p.life=p.max=life;p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;
  p.size=size;p.grow=grow;p.r=r;p.g=g;p.b=b;p.a=a;p.drag=drag;p.gravity=gravity;
  pool.mesh.visible=true;
}

function fxUpdateParticles(pool,dt){
  if(!pool.mesh.visible)return;
  const place=pool.place.array,color=pool.color.array;
  let alive=0;
  for(let i=0;i<pool.items.length;i++){
    const p=pool.items[i],o=i*4;
    if(p.life<=0){place[o+3]=0;color[o+3]=0;continue;}
    p.life-=dt;
    const k=Math.exp(-p.drag*dt);
    p.vx*=k;p.vz*=k;p.vy=p.vy*k-p.gravity*dt;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    p.size+=p.grow*dt;
    const t=clamp(p.life/p.max,0,1);
    place[o]=p.x;place[o+1]=p.y;place[o+2]=p.z;place[o+3]=p.life>0?p.size:0;
    color[o]=p.r;color[o+1]=p.g;color[o+2]=p.b;color[o+3]=p.a*t;
    alive++;
  }
  pool.place.needsUpdate=true;
  pool.color.needsUpdate=true;
  if(!alive)pool.mesh.visible=false;
}

// Corps solides instanciés (éclats, douilles) avec rebond sur un sol connu à l'émission.
function fxBodies(geometry,material,count,colored){
  material.userData.noReflect=true;
  const mesh=new THREE.InstancedMesh(geometry,material,count);
  mesh.userData.noReflect=true;
  mesh.frustumCulled=false;
  mesh.visible=false;
  for(let i=0;i<count;i++){
    mesh.setMatrixAt(i,fxZero);
    if(colored)mesh.setColorAt(i,fxColor.set(0xffffff));
  }
  const items=[];
  for(let i=0;i<count;i++)items.push({life:0,pos:new THREE.Vector3(),vel:new THREE.Vector3(),rot:new THREE.Vector3(),spin:new THREE.Vector3(),floor:-999,scale:1,bounce:.35,stain:false,rest:false});
  return {mesh,items,cursor:0};
}

function fxBody(pool,pos,vx,vy,vz,life,scale,floor,bounce){
  const i=pool.cursor;
  const b=pool.items[i];
  pool.cursor=(i+1)%pool.items.length;
  b.life=life;b.pos.copy(pos);b.vel.set(vx,vy,vz);
  b.rot.set(fxRand()*6,fxRand()*6,fxRand()*6);
  b.spin.set(fxSpread(18),fxSpread(18),fxSpread(18));
  b.floor=floor;b.scale=scale;b.bounce=bounce;b.stain=false;b.rest=false;
  pool.mesh.visible=true;
  return i;
}

function fxUpdateBodies(pool,dt){
  if(!pool.mesh.visible)return;
  let alive=0;
  for(let i=0;i<pool.items.length;i++){
    const b=pool.items[i];
    if(b.life<=0)continue;
    b.life-=dt;
    if(b.life<=0){pool.mesh.setMatrixAt(i,fxZero);continue;}
    alive++;
    if(!b.rest){
      b.vel.y-=9.8*dt;
      b.pos.addScaledVector(b.vel,dt);
      b.rot.addScaledVector(b.spin,dt);
      if(b.pos.y<=b.floor+.006&&b.vel.y<0){
        if(b.stain){
          if(fxRand()<.35){fxP.set(b.pos.x,b.floor+.004,b.pos.z);fxAddDecal(fxStains,fxStainCursor,fxP,fxV.set(0,1,0),.07+fxRand()*.12);fxStainCursor=(fxStainCursor+1)%fxMaxStains;}
          b.life=0;pool.mesh.setMatrixAt(i,fxZero);continue;
        }
        b.pos.y=b.floor+.006;
        b.vel.y*=-b.bounce;b.vel.x*=.6;b.vel.z*=.6;b.spin.multiplyScalar(.55);
        if(Math.abs(b.vel.y)<.25){b.rest=true;b.rot.x=Math.PI/2;b.rot.y=0;}
      }
    }
    const s=b.scale*Math.min(1,b.life*3);
    fxM.compose(b.pos,fxQ.setFromEuler(fxE.set(b.rot.x,b.rot.y,b.rot.z)),fxS.set(s,s,s));
    pool.mesh.setMatrixAt(i,fxM);
  }
  pool.mesh.instanceMatrix.needsUpdate=true;
  if(!alive)pool.mesh.visible=false;
}

function fxAddDecal(mesh,index,point,normal,size){
  fxQ.setFromUnitVectors(fxZ,normal);
  fxQ.multiply(fxQ2.setFromAxisAngle(fxZ,fxRand()*Math.PI*2));
  fxM.compose(fxS.copy(point).addScaledVector(normal,.004),fxQ,fxBodiesScale.set(size,size,size));
  mesh.setMatrixAt(index,fxM);
  mesh.instanceMatrix.needsUpdate=true;
  mesh.userData.used=Math.min(mesh.instanceMatrix.count,(mesh.userData.used||0)+1);
  mesh.visible=true;
}
const fxBodiesScale=new THREE.Vector3();

function fxFloorBelow(x,y,z){
  fxP.set(x,y,z);
  const hit=raycastWorld(fxP,fxDown,8);
  return hit?hit.point.y:y-1.6;
}

// Les boîtes de collision ne suivent pas les habillages : la marque se pose sur le triangle visible.
const fxStatic=[];
const fxRay=new THREE.Ray();
const fxLocalRay=new THREE.Ray();
const fxSegment=new THREE.Box3();
const fxA=new THREE.Vector3(),fxB=new THREE.Vector3(),fxC=new THREE.Vector3();
const fxHit=new THREE.Vector3();
const fxSurfaceHit={point:new THREE.Vector3(),normal:new THREE.Vector3()};

function fxCollectStatic(){
  Game.scene.updateMatrixWorld(true);
  const instance=new THREE.Matrix4();
  for(const root of [...Game.levels,Game.world])root.traverse((mesh)=>{
    if(!mesh.isMesh||Array.isArray(mesh.material)||mesh.material.transparent||!mesh.geometry.attributes.position)return;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    const count=mesh.isInstancedMesh?mesh.count:1;
    for(let i=0;i<count;i++){
      const matrix=mesh.matrixWorld.clone();
      if(mesh.isInstancedMesh){mesh.getMatrixAt(i,instance);matrix.multiply(instance);}
      const box=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
      fxStatic.push({geometry:mesh.geometry,side:mesh.material.side,matrix,inverse:matrix.clone().invert(),box});
    }
  });
}

// Renvoie la surface visible la plus proche du tireur autour du point de collision, sinon null.
function fxSurface(point,dir){
  const back=.4,front=.08;
  fxRay.origin.copy(point).addScaledVector(dir,-back);
  fxRay.direction.copy(dir).normalize();
  fxSegment.makeEmpty();
  fxSegment.expandByPoint(fxRay.origin);
  fxSegment.expandByPoint(fxHit.copy(point).addScaledVector(dir,front));
  let best=back+front;
  let found=false;
  for(let i=0;i<fxStatic.length;i++){
    const item=fxStatic[i];
    if(!item.box.intersectsBox(fxSegment))continue;
    fxLocalRay.copy(fxRay).applyMatrix4(item.inverse);
    const position=item.geometry.attributes.position,index=item.geometry.index;
    const count=index?index.count:position.count;
    for(let k=0;k<count;k+=3){
      fxA.fromBufferAttribute(position,index?index.getX(k):k);
      fxB.fromBufferAttribute(position,index?index.getX(k+1):k+1);
      fxC.fromBufferAttribute(position,index?index.getX(k+2):k+2);
      if(!fxLocalRay.intersectTriangle(fxA,fxB,fxC,item.side===THREE.FrontSide,fxHit))continue;
      fxHit.applyMatrix4(item.matrix);
      const distance=fxHit.distanceTo(fxRay.origin);
      if(distance>=best)continue;
      best=distance;found=true;
      fxSurfaceHit.point.copy(fxHit);
      fxA.applyMatrix4(item.matrix);fxB.applyMatrix4(item.matrix);fxC.applyMatrix4(item.matrix);
      fxSurfaceHit.normal.subVectors(fxC,fxB).cross(fxA.sub(fxB)).normalize();
      if(fxSurfaceHit.normal.dot(fxRay.direction)>0)fxSurfaceHit.normal.negate();
    }
  }
  return found?fxSurfaceHit:null;
}

// Impact sur le décor. dynamic : surface mobile, aucune marque persistante.
function fxImpact(point,normal,dynamic,dir){
  if(!fxBuilt)return;
  let visible=!dynamic;
  if(visible){
    const surface=fxSurface(point,dir||fxV.copy(normal).negate());
    if(surface){point=surface.point;normal=surface.normal;}
    else visible=false;
  }
  if(visible){
    fxAddDecal(fxHoles,fxHoleCursor,point,normal,.12+fxRand()*.04);
    fxHoleCursor=(fxHoleCursor+1)%fxMaxDecals;
  }
  const floor=normal.y>.7?point.y:fxFloorBelow(point.x+normal.x*.1,point.y+normal.y*.1,point.z+normal.z*.1);
  for(let i=0;i<7;i++){
    const speed=1.2+fxRand()*2.6;
    fxP.copy(point).addScaledVector(normal,.015);
    fxBody(fxDebris,fxP,(normal.x+fxSpread(.8))*speed,(normal.y+fxSpread(.8))*speed+.6,(normal.z+fxSpread(.8))*speed,.5+fxRand()*.5,.5+fxRand(),floor,.3);
  }
  for(let i=0;i<6;i++){
    const s=.25+fxRand()*.7;
    fxEmit(fxDust,point.x+normal.x*.03,point.y+normal.y*.03,point.z+normal.z*.03,
      (normal.x+fxSpread(.5))*s,(normal.y+fxSpread(.5))*s,(normal.z+fxSpread(.5))*s,.45+fxRand()*.55,.025,.22+fxRand()*.15,.42,.39,.35,.42,3.5,-.15);
  }
  for(let i=0;i<4;i++){
    const s=2+fxRand()*3;
    fxEmit(fxGlow,point.x+normal.x*.02,point.y+normal.y*.02,point.z+normal.z*.02,
      (normal.x+fxSpread(.9))*s,(normal.y+fxSpread(.9))*s,(normal.z+fxSpread(.9))*s,.06+fxRand()*.09,.008,0,3,1.7,.5,1,2,6);
  }
}

function fxBlood(point,dir){
  if(!fxBuilt)return;
  const floor=fxFloorBelow(point.x,point.y,point.z);
  for(let i=0;i<9;i++){
    const s=.3+fxRand()*1.3;
    fxEmit(fxDust,point.x,point.y,point.z,(dir.x+fxSpread(.7))*s,(dir.y+fxSpread(.7))*s+.2,(dir.z+fxSpread(.7))*s,
      .22+fxRand()*.3,.03,.2,.17,.008,.012,.75,4,2.5);
  }
  for(let i=0;i<8;i++){
    const s=1+fxRand()*2.4;
    fxP.copy(point);
    const index=fxBody(fxDebris,fxP,(dir.x+fxSpread(.6))*s,(dir.y+fxSpread(.5))*s+.8,(dir.z+fxSpread(.6))*s,1.6,.55+fxRand()*.6,floor,0);
    fxDebris.items[index].stain=true;
    fxDebris.mesh.setColorAt(index,fxColor.setRGB(.16,.004,.006));
  }
  fxDebris.mesh.instanceColor.needsUpdate=true;
  // Tache derrière la cible si un mur est proche.
  const near=raycastWorld(point,fxS.copy(dir),2.2);
  const wall=near&&fxSurface(near.point,dir);
  if(wall){
    fxAddDecal(fxStains,fxStainCursor,wall.point,wall.normal,.22+fxRand()*.22);
    fxStainCursor=(fxStainCursor+1)%fxMaxStains;
  }
}

function fxEffectImpact(point,normal){
  fxDebrisColor(.42,.39,.35);
  fxImpact(point,normal,false);
}

function fxDebrisColor(r,g,b){
  if(!fxBuilt)return;
  fxColor.setRGB(r,g,b);
  for(let i=0;i<7;i++)fxDebris.mesh.setColorAt((fxDebris.cursor+i)%fxDebris.items.length,fxColor);
  fxDebris.mesh.instanceColor.needsUpdate=true;
}

function fxEject(kind,pos,vx,vy,vz){
  if(!fxBuilt)return;
  const floor=fxFloorBelow(pos.x,pos.y,pos.z);
  if(kind==='pompe')fxBody(fxShells,pos,vx,vy,vz,4,1,floor,.3);
  else fxBody(fxBrass,pos,vx,vy,vz,3.5,kind==='fusil'?1.35:1,floor,.45);
}

function fxSmoke(x,y,z,vx,vy,vz,amount){
  if(!fxBuilt)return;
  for(let i=0;i<amount;i++){
    fxEmit(fxDust,x,y,z,vx*(.3+fxRand())+fxSpread(.12),vy*(.3+fxRand())+.08+fxSpread(.1),vz*(.3+fxRand())+fxSpread(.12),
      .5+fxRand()*.6,.015,.13+fxRand()*.1,.5,.5,.52,.13,3,-.25);
  }
}

function fxTracer(from,to){
  if(!fxBuilt)return;
  const t=fxTracers.items[fxTracers.cursor];
  fxTracers.cursor=(fxTracers.cursor+1)%fxTracers.items.length;
  t.from.copy(from);
  t.dir.subVectors(to,from);
  t.length=t.dir.length();
  if(t.length<2.5)return;
  t.dir.divideScalar(t.length);
  t.head=1.2;
  fxTracers.mesh.visible=true;
}

function fxUpdateTracers(dt){
  if(!fxTracers.mesh.visible)return;
  let alive=0;
  for(let i=0;i<fxTracers.items.length;i++){
    const t=fxTracers.items[i];
    if(t.head<0){fxTracers.mesh.setMatrixAt(i,fxZero);continue;}
    const length=Math.min(2.2,t.head,t.length);
    const head=Math.min(t.head,t.length);
    fxP.copy(t.from).addScaledVector(t.dir,head-length*.5);
    fxM.compose(fxP,fxQ.setFromUnitVectors(fxZ,t.dir),fxS.set(1,1,length));
    fxTracers.mesh.setMatrixAt(i,fxM);
    t.head+=190*dt;
    if(t.head>t.length+1.5)t.head=-1;
    alive++;
  }
  fxTracers.mesh.instanceMatrix.needsUpdate=true;
  if(!alive)fxTracers.mesh.visible=false;
}

function fxBuild(){
  if(fxBuilt||!Game.scene)return;
  fxGroup=new THREE.Group();
  fxGroup.name='combat-effets';
  fxGroup.userData.noReflect=true;
  fxGroup.visible=Game.mode==='combat';
  fxHoles=fxDecalMesh(fxHoleTexture(),fxMaxDecals,.9);
  fxStains=fxDecalMesh(fxStainTexture(),fxMaxStains,.35);
  fxHoles.visible=fxStains.visible=false;
  fxDust=fxParticles(160,false);
  fxGlow=fxParticles(48,true);
  fxDebris=fxBodies(new THREE.TetrahedronGeometry(.014),new THREE.MeshStandardMaterial({roughness:.85}),140,true);
  const brassProfile=[[0,-.0095],[.0052,-.0095],[.0052,-.0075],[.0044,-.0068],[.0048,-.006],[.0048,.0095],[.004,.0095],[.0038,0],[0,0]].map((p)=>new THREE.Vector2(p[0],p[1]));
  fxBrass=fxBodies(new THREE.LatheGeometry(brassProfile,10),new THREE.MeshStandardMaterial({color:0xc8a056,metalness:.9,roughness:.32}),40,false);
  const hull=new THREE.CylinderGeometry(.0098,.0098,.046,12);
  hull.translate(0,.011,0);
  const head=new THREE.CylinderGeometry(.0104,.0104,.016,12);
  head.translate(0,-.02,0);
  hull.clearGroups();head.clearGroups();
  const paint=(geometry,r,g,b)=>{
    const data=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<data.length;i+=3){data[i]=r;data[i+1]=g;data[i+2]=b;}
    geometry.setAttribute('color',new THREE.BufferAttribute(data,3));
  };
  paint(hull,.36,.025,.02);paint(head,.6,.4,.12);
  fxShells=fxBodies(THREE.BufferGeometryUtils.mergeGeometries([hull,head]),new THREE.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.45}),16,false);
  const tracerGeometry=new THREE.BoxGeometry(.007,.007,1);
  const tracerMaterial=new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,1.5,.6),transparent:true,opacity:.4,blending:THREE.AdditiveBlending,depthWrite:false});
  tracerMaterial.userData.noReflect=true;
  const tracers=new THREE.InstancedMesh(tracerGeometry,tracerMaterial,24);
  tracers.userData.noReflect=true;
  tracers.frustumCulled=false;
  tracers.visible=false;
  const items=[];
  for(let i=0;i<24;i++){items.push({from:new THREE.Vector3(),dir:new THREE.Vector3(),head:-1,length:0});tracers.setMatrixAt(i,fxZero);}
  fxTracers={mesh:tracers,items,cursor:0};
  fxGroup.add(fxHoles,fxStains,fxDust.mesh,fxGlow.mesh,fxDebris.mesh,fxBrass.mesh,fxShells.mesh,fxTracers.mesh);
  Game.scene.add(fxGroup);
  fxCollectStatic();
  if(Game.renderer){Game.renderer.initTexture(fxHoles.material.map);Game.renderer.initTexture(fxStains.material.map);}
  fxBuilt=true;
}

function fxClear(){
  if(!fxBuilt)return;
  for(const mesh of [fxHoles,fxStains]){
    for(let i=0;i<mesh.instanceMatrix.count;i++)mesh.setMatrixAt(i,fxZero);
    mesh.instanceMatrix.needsUpdate=true;
    mesh.userData.used=0;
    mesh.visible=false;
  }
  fxHoleCursor=fxStainCursor=0;
  for(const pool of [fxDust,fxGlow]){
    for(const p of pool.items)p.life=0;
    pool.mesh.visible=false;
  }
  for(const pool of [fxDebris,fxBrass,fxShells]){
    for(let i=0;i<pool.items.length;i++){pool.items[i].life=0;pool.mesh.setMatrixAt(i,fxZero);}
    pool.mesh.instanceMatrix.needsUpdate=true;
    pool.mesh.visible=false;
  }
  for(const t of fxTracers.items)t.head=-1;
  fxTracers.mesh.visible=false;
}

onUpdate((dt,t,force)=>{
  if(!fxBuilt)return;
  const combat=Game.mode==='combat';
  if(fxGroup.visible!==combat){
    fxGroup.visible=combat;
    if(!combat)fxClear();
  }
  if(!combat||(Game.paused&&!force))return;
  fxLight.value=.1+.9*Math.pow(clamp(Game.brightness,0,1),1.8);
  fxUpdateParticles(fxDust,dt);
  fxUpdateParticles(fxGlow,dt);
  fxUpdateBodies(fxDebris,dt);
  fxUpdateBodies(fxBrass,dt);
  fxUpdateBodies(fxShells,dt);
  fxUpdateTracers(dt);
});

window.STATION.effects={
  blood:fxBlood,
  impact:fxEffectImpact,
  clear:fxClear,
  build:fxBuild,
  get decals(){return fxBuilt?fxHoles.userData.used||0:0;},
  get stains(){return fxBuilt?fxStains.userData.used||0:0;},
  get group(){return fxGroup;}
};
