let platformPostersBuilt=false;
let platformPosterBoxMaterial=null;
let platformPosterNetworkMaterial=null;
const platformPosterMaterials=[];
const platformPosterLineMaterials={};
const platformPosterRecords=[];
const platformPosterQuays=[
  {id:'A',builder:2,baseY:-14,axis:'x',line:'A'},
  {id:'B',builder:3,baseY:-22,axis:'z',line:'B'}
];

function platformPosterText(ctx,text,x,y,size,color,align='center'){
  ctx.fillStyle=color;
  ctx.font=`700 ${size}px ${FONT_FAMILY}`;
  ctx.textAlign=align;
  ctx.textBaseline='middle';
  ctx.fillText(text,x,y);
}

function platformPosterDrawJazz(ctx,w,h){
  ctx.save();
  const gradient=ctx.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,'#17152d');gradient.addColorStop(1,'#5b2b4d');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  for(let i=0;i<7;i++){
    ctx.strokeStyle=`rgba(255,190,90,${.18+i*.05})`;ctx.lineWidth=5+i*2;
    ctx.beginPath();ctx.arc(w*(.18+i*.1),h*(.28+i*.035),w*(.10+i*.018),0,Math.PI*2);ctx.stroke();
  }
  ctx.strokeStyle='#f2c14e';ctx.lineWidth=18;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(w*.58,h*.18);ctx.bezierCurveTo(w*.42,h*.28,w*.68,h*.38,w*.48,h*.52);ctx.bezierCurveTo(w*.34,h*.62,w*.62,h*.66,w*.55,h*.76);ctx.stroke();
  ctx.fillStyle='#f2c14e';ctx.fillRect(w*.54,h*.14,w*.12,h*.035);
  for(let i=0;i<6;i++){
    ctx.fillStyle='#f5f7f8';ctx.beginPath();ctx.arc(w*(.48+i*.018),h*(.34+i*.055),8,0,Math.PI*2);ctx.fill();
  }
  platformPosterText(ctx,'FESTIVAL DE JAZZ',w*.5,h*.09,42,'#f5f7f8');
  platformPosterText(ctx,'ONDÉA SOUNDS',w*.5,h*.84,28,'#f2c14e');
  platformPosterText(ctx,'12–14 JUIN 2026',w*.5,h*.90,25,'#f5f7f8');
  platformPosterText(ctx,'VERRIÈRE · 20H30',w*.5,h*.95,20,'#d9c8ef');
  ctx.restore();
}

function platformPosterDrawAstronomy(ctx,w,h){
  ctx.save();
  const gradient=ctx.createLinearGradient(0,0,0,h);
  gradient.addColorStop(0,'#07152d');gradient.addColorStop(1,'#273b68');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  for(let i=0;i<70;i++){
    const x=(i*83%500)+6,y=(i*137%700)+20;
    ctx.fillStyle=i%4===0?'#f2c14e':'#f5f7f8';ctx.beginPath();ctx.arc(x,y,1.5+i%3,0,Math.PI*2);ctx.fill();
  }
  ctx.strokeStyle='#8fc8ff';ctx.lineWidth=3;
  for(const [x,y,rx,ry,angle] of [[w*.5,h*.43,190,75,-.25],[w*.5,h*.43,145,115,.45],[w*.5,h*.43,220,145,.1]]){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.stroke();
  }
  const planets=[[w*.28,h*.35,34,'#d9638f'],[w*.68,h*.30,48,'#f2c14e'],[w*.52,h*.58,28,'#1fb8a6'],[w*.76,h*.55,20,'#8d6bd6']];
  for(const [x,y,r,color] of planets){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x-r*.25,y-r*.25,r*.65,0,Math.PI*2);ctx.stroke();
  }
  platformPosterText(ctx,'EXPOSITION ASTRONOMIE',w*.5,h*.09,35,'#f5f7f8');
  platformPosterText(ctx,'GALERIE ORBITE',w*.5,h*.84,28,'#8fc8ff');
  platformPosterText(ctx,'DU 03 AU 28 JUIN 2026',w*.5,h*.90,23,'#f5f7f8');
  platformPosterText(ctx,'PLANÈTES & LUMIÈRES',w*.5,h*.95,20,'#d9e8ff');
  ctx.restore();
}

