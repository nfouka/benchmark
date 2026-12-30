let platformFurnitureBuilt=false;
let platformFurnitureClockTexture=null;
let platformFurnitureClockMaterial=null;
let platformFurnitureClockAccumulator=0;
let platformFurnitureWood=null;
let platformFurnitureBoxMaterial=null;
let platformFurnitureCylinderMaterial=null;
let platformFurnitureSphereMaterial=null;
const platformFurnitureRecords=[];
const platformFurnitureQuays=[
  {id:'A',builder:2,baseY:-14,axis:'x',accent:'accentA',lineColor:0xff7a3d,ceilingOffset:5.2},
  {id:'B',builder:3,baseY:-22,axis:'z',accent:'accentB',lineColor:0x1fb8a6,ceilingOffset:6.35}
];

function platformFurniturePoint(quay,t,n,y){
  return quay.axis==='x'?[t,y,n]:[n,y,t];
}

function platformFurnitureBoxMatrix(quay,t,n,y,dt,dn,dy){
  const point=platformFurniturePoint(quay,t,n,y);
  const scale=quay.axis==='x'?[dt,dy,dn]:[dn,dy,dt];
  return furnitureMatrix(point[0],point[1],point[2],0,0,0,scale[0],scale[1],scale[2]);
}

function platformFurniturePlaneMatrix(quay,t,n,y,normal){
  const up=new THREE.Vector3(0,1,0);
  const right=new THREE.Vector3().crossVectors(up,normal);
  const point=platformFurniturePoint(quay,t,n,y);
  return new THREE.Matrix4().makeBasis(right,up,normal).setPosition(point[0],point[1],point[2]);
}

function platformFurnitureAddSolid(quay,t,n,y,dt,dn,dy,tag){
  const a=platformFurniturePoint(quay,t-dt/2,n-dn/2,y-dy/2);
  const b=platformFurniturePoint(quay,t+dt/2,n+dn/2,y+dy/2);
  addSolid(
    Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.min(a[2],b[2]),
    Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.max(a[2],b[2]),{tag}
  );
}

function platformFurnitureBox(quay,parts,t,n,y,dt,dn,dy,color){
  parts.boxMatrices.push(platformFurnitureBoxMatrix(quay,t,n,y,dt,dn,dy));
  parts.boxColors.push(color);
}

function platformFurnitureCylinder(quay,parts,t,n,y,r,h,color){
  const point=platformFurniturePoint(quay,t,n,y);
  parts.cylinderMatrices.push(furnitureMatrix(point[0],point[1],point[2],0,0,0,r,h,r));
  parts.cylinderColors.push(color);
}

function platformFurnitureSphere(quay,parts,t,n,y,r,ry,color){
  const point=platformFurniturePoint(quay,t,n,y);
  parts.sphereMatrices.push(furnitureMatrix(point[0],point[1],point[2],0,0,0,r,ry,r));
  parts.sphereColors.push(color);
}

