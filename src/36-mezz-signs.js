const mezzNetworkLines=[
  {id:'A',color:'#ff7a3d',stations:[
    {nom:'Port-Céleste',x:.10,y:.48},
    {nom:'Moulin-Rouillé',x:.20,y:.48},
    {nom:'Pont-aux-Loutres',x:.30,y:.48},
    {nom:'Les Tanneries',x:.40,y:.48},
    {nom:'Verrière',x:.52,y:.48},
    {nom:'Hôpital Saint-Aubin',x:.64,y:.48},
    {nom:'Parc du Belvédère',x:.74,y:.48},
    {nom:'Halle aux Grains',x:.84,y:.48},
    {nom:'Les Hauts-Vergers',x:.94,y:.48}
  ]},
  {id:'B',color:'#1fb8a6',stations:[
    {nom:'Observatoire',x:.52,y:.08},
    {nom:'Université',x:.52,y:.18},
    {nom:'Écluse Neuve',x:.52,y:.28},
    {nom:'Fort-Mercier',x:.52,y:.38},
    {nom:'Trois-Fontaines',x:.52,y:.58},
    {nom:'La Chapelle-Haute',x:.52,y:.68},
    {nom:'Jardin des Simples',x:.52,y:.78},
    {nom:'Quai des Brumes',x:.52,y:.88}
  ]},
  {id:'C',color:'#8d6bd6',stations:[
    {nom:'Rotonde',x:.08,y:.18},
    {nom:'Vieux-Port',x:.18,y:.18},
    {nom:'Cité Radieuse',x:.28,y:.38},
    {nom:'Les Glacières',x:.38,y:.38},
    {nom:'Butte-aux-Lièvres',x:.48,y:.58},
    {nom:'Stade Océane',x:.58,y:.58},
    {nom:'Gare du Levant',x:.68,y:.78},
    {nom:'Théâtre Municipal',x:.78,y:.78}
  ]},
  {id:'D',color:'#e6b422',stations:[
    {nom:'Place des Horlogers',x:.92,y:.18},
    {nom:'Canal Saint-Rémi',x:.82,y:.18},
    {nom:'Les Verreries',x:.72,y:.38},
    {nom:'Mairie-Vieille',x:.62,y:.38},
    {nom:'Porte du Large',x:.52,y:.58},
    {nom:'Allée des Tilleuls',x:.42,y:.58},
    {nom:'Le Phare',x:.32,y:.78},
    {nom:'Forges-Nouvelles',x:.22,y:.78}
  ]},
  {id:'E',color:'#3f7fd1',stations:[
    {nom:'Bibliothèque',x:.08,y:.82},
    {nom:'Val-Fleuri',x:.18,y:.82},
    {nom:'Jardin des Sources',x:.28,y:.62},
    {nom:'Place des Étoiles',x:.38,y:.62},
    {nom:'Parc des Cèdres',x:.48,y:.42},
    {nom:'Marché aux Poissons',x:.58,y:.42},
    {nom:'Gare des Forts',x:.68,y:.22},
    {nom:'Villa des Fleurs',x:.78,y:.22}
  ]},
  {id:'F',color:'#d9638f',stations:[
    {nom:'Château des Forts',x:.92,y:.82},
    {nom:'Moulin des Forts',x:.82,y:.82},
    {nom:'Pont des Fleurs',x:.72,y:.62},
    {nom:'Place des Toits',x:.62,y:.62},
    {nom:'Parc des Sources',x:.52,y:.42},
    {nom:'Halle aux Poissons',x:.42,y:.42},
    {nom:'Université des Lumières',x:.32,y:.22},
    {nom:'Écluse des Étoiles',x:.22,y:.22}
  ]}
];
const mezzNetworkVerriere={nom:'Verrière',x:.52,y:.48};
let mezzSignsBuilt=false;

