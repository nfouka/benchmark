const builders=[
  new LevelBuilder('Rue',Game.levels[0]),
  new LevelBuilder('Mezzanine',Game.levels[1]),
  new LevelBuilder('Quai A',Game.levels[2]),
  new LevelBuilder('Quai B',Game.levels[3])
];
const worldBuilder=new LevelBuilder('Tunnels',Game.world);
let structureBuilt=false;
let structureFinished=false;

function structureBox(builder,mat,x0,y0,z0,x1,y1,z1,tag,opts={}){
  return builder.box(mat,x0,y0,z0,x1,y1,z1,{solid:true,tag,...opts});
}

function structureFloor(builder,mat,x0,x1,z0,z1,yTop,yBottom,holes=[],tag,opts={}){
  return builder.floor(mat,x0,x1,z0,z1,yTop,yBottom,holes,{solid:true,matBottom:'concreteDark',matSide:'concreteDark',tag,...opts});
}

function structureWallBox(builder,axis,fixed0,fixed1,along0,along1,y0,y1,tag,mat='concrete',opts={}){
  if(axis==='x')return structureBox(builder,mat,fixed0,y0,along0,fixed1,y1,along1,tag,opts);
  return structureBox(builder,mat,along0,y0,fixed0,along1,y1,fixed1,tag,opts);
}

function structureWall(builder,axis,fixed0,fixed1,along0,along1,y0,y1,tag){
  const baseEnd=Math.min(y0+.9,y1);
  structureWallBox(builder,axis,fixed0,fixed1,along0,along1,y0,baseEnd,`${tag}-base`,'stoneDark');
  const bandEnd=Math.min(y0+1.15,y1);
  if(bandEnd>y0+.9)structureWallBox(builder,axis,fixed0,fixed1,along0,along1,y0+.9,bandEnd,`${tag}-bandeau`,'steel');
  if(y1>y0+1.15)structureWallBox(builder,axis,fixed0,fixed1,along0,along1,y0+1.15,y1,tag,'concrete');
}

function structurePortalWall(builder,axis,fixed0,fixed1,along0,along1,y0,y1,portals,tag){
  const sorted=portals.map((portal)=>({
    center:portal.center,
    width:portal.width,
    bottom:portal.bottom,
    top:portal.top
  })).sort((a,b)=>a.center-b.center);
  let cursor=along0;
  for(const portal of sorted){
    const a=Math.max(along0,portal.center-portal.width*.5);
    const b=Math.min(along1,portal.center+portal.width*.5);
    if(b<=cursor)continue;
    if(a>cursor)structureWallBox(builder,axis,fixed0,fixed1,cursor,a,y0,y1,`${tag}-mur`);
    if(portal.top<y1)structureWallBox(builder,axis,fixed0,fixed1,a,b,portal.top,y1,`${tag}-linteau`);
    cursor=Math.max(cursor,b);
  }
  if(cursor<along1)structureWallBox(builder,axis,fixed0,fixed1,cursor,along1,y0,y1,`${tag}-mur`);
}

