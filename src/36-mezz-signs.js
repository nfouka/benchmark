const mezzNetworkLines=[
  {id:'A',color:'#ff7a3d',stations:[
    {nom:'Aube des Toits',x:.10,y:.48},
    {nom:'Jardin des Ondes',x:.20,y:.48},
    {nom:'Place des Lumières',x:.30,y:.48},
    {nom:'Pont des Ailes',x:.40,y:.48},
    {nom:'Verrière',x:.52,y:.48},
    {nom:'Marché des Toits',x:.64,y:.48},
    {nom:'Parc des Brumes',x:.74,y:.48},
    {nom:'Jardin des Cèdres',x:.84,y:.48},
    {nom:'Terminus des Ailes',x:.94,y:.48}
  ]},
  {id:'B',color:'#1fb8a6',stations:[
    {nom:'Observatoire des Brumes',x:.52,y:.08},
    {nom:'Quai des Brumes',x:.52,y:.18},
    {nom:'Jardin des Sources',x:.52,y:.28},
    {nom:'Place des Étoiles',x:.52,y:.38},
    {nom:'Parc des Cèdres',x:.52,y:.58},
    {nom:'Marché des Ondes',x:.52,y:.68},
    {nom:'Jardin des Ailes',x:.52,y:.78},
    {nom:'Terminus des Brumes',x:.52,y:.88}
  ]},
  {id:'C',color:'#8d6bd6',stations:[
    {nom:'Cèdre des Lignes',x:.08,y:.18},
    {nom:'Cèdre des Ondes',x:.18,y:.18},
    {nom:'Cèdre des Ailes',x:.28,y:.38},
    {nom:'Cèdre des Brumes',x:.38,y:.38},
    {nom:'Cèdre des Toits',x:.48,y:.58},
    {nom:'Cèdre des Lumières',x:.58,y:.58},
    {nom:'Cèdre des Sources',x:.68,y:.78},
    {nom:'Terminus du Cèdre',x:.78,y:.78}
  ]},
  {id:'D',color:'#e6b422',stations:[
    {nom:'Étoile des Lignes',x:.92,y:.18},
    {nom:'Étoile des Ondes',x:.82,y:.18},
    {nom:'Étoile des Ailes',x:.72,y:.38},
    {nom:'Étoile des Brumes',x:.62,y:.38},
    {nom:'Étoile des Toits',x:.52,y:.58},
    {nom:'Étoile des Lumières',x:.42,y:.58},
    {nom:'Étoile des Sources',x:.32,y:.78},
    {nom:'Terminus de l’Étoile',x:.22,y:.78}
  ]},
  {id:'E',color:'#3f7fd1',stations:[
    {nom:'Source des Lignes',x:.08,y:.82},
    {nom:'Source des Ondes',x:.18,y:.82},
    {nom:'Source des Ailes',x:.28,y:.62},
    {nom:'Source des Brumes',x:.38,y:.62},
    {nom:'Source des Toits',x:.48,y:.42},
    {nom:'Source des Lumières',x:.58,y:.42},
    {nom:'Source des Cèdres',x:.68,y:.22},
    {nom:'Terminus de la Source',x:.78,y:.22}
  ]},
  {id:'F',color:'#d9638f',stations:[
    {nom:'Brumes des Lignes',x:.92,y:.82},
    {nom:'Brumes des Ondes',x:.82,y:.82},
    {nom:'Brumes des Ailes',x:.72,y:.62},
    {nom:'Brumes des Toits',x:.62,y:.62},
    {nom:'Brumes des Lumières',x:.52,y:.42},
    {nom:'Brumes des Sources',x:.42,y:.42},
    {nom:'Brumes des Cèdres',x:.32,y:.22},
    {nom:'Terminus des Ondes',x:.22,y:.22}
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
  const fontSize=accent?28:24;
  ctx.font=`600 ${fontSize}px ${FONT_FAMILY}`;
  const labelWidth=ctx.measureText(text).width+16;
  const labelHeight=fontSize+12;
  const gap=radius+12;
  const above={x:x-labelWidth*.5,y:y-gap-labelHeight};
  const below={x:x-labelWidth*.5,y:y+gap};
  const right={x:x+gap,y:y-labelHeight*.5};
  const left={x:x-gap-labelWidth,y:y-labelHeight*.5};
  const candidates=index%2===0?[above,below,right,left]:[below,above,left,right];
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
  ctx.fillStyle=accent?'#26343d':'#f7f5ef';
  mezzRoundedRect(ctx,best.x,best.y,best.w,best.h,8);
  ctx.fill();
  ctx.fillStyle=accent?'#ffffff':'#26343d';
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
      mezzDrawLabel(ctx,station.nom,station.x*w,station.y*h,radius,j,obstacles,w,h,station.nom==='Verrière');
    }
  }
  ctx.restore();
}

function mezzDrawSuspendedText(ctx,w,h,text){
  ctx.fillStyle='#111820';
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#f5f7f8';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  let size=Math.round(h*.42);
  const setFont=()=>{ctx.font=`700 ${size}px ${FONT_FAMILY}`;};
  setFont();
  while(ctx.measureText(text).width>w*.88&&size>12){size--;setFont();}
  ctx.fillText(text,w*.5,h*.52);
  ctx.fillStyle='#ff7a3d';
  ctx.fillRect(0,h-8,w*.5,8);
  ctx.fillStyle='#1fb8a6';
  ctx.fillRect(w*.5,h-8,w*.5,8);
}

function mezzAddSuspendedSign(builder,spec,index){
  const centerY=-4.35;
  const angle=Math.PI/2;
  const normal={x:Math.sin(angle),z:Math.cos(angle)};
  const front=makeSign((ctx,w,h)=>mezzDrawSuspendedText(ctx,w,h,spec.front),2.6,.5,{emissive:.18,dimmable:false,pxPerM:256});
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
    for(const dz of [-1.1,1.1])builder.cyl('steelDark',spec.x,centerY+.25,spec.z+dz,.018,3.05,{solid:false,segments:8,tag:`mezz-sign-${index+1}-cable-${dz}`});
  }else{
    builder.box('steelDark',spec.x-1.34,centerY-.25,spec.z-.04,spec.x+1.34,centerY+.25,spec.z+.04,{solid:false,tag:`mezz-sign-${index+1}-cadre`});
    for(const dx of [-1.1,1.1])builder.cyl('steelDark',spec.x+dx,centerY+.25,spec.z,.018,3.05,{solid:false,segments:8,tag:`mezz-sign-${index+1}-cable-${dx}`});
  }
}

function buildMezzSigns(){
  if(mezzSignsBuilt)return;
  mezzSignsBuilt=true;
  const builder=builders[1];
  const map=makeSign(drawNetworkMap,6,3,{emissive:.22,dimmable:false,pxPerM:512});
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
    {x:28,z:0,front:'← Quais A B',back:'Sortie →'},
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
