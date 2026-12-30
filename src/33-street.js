let streetBuilt=false;
const streetFixtureSpecs=[];
const streetLampPositions=[
  [-24,18.9],[-12,18.9],[12,18.9],[24,18.9],
  [-24,31],[-12,31],[12,31],[24,31]
];
let streetFixtureLayoutApplied=false;
const streetRoofZones=[
  {x0:30.3,x1:41.7,z0:-2.7,z1:18.2,y:4.2},
  {x0:-23,x1:-17,z0:30.5,z1:33.5,y:2.8}
];
let streetRain=null;
let streetSplashes=null;
let streetRunoff=null;
let streetSky=null;
let streetFog=null;
let streetFogMix=0;

function streetMatrix(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),
    new THREE.Vector3(sx,sy,sz)
  );
}

function streetBeam(builder,mat,a,b,r=.06){
  const start=new THREE.Vector3(...a);
  const end=new THREE.Vector3(...b);
  const delta=end.clone().sub(start);
  const length=delta.length();
  if(length<.001)return null;
  const geometry=new THREE.CylinderGeometry(r,r,length,8,1,false);
  const quaternion=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
  const matrix=new THREE.Matrix4().compose(start.clone().add(end).multiplyScalar(.5),quaternion,new THREE.Vector3(1,1,1));
  return builder.add(mat,geometry,matrix,{worldUV:true,solid:false});
}

function streetPlane(builder,mat,w,h,x,y,z,ry=0){
  return builder.add(mat,new THREE.PlaneGeometry(w,h),streetMatrix(x,y,z,0,ry,0),{worldUV:false,solid:false});
}

function streetAddSign(builder,sign,x,y,z,ry=0){
  return builder.add(sign.material,sign.mesh.geometry,streetMatrix(x,y,z,0,ry,0),{worldUV:false,solid:false});
}

function streetQuad(builder,mat,vertices,uvs=[[0,0],[0,1],[1,1],[1,0]]){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flat(),3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs.flat(),2));
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.computeVertexNormals();
  return builder.add(mat,geometry,null,{worldUV:false,solid:false});
}

function buildStreetPavilion(){
  const builder=builders[0];
  const x0=31.5,x1=40.5,z0=-1.5,z1=17,h=4.2;
  builder.box('glass',x0-.03,0,z0,x0+.03,h,z1,{solid:true,tag:'pavillon-verre-ouest'});
  builder.box('glass',x1-.03,0,z0,x1+.03,h,z1,{solid:true,tag:'pavillon-verre-est'});
  builder.box('glass',x0,0,z0-.03,x1,h,z0+.03,{solid:true,tag:'pavillon-verre-fond'});
  builder.box('glass',x0,0,z1-.03,33,h,z1+.03,{solid:true,tag:'pavillon-verre-entree-ouest'});
  builder.box('glass',39,0,z1-.03,x1,h,z1+.03,{solid:true,tag:'pavillon-verre-entree-est'});
  for(let z=z0;z<=z1+.001;z+=3){
    for(const x of [x0,x1])builder.box('steelDark',x-.06,0,z-.06,x+.06,h,z+.06,{solid:false,tag:'pavillon-poteau'});
    builder.box('steelDark',x0,h-.12,z-.06,x1,h,z+.06,{solid:false,tag:'pavillon-poutre'});
  }
  for(let x=x0;x<=x1+.001;x+=3){
    builder.box('steelDark',x-.06,h-.12,z0-.06,x+.06,h,z1+.06,{solid:false,tag:'pavillon-poutre-longitudinale'});
  }
  builder.box('glass',x0,h-.06,z0,x1,h,z1,{solid:false,tag:'pavillon-toit-verre'});
  builder.box('wood',30.3,h-.12,-2.7,x0,h,18.2,{solid:false,tag:'pavillon-debord-ouest'});
  builder.box('wood',x1,h-.12,-2.7,41.7,h,18.2,{solid:false,tag:'pavillon-debord-est'});
  builder.box('wood',x0,h-.12,-2.7,x1,h,z0,{solid:false,tag:'pavillon-debord-fond'});
  builder.box('wood',x0,h-.12,z1,x1,h,18.2,{solid:false,tag:'pavillon-debord-entree'});
  builder.box('ledWarm',30.35,h-.20,-2.65,30.45,h-.14,18.15,{solid:false,tag:'pavillon-led-ouest'});
  builder.box('ledWarm',41.55,h-.20,-2.65,41.65,h-.14,18.15,{solid:false,tag:'pavillon-led-est'});
  builder.box('ledWarm',x0,h-.20,-2.65,x1,h-.14,-2.55,{solid:false,tag:'pavillon-led-fond'});
  builder.box('ledWarm',x0,h-.20,18.05,x1,h-.14,18.15,{solid:false,tag:'pavillon-led-entree'});
  const sign=makeSign((ctx,w,height)=>{
    ctx.fillStyle='#0b1118';
    ctx.fillRect(0,0,w,height);
    drawLogo(ctx,w*.10,height*.50,height*.28);
    ctx.fillStyle='#f5f7f8';
    ctx.font=`700 ${Math.round(height*.42)}px ${FONT_FAMILY}`;
    ctx.textAlign='left';
    ctx.textBaseline='middle';
    ctx.fillText('Verrière',w*.20,height*.43);
    ctx.font=`400 ${Math.round(height*.20)}px ${FONT_FAMILY}`;
    ctx.fillStyle='#9fb3c8';
    ctx.fillText('Ondéa',w*.20,height*.72);
    drawLineBadge(ctx,w*.78,height*.50,height*.22,'A');
    drawLineBadge(ctx,w*.90,height*.50,height*.22,'B');
  },8,.8,{emissive:.8,dimmable:true});
  streetAddSign(builder,sign,36,3.65,17.08,0);
}