function structureStreet(){
  const builder=builders[0];
  const holes=LAYOUT.levels[0].holes.map((hole)=>({x:hole.x,z:hole.z}));
  structureFloor(builder,'concreteDark',-60,70,-50,50,0,-.6,holes,'rue-dalle');
  const sidewalkHoles=[...holes,{x:[-60,70],z:[20,30]}];
  structureFloor(builder,'sidewalk',-28,58,-24,34,.12,0,sidewalkHoles,'rue-trottoir',{solid:false,matBottom:'sidewalk',matSide:'stoneDark'});
  structureFloor(builder,'asphalt',-60,70,20,30,.04,0,[],'rue-chaussee',{solid:false,matBottom:'asphalt',matSide:'asphalt'});
  structureBox(builder,'stoneDark',-28,0,19.75,58,.12,20.05,'rue-bordure-z20');
  structureBox(builder,'stoneDark',-28,0,29.95,58,.12,30.25,'rue-bordure-z30');
  structureBox(builder,'stoneDark',-28.25,0,-24,-28, .12,34,'rue-bordure-x-28');
  structureBox(builder,'stoneDark',58,0,-24,58.25,.12,34,'rue-bordure-x58');
  structureBox(builder,'glass',-14,2.8,-4,12,2.86,4,'verriere-toit');
  structureBox(builder,'steelDark',-14.15,2.8,-4.15,-14,3,4,'verriere-cadre-x0');
  structureBox(builder,'steelDark',12,2.8,-4.15,12.15,3,4,'verriere-cadre-x1');
  structureBox(builder,'steelDark',-14.15,2.8,-4.15,12.15,3,-4,'verriere-cadre-z0');
  structureBox(builder,'steelDark',-14.15,2.8,4,12.15,3,4.15,'verriere-cadre-z1');
  structureBox(builder,'glass',-14,0,-4.15,12,1.1,-4,'verriere-garde-z0');
  structureBox(builder,'glass',-14,0,4,12,1.1,4.15,'verriere-garde-z1');
  structureBox(builder,'glass',-14.15,0,-4,-14,1.1,4,'verriere-garde-x0');
  structureBox(builder,'glass',12,0,-4,12.15,1.1,4,'verriere-garde-x1');
  addSolid(-14,0,-4,12,2.8,4,{tag:'verriere-non-praticable'});
  addSolid(-28.2,0,-24,-28,6,34,{tag:'rue-limite-x-28'});
  addSolid(58,0,-24,58.2,6,34,{tag:'rue-limite-x58'});
  addSolid(-28,0,-24.2,58,6,-24,{tag:'rue-limite-z-24'});
  addSolid(-28,0,34,58,6,34.2,{tag:'rue-limite-z34'});
}

function structureMezzanine(){
  const builder=builders[1];
  const holes=LAYOUT.levels[1].holes.map((hole)=>({x:hole.x,z:hole.z}));
  structureFloor(builder,'terrazzo',-34,46,-16,16,-7,-7.6,holes,'mezz-dalle');
  structureBox(builder,'stoneDark',1,-6.98,-16,4,-7,16,'mezz-bande-passerelle',{solid:false});
  structureBox(builder,'stoneDark',20,-6.98,-16,24,-7,16,'mezz-bande-portillons',{solid:false});
  structureWall(builder,'x',-34.4,-34,-16,16,-7,-.6,'mezz-mur-x-34');
  structureWall(builder,'x',46,46.4,-16,16,-7,-.6,'mezz-mur-x46');
  structureWall(builder,'z',-16.4,-16,-34,46,-7,-.6,'mezz-mur-z-16');
  structureWall(builder,'z',16,16.4,-34,46,-7,-.6,'mezz-mur-z16');
  for(const x of [-30,-20,-10,0,10,20,30,40]){
    for(const z of [-9.5,9.5]){
      if(x>=32&&x<=40&&z>=-4&&z<=16)continue;
      if(x>=20&&x<=24)continue;
      builder.cyl('stoneDark',x,-7,z,.5,.9,{solid:true,segments:24,tag:'mezz-poteau-base'});
      builder.cyl('steel',x,-6.1,z,.47,.25,{solid:true,segments:24,tag:'mezz-poteau-bandeau'});
      builder.cyl('concrete',x,-5.85,z,.45,5.25,{solid:true,segments:24,tag:'mezz-poteau'});
    }
  }
  for(const z of [-12,-6,0,6,12]){
    structureBox(builder,'steelDark',21.7,-7,z-.55,22.3,-5.8,z+.55,'mezz-portillon');
    structureBox(builder,'glass',21.75,-5.8,z-.55,22.25,-4.9,z+.55,'mezz-portillon-verre',{solid:false});
  }
}