function mezzRoundedRect(ctx,x,y,w,h,r){
  const radius=Math.min(r,w*.5,h*.5);
  ctx.beginPath();
  ctx.moveTo(x+radius,y);
  ctx.lineTo(x+w-radius,y);
  ctx.quadraticCurveTo(x+w,y,x+w,y+radius);
  ctx.lineTo(x+w,y+h-radius);
  ctx.quadraticCurveTo(x+w,y+h,x+w-radius,y+h);
  ctx.lineTo(x+radius,y+h);
  ctx.quadraticCurveTo(x,y+h,x,y+h-radius);
  ctx.lineTo(x,y+radius);
  ctx.quadraticCurveTo(x,y,x+radius,y);
  ctx.closePath();
}

function mezzNetworkPoints(line,w,h){
  return line.stations.map((station)=>({x:station.x*w,y:station.y*h}));
}

function mezzDrawRoundedPolyline(ctx,points,radius){
  if(points.length<2)return;
  ctx.beginPath();
  ctx.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length-1;i++){
    const previous=points[i-1];
    const current=points[i];
    const next=points[i+1];
    const beforeLength=Math.hypot(current.x-previous.x,current.y-previous.y);
    const afterLength=Math.hypot(next.x-current.x,next.y-current.y);
    const trim=Math.min(radius,beforeLength*.45,afterLength*.45);
    const before={x:current.x-(current.x-previous.x)/beforeLength*trim,y:current.y-(current.y-previous.y)/beforeLength*trim};
    const after={x:current.x+(next.x-current.x)/afterLength*trim,y:current.y+(next.y-current.y)/afterLength*trim};
    ctx.lineTo(before.x,before.y);
    ctx.quadraticCurveTo(current.x,current.y,after.x,after.y);
  }
  const last=points[points.length-1];
  ctx.lineTo(last.x,last.y);
  ctx.stroke();
}

function mezzSegmentIntersection(a,b,c,d){
  const rx=b.x-a.x;
  const ry=b.y-a.y;
  const sx=d.x-c.x;
  const sy=d.y-c.y;
  const denominator=rx*sy-ry*sx;
  if(Math.abs(denominator)<.00001)return null;
  const t=((c.x-a.x)*sy-(c.y-a.y)*sx)/denominator;
  const u=((c.x-a.x)*ry-(c.y-a.y)*rx)/denominator;
  if(t<=.001||t>=.999||u<=.001||u>=.999)return null;
  return {x:a.x+t*rx,y:a.y+t*ry};
}

function mezzNetworkCrossings(w,h){
  const crossings=[];
  const seen=new Set();
  const points=mezzNetworkLines.map((line)=>mezzNetworkPoints(line,w,h));
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    for(let a=0;a<points[i].length-1;a++)for(let b=0;b<points[j].length-1;b++){
      const point=mezzSegmentIntersection(points[i][a],points[i][a+1],points[j][b],points[j][b+1]);
      if(!point)continue;
      const key=`${Math.round(point.x)},${Math.round(point.y)}`;
      if(seen.has(key))continue;
      seen.add(key);
      crossings.push(point);
    }
  }
  return crossings;
}

function mezzRectOverlap(a,b){
  const width=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x));
  const height=Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  return width*height;
}

function mezzDrawLabel(ctx,text,x,y,radius,index,obstacles,w,h,accent=false){
  const fontSize=Math.round((accent?28:24)*1.5);
  ctx.font=`600 ${fontSize}px ${FONT_FAMILY}`;
  const labelWidth=ctx.measureText(text).width+16;
  const labelHeight=fontSize+12;
  const gap=radius+12;
  const above={x:x-labelWidth*.5,y:y-gap-labelHeight};
  const below={x:x-labelWidth*.5,y:y+gap};
  const right={x:x+gap,y:y-labelHeight*.5};
  const left={x:x-gap-labelWidth,y:y-labelHeight*.5};
  const candidates=accent?[right,left,above,below]:(index%2===0?[above,below,right,left]:[below,above,left,right]);
  let best=null;
  let bestOverlap=Infinity;
  for(const candidate of candidates){
    const rect={
      x:clamp(candidate.x,12,w-labelWidth-12),
      y:clamp(candidate.y,12,h-labelHeight-12),
      w:labelWidth,
      h:labelHeight
    };
    let overlap=0;
    for(const obstacle of obstacles)overlap+=mezzRectOverlap(rect,obstacle);
    if(overlap===0){best=rect;break;}
    if(overlap<bestOverlap){best=rect;bestOverlap=overlap;}
  }
  if(!best)return;
  ctx.save();
  ctx.fillStyle=accent?'#c94b42':'#f7f5ef';
  mezzRoundedRect(ctx,best.x,best.y,best.w,best.h,8);
  ctx.fill();
  ctx.fillStyle=accent?'#ffffff':'#1c2126';
  ctx.textAlign='left';
  ctx.textBaseline='middle';
  ctx.fillText(text,best.x+8,best.y+best.h*.5);
  ctx.restore();
  obstacles.push(best);
}

