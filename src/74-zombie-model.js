const zombieParts=[
  {nom:'bassin',parent:-1,pivot:[0,.90,0]},
  {nom:'torse',parent:0,pivot:[0,.10,0]},
  {nom:'tête',parent:1,pivot:[0,.48,0]},
  {nom:'bras G',parent:1,pivot:[-.22,.40,0]},
  {nom:'bras D',parent:1,pivot:[.22,.40,0]},
  {nom:'avant-bras G',parent:3,pivot:[0,-.28,0]},
  {nom:'avant-bras D',parent:4,pivot:[0,-.28,0]},
  {nom:'cuisses G',parent:0,pivot:[-.10,0,0]},
  {nom:'cuisses D',parent:0,pivot:[.10,0,0]},
  {nom:'mollets G',parent:7,pivot:[0,-.40,0]},
  {nom:'mollets D',parent:8,pivot:[0,-.40,0]},
  {nom:'pieds G',parent:9,pivot:[0,-.40,0]},
  {nom:'pieds D',parent:10,pivot:[0,-.40,0]},
  {nom:'mâchoire',parent:2,pivot:[0,.10,-.08]}
];
const zombiePartCount=14;
const zombieMaxInstances=24;
const zombieTypeNames=['marcheur','rapide','massif'];

function zombieMakePivots(spec){
  const footHeight=.10*(spec.height/1.75);
  const hipHeight=spec.thighL+spec.calfL+footHeight;
  const pelvisOffset=spec.height-hipHeight-spec.headPivotOffset-spec.headTop;
  const shoulderY=spec.shoulderY??spec.torsoL*.83;
  const headYScale=spec.headYScale??spec.headScale;
  return [
    [0,hipHeight,0],
    [0,pelvisOffset,0],
    [0,spec.headPivotOffset,0],
    [-.22*spec.width,shoulderY,0],
    [.22*spec.width,shoulderY,0],
    [0,-spec.upperL,0],
    [0,-spec.upperL,0],
    [-.10*spec.width,0,0],
    [.10*spec.width,0,0],
    [0,-spec.thighL,0],
    [0,-spec.thighL,0],
    [0,-spec.calfL,0],
    [0,-spec.calfL,0],
    [0,.10*headYScale,-.08*spec.headScale]
  ];
}

