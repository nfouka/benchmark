const MAT={};
const FONT_FAMILY='"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const tileNoiseCache=new Map();
const ledMaterials=[];
let materialsInitialized=false;

function tileNoise(x,y,period,seed=0,periodY=period){
  const px=Math.max(1,Math.floor(period));
  const py=Math.max(1,Math.floor(periodY));
  let periodCache=tileNoiseCache.get(px);
  if(!periodCache){
    periodCache=new Map();
    tileNoiseCache.set(px,periodCache);
  }
  let axisCache=periodCache.get(py);
  if(!axisCache){
    axisCache=new Map();
    periodCache.set(py,axisCache);
  }
  let grid=axisCache.get(seed);
  if(!grid){
    const rng=makeRng((seed^Math.imul(px,0x9e3779b1)^Math.imul(py,0x85ebca6b))>>>0);
    grid=new Float32Array(px*py);
    for(let i=0;i<grid.length;i++) grid[i]=rng();
    axisCache.set(seed,grid);
  }
  const ix=Math.floor(x);
  const iy=Math.floor(y);
  const tx=x-ix;
  const ty=y-iy;
  const sx=tx*tx*(3-2*tx);
  const sy=ty*ty*(3-2*ty);
  const x0=((ix%px)+px)%px;
  const y0=((iy%py)+py)%py;
  const x1=(x0+1)%px;
  const y1=(y0+1)%py;
  const a=grid[y0*px+x0];
  const b=grid[y0*px+x1];
  const c=grid[y1*px+x0];
  const d=grid[y1*px+x1];
  return lerp(lerp(a,b,sx),lerp(c,d,sx),sy);
}

function tileNoiseOctaves(x,y,period,octaves=3,seed=0){
  let value=0;
  let amplitude=1;
  let total=0;
  let frequency=1;
  for(let i=0;i<octaves;i++){
    value+=tileNoise(x*frequency,y*frequency,period*frequency,seed+i*1013)*amplitude;
    total+=amplitude;
    amplitude*=.5;
    frequency*=2;
  }
  return value/total;
}

function materialHash(x,y,seed=0){
  let h=Math.imul((x|0)+0x9e3779b9,0x85ebca6b)^Math.imul((y|0)+0x7f4a7c15,0xc2b2ae35)^(seed|0);
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  return (h>>>0)/4294967295;
}

function terrazzoChip(u,v,cells,seed,density,out){
  const cellU=u*cells;
  const cellV=v*cells;
  const cx=((Math.floor(cellU)%cells)+cells)%cells;
  const cy=((Math.floor(cellV)%cells)+cells)%cells;
  const pick=materialHash(cx,cy,seed);
  const localX=cellU-Math.floor(cellU);
  const localY=cellV-Math.floor(cellV);
  const shape=(localX-.5)*(localX-.5)+(localY-.5)*(localY-.5);
  if(pick>=density||shape>.32)return;
  const colorPick=materialHash(cx,cy,seed+2);
  if(colorPick<.008){
    if(colorPick<.0027){out.r=145;out.g=151;out.b=147;}
    else if(colorPick<.0053){out.r=157;out.g=145;out.b=137;}
    else{out.r=137;out.g=151;out.b=148;}
    return;
  }
  const tone=materialHash(cx,cy,seed+1);
  const shade=(tone-.5)*34;
  if(tone<.33){out.r=151+shade;out.g=149+shade;out.b=144+shade;}
  else if(tone<.66){out.r=174+shade;out.g=171+shade;out.b=165+shade;}
  else{out.r=204+shade;out.g=200+shade;out.b=193+shade;}
}

function periodicPuddle(u,v,seed){
  const noise=tileNoiseOctaves(u,v,2,2,seed);
  const grid=2;
  const cellU=u*grid;
  const cellV=v*grid;
  const dx=cellU-Math.round(cellU);
  const dy=cellV-Math.round(cellV);
  const radius=.22+(noise-.5)*.12;
  return 1-smoothstep(radius,radius+.07,Math.hypot(dx,dy));
}