function platformPosterDrawSea(ctx,w,h){
  ctx.save();
  const gradient=ctx.createLinearGradient(0,0,0,h);
  gradient.addColorStop(0,'#8fc8ff');gradient.addColorStop(.48,'#1f6f9f');gradient.addColorStop(1,'#102b4d');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  const glow=ctx.createRadialGradient(w*.76,h*.24,0,w*.76,h*.24,100);
  glow.addColorStop(0,'rgba(255,240,170,.8)');glow.addColorStop(1,'rgba(255,240,170,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h*.5);
  ctx.fillStyle='#f2c14e';ctx.beginPath();ctx.arc(w*.76,h*.24,48,0,Math.PI*2);ctx.fill();
  for(let j=0;j<4;j++){
    ctx.strokeStyle=j%2?'#d9f2ff':'#8fc8ff';ctx.lineWidth=10-j*2;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(0,h*(.43+j*.10));
    ctx.bezierCurveTo(w*.25,h*(.35+j*.10),w*.45,h*(.52+j*.10),w*.65,h*(.43+j*.10));
    ctx.bezierCurveTo(w*.82,h*(.35+j*.10),w*.92,h*(.48+j*.10),w,h*(.42+j*.10));ctx.stroke();
  }
  platformPosterText(ctx,'VOYAGE À LA MER',w*.5,h*.09,40,'#f5f7f8');
  platformPosterText(ctx,'BRUMES EXPRESS',w*.5,h*.84,28,'#f2c14e');
  platformPosterText(ctx,'DÈS LE 01 JUILLET',w*.5,h*.90,24,'#f5f7f8');
  platformPosterText(ctx,'PORT-CÉLESTE · QUAI DES BRUMES',w*.5,h*.95,18,'#d9f2ff');
  ctx.restore();
}

function platformPosterDrawPerfume(ctx,w,h){
  ctx.save();
  const gradient=ctx.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,'#102d2a');gradient.addColorStop(.55,'#315c4d');gradient.addColorStop(1,'#b58a4a');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(255,255,255,.12)';ctx.beginPath();ctx.arc(w*.2,h*.25,150,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#d8b56a';ctx.fillRect(w*.42,h*.20,w*.16,h*.10);
  const bottle=ctx.createLinearGradient(w*.3,h*.3,w*.7,h*.7);
  bottle.addColorStop(0,'#f4e3b0');bottle.addColorStop(.5,'#b58a4a');bottle.addColorStop(1,'#5b3c2a');
  ctx.fillStyle=bottle;mezzRoundedRect(ctx,w*.30,h*.30,w*.40,h*.40,28);ctx.fill();
  ctx.strokeStyle='#f4e3b0';ctx.lineWidth=5;mezzRoundedRect(ctx,w*.30,h*.30,w*.40,h*.40,28);ctx.stroke();
  ctx.fillStyle='#10232d';mezzRoundedRect(ctx,w*.37,h*.43,w*.26,h*.15,10);ctx.fill();
  platformPosterText(ctx,'VERRIÈRE 17',w*.5,h*.505,22,'#f4e3b0');
  platformPosterText(ctx,'PARFUM',w*.5,h*.09,46,'#f5f7f8');
  platformPosterText(ctx,'VERRIÈRE 17',w*.5,h*.84,28,'#f2c14e');
  platformPosterText(ctx,'ÉDITION LIMITÉE',w*.5,h*.90,24,'#f5f7f8');
  platformPosterText(ctx,'EAU DE QUAI · 50 ML',w*.5,h*.95,20,'#f4e3b0');
  ctx.restore();
}

function platformPosterDrawNoir(ctx,w,h){
  ctx.save();
  const gradient=ctx.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,'#11151b');gradient.addColorStop(1,'#35404a');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='rgba(180,210,230,.35)';ctx.lineWidth=3;
  for(let i=0;i<45;i++){
    const x=(i*97%540)-20,y=(i*61%700);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-18,y+42);ctx.stroke();
  }
  ctx.fillStyle='#080b10';ctx.beginPath();ctx.arc(w*.5,h*.36,48,0,Math.PI*2);ctx.fill();
  ctx.fillRect(w*.34,h*.27,w*.32,h*.055);
  ctx.beginPath();ctx.moveTo(w*.34,h*.43);ctx.lineTo(w*.66,h*.43);ctx.lineTo(w*.78,h*.76);ctx.lineTo(w*.22,h*.76);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#8fc8ff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(w*.5,h*.43);ctx.lineTo(w*.5,h*.72);ctx.stroke();
  platformPosterText(ctx,'FILM NOIR',w*.5,h*.09,46,'#f5f7f8');
  platformPosterText(ctx,'CINÉ ONDÉA',w*.5,h*.84,28,'#8fc8ff');
  platformPosterText(ctx,'SAMEDI · 20H',w*.5,h*.90,24,'#f5f7f8');
  platformPosterText(ctx,'PLACE DE LA VERRIÈRE',w*.5,h*.95,20,'#d9e8ff');
  ctx.restore();
}