function zombieMakeRestAngles(type){
  const angles=new Float32Array(zombiePartCount*3);
  const rest=[
    [0,0,0],[-.18,0,0],[-.12,0,0],[.65,0,-.08],[.65,0,.08],[.35,0,0],[.35,0,0],
    [0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[.08,0,0]
  ];
  for(let i=0;i<zombiePartCount;i++){
    angles[i*3]=rest[i][0];
    angles[i*3+1]=rest[i][1];
    angles[i*3+2]=rest[i][2];
  }
  if(type==='rapide'){
    angles[3]=-.436332;
    angles[6]=.12;
    angles[12]=-.55;
    angles[15]=-.55;
    angles[18]=-.25;
    angles[21]=-.25;
  }else if(type==='massif'){
    angles[3]=-.12;
    angles[6]=.18;
    angles[12]=.35;
    angles[15]=.35;
    angles[18]=.25;
    angles[21]=.25;
  }
  return angles;
}

const zombieTypes={
  marcheur:{
    height:1.75,width:1,torsoWidth:1,limbWidth:1,headScale:1,belly:1,
    torsoL:.48,headPivotOffset:.48,headTop:.27,upperL:.28,foreL:.28,thighL:.40,calfL:.40,shoulderY:.40,
    colors:{
      skin:[.50,.56,.46],jacket:[.10,.15,.24],shirt:[.55,.52,.45],revers:[.16,.22,.34],pants:[.22,.18,.14],
      shoes:[.07,.08,.09],sole:[.035,.04,.045],dark:[.012,.016,.014],eye:[.78,.80,.46],hair:[.055,.065,.06],teeth:[.68,.68,.55],mouth:[.025,.018,.018]
    }
  },
  rapide:{
    height:1.65,width:.78,torsoWidth:.78,limbWidth:.78,headScale:.9,belly:1,
    torsoL:.38,headPivotOffset:.38,headTop:.23,upperL:.30,foreL:.30,thighL:.44,calfL:.44,
    colors:{
      skin:[.50,.56,.46],jacket:[.34,.08,.08],hood:[.34,.08,.08],shirt:[.55,.52,.45],revers:[.45,.12,.12],pants:[.32,.34,.35],
      shoes:[.65,.65,.60],sole:[.25,.26,.25],dark:[.012,.016,.014],eye:[.78,.80,.46],hair:[.055,.065,.06],teeth:[.68,.68,.55],mouth:[.025,.018,.018]
    }
  },
  massif:{
    height:2.05,width:1.45,torsoWidth:1.45,limbWidth:1.45,headScale:.75,headYScale:1,belly:1.25,
    torsoL:.63,headPivotOffset:.58,headTop:.30,upperL:.36,foreL:.34,thighL:.46,calfL:.46,
    colors:{
      skin:[.50,.56,.46],jacket:[.12,.14,.16],vest:[.80,.85,.10],bands:[.65,.68,.65],shirt:[.55,.52,.45],revers:[.16,.22,.34],pants:[.18,.16,.14],
      shoes:[.12,.10,.08],sole:[.05,.05,.05],dark:[.012,.016,.014],eye:[.78,.80,.46],hair:[.055,.065,.06],teeth:[.68,.68,.55],mouth:[.025,.018,.018],helmet:[.85,.35,.08]
    }
  }
};
for(const name of zombieTypeNames){
  const spec=zombieTypes[name];
  spec.pivots=zombieMakePivots(spec);
  spec.rest=zombieMakeRestAngles(name);
}

let zombieInitialized=false;
let zombieMaterial=null;
const zombieMeshes={marcheur:[],rapide:[],massif:[]};
const zombiePools={marcheur:[],rapide:[],massif:[]};
const zombieActive={marcheur:[],rapide:[],massif:[]};
const zombieFree={marcheur:[],rapide:[],massif:[]};
let zombieScratch=null;
let zombieSpawnSerial=0;

function zombieSphereGeometry(rx,ry,rz,x,y,z,deform,widthSegments=14,heightSegments=10){
  const geometry=new THREE.SphereGeometry(1,widthSegments,heightSegments);
  const positions=geometry.attributes.position;
  const amount=deform||0;
  for(let i=0;i<positions.count;i++){
    const px=positions.getX(i);
    const py=positions.getY(i);
    const pz=positions.getZ(i);
    const d=1+amount*Math.sin(px*4+py*3+pz*5);
    positions.setXYZ(i,px*d,py*(1+amount*.35*Math.cos(px*3+pz*4)),pz*d);
  }
  geometry.computeVertexNormals();
  geometry.scale(rx,ry,rz);
  geometry.translate(x,y,z);
  return geometry;
}

function zombieCapsuleGeometry(length,radiusStart,radiusEnd,capSegments=2){
  const geometry=new THREE.CapsuleGeometry(1,1,capSegments,10);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const px=positions.getX(i);
    const py=positions.getY(i);
    const pz=positions.getZ(i);
    const t=(py/3+.5);
    const radius=radiusEnd+(radiusStart-radiusEnd)*t;
    positions.setXYZ(i,px*radius,py*(length/3),pz*radius);
  }
  geometry.computeVertexNormals();
  geometry.translate(0,-length/2,0);
  return geometry;
}

function zombieCapsuleBetween(a,b,radiusStart,radiusEnd,capSegments=2,curl=0){
  const length=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  const geometry=zombieCapsuleGeometry(length,radiusStart,radiusEnd,capSegments);
  if(curl){
    const positions=geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      const t=Math.max(0,-positions.getY(i)/length);
      positions.setZ(i,positions.getZ(i)-curl*t*t);
    }
    geometry.computeVertexNormals();
  }
  const direction=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
  const quaternion=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),direction);
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(a[0],a[1],a[2]),quaternion,new THREE.Vector3(1,1,1));
  geometry.applyMatrix4(matrix);
  return geometry;
}

function zombieCylinderGeometry(radius,height,x,y,z,segments=10){
  const geometry=new THREE.CylinderGeometry(radius,radius,height,segments,1,false);
  geometry.translate(x,y,z);
  return geometry;
}

function zombieLatheGeometry(profile,segments,depthScale){
  const points=[];
  for(const point of profile)points.push(new THREE.Vector2(point[0],point[1]));
  const geometry=new THREE.LatheGeometry(points,segments);
  geometry.scale(1,1,depthScale);
  geometry.computeVertexNormals();
  return geometry;
}