function makeCanvasTexture(w,h,draw,opts={}){
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  draw(ctx,w,h);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=8;
  texture.colorSpace=opts.colorSpace??(opts.linear?THREE.NoColorSpace:THREE.SRGBColorSpace);
  const repeat=opts.repeat??1;
  if(Array.isArray(repeat)) texture.repeat.set(repeat[0],repeat[1]);
  else texture.repeat.set(repeat,repeat);
  texture.needsUpdate=true;
  return texture;
}

function heightToNormal(heightCanvas,force=1,repeat=1){
  const w=heightCanvas.width;
  const h=heightCanvas.height;
  const source=heightCanvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const image=ctx.createImageData(w,h);
  const data=image.data;
  for(let y=0;y<h;y++){
    const row=y*w;
    const previousRow=((y-1+h)%h)*w;
    const nextRow=((y+1)%h)*w;
    for(let x=0;x<w;x++){
      const leftX=x===0?w-1:x-1;
      const rightX=x===w-1?0:x+1;
      const left=source[(row+leftX)*4]/255;
      const right=source[(row+rightX)*4]/255;
      const up=source[(previousRow+x)*4]/255;
      const down=source[(nextRow+x)*4]/255;
      const dx=(right-left)*force;
      const dy=(down-up)*force;
      const inverse=1/Math.sqrt(dx*dx+dy*dy+1);
      const index=(row+x)*4;
      data[index]=Math.round((-dx*inverse*.5+.5)*255);
      data[index+1]=Math.round((-dy*inverse*.5+.5)*255);
      data[index+2]=Math.round((inverse*.5+.5)*255);
      data[index+3]=255;
    }
  }
  ctx.putImageData(image,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=8;
  texture.colorSpace=THREE.NoColorSpace;
  if(Array.isArray(repeat)) texture.repeat.set(repeat[0],repeat[1]);
  else texture.repeat.set(repeat,repeat);
  texture.needsUpdate=true;
  return texture;
}

function makeSurfaceTextures(size,motif,sample,options={}){
  const colorCanvas=document.createElement('canvas');
  colorCanvas.width=size;
  colorCanvas.height=size;
  const colorCtx=colorCanvas.getContext('2d',{willReadFrequently:true});
  const colorImage=colorCtx.createImageData(size,size);
  let heightCanvas=null;
  let heightCtx=null;
  let heightImage=null;
  let roughCanvas=null;
  let roughCtx=null;
  let roughImage=null;
  if(options.normal){
    heightCanvas=document.createElement('canvas');
    heightCanvas.width=size;
    heightCanvas.height=size;
    heightCtx=heightCanvas.getContext('2d',{willReadFrequently:true});
    heightImage=heightCtx.createImageData(size,size);
  }
  if(options.roughness){
    roughCanvas=document.createElement('canvas');
    roughCanvas.width=size;
    roughCanvas.height=size;
    roughCtx=roughCanvas.getContext('2d',{willReadFrequently:true});
    roughImage=roughCtx.createImageData(size,size);
  }
  const out={r:0,g:0,b:0,height:.5,roughness:.5};
  for(let y=0;y<size;y++){
    const v=(y+.5)/size;
    for(let x=0;x<size;x++){
      const u=(x+.5)/size;
      out.height=.5;
      out.roughness=.5;
      sample(u,v,x,y,out);
      const index=(y*size+x)*4;
      colorImage.data[index]=out.r;
      colorImage.data[index+1]=out.g;
      colorImage.data[index+2]=out.b;
      colorImage.data[index+3]=255;
      if(heightImage){
        const value=clamp(out.height,0,1)*255;
        heightImage.data[index]=value;
        heightImage.data[index+1]=value;
        heightImage.data[index+2]=value;
        heightImage.data[index+3]=255;
      }
      if(roughImage){
        const value=clamp(out.roughness,0,1)*255;
        roughImage.data[index]=value;
        roughImage.data[index+1]=value;
        roughImage.data[index+2]=value;
        roughImage.data[index+3]=255;
      }
    }
  }
  if(heightImage) heightCtx.putImageData(heightImage,0,0);
  const repeat=1/motif;
  const map=makeCanvasTexture(size,size,(ctx)=>ctx.putImageData(colorImage,0,0),{repeat});
  const normal=heightCanvas?heightToNormal(heightCanvas,options.normalForce??2,repeat):null;
  const roughness=roughCanvas?makeCanvasTexture(size,size,(ctx)=>ctx.putImageData(roughImage,0,0),{repeat,linear:true}):null;
  return {map,normal,roughness};
}

function initMaterials(){
  if(materialsInitialized) return MAT;
  const concrete=makeSurfaceTextures(1024,4,(u,v,x,y,out)=>{
    const cloud=tileNoiseOctaves(u,v,4,2,11)-.5;
    const bubble=tileNoise(u*768,v*768,768,29);
    const phaseX=(u*4)%2;
    const phaseY=(v*4)%2;
    const jointX=Math.min(phaseX,2-phaseX)/4;
    const jointY=Math.min(phaseY,2-phaseY)/4;
    const tieX=Math.abs(phaseX-1);
    const tieY=Math.abs(phaseY-1);
    let shade=cloud*14;
    let height=.5+cloud*.0075;
    if(bubble>.985){ shade+=2; height+=.005; }
    if(bubble<.015){ shade-=2; height-=.004; }
    if(jointX<8/1000/4||jointY<8/1000/4){ shade-=8; height-=.0125; }
    if(tieX*tieX+tieY*tieY<.0004){ shade-=6; height-=.01; }
    out.r=201+shade;
    out.g=198+shade;
    out.b=192+shade;
    out.height=height;
  },{normal:true,normalForce:.1875});
  MAT.concrete=new THREE.MeshStandardMaterial({map:concrete.map,normalMap:concrete.normal,roughness:.82,metalness:0,envMapIntensity:.65});

  const concreteDark=makeSurfaceTextures(512,4,(u,v,x,y,out)=>{
    const cloud=tileNoiseOctaves(u,v,4,2,51)-.5;
    const streak=tileNoise(u*16,v*2,16,52,2);
    const drip=tileNoise(u*64,v*4,64,53,4);
    let shade=cloud*16;
    if(streak>.58) shade-=28*(streak-.58)/.42;
    if(drip>.82) shade-=12;
    out.r=67+shade;
    out.g=70+shade;
    out.b=70+shade;
    out.height=.5+cloud*.1-(streak>.58?.08:0);
  },{normal:true,normalForce:2});
  MAT.concreteDark=new THREE.MeshStandardMaterial({map:concreteDark.map,normalMap:concreteDark.normal,roughness:.9,metalness:0,envMapIntensity:.45});
  MAT.tunnelConcrete=new THREE.MeshStandardMaterial({color:0x3f4448,roughness:.94,metalness:0});
  MAT.tunnelConcrete.userData.noReflect=true;
  MAT.tunnelConcrete.userData.receiveShadow=false;

  const slabSample=(base,seed,motif=4.8,roughBase=.22)=>(u,v,x,y,out)=>{
    const mx=u*motif;
    const my=v*motif;
    const colCount=Math.max(1,Math.round(motif/1.2));
    const rowCount=Math.max(2,Math.round(motif/.6/2)*2);
    const tileW=motif/colCount;
    const tileH=motif/rowCount;
    const row=Math.floor(my/tileH);
    const offset=(row&1)*tileW*.5;
    const shifted=mx+offset;
    const col=Math.floor(shifted/tileW);
    const localX=shifted-col*tileW;
    const localY=my-row*tileH;
    const colMod=((col%colCount)+colCount)%colCount;
    const rowMod=((row%rowCount)+rowCount)%rowCount;
    const variation=materialHash(colMod,rowMod,seed)-.5;
    const vein=tileNoiseOctaves(u,v,8,2,seed+1)-.5;
    const joint=Math.min(localX,tileW-localX,localY,tileH-localY);
    let shade=variation*12+vein*8;
    let height=.5+vein*.08;
    let roughness=roughBase+Math.max(0,vein+.5-.58)*.45;
    if(joint<.006){ shade-=55; height-=.25; roughness=.7; }
    out.r=base[0]+shade;
    out.g=base[1]+shade;
    out.b=base[2]+shade;
    out.height=height;
    out.roughness=roughness;
  };
  const stone=makeSurfaceTextures(1024,4.8,slabSample([190,187,180],71),{normal:true,roughness:true,normalForce:2});
  MAT.stone=new THREE.MeshStandardMaterial({map:stone.map,normalMap:stone.normal,roughnessMap:stone.roughness,roughness:1,metalness:0,envMapIntensity:.8});
  MAT.stone.userData.baseRoughness=.22;
  const stoneDark=makeSurfaceTextures(512,4.8,slabSample([55,58,60],81,4.8,.28),{normal:true,roughness:true,normalForce:2});
  MAT.stoneDark=new THREE.MeshStandardMaterial({map:stoneDark.map,normalMap:stoneDark.normal,roughnessMap:stoneDark.roughness,roughness:1,metalness:0,envMapIntensity:.65});
  MAT.stoneDark.userData.baseRoughness=.28;

  const terrazzo=makeSurfaceTextures(512,1.2,(u,v,x,y,out)=>{
    const cloud=tileNoiseOctaves(u,v,4,2,91)-.5;
    out.r=189+cloud*3;
    out.g=186+cloud*3;
    out.b=180+cloud*3;
    terrazzoChip(u,v,400,92,.18,out);
    terrazzoChip(u,v,200,96,.12,out);
    terrazzoChip(u,v,133,98,.07,out);
    terrazzoChip(u,v,100,100,.04,out);
  },{});
  MAT.terrazzo=new THREE.MeshStandardMaterial({map:terrazzo.map,roughness:.55,metalness:0,envMapIntensity:.45});

  const wood=makeSurfaceTextures(512,2.4,(u,v,x,y,out)=>{
    const mx=u*2.4;
    const lathe=Math.floor(mx/.12);
    const local=mx-lathe*.12;
    const joint=Math.min(local,.12-local);
    const grain=tileNoise(u*32,v*3,32,101,3);
    const fine=tileNoise(u*128,v*8,128,102,8);
    const variation=materialHash(((lathe%20)+20)%20,0,103)-.5;
    let shade=variation*24+(grain-.5)*34+(fine-.5)*10;
    let height=.5+(grain-.5)*.16;
    if(joint<.008){ shade-=65; height-=.3; }
    out.r=166+shade;
    out.g=116+shade*.75;
    out.b=72+shade*.55;
    out.height=height;
  },{normal:true,normalForce:3});
  MAT.wood=new THREE.MeshStandardMaterial({map:wood.map,normalMap:wood.normal,roughness:.48,metalness:0,envMapIntensity:.55});

  const metalSample=(base,seed)=>(u,v,x,y,out)=>{
    const scratch=tileNoise(u*4,v*128,4,seed,128);
    const grain=tileNoiseOctaves(u,v,4,2,seed+1)-.5;
    const shade=(scratch-.5)*28+grain*8;
    out.r=base[0]+shade;
    out.g=base[1]+shade;
    out.b=base[2]+shade;
    out.height=.5+(scratch-.5)*.08;
  };
  const steel=makeSurfaceTextures(256,1,metalSample([150,155,158],111),{});
  MAT.steel=new THREE.MeshStandardMaterial({map:steel.map,metalness:1,roughness:.35,envMapIntensity:1.25});
  const steelDark=makeSurfaceTextures(256,1,metalSample([45,48,50],121),{});
  MAT.steelDark=new THREE.MeshStandardMaterial({map:steelDark.map,metalness:.9,roughness:.48,envMapIntensity:.9});
  const aluminium=makeSurfaceTextures(256,1,metalSample([220,224,222],131),{});
  MAT.aluminium=new THREE.MeshStandardMaterial({map:aluminium.map,metalness:.65,roughness:.32,envMapIntensity:1});
  const rail=makeSurfaceTextures(256,1,metalSample([190,195,198],141),{});
  MAT.rail=new THREE.MeshStandardMaterial({map:rail.map,metalness:1,roughness:.18,envMapIntensity:1.5});

  const matteSample=(base,seed)=>(u,v,x,y,out)=>{
    const noise=tileNoiseOctaves(u,v,8,2,seed)-.5;
    out.r=base[0]+noise*8;
    out.g=base[1]+noise*8;
    out.b=base[2]+noise*8;
    out.height=.5+noise*.05;
  };
  const rubber=makeSurfaceTextures(128,.5,matteSample([18,20,21],151),{});
  MAT.rubber=new THREE.MeshStandardMaterial({map:rubber.map,roughness:.92,metalness:0});
  const plastic=makeSurfaceTextures(128,.5,matteSample([12,14,15],161),{});
  MAT.plastic=new THREE.MeshStandardMaterial({map:plastic.map,roughness:.85,metalness:0});

  MAT.glass=new THREE.MeshPhysicalMaterial({color:0xe8e8e8,transparent:true,opacity:.07,roughness:.05,metalness:0,depthWrite:false,envMapIntensity:2.4,side:THREE.DoubleSide});
  MAT.glassDark=new THREE.MeshPhysicalMaterial({color:0x26332f,transparent:true,opacity:.5,roughness:.08,metalness:0,depthWrite:false,envMapIntensity:1.8,side:THREE.DoubleSide});

  const tactile=makeSurfaceTextures(256,.4,(u,v,x,y,out)=>{
    const cellX=(u*4)%1;
    const cellY=(v*4)%1;
    const dx=cellX-.5;
    const dy=cellY-.5;
    const distance=dx*dx+dy*dy;
    const stud=distance<.055;
    out.r=stud?224:184;
    out.g=stud?218:184;
    out.b=stud?190:174;
    out.height=stud?.85:.35;
  },{normal:true,normalForce:4});
  MAT.tactile=new THREE.MeshStandardMaterial({map:tactile.map,normalMap:tactile.normal,roughness:.62,metalness:0,envMapIntensity:.55});

  const asphalt=makeSurfaceTextures(512,8,(u,v,x,y,out)=>{
    const puddleMask=periodicPuddle(u,v,171);
    const aggregate=tileNoise(u*64,v*64,64,172);
    let shade=(aggregate-.5)*24-12*puddleMask;
    let roughness=.72+(aggregate-.5)*.18;
    roughness=lerp(roughness,.05,puddleMask);
    out.r=40+shade;
    out.g=43+shade;
    out.b=44+shade;
    out.height=.5+(aggregate-.5)*.25-.06*puddleMask;
    out.roughness=roughness;
  },{normal:true,roughness:true,normalForce:2});
  MAT.asphalt=new THREE.MeshStandardMaterial({map:asphalt.map,normalMap:asphalt.normal,roughnessMap:asphalt.roughness,roughness:1,metalness:0,envMapIntensity:.8});

  const sidewalkBase=slabSample([105,108,105],181,8,.38);
  const sidewalk=makeSurfaceTextures(512,8,(u,v,x,y,out)=>{
    sidewalkBase(u,v,x,y,out);
    const puddleMask=periodicPuddle(u,v,182);
    out.roughness=lerp(out.roughness,.05,puddleMask);
    out.r*=1-.22*puddleMask;
    out.g*=1-.22*puddleMask;
    out.b*=1-.22*puddleMask;
    out.height-=.04*puddleMask;
  },{normal:true,roughness:true,normalForce:2});
  MAT.sidewalk=new THREE.MeshStandardMaterial({map:sidewalk.map,normalMap:sidewalk.normal,roughnessMap:sidewalk.roughness,roughness:1,metalness:0,envMapIntensity:.85});

  const ballast=makeSurfaceTextures(512,2,(u,v,x,y,out)=>{
    const cellU=u*48;
    const cellV=v*48;
    const noise=tileNoise(cellU,cellV,48,191);
    const cellX=((Math.floor(cellU)%48)+48)%48;
    const cellY=((Math.floor(cellV)%48)+48)%48;
    const pick=materialHash(cellX,cellY,192);
    const shade=(noise-.5)*45+(pick-.5)*50;
    out.r=82+shade;
    out.g=80+shade*.95;
    out.b=75+shade*.85;
    out.height=noise;
  },{normal:true,normalForce:3});
  MAT.ballast=new THREE.MeshStandardMaterial({map:ballast.map,normalMap:ballast.normal,roughness:.95,metalness:0});

  const fabricSample=(base,seed)=>(u,v,x,y,out)=>{
    const cells=8;
    const gx=(u*cells)%1;
    const gy=(v*cells)%1;
    const diagonal=Math.abs(gx-.5)+Math.abs(gy-.5);
    const checker=(Math.floor(u*cells)+Math.floor(v*cells))&1;
    const pattern=diagonal<.22||checker===0;
    const noise=tileNoiseOctaves(u,v,8,2,seed)-.5;
    const shade=(pattern?18:-12)+noise*12;
    out.r=base[0]+shade;
    out.g=base[1]+shade;
    out.b=base[2]+shade;
  };
  const fabricA=makeSurfaceTextures(256,.8,fabricSample([130,75,55],201),{});
  MAT.fabricA=new THREE.MeshStandardMaterial({map:fabricA.map,roughness:.9,metalness:0});
  const fabricB=makeSurfaceTextures(256,.8,fabricSample([45,110,105],211),{});
  MAT.fabricB=new THREE.MeshStandardMaterial({map:fabricB.map,roughness:.9,metalness:0});

  const grille=makeSurfaceTextures(256,1,(u,v,x,y,out)=>{
    const slat=(v*16)%1;
    const vertical=(u*8)%1;
    const dark=slat<.42||vertical<.12;
    const shade=dark?-25:25;
    out.r=45+shade;
    out.g=48+shade;
    out.b=50+shade;
    out.height=dark?.2:.8;
  },{normal:true,normalForce:3});
  MAT.grille=new THREE.MeshStandardMaterial({map:grille.map,normalMap:grille.normal,roughness:.55,metalness:.65,envMapIntensity:.8});

  const makeLed=(color,intensity,dimmable)=>{
    const material=new THREE.MeshStandardMaterial({color:0x000000,emissive:color,emissiveIntensity:intensity*(dimmable?Game.brightness:1),roughness:.4,metalness:0});
    material.userData.baseEmissive=color;
    material.userData.baseEmissiveIntensity=intensity;
    material.userData.dimmable=dimmable;
    ledMaterials.push(material);
    return material;
  };
  MAT.ledWhite=makeLed(0xffffff,3,true);
  MAT.ledWarm=makeLed(0xffd2a1,2.5,true);
  MAT.ledA=makeLed(LINES.A.color,2.8,true);
  MAT.ledB=makeLed(LINES.B.color,2.8,true);
  MAT.ledEmergency=makeLed(0x38ff78,3,false);
  onUpdate(()=>{
    for(const material of ledMaterials){
      material.emissiveIntensity=material.userData.baseEmissiveIntensity*(material.userData.dimmable?Game.brightness:1);
    }
  });

  MAT.accentA=new THREE.MeshStandardMaterial({color:LINES.A.color,roughness:.28,metalness:.15,envMapIntensity:.8});
  MAT.accentB=new THREE.MeshStandardMaterial({color:LINES.B.color,roughness:.28,metalness:.15,envMapIntensity:.8});
  MAT.paintYellow=new THREE.MeshStandardMaterial({color:0xf2c14e,roughness:.55,metalness:0});
  MAT.paintRed=new THREE.MeshStandardMaterial({color:0xc94b42,roughness:.55,metalness:0});
  materialsInitialized=true;
  return MAT;
}

function makeEnvMap(renderer){
  const envScene=new THREE.Scene();
  envScene.background=new THREE.Color(0x10151a);
  const room=new THREE.Mesh(new THREE.BoxGeometry(12,7,12),new THREE.MeshBasicMaterial({color:0xb8c0c4,side:THREE.BackSide}));
  envScene.add(room);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(12,12),new THREE.MeshBasicMaterial({color:0x15191c}));
  floor.rotation.x=-Math.PI/2;
  floor.position.y=-3.4;
  envScene.add(floor);
  const white=new THREE.MeshBasicMaterial({color:0xffffff});
  for(let i=-1;i<=1;i++){
    const band=new THREE.Mesh(new THREE.BoxGeometry(8,.12,.35),white);
    band.position.set(0,3.2,i*2.4);
    envScene.add(band);
  }
  const warm=new THREE.Mesh(new THREE.PlaneGeometry(4,3),new THREE.MeshBasicMaterial({color:0xffb36b}));
  warm.position.set(-5.8,0,0);
  warm.rotation.y=Math.PI/2;
  envScene.add(warm);
  const cold=new THREE.Mesh(new THREE.PlaneGeometry(4,3),new THREE.MeshBasicMaterial({color:0x8fc8ff}));
  cold.position.set(5.8,0,0);
  cold.rotation.y=-Math.PI/2;
  envScene.add(cold);
  const pmrem=new THREE.PMREMGenerator(renderer);
  const envMap=pmrem.fromScene(envScene,.04).texture;
  pmrem.dispose();
  return envMap;
}