function buildStreetTotem(){
  const builder=builders[0];
  builder.box('steelDark',42.55,0,18.325,43.45,4.5,18.675,{solid:true,tag:'totem-station',bevel:.06});
  const sign=makeSign((ctx,w,h)=>{
    ctx.fillStyle='#0b1118';
    ctx.fillRect(0,0,w,h);
    drawLogo(ctx,w*.50,h*.10,w*.28);
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillStyle='#f5f7f8';
    ctx.font=`700 ${Math.round(w*.18)}px ${FONT_FAMILY}`;
    ctx.fillText('Ondéa',w*.50,h*.20);
    ctx.font=`700 ${Math.round(w*.15)}px ${FONT_FAMILY}`;
    ctx.fillText('Verrière',w*.50,h*.27);
    drawLineBadge(ctx,w*.28,h*.34,w*.12,'A');
    drawLineBadge(ctx,w*.72,h*.34,w*.12,'B');
    ctx.strokeStyle='#8fc8ff';
    ctx.lineWidth=Math.max(2,w*.025);
    ctx.strokeRect(w*.16,h*.42,w*.68,h*.30);
    ctx.beginPath();
    ctx.moveTo(w*.20,h*.48);ctx.lineTo(w*.80,h*.48);
    ctx.moveTo(w*.20,h*.58);ctx.lineTo(w*.80,h*.58);
    ctx.moveTo(w*.36,h*.42);ctx.lineTo(w*.36,h*.72);
    ctx.moveTo(w*.64,h*.42);ctx.lineTo(w*.64,h*.72);
    ctx.stroke();
    ctx.fillStyle='#ff7a3d';
    ctx.fillRect(w*.30,h*.52,w*.12,h*.08);
    ctx.fillStyle='#1fb8a6';
    ctx.fillRect(w*.58,h*.62,w*.12,h*.08);
    ctx.fillStyle='#9fb3c8';
    ctx.font=`400 ${Math.round(w*.09)}px ${FONT_FAMILY}`;
    ctx.fillText('Plan du quartier',w*.50,h*.80);
  },.82,3.8,{emissive:.65,dimmable:true,pxPerM:256});
  streetAddSign(builder,sign,43,2.3,18.69,0);
}

function buildStreetVerriere(){
  const builder=builders[0];
  const x0=-14,x1=12,z0=-4,z1=4,eave=2.8,ridge=4;
  streetQuad(builder,'glass',[[x0,eave,z1],[x1,eave,z1],[x1,ridge,0],[x0,ridge,0]]);
  streetQuad(builder,'glass',[[x0,eave,z0],[x0,ridge,0],[x1,ridge,0],[x1,eave,z0]]);
  for(let x=x0;x<=x1+.001;x+=3){
    streetBeam(builder,'steelDark',[x,eave,z0],[x,ridge,0],.06);
    streetBeam(builder,'steelDark',[x,ridge,0],[x,eave,z1],.06);
  }
  streetBeam(builder,'steelDark',[x0,ridge,0],[x1,ridge,0],.08);
  streetBeam(builder,'steelDark',[x0,eave,z0],[x1,eave,z0],.07);
  streetBeam(builder,'steelDark',[x0,eave,z1],[x1,eave,z1],.07);
  builder.box('ledWarm',x0,eave-.08,z0-.05,x1,eave-.02,z0+.05,{solid:false,tag:'verriere-led-nord'});
  builder.box('ledWarm',x0,eave-.08,z1-.05,x1,eave-.02,z1+.05,{solid:false,tag:'verriere-led-sud'});
  builder.box('ledWarm',x0,ridge-.10,-.05,x1,ridge-.04,.05,{solid:false,tag:'verriere-led-faite'});
  streetFixtureSpecs.push({level:0,x:0,y:1.8,z:0,color:0xffd2a1,intensity:11,range:18});
}