function platformFurnitureBuildQuay(quay){
  const builder=builders[quay.builder];
  const baseY=quay.baseY;
  const parts={woodMatrices:[],accentMatrices:[],boxMatrices:[],boxColors:[],cylinderMatrices:[],cylinderColors:[],sphereMatrices:[],sphereColors:[],clockMatrices:[]};
  let index=0;
  for(const t of [-26,-20,24]){
    for(const n of [-5.5,5.5]){
      index++;
      platformFurnitureAddSolid(quay,t,n,baseY+.225,2,.45,.45,`platform-furniture-${quay.id}-banc-${index}`);
      for(const offset of [-.14,0,.14])parts.woodMatrices.push(platformFurnitureBoxMatrix(quay,t,n+offset,baseY+.425,2,.12,.05));
      for(const dt of [-.78,.78])for(const dn of [-.15,.15])parts.accentMatrices.push(platformFurnitureBoxMatrix(quay,t+dt,n+dn,baseY+.225,.08,.08,.45));
      for(const dn of [-.15,.15])parts.accentMatrices.push(platformFurnitureBoxMatrix(quay,t,n+dn,baseY+.32,1.65,.06,.06));
    }
  }
  index=0;
  for(const t of [-23,21]){
    for(const n of [-5.5,5.5]){
      index++;
      platformFurnitureAddSolid(quay,t,n,baseY+.375,.6,.6,.75,`platform-furniture-${quay.id}-poubelle-${index}`);
      platformFurnitureCylinder(quay,parts,t,n,baseY+.375,.28,.75,0x1c2126);
      platformFurnitureCylinder(quay,parts,t,n,baseY+.78,.29,.06,0x1c2126);
      platformFurnitureCylinder(quay,parts,t,n,baseY+.15,.29,.16,quay.lineColor);
      platformFurnitureCylinder(quay,parts,t,n,baseY+.52,.29,.16,quay.lineColor);
    }
  }
  const tNormal=quay.axis==='x'?new THREE.Vector3(1,0,0):new THREE.Vector3(0,0,1);
  for(const t of [-23,23]){
    const centerY=baseY+2.7;
    for(const side of [1,-1]){
      const normal=tNormal.clone().multiplyScalar(side);
      parts.clockMatrices.push(platformFurniturePlaneMatrix(quay,t+side*.025,0,centerY,normal));
    }
    const bottom=centerY+.55;
    const top=baseY+quay.ceilingOffset;
    for(const n of [-.35,.35])platformFurnitureBox(quay,parts,t,n,(bottom+top)/2,.018,.018,top-bottom,0x7f8790);
  }
  const cameraPositions=[[-30,6.5],[-15,-6.5],[15,6.5],[30,-6.5]];
  for(const [t,n] of cameraPositions){
    const ceiling=baseY+quay.ceilingOffset;
    const cameraY=ceiling-.35;
    platformFurnitureSphere(quay,parts,t,n,cameraY,.22,.12,0x1c2126);
    platformFurnitureSphere(quay,parts,t,n,cameraY-.12,.07,.07,0x7f8790);
    platformFurnitureBox(quay,parts,t,n,(cameraY+.12+ceiling)/2,.06,.06,ceiling-cameraY-.12,0x1c2126);
  }
  const speakerPositions=[[-28,6.5],[-18,-6.5],[-8,6.5],[8,-6.5],[18,6.5],[28,-6.5]];
  for(const [t,n] of speakerPositions){
    const ceiling=baseY+quay.ceilingOffset;
    const speakerY=ceiling-.25;
    platformFurnitureCylinder(quay,parts,t,n,speakerY,.18,.12,0x1c2126);
    platformFurnitureBox(quay,parts,t,n,(speakerY+.06+ceiling)/2,.04,.04,ceiling-speakerY-.06,0x7f8790);
  }
  for(const n of [-7.8,7.8]){
    const t=-30;
    platformFurnitureAddSolid(quay,t,n,baseY+.6,.6,.35,1.2,`platform-furniture-${quay.id}-extincteur-${n<0?1:2}`);
    platformFurnitureBox(quay,parts,t,n,baseY+.6,.6,.35,1.2,0x1c2126);
    const frontN=n-Math.sign(n)*.20;
    platformFurnitureCylinder(quay,parts,t,frontN,baseY+.65,.12,.55,0xc94b42);
    platformFurnitureCylinder(quay,parts,t,frontN,baseY+.98,.08,.10,0x1c2126);
    platformFurnitureBox(quay,parts,t,frontN,baseY+.75,.45,.03,.24,0xf4f1e8);
  }
  for(const n of [-7.8,7.8]){
    const t=30;
    platformFurnitureAddSolid(quay,t,n,baseY+.75,.45,.45,1.5,`platform-furniture-${quay.id}-appel-${n<0?1:2}`);
    platformFurnitureBox(quay,parts,t,n,baseY+.75,.45,.45,1.5,0x1c2126);
    const frontN=n-Math.sign(n)*.25;
    platformFurnitureCylinder(quay,parts,t,frontN,baseY+1.1,.05,.03,0xf5f7f8);
    platformFurnitureSphere(quay,parts,t,frontN,baseY+1.45,.07,.07,0x38aaff);
  }
  const grillePositions=[[-28,-7.5],[-10,7.5],[10,-7.5],[28,7.5]];
  for(const [t,n] of grillePositions){
    platformFurnitureBox(quay,parts,t,n,baseY+.003,1.2,.6,.006,0x1c2126);
    for(let j=0;j<5;j++)platformFurnitureBox(quay,parts,t+(j-2)*.18,n,baseY+.003,.08,.54,.006,0x7f8790);
  }
  const boxMesh=furnitureInstances(builder,new THREE.BoxGeometry(1,1,1),platformFurnitureBoxMaterial,parts.boxMatrices,{colors:parts.boxColors});
  boxMesh.name=`Mobilier-${quay.id}-boîtes`;
  const cylinderMesh=furnitureInstances(builder,new THREE.CylinderGeometry(1,1,1,16),platformFurnitureCylinderMaterial,parts.cylinderMatrices,{colors:parts.cylinderColors});
  cylinderMesh.name=`Mobilier-${quay.id}-cylindres`;
  const sphereMesh=furnitureInstances(builder,new THREE.SphereGeometry(1,8,6),platformFurnitureSphereMaterial,parts.sphereMatrices,{colors:parts.sphereColors});
  sphereMesh.name=`Mobilier-${quay.id}-sphères`;
  furnitureInstances(builder,new THREE.BoxGeometry(1,1,1),platformFurnitureWood,parts.woodMatrices).name=`Mobilier-${quay.id}-bancs-bois`;
  furnitureInstances(builder,new THREE.BoxGeometry(1,1,1),MAT[quay.accent],parts.accentMatrices).name=`Mobilier-${quay.id}-piètement`;
  furnitureInstances(builder,new THREE.CircleGeometry(.55,32),platformFurnitureClockMaterial,parts.clockMatrices).name=`Mobilier-${quay.id}-horloges`;
  platformFurnitureRecords.push({id:quay.id,benches:6,bins:4,clocks:2,cameras:4,speakers:6,extinguishers:2,callKiosks:2,grilles:4});
}