function makeSign(drawFn,wMeters,hMeters,opts={}){
  const pxPerM=opts.pxPerM??256;
  const w=Math.max(1,Math.round(wMeters*pxPerM));
  const h=Math.max(1,Math.round(hMeters*pxPerM));
  const emissive=opts.emissive??0;
  const texture=makeCanvasTexture(w,h,(ctx,width,height)=>drawFn(ctx,width,height),{repeat:1});
  const canvas=texture.image;
  const ctx=canvas.getContext('2d');
  const materialOptions={map:texture,roughness:.42,metalness:0};
  if(emissive>0){
    materialOptions.emissive=0xffffff;
    materialOptions.emissiveMap=texture;
    materialOptions.emissiveIntensity=emissive;
  }
  const material=new THREE.MeshStandardMaterial(materialOptions);
  material.userData.dimmable=!!opts.dimmable;
  material.userData.baseEmissiveIntensity=emissive;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(wMeters,hMeters),material);
  const redraw=()=>{
    ctx.clearRect(0,0,w,h);
    drawFn(ctx,w,h);
    texture.needsUpdate=true;
  };
  return {mesh,material,texture,canvas,ctx,redraw};
}

function drawLogo(ctx,x,y,r){
  ctx.save();
  ctx.fillStyle='#111a20';
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fill();
  ctx.strokeStyle='#f5f7f8';
  ctx.lineWidth=Math.max(1,r*.075);
  ctx.lineCap='round';
  for(let i=0;i<3;i++){
    const radius=r*(.28+i*.18);
    const offset=r*.07*i;
    ctx.beginPath();
    ctx.arc(x+offset,y-offset*.35,radius,-Math.PI*.72,Math.PI*.72);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLineBadge(ctx,x,y,r,line){
  const badge=LINES[line];
  if(!badge) throw new Error(`Ligne inconnue : ${line}`);
  ctx.save();
  ctx.fillStyle=badge.css;
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='#ffffff';
  ctx.font=`700 ${Math.max(8,r*1.05)}px ${FONT_FAMILY}`;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(line,x,y+r*.04);
  ctx.restore();
}

window.STATION.MAT=MAT;