function streetStorefrontTexture(type){
  return makeCanvasTexture(512,384,(ctx,w,h)=>{
    const glow=ctx.createLinearGradient(0,0,0,h);
    glow.addColorStop(0,'#f2dfc2');
    glow.addColorStop(.42,'#c5a47e');
    glow.addColorStop(1,'#252326');
    ctx.fillStyle=glow;
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle='rgba(35,31,32,.22)';
    ctx.fillRect(18,18,w-36,h-36);
    ctx.fillStyle='#302b29';
    ctx.fillRect(18,h-66,w-36,48);
    if(type===0){
      ctx.fillStyle='#5b4034';
      for(const y of [82,132,182])ctx.fillRect(54,y,190,10);
      const bottleColors=['#6f5140','#7b6650','#4f5b55','#806054'];
      for(let row=0;row<3;row++)for(let i=0;i<9;i++){
        const x=62+i*20,y=82+row*50;
        ctx.fillStyle=bottleColors[(i+row)%bottleColors.length];
        ctx.fillRect(x,y-24,10,24);
        ctx.fillRect(x+2,y-30,6,6);
      }
      ctx.strokeStyle='#3a2d28';
      ctx.lineWidth=3;
      for(const x of [130,250,370]){
        ctx.beginPath();ctx.moveTo(x,20);ctx.lineTo(x,62);ctx.stroke();
        ctx.fillStyle='#ffe0a8';ctx.beginPath();ctx.arc(x,68,12,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle='#4b352c';ctx.fillRect(58,246,280,48);
      ctx.fillStyle='#8a6a4f';ctx.fillRect(58,246,280,10);
      ctx.fillStyle='#252326';
      for(const x of [92,190,288]){
        ctx.fillRect(x,292,42,12);ctx.fillRect(x+4,304,6,38);ctx.fillRect(x+32,304,6,38);
        ctx.beginPath();ctx.arc(x+21,286,20,Math.PI,0);ctx.stroke();
      }
    }else if(type===1){
      const bookColors=['#6b4c3f','#4f5b55','#7a6a58','#5b4c60','#8a6a4f'];
      ctx.fillStyle='#4b3b32';
      for(const y of [70,125,180,235])ctx.fillRect(45,y,250,10);
      for(let row=0;row<4;row++)for(let i=0;i<18;i++){
        const x=52+i*13,y=70+row*55,bh=28+((i*7+row*3)%16);
        ctx.fillStyle=bookColors[(i+row)%bookColors.length];
        ctx.fillRect(x,y+42-bh,10,bh);
      }
      ctx.fillStyle='#5b4034';ctx.fillRect(320,245,150,28);
      ctx.fillStyle='#8a6a4f';ctx.fillRect(320,245,150,8);
      for(let i=0;i<5;i++){
        ctx.fillStyle=bookColors[i%bookColors.length];ctx.fillRect(335+i*22,225,16,20);
      }
    }else if(type===2){
      ctx.fillStyle='#6b4c3f';ctx.fillRect(50,235,300,65);
      ctx.fillStyle='#a47c58';ctx.fillRect(50,235,300,12);
      for(let i=0;i<8;i++){
        ctx.fillStyle=i%2?'#b58a5c':'#c49a6a';
        ctx.beginPath();ctx.ellipse(75+i*34,225,15,9,0,0,Math.PI*2);ctx.fill();
      }
      for(const x of [370,420]){
        ctx.strokeStyle='#5b4034';ctx.lineWidth=5;
        ctx.beginPath();ctx.arc(x,220,28,0,Math.PI);ctx.stroke();
        ctx.fillStyle='#7a6a58';ctx.fillRect(x-28,220,56,35);
      }
    }else if(type===3){
      const potColors=['#6b4c3f','#7a6a58','#4f5b55'];
      for(let i=0;i<5;i++){
        const x=65+i*85;
        ctx.strokeStyle='#3f5b45';ctx.lineWidth=4;
        ctx.beginPath();ctx.moveTo(x,250);ctx.lineTo(x,150);ctx.stroke();
        ctx.fillStyle=i%2?'#4f6b50':'#5b7352';
        for(let j=0;j<5;j++){
          ctx.beginPath();ctx.ellipse(x+(j-2)*10,155+j*15,18,9,(j-2)*.4,0,Math.PI*2);ctx.fill();
        }
        ctx.fillStyle=potColors[i%potColors.length];
        ctx.beginPath();ctx.moveTo(x-22,245);ctx.lineTo(x+22,245);ctx.lineTo(x+15,290);ctx.lineTo(x-15,290);ctx.closePath();ctx.fill();
        ctx.fillStyle='#8a6a4f';ctx.fillRect(x-24,240,48,8);
      }
    }else if(type===4){
      const posterColors=['#4f5b60','#6b4c5a','#5b4c3f'];
      for(let i=0;i<3;i++){
        const x=55+i*145,y=75;
        ctx.fillStyle='#171a1d';ctx.fillRect(x-6,y-6,100,145);
        ctx.fillStyle=posterColors[i];ctx.fillRect(x,y,88,133);
        ctx.fillStyle='rgba(240,220,190,.35)';ctx.fillRect(x+10,y+12,68,45);
        ctx.fillStyle='#252326';ctx.fillRect(x+10,y+75,68,8);ctx.fillRect(x+10,y+92,48,8);
      }
      for(let i=0;i<7;i++){
        ctx.fillStyle='#ffe0a8';ctx.beginPath();ctx.arc(55+i*65,42,7,0,Math.PI*2);ctx.fill();
      }
    }else{
      ctx.strokeStyle='#4b3b32';ctx.lineWidth=5;
      ctx.beginPath();ctx.moveTo(50,170);ctx.lineTo(300,170);ctx.stroke();
      for(let i=0;i<6;i++){
        const x=65+i*38;
        ctx.fillStyle=['#5b4c60','#4f5b55','#6b4c3f'][i%3];
        ctx.beginPath();ctx.moveTo(x,170);ctx.lineTo(x-14,225);ctx.lineTo(x+14,225);ctx.closePath();ctx.fill();
      }
      for(const x of [350,430]){
        ctx.fillStyle='#3b3130';ctx.beginPath();ctx.arc(x,105,18,0,Math.PI*2);ctx.fill();
        ctx.beginPath();ctx.moveTo(x-25,135);ctx.lineTo(x+25,135);ctx.lineTo(x+18,235);ctx.lineTo(x-18,235);ctx.closePath();ctx.fill();
        ctx.strokeStyle='#3b3130';ctx.lineWidth=8;
        ctx.beginPath();ctx.moveTo(x-10,235);ctx.lineTo(x-15,290);ctx.moveTo(x+10,235);ctx.lineTo(x+15,290);ctx.stroke();
      }
    }
    ctx.fillStyle='#171a1d';
    ctx.fillRect(0,0,w,18);ctx.fillRect(0,h-18,w,18);ctx.fillRect(0,0,18,h);ctx.fillRect(w-18,0,18,h);
    ctx.fillRect(w*.33,0,8,h);ctx.fillRect(w*.66,0,8,h);ctx.fillRect(0,h*.55,w,7);
    const dx=w*.73,dy=54,dw=w*.20,dh=h-92;
    ctx.fillStyle='rgba(170,200,210,.16)';ctx.fillRect(dx,dy,dw,dh);
    ctx.strokeStyle='#171a1d';ctx.lineWidth=8;ctx.strokeRect(dx,dy,dw,dh);
    ctx.fillStyle='#d8c7a8';ctx.fillRect(dx+dw-12,dy+dh*.52,4,28);
    ctx.fillStyle='rgba(220,235,240,.08)';
    ctx.beginPath();ctx.moveTo(30,30);ctx.lineTo(150,30);ctx.lineTo(70,h-30);ctx.lineTo(30,h-30);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(w*.42,30);ctx.lineTo(w*.50,30);ctx.lineTo(w*.36,h-30);ctx.lineTo(w*.28,h-30);ctx.closePath();ctx.fill();
  },{repeat:1});
}

function streetStorefrontMaterial(type){
  const texture=streetStorefrontTexture(type);
  const material=new THREE.MeshStandardMaterial({map:texture,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.32,roughness:.62,metalness:0,side:THREE.DoubleSide});
  material.userData.baseEmissive=0xffffff;
  material.userData.baseEmissiveIntensity=.32;
  material.userData.dimmable=true;
  material.userData.noReflect=true;
  return material;
}

function streetWindowTexture(style){
  const rng=makeRng(1700+style);
  return makeCanvasTexture(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#252a31';ctx.fillRect(0,0,w,h);
    for(let floor=0;floor<5;floor++)for(let col=0;col<8;col++){
      const x=16+col*60,y=18+floor*70,ww=44,hh=42;
      const lit=(floor*8+col+style)%4===0;
      ctx.fillStyle='#111827';ctx.fillRect(x,y,ww,hh);
      if(lit){
        const intensity=.35+rng()*.65,tv=rng()<.08;
        const gradient=ctx.createLinearGradient(0,y,0,y+hh);
        if(tv){
          gradient.addColorStop(0,'rgba(130,160,180,.22)');
          gradient.addColorStop(1,'rgba(70,90,110,.08)');
        }else{
          gradient.addColorStop(0,'rgba(255,240,216,.95)');
          gradient.addColorStop(.55,'rgba(244,231,207,.75)');
          gradient.addColorStop(1,'rgba(190,160,130,.35)');
        }
        ctx.save();ctx.globalAlpha=intensity;ctx.fillStyle=gradient;ctx.fillRect(x,y,ww,hh);ctx.restore();
        ctx.fillStyle='rgba(25,22,24,.42)';ctx.fillRect(x+3,y,8,hh);ctx.fillRect(x+ww-11,y,8,hh);
        ctx.fillStyle='rgba(20,18,20,.35)';ctx.fillRect(x+8,y+hh-12,ww-16,8);
        ctx.beginPath();ctx.ellipse(x+ww*.5,y+hh-8,12,5,0,0,Math.PI*2);ctx.fill();
      }else{
        const gradient=ctx.createLinearGradient(0,y,0,y+hh);
        gradient.addColorStop(0,'#1d2530');gradient.addColorStop(1,'#111827');
        ctx.fillStyle=gradient;ctx.fillRect(x,y,ww,hh);
      }
      ctx.fillStyle='#171a1d';ctx.fillRect(x+ww*.5-2,y,4,hh);ctx.fillRect(x,y+hh*.5-2,ww,4);
      ctx.strokeStyle='#171a1d';ctx.lineWidth=4;ctx.strokeRect(x,y,ww,hh);
    }
  },{repeat:1});
}

function streetWindowMaterial(style){
  const texture=streetWindowTexture(style);
  const material=new THREE.MeshStandardMaterial({map:texture,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.34,roughness:.7,metalness:0,side:THREE.DoubleSide});
  material.userData.baseEmissive=0xffffff;
  material.userData.baseEmissiveIntensity=.34;
  material.userData.dimmable=true;
  material.userData.noReflect=true;
  return material;
}

function streetCommerceSign(name,width){
  return makeSign((ctx,w,h)=>{
    ctx.fillStyle='#101820';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#2b3540';ctx.lineWidth=Math.max(2,h*.06);ctx.strokeRect(2,2,w-4,h-4);
    ctx.fillStyle='#f4e7cf';ctx.font=`400 ${Math.round(h*.48)}px ${FONT_FAMILY}`;
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,w*.5,h*.5);
  },width,.62,{emissive:.35,dimmable:true,pxPerM:128});
}