function zombieLimbGeometry(length,radiusStart,radiusEnd,extension=0){
  const middle=(radiusStart+radiusEnd)*.55;
  const profile=[
    [0,-length-radiusEnd],
    [radiusEnd*.7071,-length-radiusEnd*.7071],
    [radiusEnd,-length],
    [middle,-length*.5],
    [radiusStart,0]
  ];
  if(extension>0){
    const capRadius=Math.sqrt(Math.max(.000001,radiusStart*radiusStart-extension*extension));
    profile.push([capRadius,extension]);
  }else{
    profile.push([radiusStart*.7071,radiusStart*.7071]);
    profile.push([0,radiusStart]);
  }
  return zombieLatheGeometry(profile,10,1);
}

function zombieTorsoGeometry(spec){
  const base=[
    [.13,0,0],[.14,.05,0],[.15,.10,1],[.14,.18,1],[.16,.24,1],
    [.18,.30,.5],[.20,.36,0],[.21,.40,0],[.18,.44,0],[.14,.48,0]
  ];
  const sy=spec.torsoL/.48;
  const profile=[];
  for(const item of base){
    const radius=item[0]*spec.torsoWidth*(1+(spec.belly-1)*item[2]);
    profile.push([radius,item[1]*sy]);
  }
  const geometry=zombieLatheGeometry(profile,20,.65);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i);
    const y=positions.getY(i);
    const z=positions.getZ(i);
    if(y<.001*sy){
      const theta=Math.atan2(z,x);
      positions.setY(i,(-.015-.035*(.5+.5*Math.sin(theta*7+.4)))*sy);
    }
    const hunch=.055*sy*Math.pow(Math.max(0,y)/spec.torsoL,2);
    let shapedZ=z+hunch;
    if(z<0&&y>.22*sy&&y<.42*sy){
      const bulge=Math.sin((y/sy-.22)/.20*Math.PI);
      shapedZ-=.018*sy*bulge*(.5+.5*Math.sin(x*30));
    }
    positions.setZ(i,shapedZ);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function zombieHeadGeometry(){
  const geometry=new THREE.SphereGeometry(1,14,10);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    let px=positions.getX(i);
    const py=positions.getY(i);
    let pz=positions.getZ(i);
    px*=.72+.28*(py+1)*.5;
    if(py<0&&pz<0){px*=.88;pz*=.92;}
    if(py>.05&&py<.55&&pz<0){
      const brow=1-Math.abs(py-.30)/.25;
      if(brow>0)pz-=.08*brow;
    }
    positions.setXYZ(i,px,py,pz);
  }
  geometry.computeVertexNormals();
  geometry.scale(.085,.125,.105);
  geometry.translate(0,.135,0);
  return geometry;
}

function zombieHairGeometry(){
  const geometry=new THREE.SphereGeometry(1,14,6,0,Math.PI*2,0,Math.PI*.58);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const theta=Math.atan2(positions.getZ(i),positions.getX(i));
    positions.setY(i,positions.getY(i)+.06*Math.sin(theta*5+.4));
  }
  geometry.computeVertexNormals();
  geometry.scale(.09,.06,.10);
  geometry.translate(0,.20,.025);
  return geometry;
}

function zombieHoodGeometry(){
  const geometry=new THREE.SphereGeometry(1,14,6,0,Math.PI*2,0,Math.PI*.65);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const theta=Math.atan2(positions.getZ(i),positions.getX(i));
    positions.setY(i,positions.getY(i)+.05*Math.sin(theta*5+.4));
  }
  geometry.computeVertexNormals();
  geometry.scale(.11,.09,.12);
  geometry.translate(0,.18,.055);
  return geometry;
}

function zombieHelmetGeometry(){
  const geometry=new THREE.SphereGeometry(1,14,6,0,Math.PI*2,0,Math.PI*.60);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const px=positions.getX(i);
    const py=positions.getY(i);
    const pz=positions.getZ(i);
    const theta=Math.atan2(pz,px);
    const dent=.08*Math.sin(theta*3+py*4);
    positions.setXYZ(i,px*(1+dent),py+.04*Math.sin(theta*5),pz*(1+dent));
  }
  geometry.computeVertexNormals();
  geometry.scale(.11,.075,.12);
  geometry.translate(0,.21,.02);
  return geometry;
}