function mezzDrawStation(ctx,station,color,radius,terminus,lineId){
  ctx.save();
  ctx.fillStyle='#ffffff';
  ctx.strokeStyle=color;
  ctx.lineWidth=Math.max(4,radius*.28);
  ctx.beginPath();
  ctx.arc(station.x,station.y,radius,0,Math.PI*2);
  ctx.fill();
  ctx.stroke();
  if(terminus){
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(station.x,station.y,radius*.48,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle='#ffffff';
    ctx.font=`700 ${Math.round(radius*.65)}px ${FONT_FAMILY}`;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(lineId,station.x,station.y+radius*.03);
  }
  ctx.restore();
}

function mezzDrawVerriere(ctx,station){
  ctx.save();
  ctx.fillStyle='#ffffff';
  ctx.strokeStyle='#26343d';
  ctx.lineWidth=5;
  ctx.beginPath();
  ctx.arc(station.x,station.y,25,0,Math.PI*2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  drawLineBadge(ctx,station.x-10,station.y,9,'A');
  drawLineBadge(ctx,station.x+10,station.y,9,'B');
}

function drawNetworkMap(ctx,w,h){
  ctx.save();
  ctx.fillStyle='#f4f1ea';
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#d7ecf5';
  ctx.lineWidth=h*.055;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(w*.04,h*.76);
  ctx.bezierCurveTo(w*.25,h*.60,w*.30,h*.90,w*.50,h*.72);
  ctx.bezierCurveTo(w*.70,h*.54,w*.76,h*.30,w*.96,h*.20);
  ctx.stroke();
  ctx.strokeStyle='#eaf6fb';
  ctx.lineWidth=h*.018;
  ctx.stroke();
  const points=mezzNetworkLines.map((line)=>mezzNetworkPoints(line,w,h));
  for(let i=0;i<mezzNetworkLines.length;i++){
    ctx.strokeStyle=mezzNetworkLines[i].color;
    ctx.lineWidth=20;
    ctx.lineCap='round';
    ctx.lineJoin='round';
    mezzDrawRoundedPolyline(ctx,points[i],24);
  }
  const obstacles=[];
  for(const point of mezzNetworkCrossings(w,h)){
    ctx.save();
    ctx.fillStyle='#ffffff';
    ctx.strokeStyle='#26343d';
    ctx.lineWidth=4;
    ctx.beginPath();
    ctx.arc(point.x,point.y,12,0,Math.PI*2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    obstacles.push({x:point.x-16,y:point.y-16,w:32,h:32});
  }
  const legend={x:w*.72,y:h*.91,w:w*.25,h:h*.07};
  ctx.save();
  ctx.fillStyle='#ffffff';
  ctx.strokeStyle='#d4d9dc';
  ctx.lineWidth=2;
  mezzRoundedRect(ctx,legend.x,legend.y,legend.w,legend.h,14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle='#ffffff';
  ctx.strokeStyle='#ff7a3d';
  ctx.lineWidth=5;
  ctx.beginPath();
  ctx.arc(legend.x+30,legend.y+legend.h*.5,10,0,Math.PI*2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle='#26343d';
  ctx.font=`500 22px ${FONT_FAMILY}`;
  ctx.textAlign='left';
  ctx.textBaseline='middle';
  ctx.fillText('Pastille : station',legend.x+50,legend.y+legend.h*.5);
  ctx.strokeStyle='#26343d';
  ctx.lineWidth=4;
  ctx.beginPath();
  ctx.arc(legend.x+legend.w*.58,legend.y+legend.h*.5,12,0,Math.PI*2);
  ctx.stroke();
  ctx.fillStyle='#26343d';
  ctx.fillText('Terminus',legend.x+legend.w*.58+22,legend.y+legend.h*.5);
  ctx.restore();
  obstacles.push(legend);
  for(let i=0;i<mezzNetworkLines.length;i++){
    const line=mezzNetworkLines[i];
    for(let j=0;j<line.stations.length;j++){
      const station=line.stations[j];
      const point={x:station.x*w,y:station.y*h};
      const terminus=j===0||j===line.stations.length-1;
      const radius=terminus?18:13;
      if(station.nom==='Verrière')mezzDrawVerriere(ctx,point);
      else mezzDrawStation(ctx,point,line.color,radius,terminus,line.id);
      const stationRadius=station.nom==='Verrière'?25:radius;
      obstacles.push({x:point.x-stationRadius-4,y:point.y-stationRadius-4,w:(stationRadius+4)*2,h:(stationRadius+4)*2});
    }
  }
  for(let i=0;i<mezzNetworkLines.length;i++){
    const line=mezzNetworkLines[i];
    for(let j=0;j<line.stations.length;j++){
      const station=line.stations[j];
      const radius=station.nom==='Verrière'?25:(j===0||j===line.stations.length-1?18:13);
      mezzDrawLabel(ctx,station.nom==='Verrière'?'Vous êtes ici':station.nom,station.x*w,station.y*h,radius,j,obstacles,w,h,station.nom==='Verrière');
    }
  }
  ctx.restore();
}

function mezzDrawUpArrow(ctx,x,y,size){
  ctx.save();
  ctx.strokeStyle='#f5f7f8';
  ctx.fillStyle='#f5f7f8';
  ctx.lineWidth=Math.max(4,size*.12);
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(x,y+size*.42);
  ctx.lineTo(x,y-size*.28);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x,y-size*.55);
  ctx.lineTo(x-size*.24,y-size*.12);
  ctx.lineTo(x+size*.24,y-size*.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function mezzDrawSuspendedText(ctx,w,h,text,upArrow=false){
  ctx.fillStyle='#111820';
  ctx.fillRect(0,0,w,h);
  ctx.textBaseline='middle';
  if(text==='Quais A B'){
    const radius=h*.22;
    const y=h*.5;
    if(upArrow)mezzDrawUpArrow(ctx,w*.12,y,h*.55);
    ctx.fillStyle='#f5f7f8';
    ctx.textAlign='left';
    ctx.font=`700 ${Math.round(h*.42)}px ${FONT_FAMILY}`;
    ctx.fillText('Quais',upArrow?w*.30:w*.18,y);
    drawLineBadge(ctx,w*.78,y,radius,'A');
    drawLineBadge(ctx,w*.90,y,radius,'B');
  }else{
    ctx.fillStyle='#f5f7f8';
    ctx.textAlign='center';
    let size=Math.round(h*.42);
    const setFont=()=>{ctx.font=`700 ${size}px ${FONT_FAMILY}`;};
    setFont();
    while(ctx.measureText(text).width>w*.88&&size>12){size--;setFont();}
    ctx.fillText(text,w*.5,h*.52);
  }
  ctx.fillStyle='#ff7a3d';
  ctx.fillRect(0,h-8,w*.5,8);
  ctx.fillStyle='#1fb8a6';
  ctx.fillRect(w*.5,h-8,w*.5,8);
}

function mezzAddSuspendedSign(builder,spec,index){
  const centerY=-4.35;
  const cableBottom=centerY+.25;
  const cableHeight=-1.05-cableBottom;
  const angle=Math.PI/2;
  const normal={x:Math.sin(angle),z:Math.cos(angle)};
  const front=makeSign((ctx,w,h)=>mezzDrawSuspendedText(ctx,w,h,spec.front,spec.upArrow),2.6,.5,{emissive:.18,dimmable:false,pxPerM:256});
  const back=makeSign((ctx,w,h)=>mezzDrawSuspendedText(ctx,w,h,spec.back),2.6,.5,{emissive:.18,dimmable:false,pxPerM:256});
  front.mesh.position.set(spec.x+normal.x*.05,centerY,spec.z+normal.z*.05);
  front.mesh.rotation.y=angle;
  back.mesh.position.set(spec.x-normal.x*.05,centerY,spec.z-normal.z*.05);
  back.mesh.rotation.y=angle+Math.PI;
  for(const sign of [front,back]){
    sign.mesh.name=`mezz-sign-${index+1}`;
    sign.mesh.castShadow=false;
    sign.mesh.receiveShadow=false;
    sign.mesh.userData.noReflect=true;
    builder.group.add(sign.mesh);
  }
  if(Math.abs(normal.x)>.5){
    builder.box('steelDark',spec.x-.04,centerY-.25,spec.z-1.34,spec.x+.04,centerY+.25,spec.z+1.34,{solid:false,tag:`mezz-sign-${index+1}-cadre`});
    for(const dz of [-1.1,1.1])builder.cyl('steelDark',spec.x,cableBottom,spec.z+dz,.018,cableHeight,{solid:false,segments:8,tag:`mezz-sign-${index+1}-cable-${dz}`});
  }else{
    builder.box('steelDark',spec.x-1.34,centerY-.25,spec.z-.04,spec.x+1.34,centerY+.25,spec.z+.04,{solid:false,tag:`mezz-sign-${index+1}-cadre`});
    for(const dx of [-1.1,1.1])builder.cyl('steelDark',spec.x+dx,cableBottom,spec.z,.018,cableHeight,{solid:false,segments:8,tag:`mezz-sign-${index+1}-cable-${dx}`});
  }
}

function buildMezzSigns(){
  if(mezzSignsBuilt)return;
  mezzSignsBuilt=true;
  const builder=builders[1];
  const map=makeSign(drawNetworkMap,6,3,{emissive:.22,dimmable:false,pxPerM:512});
  map.material.roughness=.95;map.material.metalness=0;map.material.envMapIntensity=0;map.material.color.setHex(0x000000);map.material.emissiveIntensity*=2.4;map.material.userData.baseEmissiveIntensity*=2.4;
  map.mesh.position.set(31,-4.6,-15.75);
  map.mesh.rotation.y=0;
  map.mesh.name='Plan-du-reseau-mezzanine';
  map.mesh.castShadow=false;
  map.mesh.receiveShadow=false;
  map.mesh.userData.noReflect=true;
  builder.group.add(map.mesh);
  builder.box('steelDark',27.94,-6.16,-15.84,34.06,-3.04,-15.80,{solid:false,tag:'mezz-network-back'});
  builder.box('steelDark',27.94,-6.16,-15.82,28.06,-3.04,-15.70,{solid:false,tag:'mezz-network-frame-left'});
  builder.box('steelDark',33.94,-6.16,-15.82,34.06,-3.04,-15.70,{solid:false,tag:'mezz-network-frame-right'});
  builder.box('steelDark',28,-3.16,-15.82,34,-3.04,-15.70,{solid:false,tag:'mezz-network-frame-top'});
  builder.box('steelDark',28,-6.16,-15.82,34,-6.04,-15.70,{solid:false,tag:'mezz-network-frame-bottom'});
  const specs=[
    {x:28,z:0,front:'Quais A B',back:'Sortie →',upArrow:true},
    {x:12,z:-8,front:'Quais A B',back:'Quais A B'},
    {x:12,z:8,front:'Quais A B',back:'Quais A B'},
    {x:-6,z:-8,front:'Quais A B',back:'Quais A B'},
    {x:-6,z:8,front:'Quais A B',back:'Quais A B'},
    {x:36,z:-4,front:'Sortie — Place de la Verrière',back:'Sortie — Place de la Verrière'}
  ];
  for(let i=0;i<specs.length;i++)mezzAddSuspendedSign(builder,specs[i],i);
  window.STATION.mezzSigns=specs;
  window.STATION.mezzSignsBuilt=true;
  window.STATION.drawNetworkMap=drawNetworkMap;
  window.STATION.buildMezzSigns=buildMezzSigns;
}