function buildStreetBuildings(){
  const builder=builders[0];
  const bodyMaterials=[0,1,2].map((style)=>{
    const material=new THREE.MeshStandardMaterial({color:[0x5b4a42,0x6f7478,0x3e4c5a][style],roughness:.85,metalness:style===2?.25:0});
    material.userData.baseEmissive=0x000000;
    material.userData.noReflect=true;
    material.userData.receiveShadow=false;
    return material;
  });
  const windowMaterials=[0,1,2].map(streetWindowMaterial);
  const storefrontMaterials=[0,1,2,3,4,5].map(streetStorefrontMaterial);
  const balconyMaterial=new THREE.MeshStandardMaterial({color:0x26332f,roughness:.7,metalness:.35});
  balconyMaterial.userData.baseEmissive=0x000000;
  balconyMaterial.userData.noReflect=true;
  const specs=[];
  const westZ=[[-24,-8],[-8,8],[8,24],[24,34]];
  const eastZ=[[-24,-8],[-8,8],[8,24],[24,34]];
  const northX=[[-28,-12],[-12,4],[4,20],[20,36],[36,58]];
  for(let i=0;i<westZ.length;i++){
    const [a,b]=westZ[i];
    specs.push({x0:-40,x1:-28,z0:a,z1:b,h:[18,24,15,27][i],style:i%3,face:'east'});
  }
  for(let i=0;i<eastZ.length;i++){
    const [a,b]=eastZ[i];
    specs.push({x0:58,x1:70,z0:a,z1:b,h:[21,16,28,19][i],style:(i+1)%3,face:'west'});
  }
  for(let i=0;i<northX.length;i++){
    const [a,b]=northX[i];
    specs.push({x0:a,x1:b,z0:-36,z1:-24,h:[16,22,14,26,18][i],style:(i+2)%3,face:'north'});
  }
  for(let i=0;i<northX.length;i++){
    const [a,b]=northX[i];
    specs.push({x0:a,x1:b,z0:34,z1:46,h:[20,15,25,17,29][i],style:i%3,face:'south'});
  }
  const names=[
    'Café Brume','Librairie Ondéa','Boulangerie Nord','Fleuriste Verrière','Cinéma Ondéa','Boutique A/B',
    'Café des Lignes','Librairie Verrière','Boulangerie des Lignes','Fleuriste des Brumes','Cinéma des Lignes','Boutique des Brumes',
    'Café du Nord','Librairie des Brumes','Boulangerie Ondéa','Fleuriste Ondéa','Cinéma Verrière','Boutique Verrière'
  ];
  const balconyMatrices=[];
  let index=0;
  for(const spec of specs){
    const body=bodyMaterials[spec.style];
    builder.box(body,spec.x0,0,spec.z0,spec.x1,spec.h,spec.z1,{solid:false,tag:'immeuble'});
    let width,x,z,ry,nx,nz;
    if(spec.face==='east'){
      width=spec.z1-spec.z0;x=spec.x1+.02;z=(spec.z0+spec.z1)*.5;ry=Math.PI/2;nx=1;nz=0;
    }else if(spec.face==='west'){
      width=spec.z1-spec.z0;x=spec.x0-.02;z=(spec.z0+spec.z1)*.5;ry=-Math.PI/2;nx=-1;nz=0;
    }else if(spec.face==='north'){
      width=spec.x1-spec.x0;x=(spec.x0+spec.x1)*.5;z=spec.z1+.02;ry=0;nx=0;nz=1;
    }else{
      width=spec.x1-spec.x0;x=(spec.x0+spec.x1)*.5;z=spec.z0-.02;ry=Math.PI;nx=0;nz=-1;
    }
    const upperBottom=5.3;
    streetPlane(builder,windowMaterials[spec.style],width,spec.h-upperBottom,x,(upperBottom+spec.h)*.5,z,ry);
    const commerceWidth=Math.min(6,width);
    streetPlane(builder,storefrontMaterials[index%6],commerceWidth,4.5,x,2.25,z,ry);
    const sign=streetCommerceSign(names[index%names.length],commerceWidth);
    streetAddSign(builder,sign,x+nx*.04,4.85,z+nz*.04,ry);
    if(spec.face==='east'||spec.face==='west'){
      const cx=spec.face==='east'?spec.x1:spec.x0;
      builder.box(body,cx-.18,spec.h-.25,spec.z0-.1,cx+.18,spec.h,spec.z1+.1,{solid:false,tag:'corniche'});
    }else{
      const cz=spec.face==='north'?spec.z1:spec.z0;
      builder.box(body,spec.x0-.1,spec.h-.25,cz-.18,spec.x1+.1,spec.h,cz+.18,{solid:false,tag:'corniche'});
    }
    const count=Math.max(1,Math.floor(width/3));
    for(let floor=7;floor<spec.h-1;floor+=4){
      for(let j=0;j<count;j++){
        const along=(j+.5)*width/count;
        if(spec.face==='east'||spec.face==='west'){
          const px=spec.face==='east'?spec.x1+.35:spec.x0-.35;
          const pz=spec.z0+along;
          balconyMatrices.push(streetMatrix(px,floor,pz,0,0,0,.65,.12,1.8));
        }else{
          const px=spec.x0+along;
          const pz=spec.face==='north'?spec.z1+.35:spec.z0-.35;
          balconyMatrices.push(streetMatrix(px,floor,pz,0,0,0,1.8,.12,.65));
        }
      }
    }
    index++;
  }
  if(balconyMatrices.length)builder.instances(new THREE.BoxGeometry(1,1,1),balconyMaterial,balconyMatrices,{castShadow:false});
  const silhouette=new THREE.MeshStandardMaterial({color:0x111827,roughness:1,metalness:0});
  silhouette.userData.baseEmissive=0x000000;
  silhouette.userData.noReflect=true;
  for(let i=0;i<8;i++){
    const x=-60+i*18;
    builder.box(silhouette,x,0,-58,x+12,24+(i%3)*6,-46,{solid:false,tag:'silhouette-lointaine'});
    builder.box(silhouette,x,0,46,x+12,24+((i+1)%3)*6,58,{solid:false,tag:'silhouette-lointaine'});
  }
}

