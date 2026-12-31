// Armes en vue subjective. Repère d'une arme : -z vers l'avant, +y vers le haut, origine en haut de la poignée.
const weaponState={
  built:false,enabled:true,index:0,next:-1,phase:'pret',phaseTime:0,
  cooldown:0,trigger:false,aim:0,aimEase:0,bloom:0,spread:.012,
  reloading:false,reloadTime:0,reloadEmpty:false,shellStage:'',shellsAdded:0,shellsNeeded:0,progress:0,
  pumpTime:-1,shellIn:false,buffered:false,flashTime:0,smokeHeat:0,sprint:0,baseFov:72,fovTaken:false,
  lastYaw:0,lastPitch:0,swayX:0,swayY:0,bobAmount:0,land:0,visible:false,shots:0,stopReload:false
};
const weaponList=[
  {id:'pistolet',nom:'Pistolet Vigie 9',mag:12,magSize:12,reserve:48,reserveMax:96,unlocked:true},
  {id:'fusil',nom:'Fusil d’assaut Corvin 5',mag:30,magSize:30,reserve:90,reserveMax:180,unlocked:true},
  {id:'pompe',nom:'Fusil à pompe Bastion 12',mag:6,magSize:6,reserve:24,reserveMax:48,unlocked:true}
];
const weaponSpecs=[
  {damage:34,pellets:1,interval:.17,auto:false,hip:.011,aimMul:.18,cone:0,bloomAdd:.017,bloomMax:.07,decay:7,reload:1.55,
   pose:[.122,-.088,-.44],rot:[.035,.3,-.07],aimDist:.46,aimFov:56,vmAim:44,kickZ:.55,kickPitch:4.6,kickRoll:1.6,cam:.017,camSide:.004,flash:.8},
  {damage:26,pellets:1,interval:.1,auto:true,hip:.014,aimMul:.2,cone:0,bloomAdd:.0125,bloomMax:.065,decay:6,reload:2.25,
   pose:[.14,-.175,-.40],rot:[.015,.13,-.02],aimDist:.26,aimFov:48,vmAim:42,kickZ:.34,kickPitch:1.15,kickRoll:.9,cam:.0085,camSide:.0045,flash:1},
  {damage:14,pellets:9,interval:.82,auto:false,hip:.008,aimMul:.55,cone:.044,bloomAdd:.02,bloomMax:.04,decay:4,reload:.55,
   pose:[.135,-.162,-.43],rot:[.022,.13,-.02],aimDist:.23,aimFov:57,vmAim:45,kickZ:1.25,kickPitch:5.6,kickRoll:2.2,cam:.048,camSide:.008,flash:1.35}
];
const weaponCallbacks=new Set();
const weaponModels=[];
const weaponMats={};
const weaponUniforms={uWeaponProjection:{value:new THREE.Matrix4()},uWeaponFill:{value:.1}};
const weaponViewCamera=new THREE.PerspectiveCamera(55,16/9,.02,6);
let weaponRoot=null;
let weaponSway=null;
let weaponMuzzleLight=null;
let weaponFlashGroup=null;
const weaponSpringZ={x:0,v:0},weaponSpringPitch={x:0,v:0},weaponSpringRoll={x:0,v:0},weaponCamPitch={x:0,v:0},weaponCamYaw={x:0,v:0};
const weaponV1=new THREE.Vector3();
const weaponV2=new THREE.Vector3();
const weaponV3=new THREE.Vector3();
const weaponOrigin=new THREE.Vector3();
const weaponDir=new THREE.Vector3();
const weaponForward=new THREE.Vector3();
const weaponRight=new THREE.Vector3();
const weaponUp=new THREE.Vector3();
const weaponHitPoint=new THREE.Vector3();
const weaponMuzzleWorld=new THREE.Vector3();
const weaponDownAxis=new THREE.Vector3(0,-1,0);
const weaponEventData={};
const weaponTouches=[];
for(let i=0;i<9;i++)weaponTouches.push({z:null,zone:'',killed:false,point:new THREE.Vector3()});

function weaponEmit(name,data){
  for(const callback of weaponCallbacks)callback(name,data);
}

/* ---------- géométrie ---------- */
function weaponExtrude(points,width,bevel=.0018,holes=null,x=0){
  const trace=(path,list)=>{
    path.moveTo(-list[0][0],list[0][1]);
    for(let i=1;i<list.length;i++){
      const p=list[i];
      if(p.length===4)path.quadraticCurveTo(-p[2],p[3],-p[0],p[1]);
      else path.lineTo(-p[0],p[1]);
    }
    return path;
  };
  const shape=trace(new THREE.Shape(),points);
  if(holes)for(const hole of holes)shape.holes.push(trace(new THREE.Path(),hole));
  const depth=Math.max(.0002,width-2*bevel);
  const geometry=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:2,curveSegments:8});
  geometry.translate(0,0,-depth/2);
  geometry.rotateY(Math.PI/2);
  geometry.translate(x,0,0);
  return weaponCrease(geometry);
}

// Profil dans le plan x,y extrudé le long de z (garde-main à pans).
function weaponExtrudeZ(points,z0,z1,bevel=.0015){
  const shape=new THREE.Shape(points.map((p)=>new THREE.Vector2(p[0],p[1])));
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:z1-z0-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:2});
  geometry.translate(0,0,z0+bevel);
  return weaponCrease(geometry);
}

// Arêtes vives conservées, courbes lissées.
function weaponCrease(geometry){
  const g=geometry.index?geometry.toNonIndexed():geometry;
  const p=g.attributes.position;
  const faces=[];
  const map=new Map();
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  const keys=new Array(p.count);
  for(let i=0;i<p.count;i+=3){
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
    const n=new THREE.Vector3().subVectors(c,b).cross(a.clone().sub(b)).normalize();
    faces.push(n);
    for(let k=0;k<3;k++){
      const key=`${Math.round(p.getX(i+k)*1e5)},${Math.round(p.getY(i+k)*1e5)},${Math.round(p.getZ(i+k)*1e5)}`;
      keys[i+k]=key;
      let list=map.get(key);
      if(!list)map.set(key,list=[]);
      list.push(n);
    }
  }
  const normals=new Float32Array(p.count*3);
  const sum=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
    const face=faces[(i/3)|0];
    sum.set(0,0,0);
    for(const n of map.get(keys[i]))if(n.dot(face)>.8)sum.add(n);
    sum.normalize();
    normals[i*3]=sum.x;normals[i*3+1]=sum.y;normals[i*3+2]=sum.z;
  }
  g.setAttribute('normal',new THREE.BufferAttribute(normals,3));
  return g;
}

function weaponRound(w,h,d,r,x=0,y=0,z=0,rx=0){
  r=Math.min(r,w*.49,h*.49,d*.49);
  const geometry=new THREE.BoxGeometry(2,2,2,5,5,5);
  const p=geometry.attributes.position,n=geometry.attributes.normal;
  const half=[w/2,h/2,d/2];
  const v=[0,0,0],inner=[0,0,0];
  for(let i=0;i<p.count;i++){
    const raw=[p.getX(i),p.getY(i),p.getZ(i)];
    for(let k=0;k<3;k++){
      const t=Math.round((raw[k]+1)*2.5);
      v[k]=[-half[k],-half[k]+r*.3,-half[k]+r,half[k]-r,half[k]-r*.3,half[k]][t];
      inner[k]=clamp(v[k],-half[k]+r,half[k]-r);
    }
    const dx=v[0]-inner[0],dy=v[1]-inner[1],dz=v[2]-inner[2];
    const length=Math.hypot(dx,dy,dz)||1;
    p.setXYZ(i,inner[0]+dx/length*r,inner[1]+dy/length*r,inner[2]+dz/length*r);
    n.setXYZ(i,dx/length,dy/length,dz/length);
  }
  if(rx)geometry.rotateX(rx);
  geometry.translate(x,y,z);
  return geometry;
}

function weaponCylZ(r,z0,z1,x=0,y=0,seg=18,rFront=r){
  const geometry=new THREE.CylinderGeometry(rFront,r,z1-z0,seg);
  geometry.rotateX(-Math.PI/2);
  geometry.translate(x,y,(z0+z1)/2);
  return geometry;
}
function weaponCylX(r,x0,x1,y,z,seg=14){
  const geometry=new THREE.CylinderGeometry(r,r,x1-x0,seg);
  geometry.rotateZ(Math.PI/2);
  geometry.translate((x0+x1)/2,y,z);
  return geometry;
}
// Profil [rayon, z] de l'arrière vers l'avant, puis retour par l'âme.
function weaponLathe(profile,x=0,y=0,seg=20){
  const geometry=new THREE.LatheGeometry(profile.map((p)=>new THREE.Vector2(p[0],-p[1])),seg);
  geometry.rotateX(-Math.PI/2);
  geometry.translate(x,y,0);
  return weaponCrease(geometry);
}

