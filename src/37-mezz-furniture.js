let mezzFurnitureBuilt=false;
let mezzFurnitureClockTexture=null;
let mezzFurnitureClockAccumulator=0;

function furnitureMatrix(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),
    new THREE.Vector3(sx,sy,sz)
  );
}

function furnitureMaterial(color,roughness=.85,metalness=0){
  const material=new THREE.MeshStandardMaterial({color,roughness,metalness});
  material.userData.baseEmissive=0x000000;
  material.userData.noReflect=true;
  material.userData.receiveShadow=false;
  return material;
}

function furnitureInstances(builder,geometry,material,matrices,opts={}){
  const mesh=builder.instances(geometry,material,matrices,{castShadow:false,...opts});
  mesh.userData.noReflect=true;
  mesh.receiveShadow=false;
  return mesh;
}

function furnitureDrawClock(ctx,w,h){
  const now=new Date();
  const cx=w*.5,cy=h*.5,r=w*.43;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#f4f1e8';
  ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#1c2126';ctx.lineWidth=w*.025;ctx.stroke();
  ctx.fillStyle='#1c2126';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font=`700 ${Math.round(w*.12)}px ${FONT_FAMILY}`;
  for(const [label,a] of [['12',-Math.PI/2],['3',0],['6',Math.PI/2],['9',Math.PI]])ctx.fillText(label,cx+Math.cos(a)*r*.72,cy+Math.sin(a)*r*.72);
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2-Math.PI/2;
    ctx.strokeStyle='#1c2126';ctx.lineWidth=w*.008;
    ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*r*.82,cy+Math.sin(a)*r*.82);ctx.lineTo(cx+Math.cos(a)*r*.92,cy+Math.sin(a)*r*.92);ctx.stroke();
  }
  const seconds=now.getSeconds()+now.getMilliseconds()/1000;
  const minutes=now.getMinutes()+seconds/60;
  const hours=(now.getHours()%12)+minutes/60;
  const hand=(angle,length,width,color)=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(angle)*length,cy+Math.sin(angle)*length);ctx.stroke();
  };
  hand(hours/12*Math.PI*2-Math.PI/2,r*.48,w*.025,'#1c2126');
  hand(minutes/60*Math.PI*2-Math.PI/2,r*.68,w*.018,'#1c2126');
  hand(seconds/60*Math.PI*2-Math.PI/2,r*.75,w*.008,'#c94b42');
  ctx.fillStyle='#c94b42';ctx.beginPath();ctx.arc(cx,cy,w*.025,0,Math.PI*2);ctx.fill();
}