function buildPlatformFurniture(){
  if(platformFurnitureBuilt)return;
  platformFurnitureBuilt=true;
  platformFurnitureWood=furnitureMaterial(0x9a6a3f,.82,0);
  platformFurnitureBoxMaterial=furnitureMaterial(0xffffff,.72,.12);
  platformFurnitureCylinderMaterial=furnitureMaterial(0xffffff,.55,.25);
  platformFurnitureSphereMaterial=furnitureMaterial(0xffffff,.5,.2);
  platformFurnitureClockTexture=makeCanvasTexture(256,256,(ctx,w,h)=>furnitureDrawClock(ctx,w,h),{repeat:1});
  platformFurnitureClockMaterial=new THREE.MeshBasicMaterial({map:platformFurnitureClockTexture,transparent:true,side:THREE.FrontSide});
  platformFurnitureClockMaterial.userData.noReflect=true;
  platformFurnitureClockMaterial.userData.baseEmissive=0x000000;
  platformFurnitureClockMaterial.userData.receiveShadow=false;
  for(const quay of platformFurnitureQuays)platformFurnitureBuildQuay(quay);
  onUpdate((dt)=>{
    platformFurnitureClockAccumulator+=dt;
    if(platformFurnitureClockAccumulator<1)return;
    platformFurnitureClockAccumulator%=1;
    const canvas=platformFurnitureClockTexture.image;
    furnitureDrawClock(canvas.getContext('2d'),canvas.width,canvas.height);
    platformFurnitureClockTexture.needsUpdate=true;
  });
  window.STATION.platformFurniture=platformFurnitureRecords;
  window.STATION.platformFurnitureBuilt=true;
  window.STATION.buildPlatformFurniture=buildPlatformFurniture;
}