function buildStreetFurniture(){
  const builder=builders[0];
  const lamps=streetLampPositions;
  for(let i=0;i<lamps.length;i++){
    const [x,z]=lamps[i];
    builder.cyl('steelDark',x,0,z,.06,3.2,{solid:false,segments:8,tag:'lampadaire-mat'});
    builder.box('steelDark',x-.20,3.12,z-.14,x+.20,3.28,z+.14,{solid:false,tag:'lampadaire-tete'});
    builder.box('ledWhite',x-.16,3.10,z-.10,x+.16,3.16,z+.10,{solid:false,tag:'lampadaire-led'});
    addSolid(x-.08,0,z-.08,x+.08,3.2,z+.08,{tag:'lampadaire'});
  }
  const trees=[[-22,-18],[-10,-18],[2,-18],[14,-18],[48,-18],[48,8]];
  const trunkMatrices=[];
  const foliageMatrices=[];
  const foliageColors=[];
  const foliageMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,metalness:0});
  foliageMaterial.userData.baseEmissive=0x000000;
  foliageMaterial.userData.noReflect=true;
  for(let i=0;i<trees.length;i++){
    const [x,z]=trees[i];
    trunkMatrices.push(streetMatrix(x,1.4,z));
    for(let j=0;j<3;j++){
      foliageMatrices.push(streetMatrix(x+(j-1)*.35,3.0+j*.42,z+(j%2?.25:-.25),0,0,0,.75+j*.12,.65+j*.1,.75+j*.12));
      foliageColors.push(new THREE.Color([0x263b32,0x314b3d,0x1d302b][(i+j)%3]));
    }
    builder.box('grille',x-.65,.12,z-.65,x+.65,.14,z+.65,{faces:'+y',solid:false,tag:'arbre-grille'});
    addSolid(x-.18,0,z-.18,x+.18,2.8,z+.18,{tag:'arbre'});
  }
  builder.instances(new THREE.CylinderGeometry(.12,.18,2.8,8), 'wood',trunkMatrices,{castShadow:false});
  builder.instances(new THREE.IcosahedronGeometry(1,1),foliageMaterial,foliageMatrices,{castShadow:false,colors:foliageColors});
  const benches=[[-20,16],[8,16],[48,16]];
  for(const [x,z] of benches){
    builder.box('wood',x-1.2,.45,z-.3,x+1.2,.55,z+.3,{solid:false,tag:'banc-assise'});
    builder.box('wood',x-1.2,.55,z+.22,x+1.2,1.1,z+.32,{solid:false,tag:'banc-dossier'});
    for(const dx of [-1,1])builder.box('steelDark',x+dx-.06,0,z-.25,x+dx+.06,.45,z+.25,{solid:false,tag:'banc-pied'});
    addSolid(x-1.2,0,z-.35,x+1.2,1.1,z+.35,{tag:'banc'});
  }
  for(const [x,z] of [[-26,16],[52,16]]){
    builder.cyl('steelDark',x,0,z,.25,.8,{solid:true,segments:12,tag:'poubelle'});
    builder.cyl('steel',x,.8,z,.27,.08,{solid:false,segments:12,tag:'poubelle-couvercle'});
  }
  for(const [x,z] of [[28,18],[44,18],[28,32],[44,32]]){
    builder.cyl('steel',x,0,z,.12,.9,{solid:true,segments:10,tag:'potelet'});
    builder.box('ledWhite',x-.13,.75,z-.13,x+.13,.82,z+.13,{solid:false,tag:'potelet-led'});
  }
  const wheelMatrices=[];
  const wheelMaterial=new THREE.MeshStandardMaterial({color:0x151a1d,roughness:.8,metalness:.1});
  wheelMaterial.userData.baseEmissive=0x000000;
  wheelMaterial.userData.noReflect=true;
  for(let i=0;i<3;i++){
    const x=46+i*2,z=-20;
    streetBeam(builder,'steel',[x-.4,0,z],[x-.4,1,z],.035);
    streetBeam(builder,'steel',[x-.4,1,z],[x+.4,1,z],.035);
    streetBeam(builder,'steel',[x+.4,1,z],[x+.4,0,z],.035);
    addSolid(x-.45,0,z-.08,x+.45,1,z+.08,{tag:'arceau-velo'});
    const bx=x,bz=-21;
    wheelMatrices.push(streetMatrix(bx-.65,.35,bz),streetMatrix(bx+.65,.35,bz));
    streetBeam(builder,'steel',[bx-.65,.35,bz],[bx,.35,bz],.025);
    streetBeam(builder,'steel',[bx,.35,bz],[bx+.65,.35,bz],.025);
    streetBeam(builder,'steel',[bx-.65,.35,bz],[bx-.2,.9,bz],.025);
    streetBeam(builder,'steel',[bx-.2,.9,bz],[bx,.35,bz],.025);
    streetBeam(builder,'steel',[bx-.2,.9,bz],[bx+.45,1,bz],.025);
    streetBeam(builder,'steel',[bx+.45,1,bz],[bx+.65,.35,bz],.025);
    addSolid(bx-1,0,bz-.25,bx+1,1,bz+.25,{tag:'velo'});
  }
  builder.instances(new THREE.TorusGeometry(.32,.035,6,16),wheelMaterial,wheelMatrices,{castShadow:false});
  const x0=-23,x1=-17,z0=30.5,z1=33.5,roof=2.8;
  for(const x of [x0,x1])for(const z of [z0,z1])builder.box('steelDark',x-.06,0,z-.06,x+.06,roof,z+.06,{solid:true,tag:'abribus-poteau'});
  builder.box('glass',x0,0,z1-.03,x1,roof,z1+.03,{solid:true,tag:'abribus-verre-fond'});
  builder.box('glass',x0-.03,0,z0,x0+.03,roof,z1,{solid:true,tag:'abribus-verre-cote'});
  builder.box('glass',x1-.03,0,z0,x1+.03,roof,z1,{solid:true,tag:'abribus-verre-cote'});
  builder.box('steelDark',x0,roof-.12,z0,x1,roof,z1,{solid:false,tag:'abribus-toit'});
  builder.box('ledWhite',x0+.2,roof-.18,z0+.1,x1-.2,roof-.12,z0+.16,{solid:false,tag:'abribus-led'});
  builder.box('wood',x0+.4,.45,z1-.5,x1-.4,.55,z1-.2,{solid:false,tag:'abribus-banc'});
  addSolid(x0+.4,0,z1-.5,x1-.4,.55,z1-.2,{tag:'abribus-banc'});
}