function platformPosterDrawNight(ctx,w,h){
  ctx.save();
  const gradient=ctx.createLinearGradient(0,0,0,h);
  gradient.addColorStop(0,'#07152d');gradient.addColorStop(1,'#17152d');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#f2c14e';ctx.beginPath();ctx.arc(w*.76,h*.20,42,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#07152d';ctx.beginPath();ctx.arc(w*.80,h*.17,42,0,Math.PI*2);ctx.fill();
  for(let i=0;i<35;i++){
    ctx.fillStyle='#f5f7f8';ctx.beginPath();ctx.arc((i*89%500)+6,(i*113%330)+20,2,0,Math.PI*2);ctx.fill();
  }
  for(let i=0;i<9;i++){
    const x=i*58,y=h*(.58+(i%3)*.04),height=h*(.18+(i%4)*.05);
    ctx.fillStyle='#10232d';ctx.fillRect(x,y-height,48,height);
    ctx.fillStyle=i%2?'#ff7a3d':'#f2c14e';
    for(let j=0;j<3;j++)ctx.fillRect(x+8+j*13,y-height+18,6,10);
  }
  platformPosterText(ctx,'ONDÉA, LA NUIT AUSSI',w*.5,h*.09,34,'#f5f7f8');
  platformPosterText(ctx,'ONDÉA',w*.5,h*.84,30,'#f2c14e');
  platformPosterText(ctx,'TOUTE L’ANNÉE',w*.5,h*.90,24,'#f5f7f8');
  platformPosterText(ctx,'LA VILLE NE S’ARRÊTE JAMAIS',w*.5,h*.95,19,'#d9e8ff');
  ctx.restore();
}

function platformPosterDraw(index,ctx,w,h){
  if(index===0)platformPosterDrawJazz(ctx,w,h);
  else if(index===1)platformPosterDrawAstronomy(ctx,w,h);
  else if(index===2)platformPosterDrawSea(ctx,w,h);
  else if(index===3)platformPosterDrawPerfume(ctx,w,h);
  else if(index===4)platformPosterDrawNoir(ctx,w,h);
  else platformPosterDrawNight(ctx,w,h);
}

function platformPosterDrawLine(ctx,w,h,lineId){
  ctx.save();
  ctx.fillStyle='#10232d';ctx.fillRect(0,0,w,h);
  ctx.fillStyle=LINES[lineId].css;ctx.fillRect(0,0,w,h*.08);
  platformPosterText(ctx,`LIGNE ${lineId}`,w*.5,h*.045,34,'#f5f7f8');
  const line=mezzNetworkLines.find((item)=>item.id===lineId);
  const stations=line?line.stations:[];
  const x=w*.5,y0=h*.15,y1=h*.86;
  ctx.strokeStyle=LINES[lineId].css;ctx.lineWidth=18;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x,y1);ctx.stroke();
  for(let i=0;i<stations.length;i++){
    const station=stations[i];
    const y=lerp(y0,y1,i/Math.max(1,stations.length-1));
    const terminus=i===0||i===stations.length-1;
    const special=station.nom==='Verrière';
    ctx.fillStyle=special?'#f2c14e':'#f5f7f8';ctx.strokeStyle=LINES[lineId].css;ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(x,y,terminus?17:13,0,Math.PI*2);ctx.fill();ctx.stroke();
    const left=i%2===0;
    ctx.fillStyle=special?'#f2c14e':'#f5f7f8';
    ctx.font=`600 22px ${FONT_FAMILY}`;ctx.textAlign=left?'right':'left';ctx.textBaseline='middle';
    ctx.fillText(station.nom,x+(left?-32:32),y,w*.38);
  }
  platformPosterText(ctx,'VERRIÈRE',w*.5,h*.93,25,'#f2c14e');
  ctx.restore();
}