function buildMezzFurniture(){
  if(mezzFurnitureBuilt)return;
  mezzFurnitureBuilt=true;
  const builder=builders[1];
  const wood=furnitureMaterial(0x9a6a3f,.82,0);
  const steel=furnitureMaterial(0x7f8790,.42,.65);
  const dark=furnitureMaterial(0x1c2126,.8,.1);
  const red=furnitureMaterial(0xc94b42,.65,.15);
  const colored=furnitureMaterial(0xffffff,.88,0);
  const botanical=furnitureMaterial(0xffffff,.9,0);
  botanical.side=THREE.DoubleSide;

  const benchPositions=[];
  for(const x of [-14,-2,10])for(const z of [-7.6,7.6])benchPositions.push([x,z]);
  const seatMatrices=[],legMatrices=[],railMatrices=[];
  for(let i=0;i<benchPositions.length;i++){
    const [x,z]=benchPositions[i];
    addSolid(x-1,-7,z-.225,x+1,-6.55,z+.225,{tag:`mezz-bench-${i+1}`});
    for(let j=0;j<3;j++)seatMatrices.push(furnitureMatrix(x,-6.575,z+(j-1)*.14,0,0,0,2,.05,.12));
    for(const dx of [-.78,.78])for(const dz of [-.15,.15])legMatrices.push(furnitureMatrix(x+dx,-6.775,z+dz,0,0,0,.08,.45,.08));
    for(const dz of [-.15,.15])railMatrices.push(furnitureMatrix(x,-6.68,z+dz,0,0,0,1.65,.06,.06));
  }
  furnitureInstances(builder,new THREE.BoxGeometry(1,1,1),wood,seatMatrices);
  furnitureInstances(builder,new THREE.BoxGeometry(1,1,1),steel,legMatrices);
  furnitureInstances(builder,new THREE.BoxGeometry(1,1,1),steel,railMatrices);

  const binPositions=[[-15.65,-7.6],[-15.65,7.6],[11.65,-7.6],[11.65,7.6]];
  const binMatrices=[],bandMatrices=[],bandColors=[],lidMatrices=[];
  for(let i=0;i<binPositions.length;i++){
    const [x,z]=binPositions[i];
    addSolid(x-.3,-7,z-.3,x+.3,-6.25,z+.3,{tag:`mezz-bin-${i+1}`});
    binMatrices.push(furnitureMatrix(x,-6.625,z));
    lidMatrices.push(furnitureMatrix(x,-6.22,z));
    for(const [y,color] of [[-6.85,0xff7a3d],[-6.48,0x1fb8a6]]){
      bandMatrices.push(furnitureMatrix(x,y,z));
      bandColors.push(color);
    }
  }
  furnitureInstances(builder,new THREE.CylinderGeometry(.28,.28,.75,16),steel,binMatrices);
  furnitureInstances(builder,new THREE.CylinderGeometry(.29,.29,.16,16),colored,bandMatrices,{colors:bandColors});
  furnitureInstances(builder,new THREE.CylinderGeometry(.29,.29,.06,16),dark,lidMatrices);

  const tubPositions=[[18,12],[18,-12],[40,-12]];
  const tubMatrices=[],soilMatrices=[];
  const foliage={stems:[],stemColors:[],leaves:[],leafColors:[],petals:[],petalColors:[],centers:[],centerColors:[]};
  for(let i=0;i<tubPositions.length;i++){
    const [x,z]=tubPositions[i];
    addSolid(x-.65,-7,z-.65,x+.65,-6.45,z+.65,{tag:`mezz-planter-${i+1}`});
    tubMatrices.push(furnitureMatrix(x,-6.725,z));
    soilMatrices.push(furnitureMatrix(x,-6.44,z));
    shopAddBouquet(foliage,x,z,-6.40,7300+i,true,6);
  }
  furnitureInstances(builder,new THREE.CylinderGeometry(.65,.55,.55,16),steel,tubMatrices);
  furnitureInstances(builder,new THREE.CylinderGeometry(.56,.56,.06,16),dark,soilMatrices);
  const stemGeometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,0,0),
    new THREE.Vector3(.035,.32,.015),
    new THREE.Vector3(-.025,.68,.035),
    new THREE.Vector3(.045,1,0)
  ]),8,.012,5,false);
  furnitureInstances(builder,stemGeometry,botanical,foliage.stems,{colors:foliage.stemColors});
  furnitureInstances(builder,new THREE.PlaneGeometry(.14,.34),botanical,foliage.leaves,{colors:foliage.leafColors});
  furnitureInstances(builder,new THREE.PlaneGeometry(.13,.22),botanical,foliage.petals,{colors:foliage.petalColors});
  furnitureInstances(builder,new THREE.SphereGeometry(.045,6,4),botanical,foliage.centers,{colors:foliage.centerColors});

  const pillarSpecs=[
    {x:-30,z:-9.5,face:1},
    {x:-10,z:-9.5,face:1},
    {x:10,z:9.5,face:-1},
    {x:30,z:9.5,face:-1}
  ];
  const extinguisherMatrices=[],extinguisherTopMatrices=[],plaqueMatrices=[];
  for(const spec of pillarSpecs){
    const bodyZ=spec.z+spec.face*.48;
    extinguisherMatrices.push(furnitureMatrix(spec.x,-5.35,bodyZ));
    extinguisherTopMatrices.push(furnitureMatrix(spec.x,-5.02,bodyZ));
    plaqueMatrices.push(furnitureMatrix(spec.x,-4.72,spec.z+spec.face*.50,0,spec.face>0?0:Math.PI,0));
  }
  furnitureInstances(builder,new THREE.CylinderGeometry(.12,.12,.55,12),red,extinguisherMatrices);
  furnitureInstances(builder,new THREE.CylinderGeometry(.08,.08,.10,12),dark,extinguisherTopMatrices);
  const plaqueTexture=makeCanvasTexture(256,128,(ctx,w,h)=>{
    ctx.fillStyle='#f4f1e8';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#c94b42';ctx.lineWidth=8;ctx.strokeRect(4,4,w-8,h-8);
    ctx.fillStyle='#c94b42';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=`700 ${Math.round(h*.28)}px ${FONT_FAMILY}`;
    ctx.fillText('EXTINCTEUR',w*.5,h*.5);
  },{repeat:1});
  const plaqueMaterial=new THREE.MeshBasicMaterial({map:plaqueTexture,side:THREE.FrontSide});
  plaqueMaterial.userData.noReflect=true;
  furnitureInstances(builder,new THREE.PlaneGeometry(.48,.24),plaqueMaterial,plaqueMatrices);

  const speakerMatrices=[];
  for(const x of [-6,6,18,30])for(const z of [-12,12])speakerMatrices.push(furnitureMatrix(x,-1.2,z));
  furnitureInstances(builder,new THREE.CylinderGeometry(.18,.18,.12,12),dark,speakerMatrices);

  const cameraPositions=[[-19,-14],[-6,-14],[6,-14],[18,14],[30,14],[40,14]];
  const domeMatrices=[],lensMatrices=[];
  for(const [x,z] of cameraPositions){
    domeMatrices.push(furnitureMatrix(x,-1.2,z,0,0,0,1,.55,1));
    lensMatrices.push(furnitureMatrix(x,-1.34,z));
  }
  furnitureInstances(builder,new THREE.SphereGeometry(.22,12,8),dark,domeMatrices);
  furnitureInstances(builder,new THREE.SphereGeometry(.07,8,6),dark,lensMatrices);

  mezzFurnitureClockTexture=makeCanvasTexture(256,256,(ctx,w,h)=>furnitureDrawClock(ctx,w,h),{repeat:1});
  const clockMaterial=new THREE.MeshBasicMaterial({map:mezzFurnitureClockTexture,transparent:true,side:THREE.FrontSide});
  clockMaterial.userData.noReflect=true;
  const clockMatrices=[],cableMatrices=[];
  for(const [x,z] of [[-28,0],[32,8]]){
    const centerY=-4.2;
    clockMatrices.push(furnitureMatrix(x,centerY,z+.02));
    clockMatrices.push(furnitureMatrix(x,centerY,z-.02,0,Math.PI,0));
    const bottom=centerY+.55;
    const height=-1.05-bottom;
    for(const dx of [-.35,.35])cableMatrices.push(furnitureMatrix(x+dx,(bottom-1.05)/2,z,0,0,0,1,height,1));
  }
  furnitureInstances(builder,new THREE.CircleGeometry(.55,32),clockMaterial,clockMatrices);
  furnitureInstances(builder,new THREE.CylinderGeometry(.018,.018,1,8),steel,cableMatrices);
  mezzFurnitureClockAccumulator=0;
  onUpdate((dt)=>{
    mezzFurnitureClockAccumulator+=dt;
    if(mezzFurnitureClockAccumulator<1||!mezzFurnitureClockTexture)return;
    mezzFurnitureClockAccumulator%=1;
    const canvas=mezzFurnitureClockTexture.image;
    furnitureDrawClock(canvas.getContext('2d'),canvas.width,canvas.height);
    mezzFurnitureClockTexture.needsUpdate=true;
  });

  window.STATION.mezzFurnitureBuilt=true;
  window.STATION.buildMezzFurniture=buildMezzFurniture;
}