function streetUpdateFixtureLayout(){
  if(streetFixtureLayoutApplied||!window.STATION.lightingFixtures||!window.STATION.addFixture)return;
  const fixtures=window.STATION.lightingFixtures;
  const old=fixtures.filter((fixture)=>fixture.level===0&&!fixture.emergency&&fixture.y===3.2);
  for(const fixture of fixtures){
    if(fixture.level===0&&fixture.emergency)fixture.intensity=4;
  }
  for(let i=0;i<streetLampPositions.length;i++){
    const [x,z]=streetLampPositions[i];
    if(old[i]){
      const fixture=old[i];
      fixture.x=x;fixture.z=z;fixture.position.set(x,3.2,z);fixture.intensity=10;fixture.range=28;
    }else{
      window.STATION.addFixture(0,{x,y:3.2,z,color:i%2?0xffd2a1:0xddeeff,intensity:10,range:28});
    }
  }
  for(let i=streetLampPositions.length;i<old.length;i++){
    const index=fixtures.indexOf(old[i]);
    if(index>=0)fixtures.splice(index,1);
  }
  if(window.STATION.lighting){
    const oldSet=new Set(old);
    for(const light of window.STATION.lighting.allLights||window.STATION.lighting.pool){
      const fixture=light.userData.fixture;
      if(fixture&&oldSet.has(fixture)){
        light.position.copy(fixture.position);
        light.color.set(fixture.color);
        light.distance=fixture.range;
      }
    }
    window.STATION.lighting.assign();
  }
  streetFixtureLayoutApplied=true;
}

function buildStreetVehicles(){
  const builder=builders[0];
  const paints=[0x7a2f2f,0x2f4f6f,0x6f6f6f,0x315f55].map((color)=>{
    const material=new THREE.MeshStandardMaterial({color,roughness:.28,metalness:.55});
    material.userData.baseEmissive=0x000000;
    material.userData.noReflect=true;
    return material;
  });
  const wheelMaterial=new THREE.MeshStandardMaterial({color:0x111518,roughness:.85,metalness:.05});
  wheelMaterial.userData.baseEmissive=0x000000;
  wheelMaterial.userData.noReflect=true;
  const rearLightMaterial=new THREE.MeshStandardMaterial({color:0x220000,emissive:0xff3322,emissiveIntensity:.8,roughness:.35,metalness:0});
  rearLightMaterial.userData.baseEmissive=0xff3322;
  rearLightMaterial.userData.baseEmissiveIntensity=.8;
  rearLightMaterial.userData.dimmable=true;
  const wheelMatrices=[],hubMatrices=[];
  const cars=[[-18,25],[-6,25],[6,25],[18,25]];
  for(let i=0;i<cars.length;i++){
    const [x,z]=cars[i];
    const paint=paints[i];
    builder.add(paint,new THREE.SphereGeometry(1,16,8),streetMatrix(x,.65,z,0,0,0,2.1,.45,.9),{worldUV:true,solid:false,tag:'voiture-carrosserie'});
    builder.add(paint,new THREE.SphereGeometry(1,16,8),streetMatrix(x,1.15,z,0,0,0,1.15,.55,.72),{worldUV:true,solid:false,tag:'voiture-cabine'});
    builder.box(paint,x+.72,.95,z-.72,x+1.72,1.08,z+.72,{solid:false,tag:'voiture-capot',bevel:.12});
    builder.box(paint,x-1.72,.95,z-.72,x-.72,1.08,z+.72,{solid:false,tag:'voiture-coffre',bevel:.12});
    for(const dz of [-.73,.73])builder.box('glassDark',x-.72,1.12,z+dz-.025,x+.72,1.48,z+dz+.025,{solid:false,tag:'voiture-vitres-lateraux'});
    builder.box('glassDark',x+.98,1.12,z-.52,x+1.04,1.48,z+.52,{solid:false,tag:'voiture-parbrise'});
    builder.box('glassDark',x-1.04,1.12,z-.52,x-.98,1.48,z+.52,{solid:false,tag:'voiture-vitre-arriere'});
    builder.box(paint,x-.95,1.48,z-.65,x+.95,1.53,z+.65,{solid:false,tag:'voiture-toit',bevel:.08});
    for(const dx of [-1.35,1.35])for(const dz of [-.9,.9]){
      wheelMatrices.push(streetMatrix(x+dx,.35,z+dz,Math.PI/2,0,0));
      hubMatrices.push(streetMatrix(x+dx,.35,z+dz,Math.PI/2,0,0));
    }
    for(const dz of [-.55,.55]){
      builder.add('ledWhite',new THREE.SphereGeometry(1,12,8),streetMatrix(x+2.02,.68,z+dz,0,0,0,.12,.10,.16),{worldUV:true,solid:false,tag:'voiture-phare'});
      builder.add(rearLightMaterial,new THREE.SphereGeometry(1,12,8),streetMatrix(x-2.02,.68,z+dz,0,0,0,.12,.10,.16),{worldUV:true,solid:false,tag:'voiture-feu-arriere'});
    }
    builder.box('steelDark',x+1.98,.42,z-.32,x+2.04,.58,z+.32,{solid:false,tag:'voiture-grille'});
    for(const dz of [-.88,.88])builder.box(paint,x+.55,1.25,z+dz-.05,x+.75,1.38,z+dz+.05,{solid:false,tag:'voiture-retroviseur'});
    addSolid(x-2.2,0,z-1,x+2.2,1.75,z+1,{tag:'voiture'});
  }
  builder.instances(new THREE.CylinderGeometry(.32,.32,.18,16),wheelMaterial,wheelMatrices,{castShadow:false});
  builder.instances(new THREE.CylinderGeometry(.14,.14,.19,12),'steel',hubMatrices,{castShadow:false});
}