function structureDoorLine(builder,axis,fixed,start,end,baseY,line,tag){
  const openings=[];
  for(const center of LAYOUT.train.carCenters){
    for(const offset of LAYOUT.train.doors.offsets){
      const a=center+offset-LAYOUT.train.doors.width*.5;
      const b=center+offset+LAYOUT.train.doors.width*.5;
      if(b>start&&a<end)openings.push({a:Math.max(start,a),b:Math.min(end,b)});
    }
  }
  openings.sort((a,b)=>a.a-b.a);
  const coords=(a,b,y0,y1)=>axis==='x'
    ?[a,y0,fixed-.06,b,y1,fixed+.06]
    :[fixed-.06,y0,a,fixed+.06,y1,b];
  let cursor=start;
  for(const opening of openings){
    if(opening.a>cursor+.02){
      const c=coords(cursor,opening.a,baseY,baseY+2.7);
      structureBox(builder,'glass',...c,`${tag}-verre`,{solid:false});
      addDynamicSolid(...c,{tag:`${tag}-verre`});
    }
    cursor=Math.max(cursor,opening.b);
  }
  if(cursor<end-.02){
    const c=coords(cursor,end,baseY,baseY+2.7);
    structureBox(builder,'glass',...c,`${tag}-verre`,{solid:false});
    addDynamicSolid(...c,{tag:`${tag}-verre`});
  }
  const beam=axis==='x'
    ?[start,baseY+2.7,fixed-.1,end,baseY+2.85,fixed+.1]
    :[fixed-.1,baseY+2.7,start,fixed+.1,baseY+2.85,end];
  structureBox(builder,'steelDark',...beam,`${tag}-linteau`);
  const accent=[...beam];
  accent[1]=baseY+2.85;
  accent[4]=baseY+2.9;
  structureBox(builder,line==='A'?'accentA':'accentB',...accent,`${tag}-bandeau`,{solid:false});
}

function structureQuayA(){
  const builder=builders[2];
  const hole={x:LAYOUT.levels[2].hole.x,z:LAYOUT.levels[2].hole.z};
  structureFloor(builder,'stone',-32,32,-9.3,9.3,-14,-14.6,[hole],'quaiA-ilot');
  for(const track of LAYOUT.levels[2].tracks){
    structureFloor(builder,'ballast',-32,32,track.z-1.7,track.z+1.7,-15.1,-15.5,[],`quaiA-voie-${track.z}`);
  }
  structureWall(builder,'z',13,13.4,-32,32,-15.5,-7.6,'quaiA-mur-z13');
  structureWall(builder,'z',-13.4,-13,-32,32,-15.5,-7.6,'quaiA-mur-z-13');
  const portals=[-10.8,10.8].map((center)=>({center,width:3.4,bottom:-15.1,top:-10.6}));
  structurePortalWall(builder,'x',32,32.4,-13,13,-15.5,-7.6,portals,'quaiA-portail-x32');
  structurePortalWall(builder,'x',-32.4,-32,-13,13,-15.5,-7.6,portals,'quaiA-portail-x-32');
  structureDoorLine(builder,'x',9.1,-32,32,-14,'A','quaiA-portes-z9');
  structureDoorLine(builder,'x',-9.1,-32,32,-14,'A','quaiA-portes-z-9');
}

function structureQuayB(){
  const builder=builders[3];
  structureFloor(builder,'stone',-9.3,9.3,-32,32,-22,-22.6,[],'quaiB-ilot');
  for(const track of LAYOUT.levels[3].tracks){
    structureFloor(builder,'ballast',track.x-1.7,track.x+1.7,-32,32,-23.1,-23.5,[],`quaiB-voie-${track.x}`);
  }
  structureWall(builder,'x',-13.4,-13,-32,32,-23.5,-15.6,'quaiB-mur-x-13');
  structureWall(builder,'x',13,13.4,-32,-3.4,-23.5,-15.6,'quaiB-mur-x13-z0');
  structureWall(builder,'x',13,13.4,3.4,32,-23.5,-15.6,'quaiB-mur-x13-z1');
  structureWall(builder,'x',13,13.4,-3.4,3.4,-23.5,-16.4,'quaiB-mur-x13-ouverture');
  const portals=[-10.8,10.8].map((center)=>({center,width:3.4,bottom:-23.1,top:-18.6}));
  structurePortalWall(builder,'z',32,32.4,-13,13,-23.5,-15.6,portals,'quaiB-portail-z32');
  structurePortalWall(builder,'z',-32.4,-32,-13,13,-23.5,-15.6,portals,'quaiB-portail-z-32');
  const opening={x:LAYOUT.levels[3].ceilingOpening.x,z:LAYOUT.levels[3].ceilingOpening.z};
  structureFloor(builder,'concreteDark',-13,13,-32,32,-15.6,-15.9,[opening],'quaiB-plafond');
  structureBox(builder,'concrete',1,-15.6,-3.4,1.2,-14.6,3.4,'quaiB-habillage-x1');
  structureBox(builder,'concrete',1,-15.6,-3.6,13,-14.6,-3.4,'quaiB-habillage-z0');
  structureBox(builder,'concrete',1,-15.6,3.4,13,-14.6,3.6,'quaiB-habillage-z1');
  structureFloor(builder,'concreteDark',13,16,-3.4,3.4,-16.4,-16.8,[],'puits-escalator-fond');
  structureBox(builder,'concrete',16,-16.4,-3.4,16.4,-14.6,3.4,'puits-escalator-mur-x16');
  structureBox(builder,'concrete',13,-16.4,-3.8,16.4,-14.6,-3.4,'puits-escalator-mur-z0');
  structureBox(builder,'concrete',13,-16.4,3.4,16.4,-14.6,3.8,'puits-escalator-mur-z1');
  structureDoorLine(builder,'z',9.1,-32,32,-22,'B','quaiB-portes-x9');
  structureDoorLine(builder,'z',-9.1,-32,32,-22,'B','quaiB-portes-x-9');
}