function zombiePrepareGeometry(geometry,color,style,secondColor,thirdColor){
  const prepared=geometry.index?geometry.toNonIndexed():geometry;
  if(prepared!==geometry)geometry.dispose();
  if(!prepared.attributes.normal)prepared.computeVertexNormals();
  if(!prepared.attributes.uv){
    const count=prepared.attributes.position.count;
    prepared.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(count*2),2));
  }
  for(const name of Object.keys(prepared.attributes)){
    if(name!=='position'&&name!=='normal'&&name!=='uv')prepared.deleteAttribute(name);
  }
  prepared.computeBoundingBox();
  const box=prepared.boundingBox;
  const minY=box.min.y;
  const range=Math.max(.0001,box.max.y-minY);
  const topY=box.max.y;
  const widthScale=Math.max(.0001,box.max.x/.21);
  const positions=prepared.attributes.position;
  const colors=new Float32Array(positions.count*3);
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i);
    const y=positions.getY(i);
    const z=positions.getZ(i);
    let base=color;
    if(style===5&&secondColor&&y<minY+range*.24&&Math.sin(x*97+y*53+z*71)>.35)base=secondColor;
    if(style===11&&secondColor&&y>box.max.y-range*.24&&Math.sin(x*97+y*53+z*71)>.35)base=secondColor;
    if(style===6&&secondColor&&y<minY+range*.28&&Math.sin(x*97+y*53+z*71)>.35)base=secondColor;
    if(style===10&&z<0&&y>.02&&secondColor&&thirdColor){
      const waistY=topY*.375;
      let half=y>=waistY?.025*widthScale+.020*widthScale*((topY-y)/(topY-waistY)):.045*widthScale*(y/waistY);
      half+=.003*widthScale*Math.sin(y*91+x*37);
      if(Math.abs(x)<half)base=secondColor;
      if(Math.abs(Math.abs(x)-half)<.005*widthScale)base=thirdColor;
    }
    if(style===12&&secondColor&&thirdColor){
      base=secondColor;
      if(Math.abs(x)<.055*widthScale)base=color;
      if(Math.abs(y-topY*.52)<topY*.035||Math.abs(y-topY*.75)<topY*.035)base=thirdColor;
    }
    const shade=.94+.06*Math.sin(x*37+y*19+z*23);
    let r=base[0]*shade;
    let g=base[1]*shade;
    let b=base[2]*shade;
    if(style===0||style===8){
      if(Math.sin(x*93+y*41+z*57)>.82){r*=.72;g*=.78;b*=.72;}
      if(Math.sin(x*151+y*83+z*37)>.90){r*=.62;g*=.68;b*=.62;}
    }
    if(style===8&&z<0&&y<.16){
      const cheek=Math.max(0,(-z-.04)/.08)*Math.max(0,(.16-y)/.16);
      r*=.82;g*=.86;b*=.82;
      r-=cheek*.025;g-=cheek*.025;b-=cheek*.025;
    }
    if(style===1&&Math.sin(x*83+y*47+z*61)>.72){r*=.55;g*=.55;b*=.55;}
    if(style===4&&Math.sin(x*83+y*47+z*61)>.62){r*=.65;g*=.62;b*=.58;}
    if(style===10&&base===secondColor&&Math.sin(x*83+y*47+z*61)>.62){r*=.65;g*=.62;b*=.58;}
    if(style===10&&base===color&&Math.sin(x*83+y*47+z*61)>.72){r*=.55;g*=.55;b*=.55;}
    if(style===12&&Math.sin(x*83+y*47+z*61)>.72){r*=.72;g*=.72;b*=.72;}
    colors[i*3]=r;
    colors[i*3+1]=g;
    colors[i*3+2]=b;
  }
  prepared.setAttribute('color',new THREE.BufferAttribute(colors,3));
  prepared.clearGroups();
  return prepared;
}