function buildStreetRoadDetails(){
  const builder=builders[0];
  const paint=new THREE.MeshStandardMaterial({color:0xd8d8d0,roughness:.7,metalness:0});
  paint.userData.baseEmissive=0x000000;
  for(let x=-28;x<58;x+=4)builder.box(paint,x,.045,24.94,x+2,.055,25.06,{solid:false,tag:'marquage-axe'});
  for(let z=20.5;z<30;z+=1)builder.box(paint,30,.045,z,34,.055,z+.5,{solid:false,tag:'passage-pieton'});
  builder.box('grille',-28,.04,20.05,58,.06,20.25,{solid:false,tag:'caniveau-nord'});
  builder.box('grille',-28,.04,29.75,58,.06,29.95,{solid:false,tag:'caniveau-sud'});
  for(const x of [-20,0,20,40])builder.box('grille',x-.45,.045,24.55,x+.45,.055,25.45,{faces:'+y',solid:false,tag:'plaque-egout'});
  builder.box('paintYellow',-28,.045,27.8,58,.055,27.9,{solid:false,tag:'marquage-jaune'});
}

function buildStreetSky(){
  const rng=makeRng(1200);
  const texture=makeCanvasTexture(1024,512,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#07101f');
    gradient.addColorStop(.45,'#142438');
    gradient.addColorStop(.72,'#26364a');
    gradient.addColorStop(1,'#101820');
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<70;i++){
      const x=rng()*w,y=rng()*h*.68,r=30+rng()*100;
      const cloud=ctx.createRadialGradient(x,y,0,x,y,r);
      cloud.addColorStop(0,'rgba(120,145,170,.16)');
      cloud.addColorStop(1,'rgba(20,35,52,0)');
      ctx.fillStyle=cloud;
      ctx.beginPath();
      ctx.ellipse(x,y,r*1.8,r*.55,0,0,Math.PI*2);
      ctx.fill();
    }
    const glow=ctx.createRadialGradient(w*.5,h*.72,0,w*.5,h*.72,w*.48);
    glow.addColorStop(0,'rgba(255,174,105,.24)');
    glow.addColorStop(.45,'rgba(80,120,160,.10)');
    glow.addColorStop(1,'rgba(10,20,35,0)');
    ctx.fillStyle=glow;
    ctx.fillRect(0,h*.45,w,h*.55);
  },{repeat:1});
  const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,toneMapped:false});
  streetSky=new THREE.Mesh(new THREE.SphereGeometry(180,32,16),material);
  streetSky.name='ciel-nuit';
  streetSky.userData.noReflect=true;
  streetSky.frustumCulled=false;
  streetSky.renderOrder=-100;
  Game.levels[0].add(streetSky);
}

function streetUpdateAtmosphere(dt){
  const level=player.freeView?levelOf(Game.camera.position.y):player.level;
  const target=level===0?1:0;
  const cameraY=Game.camera?Game.camera.position.y:player.pos.y+player.eye;
  const cameraBelow=cameraY<-1.5;
  const atmosphereActive=target===1&&!cameraBelow;
  streetFogMix=target;
  if(!streetFog)streetFog=new THREE.FogExp2(0x101c2c,0);
  Game.scene.fog=streetFog;
  streetFog.density=atmosphereActive&&streetFogMix>.001?streetFogMix*.018:0;
  if(streetSky){
    streetSky.visible=atmosphereActive;
    streetSky.material.color.setScalar(.08+.92*Math.sqrt(clamp(Game.brightness,0,1)));
  }
  if(streetRain)streetRain.visible=atmosphereActive;
  if(streetSplashes)streetSplashes.visible=atmosphereActive;
  if(streetRunoff)streetRunoff.visible=atmosphereActive;
}