function structureTunnelPoint(axis,longitudinal,lateral,point){
  if(axis==='x')return [longitudinal,point.y,lateral+point.u];
  return [lateral+point.u,point.y,longitudinal];
}

function structureTunnelProfile(baseY,half,sideHeight,archHeight,thickness,outer){
  const h=outer?half+thickness:half;
  const ah=outer?archHeight+thickness:archHeight;
  const points=[{u:-h,y:baseY},{u:-h,y:baseY+sideHeight}];
  for(let i=1;i<=6;i++){
    const angle=Math.PI-i*Math.PI/6;
    points.push({u:h*Math.cos(angle),y:baseY+sideHeight+ah*Math.sin(angle)});
  }
  points.push({u:h,y:baseY});
  return points;
}

function structureTunnelQuad(builder,axis,start,end,lateral,baseY,sideHeight,p0,p1,outerP0,outerP1,outer){
  const vertices=[
    structureTunnelPoint(axis,start,lateral,p0),
    structureTunnelPoint(axis,end,lateral,p0),
    structureTunnelPoint(axis,end,lateral,p1),
    structureTunnelPoint(axis,start,lateral,p1)
  ];
  const midU=(p0.u+p1.u)*.5;
  const midY=(p0.y+p1.y)*.5;
  let du=-midU;
  let dy=baseY+sideHeight-midY;
  if(outer){du=-du;dy=-dy;}
  const expected=axis==='x'?[0,dy,du]:[du,dy,0];
  builder._quad(builderMaterial('concreteDark'),vertices,expected);
  if(!outer){
    const all=[
      structureTunnelPoint(axis,start,lateral,p0),
      structureTunnelPoint(axis,end,lateral,p0),
      structureTunnelPoint(axis,end,lateral,p1),
      structureTunnelPoint(axis,start,lateral,p1),
      structureTunnelPoint(axis,start,lateral,outerP0),
      structureTunnelPoint(axis,end,lateral,outerP0),
      structureTunnelPoint(axis,end,lateral,outerP1),
      structureTunnelPoint(axis,start,lateral,outerP1)
    ];
    const xs=all.map((point)=>point[0]);
    const ys=all.map((point)=>point[1]);
    const zs=all.map((point)=>point[2]);
    addSolid(Math.min(...xs),Math.min(...ys),Math.min(...zs),Math.max(...xs),Math.max(...ys),Math.max(...zs),{tag:'tunnel-coque'});
  }
}