// Forme souple le long d'une courbe : doigts, paumes, avant-bras, pontets.
function weaponTube(points,radii,options={}){
  const curve=new THREE.CatmullRomCurve3(points.map((p)=>new THREE.Vector3(p[0],p[1],p[2])),false,'centripetal');
  const up=new THREE.Vector3(...(options.up||[0,1,0])).normalize();
  const seg=options.seg||12,rings=options.rings||Math.max(8,(points.length-1)*7),power=2/(options.exp||2);
  const radiusAt=(u,axis)=>{
    const f=clamp(u,0,1)*(radii.length-1),i=Math.min(radii.length-2,Math.floor(f)),t=f-i;
    const a=Array.isArray(radii[i])?radii[i][axis]:radii[i];
    const b=Array.isArray(radii[i+1])?radii[i+1][axis]:radii[i+1];
    return lerp(a,b,t);
  };
  const positions=[];
  const T=new THREE.Vector3(),N=new THREE.Vector3(),B=new THREE.Vector3(),P=new THREE.Vector3();
  let count=0;
  const ring=(u,offset,scale)=>{
    curve.getPoint(u,P);curve.getTangent(u,T).normalize();
    N.copy(up).addScaledVector(T,-up.dot(T));
    if(N.lengthSq()<1e-6)N.set(1,0,0).addScaledVector(T,-T.x);
    N.normalize();B.crossVectors(T,N);
    P.addScaledVector(T,offset);
    const ra=radiusAt(u,0)*scale,rb=radiusAt(u,1)*scale;
    for(let j=0;j<seg;j++){
      const a=j/seg*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
      const cx=Math.sign(c)*Math.pow(Math.abs(c),power)*ra,sy=Math.sign(s)*Math.pow(Math.abs(s),power)*rb;
      positions.push(P.x+N.x*cx+B.x*sy,P.y+N.y*cx+B.y*sy,P.z+N.z*cx+B.z*sy);
    }
    count++;
  };
  const cap=options.cap??1;
  const startLength=Math.min(radiusAt(0,0),radiusAt(0,1))*cap,endLength=Math.min(radiusAt(1,0),radiusAt(1,1))*cap;
  for(let k=3;k>=1;k--){const a=k/3*Math.PI/2;ring(0,-Math.sin(a)*startLength,Math.max(.02,Math.cos(a)));}
  for(let i=0;i<=rings;i++)ring(i/rings,0,1);
  for(let k=1;k<=3;k++){const a=k/3*Math.PI/2;ring(1,Math.sin(a)*endLength,Math.max(.02,Math.cos(a)));}
  const index=[];
  for(let i=0;i<count-1;i++){
    for(let j=0;j<seg;j++){
      const a=i*seg+j,b=(i+1)*seg+j,c=i*seg+(j+1)%seg,d=(i+1)*seg+(j+1)%seg;
      index.push(a,c,b,c,d,b);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const weaponUvScale={wood:5,polymer:24,grip:30,steel:9,dark:9,glove:26,accent:26,sleeve:12};
function weaponBoxUv(geometry,scale){
  const p=geometry.attributes.position,n=geometry.attributes.normal;
  const uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
    const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
    let u,v;
    if(ax>=ay&&ax>=az){u=p.getZ(i);v=p.getY(i);}
    else if(ay>=az){u=p.getZ(i);v=p.getX(i);}
    else{u=p.getX(i);v=p.getY(i);}
    uv[i*2]=u*scale;uv[i*2+1]=v*scale;
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}

// Fusionne par matériau ; userData.pieces garde la place de chaque pièce pour le test de contact.
function weaponFinish(name,pieces,parent){
  const group=new THREE.Group();
  group.name=name;
  group.userData.noReflect=true;
  group.userData.pieces=[];
  const byMaterial=new Map();
  for(const piece of pieces){
    let list=byMaterial.get(piece[1]);
    if(!list)byMaterial.set(piece[1],list=[]);
    list.push(piece);
  }
  for(const [materialName,list] of byMaterial){
    const geometries=list.map((piece)=>{
      const g=piece[2].index?piece[2].toNonIndexed():piece[2];
      for(const key of Object.keys(g.attributes))if(key!=='position'&&key!=='normal')g.deleteAttribute(key);
      g.clearGroups();
      weaponBoxUv(g,weaponUvScale[materialName]||10);
      return g;
    });
    const mesh=weaponMesh(THREE.BufferGeometryUtils.mergeGeometries(geometries),weaponMats[materialName]);
    let start=0;
    for(let i=0;i<list.length;i++){
      const n=geometries[i].attributes.position.count;
      group.userData.pieces.push({name:list[i][0],mesh,start,count:n});
      start+=n;
      geometries[i].dispose();
    }
    group.add(mesh);
  }
  if(parent)parent.add(group);
  return group;
}

function weaponMesh(geometry,material){
  const mesh=new THREE.Mesh(geometry,material);
  mesh.userData.noReflect=true;
  mesh.frustumCulled=false;
  mesh.renderOrder=material.transparent?6:0;
  return mesh;
}

/* ---------- matériaux ---------- */
// Projection propre à l'arme (champ réduit) et profondeur tassée devant le décor.
function weaponShader(material,lit){
  material.userData.noReflect=true;
  material.onBeforeCompile=(shader)=>{
    shader.uniforms.uWeaponProjection=weaponUniforms.uWeaponProjection;
    shader.uniforms.uWeaponFill=weaponUniforms.uWeaponFill;
    shader.vertexShader='uniform mat4 uWeaponProjection;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      gl_Position=uWeaponProjection*mvPosition;
      gl_Position.z=gl_Position.z*.01-gl_Position.w*.99;`);
    if(lit)shader.fragmentShader='uniform float uWeaponFill;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      {
        vec3 weaponViewDir=normalize(vViewPosition);
        vec3 weaponKey=normalize(vec3(-.55,.75,.35));
        float weaponWrap=clamp(dot(normal,weaponKey)*.55+.45,0.0,1.0);
        float weaponRim=pow(1.0-clamp(dot(normal,weaponViewDir),0.0,1.0),3.0);
        float weaponSpec=pow(max(dot(reflect(-weaponViewDir,normal),weaponKey),0.0),14.0);
        outgoingLight+=uWeaponFill*((diffuseColor.rgb*.9+.012)*weaponWrap*weaponWrap+vec3(.55,.66,.8)*(weaponRim*.09+weaponSpec*.09));
      }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>lit?'weapon-lit-v1':'weapon-flat-v1';
  return material;
}

function weaponNoiseCanvas(size,draw){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  draw(canvas.getContext('2d',{willReadFrequently:true}),size);
  return canvas;
}
function weaponTexture(canvas,color){
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
  texture.anisotropy=8;
  return texture;
}

function weaponMakeMaterials(){
  const rng=makeRng(0x91e3);
  const grain=weaponNoiseCanvas(128,(g,s)=>{
    const image=g.createImageData(s,s);
    for(let y=0;y<s;y++)for(let x=0;x<s;x++){
      const o=(y*s+x)*4,v=128+(tileNoise(x/2,y/2,64,5)-.5)*150+(rng()-.5)*50;
      image.data[o]=image.data[o+1]=image.data[o+2]=v;image.data[o+3]=255;
    }
    g.putImageData(image,0,0);
  });
  const wear=weaponNoiseCanvas(256,(g,s)=>{
    const image=g.createImageData(s,s);
    for(let y=0;y<s;y++)for(let x=0;x<s;x++){
      const o=(y*s+x)*4,v=205+(tileNoiseOctaves(x/32,y/32,8,3,11)-.5)*120+(rng()-.5)*18;
      image.data[o]=image.data[o+1]=image.data[o+2]=clamp(v,0,255);image.data[o+3]=255;
    }
    g.putImageData(image,0,0);
    for(let i=0;i<90;i++){
      g.strokeStyle=`rgba(${rng()<.6?120:255},${rng()<.6?120:255},180,.35)`;
      g.lineWidth=.6;
      const x=rng()*s,y=rng()*s,a=rng()*.5-.25,l=4+rng()*26;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();
    }
  });
  const wood=weaponNoiseCanvas(256,(g,s)=>{
    const image=g.createImageData(s,s);
    for(let y=0;y<s;y++)for(let x=0;x<s;x++){
      const o=(y*s+x)*4;
      const warp=tileNoiseOctaves(x/64,y/32,4,3,23)*26;
      const ring=Math.pow(.5+.5*Math.sin((y+warp)*Math.PI*2/19.7+tileNoise(x/16,y/16,16,3)*2),2);
      const fine=tileNoise(x/8,y/1.4,32,7)-.5;
      const t=clamp(.62-ring*.4+fine*.45+(tileNoise(x/40,y/40,6.4,9)-.5)*.3,0,1);
      image.data[o]=52+t*92;image.data[o+1]=24+t*50;image.data[o+2]=12+t*24;image.data[o+3]=255;
    }
    g.putImageData(image,0,0);
  });
  const weave=weaponNoiseCanvas(128,(g,s)=>{
    const image=g.createImageData(s,s);
    for(let y=0;y<s;y++)for(let x=0;x<s;x++){
      const o=(y*s+x)*4,v=120+(((x>>1)+(y>>1))&1?40:-25)+(rng()-.5)*70+(tileNoise(x/16,y/16,8,41)-.5)*90;
      image.data[o]=image.data[o+1]=image.data[o+2]=clamp(v,0,255);image.data[o+3]=255;
    }
    g.putImageData(image,0,0);
  });
  const normalOf=(canvas,force)=>{
    const result=heightToNormal(canvas,force);
    const texture=result.isTexture?result:weaponTexture(result,false);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    return texture;
  };
  const grainNormal=normalOf(grain,1.6),weaveNormal=normalOf(weave,1.4);
  const wearMap=weaponTexture(wear,false),woodMap=weaponTexture(wood,true);
  const make=(params,scale)=>{
    const material=weaponShader(new THREE.MeshStandardMaterial(params),true);
    material.envMap=Game.scene.environment;
    material.userData.envScale=scale;
    if(params.normalMap)material.normalScale.set(.45,.45);
    return material;
  };
  weaponMats.steel=make({color:0x4a4f57,metalness:.92,roughness:.46,roughnessMap:wearMap},1.15);
  weaponMats.dark=make({color:0x25282d,metalness:.75,roughness:.6,roughnessMap:wearMap},1);
  weaponMats.bright=make({color:0x9a9da2,metalness:1,roughness:.3,roughnessMap:wearMap},1);
  weaponMats.polymer=make({color:0x222427,metalness:0,roughness:.62,normalMap:grainNormal},.75);
  weaponMats.grip=make({color:0x16171a,metalness:0,roughness:.86,normalMap:grainNormal},.6);
  weaponMats.grip.normalScale.set(1,1);
  weaponMats.wood=make({map:woodMap,metalness:0,roughness:.42},.6);
  weaponMats.bore=make({color:0x040405,metalness:0,roughness:1},.02);
  weaponMats.brass=make({color:0xc69a4e,metalness:.95,roughness:.34},1);
  weaponMats.red=make({color:0x8c1612,metalness:0,roughness:.45},.8);
  weaponMats.glove=make({color:0x453d33,metalness:0,roughness:.74,normalMap:weaveNormal},.55);
  weaponMats.accent=make({color:0x6e5a45,metalness:0,roughness:.68,normalMap:grainNormal},.55);
  weaponMats.sleeve=make({color:0x303a37,metalness:0,roughness:.94,normalMap:weaveNormal},.45);
  weaponMats.dot=make({color:0x101510,emissive:0x7dffa8,emissiveIntensity:.85,roughness:.6},.3);
  for(const texture of [grainNormal,weaveNormal,wearMap,woodMap])Game.renderer.initTexture(texture);
}

/* ---------- mains ---------- */
const weaponSide=(x)=>x<0?-1:1;

function weaponFinger(list,name,points,r){
  const n=points.length;
  const radii=points.map((p,i)=>r*(1.08-.24*i/(n-1))*(i%2?1.07:1));
  list.push([name,'glove',weaponTube(points,radii,{seg:10,up:[0,1,0],rings:(n-1)*6})]);
}

function weaponPatch(list,name,a,b,r){
  list.push([name,'accent',weaponTube([a,b],[r,r],{seg:8,rings:4})]);
}

// Avant-bras orienté chaque image vers un coude situé sous l'écran.
function weaponArm(parent,wrist,side){
  const arm=new THREE.Group();
  arm.position.set(wrist[0],wrist[1],wrist[2]);
  const pieces=[];
  pieces.push(['poignet','glove',weaponTube([[0,.008,0],[0,-.025,0],[0,-.062,0]],[.0255,.0265,.029],{seg:16,up:[0,0,1]})]);
  pieces.push(['bande de serrage','accent',weaponTube([[0,-.034,0],[0,-.052,0]],[.0295,.0305],{seg:16,up:[0,0,1],cap:.3})]);
  pieces.push(['revers','sleeve',weaponTube([[0,-.058,0],[0,-.085,0]],[.037,.0385],{seg:18,up:[0,0,1],cap:.35})]);
  pieces.push(['manche','sleeve',weaponTube([[0,-.07,0],[.003,-.13,.002],[-.002,-.19,-.002],[.003,-.27,.002],[0,-.38,0],[0,-.55,0]],[.033,.038,.036,.044,.048,.055],{seg:18,up:[0,0,1],rings:40})]);
  for(let i=0;i<3;i++){
    const y=-.105-i*.052,r=.0355+i*.004;
    pieces.push([`pli ${i}`,'sleeve',weaponTube([[-r*.7,y+.008,r*.55],[0,y,r*.93],[r*.75,y-.012,r*.5]],[.004,.006,.004],{seg:8})]);
  }
  const mesh=weaponFinish('avant-bras',pieces,arm);
  mesh.userData.arm=true;
  parent.add(arm);
  arm.userData.side=side;
  arm.userData.wrist=true;
  return arm;
}

function weaponHand(parent,name,pieces,wrist,side){
  const hand=weaponFinish(name,pieces,parent);
  hand.userData.arm=weaponArm(hand,wrist,side);
  return hand;
}

// Main sur une poignée : doigts autour de la section, index sur la détente, pouce de l'autre côté.
function weaponGripHand(parent,grip,data){
  const pieces=[];
  const point=(s,px,pf)=>[px,grip.top[1]+grip.axis[1]*s+grip.front[1]*pf,grip.top[2]+grip.axis[2]*s+grip.front[2]*pf];
  const hx=grip.hx,hz=grip.hz;
  data.fingers.forEach((finger,i)=>{
    const s=finger[0],r=finger[1],o=r*.82;
    weaponFinger(pieces,`doigt ${i}`,[
      point(s,hx+o,-hz*.45),point(s,hx+o+.002,hz*.55),point(s,hx*.55+o*.8,hz+o*.9),
      point(s,-hx*.35,hz+o),point(s,-(hx+o*.85),hz*.7),point(s,-(hx+o*.8),hz*.12)
    ],r);
  });
  weaponPatch(pieces,'renfort des phalanges',point(data.fingers[0][0]-.004,hx+.0155,hz*.45),point(data.fingers[2][0]+.002,hx+.0145,hz*.4),.0048);
  weaponFinger(pieces,'index',data.index,.0088);
  pieces.push(['paume','glove',weaponTube(data.palm,[[.024,.021],[.031,.018],[.039,.014],[.033,.0105]],{up:[0,1,0],seg:16,exp:2.5})]);
  pieces.push(['creux de la main','glove',weaponTube(data.web,[.015,.0125,.0105],{seg:12})]);
  weaponFinger(pieces,'pouce',data.thumb,.0103);
  weaponPatch(pieces,'renfort de paume',data.patch[0],data.patch[1],.0075);
  return weaponHand(parent,'main droite',pieces,data.wrist,1);
}

// Main gauche sous un garde-main rond (rayon R, centre y=cy).
function weaponForeHand(parent,cy,R,z,wrist,name){
  const pieces=[];
  const at=(deg,radius,zz)=>[Math.cos(deg*Math.PI/180)*radius,cy+Math.sin(deg*Math.PI/180)*radius,zz];
  for(let i=0;i<4;i++){
    const zz=z-.028+i*.0188,r=i===3?.0094:(i===0?.0088:.0097),o=R+r*.72;
    weaponFinger(pieces,`doigt ${i}`,[at(222,o+.002,zz),at(265,o,zz),at(310,o,zz-.001),at(352,o,zz-.002),at(28+(i===3?-8:0),o-.001,zz-.003)],r);
  }
  const P=R+.008;
  pieces.push(['paume','glove',weaponTube([at(218,P,z-.034),at(214,P+.003,z),at(216,P+.002,z+.032)],[[.014,.017],[.016,.021],[.015,.02]],{up:[.7,.7,0],seg:14,exp:2.4})]);
  pieces.push(['talon de la main','glove',weaponTube([at(214,P,z+.012),[-.046,cy-.047,z+.047],wrist],[[.021,.019],[.027,.022],[.027,.025]],{up:[.6,.8,0],seg:14})]);
  weaponFinger(pieces,'pouce',[at(208,R+.012,z+.026),at(172,R+.007,z+.008),at(148,R+.006,z-.018),at(138,R+.005,z-.042)],.0105);
  weaponPatch(pieces,'renfort des phalanges',at(225,R+.018,z-.028),at(225,R+.018,z+.028),.0045);
  return weaponHand(parent,name,pieces,wrist,-1);
}

/* ---------- détails communs ---------- */
function weaponScrew(pieces,name,x,y,z,r=.0032){
  const s=weaponSide(x);
  pieces.push([`${name}`,'bright',weaponCylX(r,Math.min(x,x+s*.0014),Math.max(x,x+s*.0014),y,z,12)]);
  pieces.push([`${name} fente`,'bore',weaponRound(.0006,r*1.6,r*.38,.0002,x+s*.0015,y,z,.6)]);
}

/* ---------- pistolet ---------- */
function weaponBuildPistol(){
  const model={group:new THREE.Group(),muzzle:new THREE.Vector3(0,.0245,-.129),eject:new THREE.Vector3(.017,.031,-.022),sightY:.0485,rearZ:.052,frontZ:-.113};
  const body=[];
  // Carcasse et poignée en polymère.
  body.push(['carcasse','polymer',weaponExtrude([[-.116,-.001],[-.116,.012],[.062,.012],[.074,.006],[.062,.001],[.052,-.012],[-.004,-.012],[-.012,-.004],[-.060,-.007],[-.112,-.007]],.0285,.0022)]);
  body.push(['rail bas','polymer',weaponRound(.022,.006,.05,.0012,0,-.0085,-.085)]);
  for(let i=0;i<3;i++)body.push([`cran du rail ${i}`,'dark',weaponRound(.0232,.0018,.0046,.0005,0,-.011,-.100+i*.013)]);
  body.push(['poignée','polymer',weaponExtrude([[-.004,.002],[.0005,-.012,-.008,-.004],[.0165,-.097],[.072,-.092],[.066,-.05,.064,-.07],[.059,-.014,.06,-.03],[.074,.005,.058,.0],[.05,.009]],.0305,.0048)]);
  for(const side of [-1,1]){
    body.push([`plaquette ${side}`,'grip',weaponExtrude([[.008,-.018],[.023,-.087],[.062,-.084],[.052,-.02]],.003,.0011,null,side*.0151)]);
    weaponScrew(body,`axe ${side}`,side*.0142,.002,-.026,.0028);
  }
  for(let i=0;i<5;i++)body.push([`strie de poignée ${i}`,'grip',weaponRound(.022,.0042,.004,.0012,0,-.026-i*.0138,.0032+i*.0031,-.21)]);
  body.push(['pontet','polymer',weaponExtrude([[-.062,-.004],[-.058,-.034,-.064,-.028],[-.044,-.040,-.054,-.040],[-.006,-.038],[.006,-.022,.004,-.036],[.004,-.004]],.0125,.0022,
    [[[-.053,-.006],[-.050,-.029,-.054,-.026],[-.043,-.033,-.048,-.033],[-.010,-.031],[-.002,-.022,-.002,-.030],[-.004,-.006]]])]);
  body.push(['détente','dark',weaponExtrude([[-.022,-.003],[-.024,-.017,-.028,-.010],[-.015,-.029,-.022,-.024],[-.011,-.027],[-.017,-.016,-.017,-.022],[-.013,-.003]],.0075,.0012)]);
  body.push(['arrêtoir de culasse','steel',weaponRound(.0028,.0055,.026,.001,-.0148,.0062,.004)]);
  body.push(['arrêtoir strié','steel',weaponRound(.0042,.0062,.007,.001,-.0152,.0072,.015)]);
  body.push(['poussoir de chargeur','steel',weaponCylX(.005,-.0175,-.013,-.012,.006)]);
  body.push(['levier de démontage','dark',weaponRound(.0302,.005,.008,.001,0,.0045,-.05)]);
  body.push(['tige guide','steel',weaponCylZ(.0052,-.1225,-.11,0,.0105)]);
  const bodyGroup=weaponFinish('corps',body,model.group);

  const slide=[];
  slide.push(['culasse','steel',weaponExtrude([[-.122,.012],[-.122,.031],[-.114,.041],[.058,.041],[.062,.035],[.062,.012]],.0288,.0036)]);
  slide.push(['canon','bright',weaponLathe([[.0078,-.10],[.0078,-.1262],[.0072,-.1272],[.0047,-.1272],[.0046,-.11],[0,-.11]],0,.0262)]);
  slide.push(['âme','bore',weaponCylZ(.0046,-.114,-.108,0,.0262)]);
  slide.push(['fenêtre d’éjection','bore',weaponRound(.003,.016,.044,.001,.0138,.0325,-.022)]);
  slide.push(['chambre','bright',weaponRound(.0022,.0125,.033,.001,.0145,.0325,-.025)]);
  slide.push(['extracteur','dark',weaponRound(.0022,.0045,.018,.0008,.0147,.027,.012)]);
  for(const side of [-1,1])for(let i=0;i<7;i++){
    slide.push([`strie arrière ${side} ${i}`,'dark',weaponRound(.0017,.022,.0021,.0007,side*.0144,.0262,.022+i*.0052,.16)]);
    if(i<4)slide.push([`strie avant ${side} ${i}`,'dark',weaponRound(.0016,.017,.0021,.0007,side*.0143,.0235,-.104+i*.0052,.16)]);
  }
  slide.push(['talon','dark',weaponRound(.021,.02,.0024,.0008,0,.025,.0625)]);
  // Organes de visée : sommets alignés sur sightY.
  slide.push(['embase de hausse','dark',weaponRound(.022,.0042,.012,.001,0,.0425,.052)]);
  for(const side of [-1,1]){
    slide.push([`oreille de hausse ${side}`,'dark',weaponRound(.0072,.0056,.0075,.0008,side*.0062,.0457,.052)]);
    slide.push([`point de hausse ${side}`,'dot',weaponCylZ(.0013,.0553,.0562,side*.0058,.0453,10)]);
  }
  slide.push(['embase de guidon','dark',weaponRound(.009,.003,.014,.0008,0,.0416,-.111)]);
  slide.push(['guidon','dark',weaponRound(.0032,.0074,.007,.0005,0,.0448,-.113)]);
  slide.push(['point de guidon','dot',weaponCylZ(.0012,-.1098,-.109,0,.0462,10)]);
  const slideGroup=weaponFinish('culasse mobile',slide,model.group);

  const mag=[];
  mag.push(['corps du chargeur','dark',weaponExtrude([[.010,-.004],[.028,-.094],[.063,-.091],[.047,-.004]],.022,.002)]);
  mag.push(['semelle','polymer',weaponExtrude([[.012,-.093],[.016,-.104],[.076,-.099],[.072,-.090]],.032,.003)]);
  mag.push(['cartouche du dessus','brass',weaponCylZ(.0052,.016,.038,0,-.001,12,.0038)]);
  for(let i=0;i<4;i++)mag.push([`témoin ${i}`,'brass',weaponCylX(.0018,-.0115,-.0105,-.024-i*.016,.0325+i*.0045,8)]);
  const magGroup=weaponFinish('chargeur',mag,model.group);

  const grip={top:[0,0,.0265],axis:[0,-.978,.208],front:[0,-.208,-.978],hx:.0153,hz:.030};
  weaponGripHand(bodyGroup,grip,{
    fingers:[[.047,.0098],[.0652,.0094],[.0822,.0083]],
    index:[[.022,-.034,.046],[.0235,-.024,.012],[.019,-.0195,-.017],[.009,-.02,-.033],[-.004,-.021,-.034]],
    palm:[[.034,-.082,.128],[.028,-.064,.092],[.023,-.052,.062],[.022,-.046,.038]],
    web:[[.02,-.024,.068],[.003,-.012,.075],[-.013,-.014,.064]],
    thumb:[[.002,-.012,.078],[-.017,-.006,.062],[-.0225,-.004,.034],[-.0215,-.001,.006]],
    patch:[[.033,-.066,.094],[.031,-.052,.066]],
    wrist:[.036,-.088,.138]
  });
  // Main gauche en appui, doigts refermés sur ceux de la droite.
  const left=[];
  const point=(s,px,pf)=>[px,grip.top[1]+grip.axis[1]*s+grip.front[1]*pf,grip.top[2]+grip.axis[2]*s+grip.front[2]*pf];
  const hx=grip.hx+.014,hz=grip.hz+.014;
  [[.043,.0092],[.0595,.0096],[.0763,.0091],[.092,.0083]].forEach((finger,i)=>{
    const s=finger[0],r=finger[1],o=r*.7;
    weaponFinger(left,`doigt ${i}`,[
      point(s,-grip.hx-.011,-.012),point(s,-grip.hx-.01,.022),point(s,-.012,hz+o*.8),
      point(s,.008,hz+o),point(s,hx+o*.55,hz*.72),point(s,hx+o*.4,.004)
    ],r);
  });
  left.push(['paume','glove',weaponTube([[-.052,-.098,.098],[-.036,-.07,.068],[-.027,-.055,.042],[-.025,-.052,.02]],[[.024,.02],[.031,.017],[.037,.013],[.03,.012]],{up:[0,1,0],seg:16,exp:2.5})]);
  weaponFinger(left,'pouce',[[-.03,-.04,.062],[-.0245,-.02,.03],[-.022,-.016,-.002],[-.019,-.015,-.028]],.0102);
  weaponPatch(left,'renfort de paume',[-.049,-.074,.072],[-.04,-.058,.042],.007);
  model.support=weaponHand(bodyGroup,'main gauche',left,[-.06,-.11,.106],-1);

  const held=[];
  for(let i=0;i<3;i++){
    const z=.03+i*.018;
    weaponFinger(held,`doigt ${i}`,[[-.024,-.116,z],[-.004,-.1145,z-.002],[.015,-.108,z-.003],[.0205,-.095,z-.004],[.017,-.084,z-.005]],.0092);
  }
  held.push(['paume','glove',weaponTube([[-.052,-.162,.1],[-.03,-.132,.072],[-.012,-.117,.052],[-.008,-.114,.028]],[[.024,.02],[.028,.016],[.032,.0125],[.027,.011]],{up:[1,.3,0],seg:14,exp:2.4})]);
  weaponFinger(held,'pouce',[[-.022,-.122,.074],[-.023,-.101,.064],[-.0205,-.087,.052],[-.017,-.078,.044]],.0102);
  model.magHand=weaponHand(magGroup,'main au chargeur',held,[-.06,-.174,.11],-1);
  Object.assign(model,{body:bodyGroup,slide:slideGroup,mag:magGroup,magDrop:new THREE.Vector3(0,-.978,.208),supportToMag:new THREE.Vector3(.005,-.065,.005)});
  return model;
}

/* ---------- fusil d'assaut ---------- */
function weaponBuildRifle(){
  const model={group:new THREE.Group(),muzzle:new THREE.Vector3(0,.022,-.655),eject:new THREE.Vector3(.026,.032,-.06),sightY:.1,rearZ:.035,frontZ:-.425};
  const body=[];
  body.push(['boîtier supérieur','dark',weaponExtrude([[-.212,.012],[-.212,.052],[-.200,.058],[.07,.058],[.088,.044],[.088,.012]],.040,.0042)]);
  body.push(['carcasse','steel',weaponExtrude([[-.108,.015],[-.108,-.038],[-.100,-.044],[-.036,-.040],[-.030,-.014],[.070,-.012],[.090,.000],[.090,.015]],.034,.0028)]);
  body.push(['lèvre du puits','dark',weaponRound(.038,.009,.078,.002,0,-.039,-.070)]);
  body.push(['poignée','polymer',weaponExtrude([[.008,-.006],[.018,-.030,.006,-.020],[.043,-.110],[.088,-.102],[.072,-.050,.074,-.072],[.062,-.008,.064,-.030]],.029,.0055)]);
  for(const side of [-1,1]){
    body.push([`grain de poignée ${side}`,'grip',weaponExtrude([[.026,-.035],[.046,-.096],[.074,-.092],[.058,-.035]],.003,.0011,null,side*.0143)]);
    weaponScrew(body,`goupille avant ${side}`,side*.0168,.001,-.094);
    weaponScrew(body,`goupille arrière ${side}`,side*.0168,.003,.064);
    weaponScrew(body,`axe de marteau ${side}`,side*.0168,.000,-.008,.0024);
  }
  body.push(['pontet','steel',weaponExtrude([[-.036,-.012],[-.034,-.040,-.040,-.034],[-.022,-.047,-.030,-.047],[.012,-.046],[.024,-.030,.022,-.044],[.022,-.010]],.010,.0018,
    [[[-.028,-.014],[-.026,-.036,-.030,-.033],[-.019,-.040,-.023,-.040],[.009,-.039],[.016,-.030,.015,-.038],[.015,-.014]]])]);
  body.push(['détente','dark',weaponExtrude([[-.003,-.011],[-.006,-.024,-.010,-.018],[.003,-.036,-.004,-.031],[.007,-.034],[.001,-.023,.001,-.029],[.006,-.011]],.007,.0011)]);
  body.push(['sélecteur','steel',weaponCylX(.0062,-.0205,-.0165,-.001,.038)]);
  body.push(['levier de sélecteur','steel',weaponRound(.003,.0045,.022,.001,-.021,-.001,.029,.3)]);
  body.push(['bouton de chargeur','steel',weaponCylX(.0052,.016,.0198,-.008,-.028)]);
  body.push(['fenêtre d’éjection','bore',weaponRound(.004,.022,.072,.0015,.0188,.033,-.060)]);
  body.push(['déflecteur','dark',weaponRound(.009,.02,.012,.0025,.0215,.033,-.014)]);
  body.push(['volet','steel',weaponRound(.003,.018,.074,.001,.021,.012,-.060,0)]);
  body.push(['poussoir d’assistance','dark',weaponCylZ(.0085,.022,.048,.0195,.034,14,.0075)]);
  body.push(['glissière du levier','bore',weaponRound(.003,.006,.075,.001,-.0192,.036,.004)]);
  // Rail supérieur.
  body.push(['rail','dark',weaponRound(.022,.008,.286,.0012,0,.0605,-.066)]);
  for(let i=0;i<22;i++)body.push([`dent du rail ${i}`,'dark',weaponRound(.0232,.0042,.0064,.0008,0,.066,-.200+i*.0128)]);
  // Garde-main à pans et évents.
  const octagon=[[-.013,-.012],[.013,-.012],[.028,.004],[.028,.031],[.015,.050],[-.015,.050],[-.028,.031],[-.028,.004]];
  body.push(['garde-main','polymer',weaponExtrudeZ(octagon,-.452,-.212,.003)]);
  body.push(['bague arrière','dark',weaponExtrudeZ(octagon.map((p)=>[p[0]*1.08,(p[1]-.019)*1.08+.019]),-.224,-.208,.002)]);
  body.push(['bague avant','dark',weaponExtrudeZ(octagon.map((p)=>[p[0]*1.05,(p[1]-.019)*1.05+.019]),-.462,-.447,.002)]);
  for(const side of [-1,1])for(let i=0;i<5;i++){
    body.push([`évent ${side} ${i}`,'bore',weaponRound(.0016,.0085,.026,.0007,side*.0277,.018,-.424+i*.040)]);
    body.push([`évent bas ${side} ${i}`,'bore',weaponRound(.0014,.006,.026,.0006,side*.0215,-.0035,-.424+i*.040,0)]);
  }
  body.push(['rail du garde-main','dark',weaponRound(.019,.007,.232,.001,0,.0535,-.331)]);
  for(let i=0;i<16;i++)body.push([`dent avant ${i}`,'dark',weaponRound(.0205,.004,.0066,.0008,0,.0585,-.435+i*.0138)]);
  body.push(['canon','steel',weaponCylZ(.0098,-.605,-.44,0,.022)]);
  body.push(['bloc de gaz','dark',weaponRound(.024,.032,.024,.004,0,.029,-.478)]);
  body.push(['tube de gaz','steel',weaponCylZ(.0045,-.475,-.445,0,.042)]);
  body.push(['frein de bouche','dark',weaponLathe([[.0098,-.598],[.0138,-.602],[.0138,-.652],[.0118,-.656],[.0062,-.656],[.006,-.63],[0,-.63]],0,.022)]);
  for(let i=0;i<3;i++)for(const side of [-1,1])body.push([`fente du frein ${side} ${i}`,'bore',weaponRound(.002,.009,.0065,.0008,side*.0133,.022,-.643+i*.014)]);
  // Crosse.
  body.push(['tube de crosse','dark',weaponCylZ(.0155,.082,.245,0,.028)]);
  body.push(['écrou de crosse','steel',weaponCylZ(.0205,.086,.100,0,.028,10)]);
  body.push(['crosse','polymer',weaponExtrude([[.150,.046],[.300,.048],[.310,.038],[.310,-.072],[.292,-.078],[.228,-.022,.262,-.030],[.150,.006]],.036,.006)]);
  body.push(['plaque de couche','grip',weaponExtrude([[.305,.046],[.320,.040],[.320,-.074],[.305,-.079]],.038,.005)]);
  // Œilleton arrière : centre à sightY.
  body.push(['embase d’œilleton','dark',weaponRound(.026,.012,.026,.002,0,.072,.035)]);
  body.push(['montant d’œilleton','dark',weaponRound(.008,.02,.008,.0015,0,.083,.035)]);
  body.push(['œilleton','dark',(()=>{const g=new THREE.TorusGeometry(.0092,.0024,10,28);g.translate(0,.1,.035);return g;})()]);
  for(const side of [-1,1]){
    body.push([`joue de hausse ${side}`,'dark',weaponExtrude([[.022,.074],[.028,.103],[.042,.103],[.048,.074]],.0032,.001,null,side*.0135)]);
    body.push([`molette ${side}`,'steel',weaponCylX(.0055,Math.min(side*.0145,side*.019),Math.max(side*.0145,side*.019),.078,.035)]);
  }
  // Guidon.
  body.push(['embase de guidon','dark',weaponRound(.024,.014,.028,.002,0,.064,-.425)]);
  body.push(['pied de guidon','dark',weaponRound(.0075,.019,.008,.001,0,.0775,-.425)]);
  body.push(['lame de guidon','dark',weaponRound(.0026,.016,.004,.0004,0,.092,-.425)]);
  body.push(['point de guidon','dot',weaponCylZ(.00085,-.4232,-.4224,0,.0988,8)]);
  for(const side of [-1,1])body.push([`protège-guidon ${side}`,'dark',weaponExtrude([[-.437,.068],[-.432,.106],[-.420,.106],[-.413,.068]],.0028,.001,null,side*.0105)]);
  const bodyGroup=weaponFinish('corps',body,model.group);

  const bolt=[];
  bolt.push(['porte-culasse','bright',weaponRound(.003,.016,.06,.0012,.0196,.033,-.060)]);
  bolt.push(['tête de culasse','steel',weaponCylZ(.0052,-.092,-.076,.0188,.033,10)]);
  const boltGroup=weaponFinish('culasse mobile',bolt,model.group);

  const charge=[];
  charge.push(['tige d’armement','steel',weaponRound(.012,.0055,.012,.0015,-.0235,.036,.034)]);
  charge.push(['bouton d’armement','steel',weaponRound(.014,.012,.016,.004,-.034,.036,.034)]);
  const chargeGroup=weaponFinish('levier d’armement',charge,model.group);

  const mag=[];
  mag.push(['corps du chargeur','steel',weaponExtrude([[-.100,.004],[-.100,-.04],[-.134,-.158,-.106,-.104],[-.074,-.178],[-.040,-.04,-.044,-.104],[-.040,.004]],.0245,.0028)]);
  for(const side of [-1,1])for(let i=0;i<3;i++)mag.push([`nervure ${side} ${i}`,'dark',weaponExtrude([[-.090+i*.017,-.050],[-.109+i*.017,-.142],[-.103+i*.017,-.144],[-.084+i*.017,-.050]],.002,.0007,null,side*.0125)]);
  mag.push(['semelle','polymer',weaponExtrude([[-.140,-.153],[-.073,-.176],[-.075,-.190],[-.145,-.166]],.030,.003)]);
  mag.push(['cartouche du dessus','brass',weaponCylZ(.0048,-.082,-.048,0,.006,12,.003)]);
  const magGroup=weaponFinish('chargeur',mag,model.group);

  const grip={top:[0,-.012,.036],axis:[0,-.962,.273],front:[0,-.273,-.962],hx:.0147,hz:.0262};
  weaponGripHand(bodyGroup,grip,{
    fingers:[[.043,.0099],[.0612,.0095],[.0782,.0084]],
    index:[[.022,-.044,.058],[.0235,-.034,.026],[.018,-.0285,.002],[.008,-.028,-.0125],[-.005,-.029,-.0135]],
    palm:[[.036,-.1,.142],[.03,-.077,.103],[.023,-.064,.073],[.022,-.058,.052]],
    web:[[.02,-.03,.074],[.003,-.022,.08],[-.013,-.024,.07]],
    thumb:[[.002,-.022,.083],[-.018,-.013,.066],[-.0225,-.006,.04],[-.022,-.001,.014]],
    patch:[[.035,-.08,.108],[.031,-.064,.078]],
    wrist:[.038,-.104,.152]
  });
  model.support=weaponForeHand(bodyGroup,.019,.0295,-.335,[-.082,-.098,-.248],'main gauche');

  const held=[];
  for(let i=0;i<3;i++){
    const y=-.104-i*.0185,front=-.108-i*.0075;
    weaponFinger(held,`doigt ${i}`,[[-.022,y,front+.04],[-.022,y,front+.008],[-.008,y,front-.008],[.012,y,front-.006],[.0205,y,front+.014]],.0094);
  }
  held.push(['paume','glove',weaponTube([[-.064,-.21,-.008],[-.035,-.168,-.045],[-.025,-.135,-.07],[-.023,-.112,-.076]],[[.024,.022],[.028,.017],[.031,.013],[.028,.011]],{up:[0,.3,1],seg:14,exp:2.4})]);
  weaponFinger(held,'pouce',[[-.024,-.15,-.05],[-.0185,-.127,-.043],[-.013,-.105,-.038],[-.008,-.09,-.037]],.0103);
  model.magHand=weaponHand(magGroup,'main au chargeur',held,[-.072,-.224,.002],-1);

  const pull=[];
  weaponFinger(pull,'index',[[-.062,.016,.052],[-.046,.039,.044],[-.036,.041,.022],[-.028,.035,.018]],.0092);
  weaponFinger(pull,'majeur',[[-.064,.000,.050],[-.046,.022,.040],[-.033,.027,.022],[-.026,.024,.02]],.0092);
  pull.push(['paume','glove',weaponTube([[-.11,-.05,.1],[-.078,-.008,.07],[-.058,.014,.052]],[[.024,.022],[.029,.017],[.029,.014]],{up:[0,1,0],seg:14})]);
  weaponFinger(pull,'pouce',[[-.072,-.012,.062],[-.05,.012,.05],[-.038,.031,.042]],.01);
  model.chargeHand=weaponHand(chargeGroup,'main au levier',pull,[-.116,-.058,.108],-1);
  Object.assign(model,{body:bodyGroup,slide:boltGroup,mag:magGroup,charge:chargeGroup,magDrop:new THREE.Vector3(0,-.97,-.22),supportToMag:new THREE.Vector3(.008,-.12,.245)});
  return model;
}

/* ---------- fusil à pompe ---------- */
function weaponBuildShotgun(){
  const model={group:new THREE.Group(),muzzle:new THREE.Vector3(0,.036,-.625),eject:new THREE.Vector3(.025,.026,-.055),sightY:.0625,rearZ:.022,frontZ:-.598};
  const body=[];
  body.push(['boîtier','steel',weaponExtrude([[-.152,-.010],[-.152,.046],[-.140,.052],[.012,.052],[.046,.040,.040,.052],[.050,-.014],[-.030,-.016]],.040,.0055)]);
  body.push(['fenêtre d’éjection','bore',weaponRound(.004,.022,.076,.0015,.0188,.027,-.060)]);
  body.push(['port de chargement','bore',weaponRound(.024,.004,.082,.0015,0,-.0125,-.084)]);
  body.push(['élévateur','dark',weaponRound(.018,.003,.06,.001,0,-.0148,-.078)]);
  body.push(['platine de détente','dark',weaponRound(.028,.012,.086,.003,0,-.018,.012)]);
  for(const side of [-1,1]){
    weaponScrew(body,`vis avant ${side}`,side*.0196,.004,-.02,.0036);
    weaponScrew(body,`vis arrière ${side}`,side*.0196,.010,.028,.0036);
  }
  body.push(['pontet','dark',weaponExtrude([[-.016,-.016],[-.012,-.046,-.020,-.040],[.004,-.055,-.006,-.055],[.040,-.052],[.058,-.030,.056,-.050],[.056,-.014]],.010,.0018,
    [[[-.007,-.020],[-.004,-.042,-.009,-.038],[.006,-.047,.000,-.047],[.036,-.045],[.049,-.032,.047,-.043],[.048,-.020]]])]);
  body.push(['détente','bright',weaponExtrude([[.021,-.018],[.017,-.032,.013,-.026],[.027,-.044,.019,-.039],[.031,-.041],[.025,-.031,.025,-.037],[.031,-.018]],.0072,.0012)]);
  body.push(['sûreté','red',weaponCylX(.0042,-.0165,.0165,-.019,.044)]);
  body.push(['canon','steel',weaponLathe([[.0125,-.148],[.0122,-.60],[.0128,-.606],[.0128,-.618],[.0118,-.620],[.0094,-.620],[.0093,-.59],[0,-.59]],0,.036)]);
  body.push(['âme','bore',weaponCylZ(.0093,-.596,-.59,0,.036)]);
  body.push(['magasin tubulaire','dark',weaponCylZ(.0124,-.512,-.150,0,.006)]);
  body.push(['bouchon de magasin','steel',weaponLathe([[.0124,-.505],[.0145,-.508],[.0145,-.528],[.011,-.534],[.005,-.536],[0,-.536]],0,.006)]);
  body.push(['collier','steel',weaponExtrudeZ([[-.0148,.006],[-.0105,-.0085],[.0105,-.0085],[.0148,.006],[.0148,.040],[.009,.0485],[-.009,.0485],[-.0148,.040]],-.502,-.486,.002)]);
  body.push(['bande de visée','dark',weaponRound(.0075,.0045,.455,.001,0,.0495,-.382)]);
  for(let i=0;i<9;i++)body.push([`plot de bande ${i}`,'dark',weaponRound(.005,.004,.009,.001,0,.0475,-.19-i*.048)]);
  body.push(['pied de guidon','dark',weaponRound(.0036,.0095,.006,.0008,0,.056,-.598)]);
  body.push(['grain d’orge','dot',(()=>{const g=new THREE.SphereGeometry(.0031,12,9);g.translate(0,.0625,-.598);return g;})()]);
  body.push(['embase de hausse','dark',weaponRound(.020,.0075,.014,.0015,0,.0545,.022)]);
  for(const side of [-1,1])body.push([`oreille de hausse ${side}`,'dark',weaponRound(.0064,.008,.006,.001,side*.0064,.0598,.022)]);
  // Crosse en bois à poignée demi-pistolet.
  body.push(['crosse','wood',weaponExtrude([[.044,.030],[.044,-.014],[.064,-.030,.056,-.014],[.092,-.084,.078,-.062],[.108,-.094,.098,-.096],[.134,-.078,.128,-.092],[.150,-.046,.136,-.052],[.215,-.050,.175,-.042],[.385,-.105],[.385,.004],[.200,.022],[.118,.006,.150,.010],[.080,.022,.098,.018]],.035,.0095)]);
  body.push(['bague de crosse','dark',weaponRound(.0385,.052,.01,.003,0,.011,.049)]);
  body.push(['plaque de couche','grip',weaponExtrude([[.381,.006],[.398,.002],[.398,-.105],[.381,-.108]],.037,.005)]);
  const bodyGroup=weaponFinish('corps',body,model.group);

  const bolt=[];
  bolt.push(['verrou','bright',weaponRound(.003,.017,.064,.0012,.0196,.027,-.060)]);
  bolt.push(['griffe','steel',weaponRound(.0028,.005,.018,.001,.0208,.027,-.05)]);
  const boltGroup=weaponFinish('culasse mobile',bolt,model.group);

  const pump=[];
  const profile=[[.0128,-.262],[.0235,-.262],[.0265,-.268],[.0265,-.282]];
  for(let i=0;i<8;i++){
    const z=-.286-i*.0128;
    profile.push([.0265,z],[.0236,z-.0022],[.0236,z-.0052],[.0265,z-.0074]);
  }
  profile.push([.0268,-.392],[.0245,-.402],[.0128,-.402]);
  pump.push(['pompe','wood',weaponLathe(profile,0,.006,26)]);
  pump.push(['bague de pompe','dark',weaponLathe([[.0125,-.255],[.0215,-.256],[.0215,-.264],[.0125,-.264]],0,.006)]);
  for(const side of [-1,1])pump.push([`biellette ${side}`,'steel',weaponRound(.0032,.007,.125,.001,side*.0138,.0045,-.2)]);
  const pumpGroup=weaponFinish('pompe',pump,model.group);

  const grip={top:[0,-.008,.078],axis:[0,-.86,.51],front:[0,-.51,-.86],hx:.0172,hz:.0232};
  weaponGripHand(bodyGroup,grip,{
    fingers:[[.044,.0099],[.062,.0095],[.079,.0084]],
    index:[[.024,-.048,.095],[.025,-.037,.066],[.019,-.0325,.043],[.009,-.032,.0285],[-.005,-.033,.0275]],
    palm:[[.038,-.102,.19],[.032,-.078,.15],[.026,-.062,.12],[.025,-.055,.1]],
    web:[[.022,-.018,.115],[.003,-.004,.12],[-.015,-.008,.11]],
    thumb:[[.001,-.003,.122],[-.02,.006,.102],[-.0255,.012,.076],[-.0245,.016,.05]],
    patch:[[.037,-.08,.152],[.033,-.065,.124]],
    wrist:[.04,-.108,.2]
  });
  model.support=weaponForeHand(pumpGroup,.006,.0266,-.338,[-.082,-.11,-.25],'main à la pompe');

  const shellGroup=new THREE.Group();
  const shell=[];
  shell.push(['douille','red',weaponCylZ(.0102,-.034,.016,0,0,16)]);
  shell.push(['culot','brass',weaponCylZ(.0108,.014,.032,0,0,16)]);
  shell.push(['bourrelet','brass',weaponCylZ(.0118,.030,.034,0,0,16)]);
  const shellMesh=weaponFinish('cartouche',shell,shellGroup);
  const held=[];
  weaponFinger(held,'pouce',[[-.048,-.04,.045],[-.026,-.018,.032],[-.0165,-.006,.018],[-.013,.000,.004]],.0098);
  weaponFinger(held,'index',[[-.042,-.04,-.002],[-.012,-.031,.002],[.01,-.022,.003],[.017,-.006,.004],[.015,.004,.005]],.009);
  weaponFinger(held,'majeur',[[-.046,-.048,-.018],[-.018,-.046,-.018],[.004,-.038,-.015],[.012,-.025,-.012]],.0092);
  weaponFinger(held,'annulaire',[[-.052,-.058,-.026],[-.028,-.06,-.03],[-.008,-.054,-.028],[.000,-.042,-.024]],.0086);
  held.push(['paume','glove',weaponTube([[-.102,-.1,.082],[-.068,-.064,.038],[-.048,-.046,.008],[-.042,-.042,-.012]],[[.024,.022],[.028,.017],[.028,.015],[.022,.012]],{up:[0,1,0],seg:14})]);
  model.shellHand=weaponHand(shellMesh,'main à la cartouche',held,[-.11,-.108,.092],-1);
  model.group.add(shellGroup);
  shellGroup.visible=false;
  Object.assign(model,{body:bodyGroup,slide:boltGroup,pump:pumpGroup,shell:shellGroup,supportToMag:new THREE.Vector3(.02,-.07,.22)});
  return model;
}

/* ---------- éclair de bouche ---------- */
function weaponBuildFlash(){
  const canvas=weaponNoiseCanvas(128,(g,s)=>{
    const c=s/2,rng=makeRng(77);
    const glow=g.createRadialGradient(c,c,2,c,c,c);
    glow.addColorStop(0,'rgba(255,255,240,1)');glow.addColorStop(.18,'rgba(255,214,130,.85)');glow.addColorStop(.5,'rgba(255,120,30,.2)');glow.addColorStop(1,'rgba(255,90,0,0)');
    g.fillStyle=glow;g.fillRect(0,0,s,s);
    g.fillStyle='rgba(255,200,100,.75)';
    for(let i=0;i<7;i++){
      const a=i/7*Math.PI*2+rng()*.6,l=c*(.55+rng()*.45);
      g.beginPath();g.moveTo(c+Math.cos(a+1.57)*5,c+Math.sin(a+1.57)*5);
      g.lineTo(c+Math.cos(a)*l,c+Math.sin(a)*l);g.lineTo(c+Math.cos(a-1.57)*5,c+Math.sin(a-1.57)*5);g.fill();
    }
  });
  const texture=weaponTexture(canvas,true);
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  const material=weaponShader(new THREE.MeshBasicMaterial({map:texture,color:new THREE.Color(2.6,2,1.4),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}),false);
  material.forceSinglePass=true;
  const front=new THREE.PlaneGeometry(.13,.13);
  front.translate(0,0,-.012);
  const side=new THREE.PlaneGeometry(.17,.062);
  side.rotateY(Math.PI/2);side.translate(0,0,-.07);
  const top=side.clone();
  top.rotateZ(Math.PI/2);
  weaponFlashGroup=new THREE.Group();
  weaponFlashGroup.userData.noReflect=true;
  weaponFlashGroup.add(weaponMesh(THREE.BufferGeometryUtils.mergeGeometries([front,side,top]),material));
  weaponFlashGroup.visible=false;
  Game.renderer.initTexture(texture);
}

/* ---------- construction ---------- */
function weaponsBuild(){
  if(weaponState.built||!Game.scene||!Game.renderer)return weaponState.built;
  fxBuild();
  weaponMakeMaterials();
  weaponRoot=new THREE.Group();
  weaponRoot.name='combat-armes';
  weaponRoot.userData.noReflect=true;
  weaponSway=new THREE.Group();
  weaponRoot.add(weaponSway);
  for(const build of [weaponBuildPistol,weaponBuildRifle,weaponBuildShotgun]){
    const model=build();
    model.group.userData.noReflect=true;
    model.group.visible=false;
    weaponSway.add(model.group);
    weaponModels.push(model);
    model.arms=[];
    model.group.traverse((object)=>{if(object.userData.wrist)model.arms.push(object);});
    if(model.magHand)model.magHand.visible=false;
    if(model.chargeHand)model.chargeHand.visible=false;
  }
  weaponBuildFlash();
  weaponSway.add(weaponFlashGroup);
  weaponRoot.visible=false;
  Game.scene.add(weaponRoot);
  // Lumière créée une fois pour toutes : son intensité seule change en jeu.
  weaponMuzzleLight=new THREE.PointLight(0xffb366,0,11,2);
  weaponMuzzleLight.name='arme-eclair';
  Game.scene.add(weaponMuzzleLight);
  weaponViewUpdate(55);
  weaponState.built=true;
  return true;
}

/* ---------- commandes ---------- */
function weaponIndexOf(value){
  return typeof value==='string'?weaponList.findIndex((w)=>w.id===value):Math.round(value);
}

function weaponCancelReload(){
  const s=weaponState;
  s.reloading=false;s.progress=0;s.shellStage='';s.reloadTime=0;s.stopReload=false;
  const model=weaponModels[s.index];
  if(model)weaponRestParts(model);
}

function weaponRestParts(model){
  if(model.mag){model.mag.position.set(0,0,0);model.mag.visible=true;}
  if(model.magHand)model.magHand.visible=false;
  if(model.chargeHand)model.chargeHand.visible=false;
  if(model.charge)model.charge.position.set(0,0,0);
  if(model.pump)model.pump.position.set(0,0,0);
  if(model.shell)model.shell.visible=false;
  model.slide.position.set(0,0,0);
  model.support.visible=true;
  model.support.position.set(0,0,0);
}

function weaponSelect(value){
  const s=weaponState,index=weaponIndexOf(value);
  if(!(index>=0&&index<weaponList.length)||!weaponList[index].unlocked)return false;
  if(index===(s.phase==='baisse'?s.next:s.index))return false;
  weaponCancelReload();
  s.next=index;
  if(s.phase!=='baisse'){
    s.phaseTime=s.phase==='leve'?Math.max(0,.2*(1-s.phaseTime/.3)):0;
    s.phase='baisse';
  }
  return true;
}

function weaponReload(){
  const s=weaponState,w=weaponList[s.index];
  if(s.reloading||s.phase!=='pret'||w.mag>=w.magSize||w.reserve<=0)return false;
  s.reloading=true;s.reloadTime=0;s.progress=0;s.reloadEmpty=w.mag===0;s.stopReload=false;
  s.shellStage=w.id==='pompe'?'debut':'';
  s.shellsAdded=0;s.shellsNeeded=Math.min(w.magSize-w.mag,w.reserve);
  weaponEventData.id=w.id;weaponEventData.duration=w.id==='pompe'?.8+s.shellsNeeded*weaponSpecs[2].reload:weaponSpecs[s.index].reload;
  weaponEmit('rechargement',weaponEventData);
  return true;
}

function weaponFinishReload(){
  const s=weaponState,w=weaponList[s.index];
  if(w.id!=='pompe'){
    const n=Math.min(w.magSize-w.mag,w.reserve);
    w.mag+=n;w.reserve-=n;
  }
  weaponCancelReload();
  weaponEventData.id=w.id;weaponEventData.mag=w.mag;weaponEventData.reserve=w.reserve;
  weaponEmit('recharge',weaponEventData);
}

function weaponAddAmmo(id,n){
  const w=weaponList[weaponIndexOf(id)];
  if(!w||!(n>0))return 0;
  const added=Math.min(Math.floor(n),w.reserveMax-w.reserve);
  w.reserve+=Math.max(0,added);
  return Math.max(0,added);
}

function weaponReset(){
  const s=weaponState;
  if(s.built)weaponCancelReload();
  const start=[48,90,24];
  weaponList.forEach((w,i)=>{w.mag=w.magSize;w.reserve=start[i];});
  s.index=0;s.next=-1;s.phase='leve';s.phaseTime=0;s.cooldown=0;s.bloom=0;s.aim=0;s.aimEase=0;s.pumpTime=-1;s.flashTime=0;s.smokeHeat=0;s.shots=0;
  for(const spring of [weaponSpringZ,weaponSpringPitch,weaponSpringRoll,weaponCamPitch,weaponCamYaw]){spring.x=0;spring.v=0;}
  s.reloading=false;s.progress=0;
}

/* ---------- tir ---------- */
function weaponViewUpdate(fov){
  const camera=Game.camera;
  weaponViewCamera.fov=fov;
  weaponViewCamera.aspect=camera?camera.aspect:16/9;
  weaponViewCamera.updateProjectionMatrix();
  weaponUniforms.uWeaponProjection.value.copy(weaponViewCamera.projectionMatrix);
}

// Point de l'arme (champ réduit) vers le point du monde qui apparaît au même pixel.
function weaponToWorld(model,local,out){
  model.group.localToWorld(out.copy(local));
  const camera=Game.camera;
  out.applyMatrix4(camera.matrixWorldInverse);
  const k=Math.tan(camera.fov*Math.PI/360)/Math.tan(weaponViewCamera.fov*Math.PI/360);
  out.x*=k;out.y*=k;
  return out.applyMatrix4(camera.matrixWorld);
}

function weaponShoot(){
  const s=weaponState,w=weaponList[s.index],spec=weaponSpecs[s.index],model=weaponModels[s.index];
  const camera=Game.camera;
  w.mag--;s.shots++;
  s.cooldown+=spec.interval;
  weaponOrigin.setFromMatrixPosition(camera.matrixWorld);
  weaponForward.set(0,0,-1).transformDirection(camera.matrixWorld);
  weaponRight.set(1,0,0).transformDirection(camera.matrixWorld);
  weaponUp.set(0,1,0).transformDirection(camera.matrixWorld);
  weaponToWorld(model,model.muzzle,weaponMuzzleWorld);
  const zombies=window.STATION.zombies;
  let touched=0;
  for(let i=0;i<spec.pellets;i++){
    // Les plombs se répartissent en couronne pour éviter les gerbes aberrantes.
    let angle,around;
    if(spec.pellets>1){
      angle=s.spread+(i===0?fxRand()*.006:spec.cone*(1-s.aimEase*.25)*(i<4?.25+fxRand()*.3:.6+fxRand()*.4));
      around=i*2.4+fxRand()*.8;
    }else{
      angle=s.spread*Math.sqrt(fxRand());
      around=fxRand()*Math.PI*2;
    }
    const t=Math.tan(angle);
    weaponDir.copy(weaponForward).addScaledVector(weaponRight,Math.cos(around)*t).addScaledVector(weaponUp,Math.sin(around)*t).normalize();
    const enemy=zombies&&zombies.raycast?zombies.raycast(weaponOrigin,weaponDir,120):null;
    const world=raycastWorld(weaponOrigin,weaponDir,enemy?enemy.distance:120);
    if(world){
      weaponHitPoint.copy(world.point);
      const dynamic=!!world.solid&&window.STATION.dynamicSolids.indexOf(world.solid)>=0;
      fxDebrisColor(.42,.39,.35);
      fxImpact(world.point,world.normal,dynamic,weaponDir);
    }else if(enemy){
      weaponHitPoint.copy(enemy.point);
      const zone=enemy.zone,target=enemy.z;
      const amount=spec.damage*(zone==='tete'?2.5:(zone==='membre'?.6:1));
      const result=zombies.damage?zombies.damage(target,amount,zone,weaponDir,weaponHitPoint):null;
      fxBlood(weaponHitPoint,weaponDir);
      let entry=null;
      for(let k=0;k<touched;k++)if(weaponTouches[k].z===target)entry=weaponTouches[k];
      if(!entry){entry=weaponTouches[touched++];entry.z=target;entry.zone=zone;entry.killed=false;entry.point.copy(weaponHitPoint);}
      if(zone==='tete')entry.zone=zone;
      if(result&&result.killed)entry.killed=true;
    }else weaponHitPoint.copy(weaponOrigin).addScaledVector(weaponDir,60);
    if(spec.pellets===1||i%3===0)fxTracer(weaponMuzzleWorld,weaponHitPoint);
  }
  const aimed=1-s.aimEase*.45;
  weaponSpringZ.v+=spec.kickZ*(1-s.aimEase*.35);
  weaponSpringPitch.v+=spec.kickPitch*aimed*(.9+fxRand()*.2);
  weaponSpringRoll.v+=(fxRand()*2-1)*spec.kickRoll*aimed;
  weaponCamPitch.v+=spec.cam*19*aimed*(.85+fxRand()*.3);
  weaponCamYaw.v+=(fxRand()*2-1)*spec.camSide*19*aimed;
  s.bloom=Math.min(spec.bloomMax,s.bloom+spec.bloomAdd*(1-s.aimEase*.6));
  s.flashTime=.045;
  weaponFlashGroup.rotation.z=fxRand()*6.28;
  const scale=spec.flash*(.8+fxRand()*.4)*(1-s.aimEase*.45);
  weaponFlashGroup.scale.set(scale,scale,scale);
  weaponMuzzleLight.position.copy(weaponOrigin).addScaledVector(weaponForward,.9).addScaledVector(weaponRight,.18*(1-s.aimEase));
  s.smokeHeat=Math.min(1,s.smokeHeat+(w.id==='pompe'?1:(w.id==='fusil'?.09:.2)));
  fxSmoke(weaponMuzzleWorld.x,weaponMuzzleWorld.y,weaponMuzzleWorld.z,weaponForward.x*.7,weaponForward.y*.7+.05,weaponForward.z*.7,w.id==='pompe'?7:(w.id==='fusil'?1:2));
  if(w.id==='pompe')s.pumpTime=0;
  else weaponEject(model,w.id);
  weaponEventData.id=w.id;weaponEventData.mag=w.mag;
  weaponEmit('tir',weaponEventData);
  for(let i=0;i<touched;i++)weaponEmit('touche',weaponTouches[i]);
}

function weaponEject(model,id){
  weaponToWorld(model,model.eject,weaponV3);
  const side=1.1+fxRand()*.8,up=1+fxRand()*.6,back=-.2+fxRand()*.5;
  fxEject(id,weaponV3,
    weaponRight.x*side+weaponUp.x*up-weaponForward.x*back+player.vel.x,
    weaponRight.y*side+weaponUp.y*up-weaponForward.y*back,
    weaponRight.z*side+weaponUp.z*up-weaponForward.z*back+player.vel.z);
}

/* ---------- animation ---------- */
const weaponPose={x:0,y:0,z:0,rx:0,ry:0,rz:0};
const weaponRamp=(t,a,b)=>smoothstep(a,b,t);
const weaponPulse=(t,a,b,c,d)=>smoothstep(a,b,t)*(1-smoothstep(c,d,t));

function weaponAnimateMagazine(model,w,t,empty){
  const rifle=w.id==='fusil';
  // Main vers le chargeur, retrait sous l'écran, retour, enclenchement, puis armement.
  const end=rifle&&empty?.72:.9;
  const u=t/end;
  const toMag=weaponPulse(u,0,.16,.86,1);
  const out=weaponPulse(u,.18,.42,.5,.76);
  const holding=u>.16&&u<.86;
  model.support.visible=!holding;
  model.support.position.copy(model.supportToMag).multiplyScalar(toMag);
  model.magHand.visible=holding;
  model.mag.position.copy(model.magDrop).multiplyScalar(out*(rifle?.16:.14));
  model.mag.position.x-=out*(rifle?.1:.07);
  model.mag.position.y-=weaponPulse(u,.28,.44,.5,.66)*.2;
  model.mag.position.y+=weaponPulse(u,.74,.775,.775,.82)*.008;
  const tilt=weaponPulse(t,0,.16,.82,1);
  const slap=weaponPulse(u,.74,.77,.78,.86);
  weaponPose.x-=tilt*(rifle?.035:.045);
  weaponPose.y+=tilt*(rifle?.03:.035)+slap*.009;
  weaponPose.z+=tilt*(rifle?.015:.035);
  weaponPose.rx+=tilt*(rifle?.2:.34)+slap*.06;
  weaponPose.ry+=tilt*(rifle?.2:.3);
  weaponPose.rz-=tilt*(rifle?.45:.55);
  if(!empty)return;
  if(rifle){
    const reach=weaponPulse(t,.64,.73,.9,.98),pull=weaponPulse(t,.75,.83,.85,.89);
    if(t>.72&&t<.91){
      model.support.visible=false;model.magHand.visible=false;model.chargeHand.visible=true;
    }else{
      model.chargeHand.visible=false;
      if(t>.66){model.support.visible=true;model.support.position.set(0,.04,.3).multiplyScalar(reach);}
    }
    model.charge.position.z=pull*.055;
    model.slide.position.z=pull*.05;
    weaponPose.rz+=weaponPulse(t,.66,.76,.88,.98)*.22;
  }else model.slide.position.z=.032*(1-weaponRamp(t,.88,.92));
}

const weaponShellStart=new THREE.Vector3(-.09,-.2,.08),weaponShellPort=new THREE.Vector3(-.006,-.042,-.035),weaponShellIn=new THREE.Vector3(0,-.002,-.112);
function weaponAnimateShells(model,w,dt){
  const s=weaponState,spec=weaponSpecs[2];
  s.reloadTime+=dt;
  let tilt=1,offset=0;
  if(s.shellStage==='debut'){
    const u=clamp(s.reloadTime/.42,0,1);
    tilt=weaponRamp(u,0,1);
    model.support.position.copy(model.supportToMag).multiplyScalar(weaponRamp(u,.1,1));
    model.support.position.y-=weaponRamp(u,.4,1)*.08;
    if(u>=1){s.shellStage='cartouche';s.reloadTime=0;s.shellIn=false;}
  }else if(s.shellStage==='cartouche'){
    const u=s.reloadTime/spec.reload;
    model.support.visible=false;
    model.shell.visible=u<.97;
    const p=model.shell.position;
    if(u<.55)p.lerpVectors(weaponShellStart,weaponShellPort,weaponRamp(u,0,.55));
    else if(u<.74)p.lerpVectors(weaponShellPort,weaponShellIn,weaponRamp(u,.55,.74));
    else p.lerpVectors(weaponShellIn,weaponShellStart,weaponRamp(u,.76,1));
    model.shell.children[0].children.forEach((child)=>{if(child.isMesh)child.visible=u<.74;});
    offset=weaponPulse(u,.55,.68,.7,.85);
    if(u>=.74&&!s.shellIn&&w.mag<w.magSize&&w.reserve>0){
      s.shellIn=true;
      w.mag++;w.reserve--;s.shellsAdded++;
      s.progress=Math.min(1,s.shellsAdded/s.shellsNeeded);
      weaponEventData.id=w.id;weaponEventData.mag=w.mag;weaponEventData.reserve=w.reserve;
      weaponEmit('cartouche',weaponEventData);
    }
    if(u>=1){
      s.reloadTime=0;s.shellIn=false;
      if(s.stopReload||w.mag>=w.magSize||w.reserve<=0){s.shellStage='fin';model.shell.visible=false;}
    }
  }else{
    const length=s.reloadEmpty?.62:.36;
    const u=clamp(s.reloadTime/length,0,1);
    tilt=1-weaponRamp(u,0,s.reloadEmpty?.5:1);
    model.shell.visible=false;
    model.support.visible=true;
    model.support.position.copy(model.supportToMag).multiplyScalar(1-weaponRamp(u,0,s.reloadEmpty?.45:.9));
    if(s.reloadEmpty){
      const pull=weaponPulse(u,.52,.7,.76,.95);
      model.pump.position.z=pull*.075;
      model.slide.position.z=pull*.062;
      weaponPose.rx+=pull*.05;
    }
    if(u>=1){weaponFinishReload();return;}
  }
  weaponPose.x-=tilt*.055;
  weaponPose.y+=tilt*.038+offset*.01;
  weaponPose.z-=tilt*.01+offset*.006;
  weaponPose.rx+=tilt*.3;
  weaponPose.ry+=tilt*.2;
  weaponPose.rz-=tilt*.8;
}

function weaponSpring(spring,dt,k,c){
  const h=dt/4;
  for(let i=0;i<4;i++){
    spring.v+=(-k*spring.x-c*spring.v)*h;
    spring.x+=spring.v*h;
  }
}

function weaponAimArms(model){
  const camera=Game.camera,aim=weaponState.aimEase;
  for(const arm of model.arms){
    if(!arm.parent.visible)continue;
    if(arm.userData.side>0)weaponV1.set(.27-aim*.06,-.46,-.02);
    else weaponV1.set(-.3+aim*.04,-.46,-.1);
    weaponV1.applyMatrix4(camera.matrixWorld);
    arm.parent.worldToLocal(weaponV1).sub(arm.position).normalize();
    arm.quaternion.setFromUnitVectors(weaponDownAxis,weaponV1);
  }
}

function weaponShow(visible){
  const s=weaponState;
  if(s.visible===visible)return;
  s.visible=visible;
  weaponRoot.visible=visible;
  if(!visible){
    weaponMuzzleLight.intensity=0;
    weaponFlashGroup.visible=false;
    s.flashTime=0;s.aim=0;s.aimEase=0;s.trigger=false;
    weaponCancelReload();
    if(s.fovTaken&&Game.camera){Game.camera.fov=72;Game.camera.updateProjectionMatrix();s.fovTaken=false;}
  }else{
    s.phase='leve';s.phaseTime=0;s.lastYaw=player.yaw;s.lastPitch=player.pitch;s.baseFov=Game.camera.fov;
  }
}

function weaponUpdate(dt,t,force){
  const s=weaponState;
  if(!s.built)return;
  weaponShow(Game.mode==='combat'&&s.enabled&&!player.freeView&&player.enabled);
  if(!s.visible||(Game.paused&&!force))return;
  dt=clamp(dt,0,.05);
  if(dt<=0)return;
  const camera=Game.camera;
  let w=weaponList[s.index],spec=weaponSpecs[s.index],model=weaponModels[s.index];
  const speed=Math.hypot(player.vel.x,player.vel.z);
  const running=(input.down.has('ShiftLeft')||input.down.has('ShiftRight'))&&speed>.2;

  // Changement d'arme.
  s.phaseTime+=dt;
  if(s.phase==='baisse'&&s.phaseTime>=.2){
    model.group.visible=false;
    s.index=s.next;s.next=-1;s.phase='leve';s.phaseTime=0;s.pumpTime=-1;s.bloom=0;
    w=weaponList[s.index];spec=weaponSpecs[s.index];model=weaponModels[s.index];
    weaponRestParts(model);
    weaponEventData.id=w.id;weaponEventData.index=s.index;
    weaponEmit('change',weaponEventData);
  }else if(s.phase==='leve'&&s.phaseTime>=.3)s.phase='pret';
  for(let i=0;i<weaponModels.length;i++)weaponModels[i].group.visible=i===s.index;

  const wantsAim=input.aim&&!s.reloading&&s.phase!=='baisse'&&!running;
  s.aim=clamp(s.aim+(wantsAim?dt/.2:-dt/.16),0,1);
  s.aimEase=smoothstep(0,1,s.aim);
  s.sprint=damp(s.sprint,running&&!s.reloading&&!input.fire?1:0,9,dt);
  s.baseFov=damp(s.baseFov,72+(running?4:0),8,dt);
  camera.fov=lerp(s.baseFov,spec.aimFov,s.aimEase);
  s.fovTaken=true;
  camera.updateProjectionMatrix();

  weaponSpring(weaponSpringZ,dt,240,23);
  weaponSpring(weaponSpringPitch,dt,210,21);
  weaponSpring(weaponSpringRoll,dt,190,17);
  weaponSpring(weaponCamPitch,dt,130,19);
  weaponSpring(weaponCamYaw,dt,130,19);
  camera.rotateX(weaponCamPitch.x);
  camera.rotateY(weaponCamYaw.x);
  camera.updateMatrixWorld();
  weaponViewUpdate(lerp(55,spec.vmAim,s.aimEase));
  weaponRoot.position.copy(camera.position);
  weaponRoot.quaternion.copy(camera.quaternion);

  // Retard sur le regard et balancement de marche.
  const dyaw=Math.atan2(Math.sin(player.yaw-s.lastYaw),Math.cos(player.yaw-s.lastYaw));
  const dpitch=player.pitch-s.lastPitch;
  s.lastYaw=player.yaw;s.lastPitch=player.pitch;
  s.swayX=damp(clamp(s.swayX+dyaw*.6,-.09,.09),0,9,dt);
  s.swayY=damp(clamp(s.swayY+dpitch*.6,-.07,.07),0,9,dt);
  s.bobAmount=damp(s.bobAmount,player.onGround?Math.min(speed/3.2,1.7):0,8,dt);
  s.land=damp(s.land,clamp(player.vel.y*.004,-.02,.016),10,dt);
  const loose=1-s.aimEase*.93;
  const phase=player.bobPhase*.5;
  const bobX=Math.sin(phase)*.0062*s.bobAmount*loose*(1+s.sprint*1.6);
  const bobY=-Math.abs(Math.cos(phase))*.0058*s.bobAmount*loose*(1+s.sprint*1.2);
  const breath=Math.sin(t*1.7)*.0012*loose;

  const a=s.aimEase;
  weaponPose.x=lerp(spec.pose[0],0,a);
  weaponPose.y=lerp(spec.pose[1],-model.sightY,a)-Math.sin(a*Math.PI)*.012;
  weaponPose.z=lerp(spec.pose[2],-spec.aimDist,a);
  weaponPose.rx=spec.rot[0]*(1-a);
  weaponPose.ry=spec.rot[1]*(1-a);
  weaponPose.rz=spec.rot[2]*(1-a);
  weaponPose.x-=s.sprint*.035;weaponPose.y-=s.sprint*.045;weaponPose.z+=s.sprint*.035;
  weaponPose.rx-=s.sprint*.3;weaponPose.ry+=s.sprint*.55;weaponPose.rz+=s.sprint*.2;
  const raise=s.phase==='leve'?1-smoothstep(0,.3,s.phaseTime):(s.phase==='baisse'?smoothstep(0,.2,s.phaseTime):0);
  weaponPose.y-=raise*.2;weaponPose.rx-=raise*.7;weaponPose.rz+=raise*.25;

  // Rechargement.
  if(s.reloading){
    if(w.id==='pompe')weaponAnimateShells(model,w,dt);
    else{
      s.reloadTime+=dt;
      const u=clamp(s.reloadTime/spec.reload,0,1);
      s.progress=u;
      weaponAnimateMagazine(model,w,u,s.reloadEmpty);
      if(u>=1)weaponFinishReload();
    }
  }else{
    model.support.visible=true;
    if(w.id==='pistolet')model.slide.position.z=w.mag===0?.032:(s.flashTime>0?.032:damp(model.slide.position.z,0,30,dt));
    else if(w.id==='fusil')model.slide.position.z=s.flashTime>0?.048:damp(model.slide.position.z,0,30,dt);
  }
  // Cycle de la pompe.
  if(s.pumpTime>=0&&w.id==='pompe'){
    const before=s.pumpTime;
    s.pumpTime+=dt;
    const pull=weaponPulse(s.pumpTime,.17,.33,.4,.56);
    model.pump.position.z=pull*.075;
    model.slide.position.z=pull*.062;
    weaponPose.rx+=pull*.07;weaponPose.rz-=pull*.16;weaponPose.z+=pull*.012;
    if(before<.31&&s.pumpTime>=.31)weaponEject(model,'pompe');
    if(s.pumpTime>.6)s.pumpTime=-1;
  }

  weaponPose.x+=bobX+s.swayX*.12*loose;
  weaponPose.y+=bobY+breath-s.swayY*.1*loose+s.land*loose;
  weaponPose.z+=weaponSpringZ.x;
  weaponPose.y+=weaponSpringZ.x*.08*(1-a);
  weaponPose.rx+=weaponSpringPitch.x*(1-a*.75)+s.swayY*.55*loose;
  weaponPose.ry+=-s.swayX*.7*loose;
  weaponPose.rz+=weaponSpringRoll.x*(1-a*.6)+s.swayX*.6*loose+bobX*1.6;
  model.group.position.set(weaponPose.x,weaponPose.y,weaponPose.z);
  model.group.rotation.set(weaponPose.rx,weaponPose.ry,weaponPose.rz,'YXZ');
  // Le pivot de la rotation de recul est la poignée.
  weaponRoot.updateMatrixWorld(true);

  // Tir.
  s.cooldown=Math.max(s.cooldown-dt,spec.auto&&input.fire?-dt:0);
  const pressed=input.fire&&!s.trigger;
  if(s.reloading&&w.id==='pompe'&&pressed&&w.mag>0){
    s.stopReload=true;
    if(s.shellStage==='debut'){s.shellStage='fin';s.reloadTime=0;s.reloadEmpty=false;}
    s.buffered=true;
  }
  const wants=spec.auto?input.fire:(pressed||s.buffered);
  if(wants&&s.phase==='pret'&&!s.reloading&&s.cooldown<=1e-6){
    s.buffered=false;
    if(w.mag>0)weaponShoot();
    else if(pressed){
      weaponEventData.id=w.id;
      weaponEmit('vide',weaponEventData);
      weaponReload();
    }
  }
  if(!input.fire&&!s.reloading)s.buffered=false;
  s.trigger=input.fire;

  s.bloom=damp(s.bloom,0,spec.decay,dt);
  s.spread=(spec.hip*(1-a*(1-spec.aimMul))+s.bloom+Math.min(speed/6,1)*.022*(1-a*.6)+(player.onGround?0:.035));

  // Éclair, lumière, fumée persistante.
  const lit=s.flashTime>0;
  weaponFlashGroup.visible=lit;
  if(lit){
    model.group.localToWorld(weaponV2.copy(model.muzzle));
    weaponSway.worldToLocal(weaponV2);
    weaponFlashGroup.position.copy(weaponV2);
  }
  weaponMuzzleLight.intensity=lit?2.4*spec.flash*Math.min(1,s.flashTime/.03):0;
  s.flashTime=Math.max(0,s.flashTime-dt);
  if(s.smokeHeat>0){
    s.smokeHeat=Math.max(0,s.smokeHeat-dt*.55);
    if(s.smokeHeat>.25&&!input.fire&&fxRand()<dt*14){
      weaponToWorld(model,model.muzzle,weaponV3);
      fxSmoke(weaponV3.x,weaponV3.y,weaponV3.z,0,.12,0,1);
    }
  }

  const curve=Math.pow(clamp(Game.brightness,0,1),1.8);
  weaponUniforms.uWeaponFill.value=lerp(.2,.09,curve);
  const env=.3+.62*curve;
  for(const name in weaponMats){
    const material=weaponMats[name];
    material.envMapIntensity=material.userData.envScale*env;
  }
  weaponAimArms(model);
}

onUpdate(weaponUpdate);

function weaponKeys(){return !Game.paused&&Game.mode==='combat'&&weaponState.built&&weaponState.enabled;}
window.addEventListener('keydown',(event)=>{
  if(!weaponKeys()||event.repeat)return;
  if(event.code==='KeyR'){weaponReload();return;}
  const slot={Digit1:0,Digit2:1,Digit3:2,Numpad1:0,Numpad2:1,Numpad3:2}[event.code];
  if(slot!==undefined){event.preventDefault();weaponSelect(slot);}
});
window.addEventListener('wheel',(event)=>{
  if(!weaponKeys()||!event.deltaY)return;
  const s=weaponState,step=event.deltaY>0?1:-1;
  let index=s.phase==='baisse'?s.next:s.index;
  for(let i=0;i<weaponList.length;i++){
    index=(index+step+weaponList.length)%weaponList.length;
    if(weaponList[index].unlocked)break;
  }
  weaponSelect(index);
},{passive:true});

window.STATION.weapons={
  list:weaponList,
  get current(){return weaponList[weaponState.index];},
  get index(){return weaponState.index;},
  get reloading(){return weaponState.reloading;},
  get reloadProgress(){return weaponState.progress;},
  get spread(){return weaponState.spread;},
  get aiming(){return weaponState.aimEase;},
  get enabled(){return weaponState.enabled;},
  setEnabled(value){weaponState.enabled=!!value;if(weaponState.built&&!value)weaponShow(false);},
  select:weaponSelect,
  reload:weaponReload,
  reset:weaponReset,
  addAmmo:weaponAddAmmo,
  onEvent(callback){weaponCallbacks.add(callback);return ()=>weaponCallbacks.delete(callback);},
  build:weaponsBuild,
  debug:{state:weaponState,models:weaponModels,specs:weaponSpecs,view:weaponViewCamera,get root(){return weaponRoot;},get light(){return weaponMuzzleLight;},get flash(){return weaponFlashGroup;}}
};