function buildStreetRain(){
  const maxDrops=6000;
  const positions=new Float32Array(maxDrops*2*3);
  const ends=new Float32Array(maxDrops*2);
  const rng=makeRng(1300);
  for(let i=0;i<maxDrops;i++){
    const seed=[rng(),rng(),rng()];
    for(let end=0;end<2;end++){
      const index=i*2+end;
      positions[index*3]=seed[0];
      positions[index*3+1]=seed[1];
      positions[index*3+2]=seed[2];
      ends[index]=end;
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('aEnd',new THREE.BufferAttribute(ends,1));
  geometry.setDrawRange(0,maxDrops*2);
  const material=new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0},uCenter:{value:new THREE.Vector3()},uHeight:{value:12}},
    vertexShader:`
      uniform float uTime;
      uniform vec3 uCenter;
      uniform float uHeight;
      attribute float aEnd;
      varying vec3 vWorld;
      void main(){
        float px=uCenter.x+(position.x-.5)*30.0;
        float pz=uCenter.z+(position.z-.5)*30.0;
        float inVerriere=step(-14.0,px)*step(px,12.0)*step(-4.0,pz)*step(pz,4.0);
        float minY=mix(0.0,-2.0,inVerriere);
        float range=uHeight-minY;
        float y=minY+mod(position.y*range-uTime*(8.0+position.x*4.0),range);
        float wind=.08;
        vec3 p=vec3(px+(uHeight-y)*wind,y,pz);
        if(aEnd>.5&&p.y<uHeight){p.y+=.35;p.x+=.35*wind;}
        vec4 world=modelMatrix*vec4(p,1.0);
        vWorld=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:`
      varying vec3 vWorld;
      void main(){
        bool verriere=vWorld.x>-14.0&&vWorld.x<12.0&&vWorld.z>-4.0&&vWorld.z<4.0;
        if(vWorld.y<0.0&&!verriere)discard;
        if(vWorld.x>30.3&&vWorld.x<41.7&&vWorld.z>-2.7&&vWorld.z<18.2&&vWorld.y<4.2)discard;
        if(vWorld.x>-23.0&&vWorld.x<-17.0&&vWorld.z>30.5&&vWorld.z<33.5&&vWorld.y<2.8)discard;
        gl_FragColor=vec4(.25,.32,.42,.18);
      }
    `,
    transparent:true,
    depthWrite:false,
    blending:THREE.NormalBlending,
    toneMapped:false
  });
  streetRain=new THREE.LineSegments(geometry,material);
  streetRain.material.linewidth=.5;
  streetRain.material.opacity=.18;
  streetRain.name='pluie';
  streetRain.userData.noReflect=true;
  streetRain.frustumCulled=false;
  streetRain.renderOrder=20;
  Game.levels[0].add(streetRain);

  const maxPoints=600;
  const pointPositions=new Float32Array(maxPoints*3);
  const pointRng=makeRng(1400);
  for(let i=0;i<maxPoints;i++){
    pointPositions[i*3]=pointRng();
    pointPositions[i*3+1]=pointRng();
    pointPositions[i*3+2]=pointRng();
  }
  const pointGeometry=new THREE.BufferGeometry();
  pointGeometry.setAttribute('position',new THREE.BufferAttribute(pointPositions,3));
  pointGeometry.setDrawRange(0,maxPoints);
  const pointMaterial=new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0},uCenter:{value:new THREE.Vector3()}},
    vertexShader:`
      uniform float uTime;
      uniform vec3 uCenter;
      varying vec3 vWorld;
      void main(){
        float px=uCenter.x+(position.x-.5)*30.0;
        float pz=uCenter.z+(position.z-.5)*30.0;
        float phase=fract(position.y+uTime*(.8+position.x));
        vec3 p=vec3(px,.03+phase*.08,pz);
        vec4 world=modelMatrix*vec4(p,1.0);
        vWorld=world.xyz;
        vec4 mv=viewMatrix*world;
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(10.0/max(1.0,-mv.z),1.0,5.0);
      }
    `,
    fragmentShader:`
      varying vec3 vWorld;
      void main(){
        if(vWorld.x>30.3&&vWorld.x<41.7&&vWorld.z>-2.7&&vWorld.z<18.2)discard;
        if(vWorld.x>-23.0&&vWorld.x<-17.0&&vWorld.z>30.5&&vWorld.z<33.5)discard;
        float d=length(gl_PointCoord-.5);
        if(d<.22||d>.5)discard;
        gl_FragColor=vec4(.65,.80,.95,.35*(1.0-d*2.0));
      }
    `,
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
    toneMapped:false
  });
  streetSplashes=new THREE.Points(pointGeometry,pointMaterial);
  streetSplashes.name='eclaboussures';
  streetSplashes.userData.noReflect=true;
  streetSplashes.frustumCulled=false;
  streetSplashes.renderOrder=21;
  Game.levels[0].add(streetSplashes);

  const maxRunoff=80;
  const runoffPositions=new Float32Array(maxRunoff*2*3);
  const runoffEnds=new Float32Array(maxRunoff*2);
  const runoffRng=makeRng(1500);
  for(let i=0;i<maxRunoff;i++){
    let x,z;
    if(i%2===0){
      x=runoffRng()<.5?31.47:40.53;
      z=-1.5+runoffRng()*18.5;
    }else{
      z=runoffRng()<.5?-1.52:17.08;
      x=runoffRng()<.5?31.5+runoffRng()*1.5:39+runoffRng()*1.5;
    }
    const y=runoffRng()*4.2;
    for(let end=0;end<2;end++){
      const index=i*2+end;
      runoffPositions[index*3]=x;
      runoffPositions[index*3+1]=y;
      runoffPositions[index*3+2]=z;
      runoffEnds[index]=end;
    }
  }
  const runoffGeometry=new THREE.BufferGeometry();
  runoffGeometry.setAttribute('position',new THREE.BufferAttribute(runoffPositions,3));
  runoffGeometry.setAttribute('aEnd',new THREE.BufferAttribute(runoffEnds,1));
  const runoffMaterial=new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0}},
    vertexShader:`
      uniform float uTime;
      attribute float aEnd;
      void main(){
        float y=mod(position.y-uTime*(.5+position.x*.02)+4.2,4.2);
        vec3 p=vec3(position.x,y,position.z);
        if(aEnd>.5)p.y+=.18;
        gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.0);
      }
    `,
    fragmentShader:`void main(){gl_FragColor=vec4(.65,.78,.90,.12);}`,
    transparent:true,
    depthWrite:false,
    toneMapped:false
  });
  streetRunoff=new THREE.LineSegments(runoffGeometry,runoffMaterial);
  streetRunoff.name='ruissellement-pavillon';
  streetRunoff.userData.noReflect=true;
  streetRunoff.frustumCulled=false;
  streetRunoff.renderOrder=22;
  Game.levels[0].add(streetRunoff);
  onUpdate(streetUpdateRainEffects);
  streetUpdateRainEffects();
}

function streetUpdateRainEffects(){
  const level=player.freeView?levelOf(Game.camera.position.y):player.level;
  const visible=level===0;
  const preset=QUALITY_PRESETS[String(Game.quality).toUpperCase()]||QUALITY_PRESETS.HAUTE;
  const count=Math.min(3000,preset.rain||6000);
  if(streetRain){
    streetRain.visible=visible;
    streetRain.geometry.setDrawRange(0,Math.min(6000,count)*2);
    streetRain.material.uniforms.uTime.value=Game.time;
    streetRain.material.uniforms.uCenter.value.copy(Game.camera.position);
  }
  if(streetSplashes){
    streetSplashes.visible=visible;
    streetSplashes.geometry.setDrawRange(0,Math.min(600,Math.floor(count*.12)));
    streetSplashes.material.uniforms.uTime.value=Game.time;
    streetSplashes.material.uniforms.uCenter.value.copy(Game.camera.position);
  }
  if(streetRunoff){
    streetRunoff.visible=visible;
    streetRunoff.material.uniforms.uTime.value=Game.time;
  }
}

function buildStreet(){
  if(streetBuilt)return;
  streetBuilt=true;
  buildStreetPavilion();
  buildStreetTotem();
  buildStreetVerriere();
  buildStreetBuildings();
  buildStreetFurniture();
  buildStreetVehicles();
  buildStreetRoadDetails();
  buildStreetSky();
  buildStreetRain();
  onUpdate(streetUpdateFixtureLayout);
  const initialLevel=player.freeView?levelOf(Game.camera.position.y):player.level;
  streetFogMix=initialLevel===0?1:0;
  streetUpdateAtmosphere(0);
  onUpdate(streetUpdateAtmosphere);
}

window.STATION.buildStreet=buildStreet;