function structureTunnelSegment(axis,start,end,lateral,baseY){
  const builder=worldBuilder;
  const half=1.7;
  const sideHeight=2;
  const archHeight=2.5;
  const thickness=.35;
  const inner=structureTunnelProfile(baseY,half,sideHeight,archHeight,thickness,false);
  const outer=structureTunnelProfile(baseY,half,sideHeight,archHeight,thickness,true);
  for(let i=0;i<inner.length-1;i++){
    structureTunnelQuad(builder,axis,start,end,lateral,baseY,sideHeight,inner[i],inner[i+1],outer[i],outer[i+1],false);
    structureTunnelQuad(builder,axis,start,end,lateral,baseY,sideHeight,outer[i],outer[i+1],inner[i],inner[i+1],true);
  }
  if(axis==='x'){
    structureFloor(builder,'ballast',start,end,lateral-half,lateral+half,baseY,baseY-.4,[],`tunnel-voie-${axis}-${lateral}-${start}`);
  }else{
    structureFloor(builder,'ballast',lateral-half,lateral+half,start,end,baseY,baseY-.4,[],`tunnel-voie-${axis}-${lateral}-${start}`);
  }
  const ribGeometry=new THREE.TorusGeometry(half,.08,6,20,Math.PI);
  const ribMatrices=[];
  for(let s=start+3;s<end;s+=6){
    const position=axis==='x'?new THREE.Vector3(s,baseY+sideHeight,lateral):new THREE.Vector3(lateral,baseY+sideHeight,s);
    const rotation=axis==='x'?new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.PI/2,0)):new THREE.Quaternion();
    ribMatrices.push(new THREE.Matrix4().compose(position,rotation,new THREE.Vector3(1,archHeight/half,1)));
  }
  builder.instances(ribGeometry,'steelDark',ribMatrices,{castShadow:false});
}

function structureRailsAndTies(axis,lateral,baseY){
  const builder=worldBuilder;
  const gauge=1.435;
  const tieGeometry=new THREE.BoxGeometry(2.6,.12,.18);
  const tieMatrices=[];
  for(const side of [-1,1]){
    const offset=lateral+side*gauge*.5;
    if(axis==='x'){
      structureBox(builder,'rail',-230,baseY+.12,offset-.04,230,baseY+.3,offset+.04,'rail',{solid:false});
    }else{
      structureBox(builder,'rail',offset-.04,baseY+.12,-230,offset+.04,baseY+.3,230,'rail',{solid:false});
    }
  }
  for(let s=-230;s<=230;s+=.6){
    const position=axis==='x'?new THREE.Vector3(s,baseY+.06,lateral):new THREE.Vector3(lateral,baseY+.06,s);
    const rotation=axis==='x'?new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.PI/2,0)):new THREE.Quaternion();
    tieMatrices.push(new THREE.Matrix4().compose(position,rotation,new THREE.Vector3(1,1,1)));
  }
  builder.instances(tieGeometry,'wood',tieMatrices,{castShadow:false});
}

function structureTunnels(){
  const specs=[
    {axis:'x',lateral:10.8,start:32,end:230,baseY:-15.1},
    {axis:'x',lateral:10.8,start:-230,end:-32,baseY:-15.1},
    {axis:'x',lateral:-10.8,start:32,end:230,baseY:-15.1},
    {axis:'x',lateral:-10.8,start:-230,end:-32,baseY:-15.1},
    {axis:'z',lateral:10.8,start:32,end:230,baseY:-23.1},
    {axis:'z',lateral:10.8,start:-230,end:-32,baseY:-23.1},
    {axis:'z',lateral:-10.8,start:32,end:230,baseY:-23.1},
    {axis:'z',lateral:-10.8,start:-230,end:-32,baseY:-23.1}
  ];
  for(const spec of specs)structureTunnelSegment(spec.axis,spec.start,spec.end,spec.lateral,spec.baseY);
  structureRailsAndTies('x',10.8,-15.1);
  structureRailsAndTies('x',-10.8,-15.1);
  structureRailsAndTies('z',10.8,-23.1);
  structureRailsAndTies('z',-10.8,-23.1);
}

function buildStructure(){
  if(structureBuilt)return {builders:builders,worldBuilder:worldBuilder};
  structureBuilt=true;
  structureStreet();
  structureMezzanine();
  structureQuayA();
  structureQuayB();
  structureTunnels();
  return {builders:builders,worldBuilder:worldBuilder};
}

function finishBuilders(){
  if(structureFinished)return;
  structureFinished=true;
  for(const builder of builders)builder.finish();
  worldBuilder.finish();
}

window.STATION.builders=builders;
window.STATION.worldBuilder=worldBuilder;
window.STATION.buildStructure=buildStructure;
window.STATION.finishBuilders=finishBuilders;
window.STATION.structure={builders:builders,worldBuilder:worldBuilder,build:buildStructure,finish:finishBuilders};