function platformPosterMaterial(texture,emissive){
  const intensity=emissive*2.4;
  const material=new THREE.MeshStandardMaterial({map:texture,color:0x000000,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:intensity,roughness:.95,metalness:0,envMapIntensity:0});
  material.userData.baseEmissive=0xffffff;
  material.userData.baseEmissiveIntensity=intensity;
  material.userData.dimmable=false;
  material.userData.noReflect=true;
  material.userData.receiveShadow=false;
  return material;
}

function platformPosterBuildQuay(quay){
  const builder=builders[quay.builder];
  const baseY=quay.baseY;
  const boxMatrices=[],boxColors=[],posterMatrices=Array.from({length:6},()=>[]);
  const addBox=(t,n,y,dt,dn,dy,color)=>{
    boxMatrices.push(platformFurnitureBoxMatrix(quay,t,n,y,dt,dn,dy));boxColors.push(color);
  };
  const designs=quay.id==='A'?[0,1,2,3]:[4,5,0,1];
  let posterIndex=0;
  for(const end of [-31.8,31.8]){
    for(const n of [-3.5,3.5]){
      const inward=-Math.sign(end);
      const centerT=end+inward*.08;
      const centerY=baseY+1.85;
      addBox(centerT,n,centerY,.14,1.3,1.9,0x7f8790);
      addBox(centerT,n,centerY,.12,1.22,1.82,0x10232d);
      const normal=quay.axis==='x'?new THREE.Vector3(inward,0,0):new THREE.Vector3(0,0,inward);
      posterMatrices[designs[posterIndex++]].push(platformFurniturePlaneMatrix(quay,centerT+inward*.08,n,centerY,normal));
    }
  }
  for(let i=0;i<6;i++){
    if(!posterMatrices[i].length)continue;
    furnitureInstances(builder,new THREE.PlaneGeometry(1.18,1.78),platformPosterMaterials[i],posterMatrices[i],{castShadow:false}).name=`Affiche-${quay.id}-${i+1}`;
  }
  const t=-14;
  const n=quay.id==='A'?7:6.5;
  const centerY=baseY+1.1;
  addBox(t,n,centerY,1.4,.18,2.2,0x1c2126);
  platformFurnitureAddSolid(quay,t,n,centerY,1.4,.18,2.2,`platform-poster-${quay.id}-totem`);
  const nNormal=quay.axis==='x'?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);
  for(const side of [1,-1]){
    const normal=nNormal.clone().multiplyScalar(side);
    const material=side===1?platformPosterNetworkMaterial:platformPosterLineMaterials[quay.line];
    furnitureInstances(builder,new THREE.PlaneGeometry(1.4,2.2),material,[platformFurniturePlaneMatrix(quay,t,n+side*.10,centerY,normal)],{castShadow:false}).name=`Totem-${quay.id}-${side===1?'reseau':'ligne'}`;
  }
  furnitureInstances(builder,new THREE.BoxGeometry(1,1,1),platformPosterBoxMaterial,boxMatrices,{colors:boxColors}).name=`Caissons-${quay.id}`;
  platformPosterRecords.push({id:quay.id,posters:4,totems:1});
}

function buildPlatformPosters(){
  if(platformPostersBuilt)return;
  platformPostersBuilt=true;
  for(let i=0;i<6;i++){
    const texture=makeCanvasTexture(512,768,(ctx,w,h)=>platformPosterDraw(i,ctx,w,h),{repeat:1});
    platformPosterMaterials.push(platformPosterMaterial(texture,.45));
  }
  const networkTexture=makeCanvasTexture(512,768,(ctx,w,h)=>drawNetworkMap(ctx,w,h),{repeat:1});
  platformPosterNetworkMaterial=platformPosterMaterial(networkTexture,.22);
  for(const line of ['A','B']){
    const texture=makeCanvasTexture(512,768,(ctx,w,h)=>platformPosterDrawLine(ctx,w,h,line),{repeat:1});
    platformPosterLineMaterials[line]=platformPosterMaterial(texture,.22);
  }
  platformPosterBoxMaterial=furnitureMaterial(0xffffff,.5,.35);
  for(const quay of platformPosterQuays)platformPosterBuildQuay(quay);
  window.STATION.platformPosters=platformPosterRecords;
  window.STATION.platformPostersBuilt=true;
  window.STATION.buildPlatformPosters=buildPlatformPosters;
}