function zombieMergeShapes(shapes){
  const prepared=[];
  for(const shape of shapes)prepared.push(zombiePrepareGeometry(shape.geometry,shape.color,shape.style,shape.color2,shape.color3));
  const merged=THREE.BufferGeometryUtils.mergeGeometries(prepared,false);
  for(const geometry of prepared)geometry.dispose();
  if(!merged)throw new Error('Fusion géométrique zombie impossible');
  merged.clearGroups();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function zombiePartGeometry(nom,type='marcheur'){
  const spec=zombieTypes[type]||zombieTypes['marcheur'];
  const c=spec.colors;
  const skin=c.skin;
  const jacket=c.jacket;
  const shirt=c.shirt;
  const pants=c.pants;
  const shoes=c.shoes;
  const sole=c.sole;
  const dark=c.dark;
  const eye=c.eye;
  const hair=c.hair;
  const teeth=c.teeth;
  const mouth=c.mouth;
  const shapes=[];
  if(nom==='bassin'){
    const sy=spec.height/1.75;
    shapes.push({geometry:zombieLatheGeometry([[.11*spec.width,-.09*sy],[.15*spec.width,-.04*sy],[.14*spec.width,.04*sy],[.11*spec.width,.09*sy]],12,.75),color:pants,style:1});
  }else if(nom==='torse'){
    if(type==='massif')shapes.push({geometry:zombieTorsoGeometry(spec),color:jacket,style:12,color2:c.vest,color3:c.bands});
    else shapes.push({geometry:zombieTorsoGeometry(spec),color:jacket,style:10,color2:shirt,color3:c.revers});
  }else if(nom==='tête'||nom==='tete'){
    shapes.push({geometry:zombieHeadGeometry(),color:skin,style:8});
    shapes.push({geometry:zombieCylinderGeometry(.05,.14,0,-.01,0,10),color:skin,style:0});
    shapes.push({geometry:zombieSphereGeometry(.075,.018,.025,0,.19,-.095,.1,8,6),color:skin,style:8});
    shapes.push({geometry:zombieSphereGeometry(.022,.035,.025,0,.135,-.105,.1,8,6),color:skin,style:0});
    for(const side of [-1,1]){
      shapes.push({geometry:zombieSphereGeometry(.018,.035,.015,side*.085,.14,0,.1,8,6),color:skin,style:0});
      shapes.push({geometry:zombieSphereGeometry(.028,.028,.018,side*.038,.155,-.085,0),color:dark,style:2});
      shapes.push({geometry:zombieSphereGeometry(.012,.012,.012,side*.038,.155,-.095,0),color:eye,style:3});
    }
    if(type==='rapide')shapes.push({geometry:zombieHoodGeometry(),color:c.hood,style:2});
    else if(type==='massif')shapes.push({geometry:zombieHelmetGeometry(),color:c.helmet,style:2});
    else{
      shapes.push({geometry:zombieHairGeometry(),color:hair,style:2});
      shapes.push({geometry:zombieSphereGeometry(.035,.018,.04,-.035,.245,.035,.3,6,4),color:hair,style:2});
      shapes.push({geometry:zombieSphereGeometry(.035,.018,.04,.035,.245,.035,.3,6,4),color:hair,style:2});
    }
  }else if(nom==='mâchoire'){
    const jawShapes=[
      {geometry:zombieCapsuleBetween([-.055,-.04,-.025],[-.055,-.06,-.025],.010,.010,2),color:skin,style:0},
      {geometry:zombieCapsuleBetween([.055,-.04,-.025],[.055,-.06,-.025],.010,.010,2),color:skin,style:0},
      {geometry:zombieCapsuleBetween([-.055,-.06,-.025],[.055,-.06,-.025],.010,.010,2),color:skin,style:0},
      {geometry:zombieSphereGeometry(.05,.01,.035,0,-.05,0,0,8,6),color:mouth,style:2}
    ];
    for(let i=0;i<5;i++){
      const x=(i-2)*.02;
      jawShapes.push({geometry:zombieCylinderGeometry(.005,.006,x,-.045,-.037,10),color:teeth,style:9});
      jawShapes.push({geometry:zombieCylinderGeometry(.005,.006,x,-.055,-.037,10),color:teeth,style:9});
    }
    for(const shape of jawShapes){
      shape.geometry.translate(0,.03,.01);
      shapes.push(shape);
    }
  }else if(nom==='bras G'||nom==='bras D'){
    const left=nom==='bras G';
    const torn=type==='marcheur'&&left;
    shapes.push({geometry:zombieLimbGeometry(spec.upperL,.062*spec.limbWidth,.046*spec.limbWidth,.03*(spec.height/1.75)),color:jacket,style:torn?6:1,color2:torn?skin:undefined});
  }else if(nom==='avant-bras G'||nom==='avant-bras D'){
    const left=nom==='avant-bras G';
    let foreColor=jacket;
    let foreStyle=1;
    if(type==='marcheur'&&left){foreColor=skin;foreStyle=0;}
    if(type==='massif'){foreColor=skin;foreStyle=0;}
    shapes.push({geometry:zombieLimbGeometry(spec.foreL,.046*spec.limbWidth,.034*spec.limbWidth,0),color:foreColor,style:foreStyle});
    const handScale=spec.limbWidth;
    const palmY=-spec.foreL-.04*handScale;
    shapes.push({geometry:zombieSphereGeometry(.045*handScale,.06*handScale,.025*handScale,0,palmY,-.005*handScale,0,8,6),color:skin,style:0});
    for(let finger=0;finger<5;finger++){
      const x=(finger-2)*.018*handScale;
      shapes.push({geometry:zombieCapsuleBetween([x,palmY-.03*handScale,-.005*handScale],[x*1.25,palmY-.09*handScale,-.035*handScale],.008*handScale,.005*handScale,1,.025*handScale),color:skin,style:0});
    }
  }else if(nom==='cuisses G'||nom==='cuisses D'){
    const left=nom==='cuisses G';
    const torn=type==='marcheur'&&left;
    shapes.push({geometry:zombieLimbGeometry(spec.thighL,.088*spec.limbWidth,.060*spec.limbWidth,0),color:pants,style:torn?5:1,color2:torn?skin:undefined});
  }else if(nom==='mollets G'||nom==='mollets D'){
    const left=nom==='mollets G';
    const torn=type==='marcheur'&&left;
    shapes.push({geometry:zombieLimbGeometry(spec.calfL,.060*spec.limbWidth,.044*spec.limbWidth,0),color:pants,style:torn?11:1,color2:torn?skin:undefined});
  }else if(nom==='pieds G'||nom==='pieds D'){
    const fs=spec.height/1.75;
    const fw=spec.width;
    shapes.push({geometry:zombieSphereGeometry(.075*fw,.045*fs,.14*fs,0,-.045*fs,-.07*fs,.08,8,6),color:shoes,style:1});
    shapes.push({geometry:zombieSphereGeometry(.078*fw,.012*fs,.145*fs,0,-.088*fs,-.07*fs,0,6,4),color:sole,style:1});
  }else{
    throw new Error(`Partie zombie inconnue : ${nom}`);
  }
  const geometry=zombieMergeShapes(shapes);
  if(nom==='tête'||nom==='tete'||nom==='mâchoire'){
    const headYScale=spec.headYScale??spec.headScale;
    geometry.scale(spec.headScale,headYScale,spec.headScale);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
  return geometry;
}

function zombieComposeMatrix(matrix,pivot,angles,offset){
  zombieScratch.position.set(pivot[0],pivot[1],pivot[2]);
  zombieScratch.euler.set(angles[offset],angles[offset+1],angles[offset+2],'XYZ');
  zombieScratch.quaternion.setFromEuler(zombieScratch.euler);
  zombieScratch.scale.set(1,1,1);
  matrix.compose(zombieScratch.position,zombieScratch.quaternion,zombieScratch.scale);
}

function zombieSetState(nom){
  if(nom!=='attente'&&nom!=='marche'&&nom!=='course')return;
  if(this.state===nom)return;
  this.previousState=this.state||'attente';
  this.state=nom;
  this.stateBlend=0;
  if(this.previousAngles&&this.angles)this.previousAngles.set(this.angles);
}

function zombieWritePose(z,index){
  if(!zombieInitialized||index<0||index>=zombieMaxInstances)return;
  const pivots=zombieTypes[z.type].pivots;
  zombieScratch.position.copy(z.pos);
  zombieScratch.euler.set(0,z.yaw,0,'YXZ');
  zombieScratch.quaternion.setFromEuler(zombieScratch.euler);
  zombieScratch.scale.set(1,1,1);
  zombieScratch.root.compose(zombieScratch.position,zombieScratch.quaternion,zombieScratch.scale);
  for(let i=0;i<zombiePartCount;i++){
    const part=zombieParts[i];
    if(i===0){
      zombieScratch.pivot[0]=Number.isFinite(z.pelvisX)?z.pelvisX:0;
      zombieScratch.pivot[1]=Number.isFinite(z.pelvisY)?z.pelvisY:pivots[0][1];
      zombieScratch.pivot[2]=Number.isFinite(z.pelvisZ)?z.pelvisZ:0;
      zombieComposeMatrix(zombieScratch.local,zombieScratch.pivot,z.angles,i*3);
    }else zombieComposeMatrix(zombieScratch.local,pivots[i],z.angles,i*3);
    if(part.parent<0)zombieScratch.world[i].multiplyMatrices(zombieScratch.root,zombieScratch.local);
    else zombieScratch.world[i].multiplyMatrices(zombieScratch.world[part.parent],zombieScratch.local);
    zombieMeshes[z.type][i].setMatrixAt(index,zombieScratch.world[i]);
    zombieMeshes[z.type][i].instanceMatrix.needsUpdate=true;
  }
}

function zombieModelsInit(){
  if(zombieInitialized)return window.STATION.zombieModels;
  zombieScratch={
    root:new THREE.Matrix4(),local:new THREE.Matrix4(),world:[],position:new THREE.Vector3(),pivot:[0,0,0],
    quaternion:new THREE.Quaternion(),euler:new THREE.Euler(),scale:new THREE.Vector3(1,1,1),
    zero:new THREE.Matrix4().makeScale(0,0,0),color:new THREE.Color(1,1,1)
  };
  for(let i=0;i<zombiePartCount;i++)zombieScratch.world.push(new THREE.Matrix4());
  zombieMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0});
  zombieMaterial.userData.noReflect=true;
  for(const type of zombieTypeNames){
    const spec=zombieTypes[type];
    zombieMeshes[type]=[];
    zombiePools[type]=[];
    zombieActive[type]=[];
    zombieFree[type]=[];
    for(let i=0;i<zombieMaxInstances;i++){
      const z={
        pos:new THREE.Vector3(),yaw:0,angles:new Float32Array(zombiePartCount*3),previousAngles:new Float32Array(zombiePartCount*3),
        active:false,slot:-1,type,state:'attente',previousState:'attente',stateBlend:1,speed:0,
        phase:(i*.61803398875)%1,animTime:i*.37,pelvisY:spec.pivots[0][1],pelvisX:0,pelvisZ:0,tint:1,zooDirection:1,
        setState:zombieSetState
      };
      z.angles.set(spec.rest);
      z.previousAngles.set(spec.rest);
      zombiePools[type].push(z);
      zombieFree[type].push(z);
    }
    for(let i=0;i<zombiePartCount;i++){
      const mesh=new THREE.InstancedMesh(zombiePartGeometry(zombieParts[i].nom,type),zombieMaterial,zombieMaxInstances);
      mesh.name=`zombie-${type}-${zombieParts[i].nom}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled=false;
      mesh.castShadow=false;
      mesh.receiveShadow=false;
      mesh.visible=false;
      mesh.count=0;
      mesh.userData.noReflect=true;
      mesh.userData.zombiePart=zombieParts[i].nom;
      mesh.userData.zombieType=type;
      for(let j=0;j<zombieMaxInstances;j++){
        mesh.setMatrixAt(j,zombieScratch.zero);
        mesh.setColorAt(j,zombieScratch.color);
      }
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.needsUpdate=true;
      zombieMeshes[type].push(mesh);
      if(Game&&Game.scene)Game.scene.add(mesh);
    }
  }
  zombieInitialized=true;
  return window.STATION.zombieModels;
}

function zombieCompactType(type){
  const active=zombieActive[type];
  let write=0;
  let colorsChanged=false;
  for(let i=0;i<active.length;i++){
    const z=active[i];
    if(!z.active)continue;
    if(write!==i){
      active[write]=z;
      z.slot=write;
      zombieScratch.color.setRGB(z.tint,z.tint,z.tint);
      for(const mesh of zombieMeshes[type])mesh.setColorAt(write,zombieScratch.color);
      colorsChanged=true;
      zombieWritePose(z,write);
    }
    write++;
  }
  active.length=write;
  for(const mesh of zombieMeshes[type]){
    mesh.count=write;
    mesh.visible=write>0;
    if(colorsChanged)mesh.instanceColor.needsUpdate=true;
  }
}

function zombieSpawn(type,pos,yaw){
  if(!zombieTypes[type])return null;
  zombieModelsInit();
  zombieCompactType(type);
  const free=zombieFree[type];
  if(!free.length)return null;
  const z=free.pop();
  const slot=zombieActive[type].length;
  const serial=zombieSpawnSerial++;
  z.active=true;
  z.slot=slot;
  z.type=type;
  z.yaw=Number.isFinite(yaw)?yaw:0;
  if(pos&&Number.isFinite(pos.x)&&Number.isFinite(pos.y)&&Number.isFinite(pos.z))z.pos.set(pos.x,pos.y,pos.z);
  else if(pos&&pos.length>=3)z.pos.set(pos[0],pos[1],pos[2]);
  else z.pos.set(0,0,0);
  z.angles.set(zombieTypes[type].rest);
  z.previousAngles.set(z.angles);
  z.state='attente';
  z.previousState='attente';
  z.stateBlend=1;
  z.speed=0;
  z.phase=(serial*.61803398875)%1;
  z.animTime=(serial*.37)%20;
  z.pelvisY=zombieTypes[type].pivots[0][1];
  z.pelvisX=0;
  z.pelvisZ=0;
  z.zooDirection=1;
  z.tint=.88+((serial*17+slot*13)%25)/100;
  zombieActive[type].push(z);
  zombieScratch.color.setRGB(z.tint,z.tint,z.tint);
  for(const mesh of zombieMeshes[type]){
    mesh.count=zombieActive[type].length;
    mesh.setColorAt(slot,zombieScratch.color);
    mesh.instanceColor.needsUpdate=true;
    mesh.visible=true;
  }
  zombieWritePose(z,slot);
  return z;
}

function zombieRelease(z){
  if(!zombieInitialized||!z||!z.active||!zombieActive[z.type]||zombieActive[z.type][z.slot]!==z)return;
  const type=z.type;
  const active=zombieActive[type];
  const slot=z.slot;
  const lastIndex=active.length-1;
  const last=active[lastIndex];
  if(slot!==lastIndex){
    active[slot]=last;
    last.slot=slot;
    zombieWritePose(last,slot);
    const tint=Number.isFinite(last.tint)?last.tint:1;
    zombieScratch.color.setRGB(tint,tint,tint);
    for(const mesh of zombieMeshes[type])mesh.setColorAt(slot,zombieScratch.color);
  }
  active.pop();
  z.active=false;
  z.slot=-1;
  zombieFree[type].push(z);
  for(const mesh of zombieMeshes[type]){
    mesh.setMatrixAt(lastIndex,zombieScratch.zero);
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
    mesh.count=active.length;
    mesh.visible=active.length>0;
  }
}

function zombieUpdate(dt){
  if(!zombieInitialized)return;
  for(const type of zombieTypeNames){
    zombieCompactType(type);
    const active=zombieActive[type];
    for(let i=0;i<active.length;i++){
      const z=active[i];
      if(typeof zombieAnimate==='function')zombieAnimate(z,dt);
      zombieWritePose(z,i);
    }
  }
}

window.STATION.zombieModels={init:zombieModelsInit,spawn:zombieSpawn,release:zombieRelease,update:zombieUpdate,meshes:zombieMeshes,active:zombieActive,pools:zombiePools,free:zombieFree};

const zombieZooRequested=new URLSearchParams(window.location.search).get('zoo')==='1';
let zombieZooDone=false;
onUpdate(()=>{
  if(!zombieZooRequested||zombieZooDone||!Game||!Game.scene)return;
  const loading=document.getElementById('loading');
  if(loading&&!loading.classList.contains('is-hidden'))return;
  zombieZooDone=true;
  zombieSpawn('marcheur',new THREE.Vector3(-20,-14,6),-Math.PI/2);
  zombieSpawn('rapide',new THREE.Vector3(-18,-14,6),-Math.PI/2);
  zombieSpawn('massif',new THREE.Vector3(-16,-14,6),-Math.PI/2);
  zombieSpawn('marcheur',new THREE.Vector3(-26,-14,6),0);
  zombieSpawn('rapide',new THREE.Vector3(-24,-14,6),0);
  zombieSpawn('massif',new THREE.Vector3(-22,-14,6),0);
});
onUpdate((dt)=>{
  if(typeof zombieZooUpdate==='function')zombieZooUpdate(dt);
  zombieUpdate(dt);
});
