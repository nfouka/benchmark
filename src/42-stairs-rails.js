let stairsRailsBuilt=false;
const stairsFixedRecords=[];

function stairsRailBase(level){
  const index=Number.isInteger(level)&&level>=0&&level<=3?level:LEVEL_Y.findIndex((y)=>Math.abs(y-level)<.001);
  if(index<0)throw new Error(`Niveau inconnu : ${level}`);
  return {index,builder:builders[index],y:LEVEL_Y[index]+(index===0?.12:0)};
}

function stairsRailBox(builder,mat,axis,fixed,a,b,offset0,offset1,y0,y1,tag){
  if(axis==='x')return builder.box(mat,a,y0,fixed+offset0,b,y1,fixed+offset1,{solid:false,tag});
  return builder.box(mat,fixed+offset0,y0,a,fixed+offset1,y1,b,{solid:false,tag});
}

function glassRail(level,xa,za,xb,zb){
  const info=stairsRailBase(level);
  const builder=info.builder;
  const baseY=info.y;
  const axis=Math.abs(xb-xa)>=Math.abs(zb-za)?'x':'z';
  const a=axis==='x'?Math.min(xa,xb):Math.min(za,zb);
  const b=axis==='x'?Math.max(xa,xb):Math.max(za,zb);
  const fixed=axis==='x'?(za+zb)*.5:(xa+xb)*.5;
  const length=b-a;
  if(length<.001)return null;
  if(axis==='x')addSolid(a,baseY,fixed-.07,b,baseY+1.3,fixed+.07,{tag:'rail'});
  else addSolid(fixed-.07,baseY,a,fixed+.07,baseY+1.3,b,{tag:'rail'});
  stairsRailBox(builder,'steel',axis,fixed,a,b,-.07,.07,baseY,baseY+.12,'rail-sabot');
  stairsRailBox(builder,'ledWhite',axis,fixed,a,b,.071,.075,baseY+.08,baseY+.10,'rail-led');
  stairsRailBox(builder,'ledWhite',axis,fixed,a,b,-.075,-.071,baseY+.08,baseY+.10,'rail-led');
  const count=Math.max(1,Math.ceil(length/1.5));
  const panel=(length-(count-1)*.01)/count;
  for(let i=0;i<count;i++){
    const p0=a+i*(panel+.01);
    stairsRailBox(builder,'glass',axis,fixed,p0,p0+panel,-.0125,.0125,baseY+.12,baseY+1.055,'rail-glass');
    const center=p0+panel*.5;
    stairsRailBox(builder,'steel',axis,fixed,center-.02,center+.02,-.02,.02,baseY+.12,baseY+1.055,'rail-support');
  }
  const points=axis==='x'
    ?[[a,baseY+1.08,fixed],[b,baseY+1.08,fixed]]
    :[[fixed,baseY+1.08,a],[fixed,baseY+1.08,b]];
  builder.tube('steel',points,.025,{segments:Math.max(8,Math.ceil(length*4)),radialSegments:8,solid:false});
  return {level:info.index,axis,a,b,fixed,panels:count};
}

function stairsRailTube(frame,u,height){
  const builder=builders[frame.topLevel];
  const count=Math.max(12,Math.ceil(frame.L/.35));
  const points=[];
  for(let i=0;i<=count;i++){
    const s=frame.L*i/count;
    points.push(escPoint(frame,s,u,escProfile(frame.H,s)+height).toArray());
  }
  builder.tube('steel',points,.025,{segments:count*3,radialSegments:8,solid:false});
}

function stairsRailSupports(frame,u){
  const builder=builders[frame.topLevel];
  const count=Math.max(2,Math.ceil(frame.L/1.2));
  for(let i=0;i<=count;i++){
    const s=frame.L*i/count;
    const point=escPoint(frame,s,u,escProfile(frame.H,s)+.02);
    builder.cyl('steel',point.x,point.y,point.z,.025,.93,{segments:8,solid:false});
  }
}

function buildFixedStairs(frame){
  const builder=builders[frame.topLevel];
  const u0=.58;
  const u1=2.8;
  const landing=1.2;
  const transition=.4;
  const start=landing+transition;
  const end=frame.L-landing-transition;
  const rise=escProfile(frame.H,end)-escProfile(frame.H,start);
  const count=Math.max(1,Math.round(rise/.17));
  const run=(end-start)/count;
  let previous=escProfile(frame.H,start);
  for(let i=0;i<count;i++){
    const s0=start+i*run;
    const s1=s0+run;
    const top=escProfile(frame.H,(s0+s1)*.5);
    escVisualBox(builder,frame,'stone',s0,s1,u0,u1,top-.04,top,'fixed-stair-tread');
    const riserTop=top-.01;
    if(riserTop>previous+.001)escVisualBox(builder,frame,'stoneDark',s0,s0+.04,u0,u1,previous,riserTop,'fixed-stair-riser');
    escVisualBox(builder,frame,'steelDark',s0,s0+.04,u0,u1,top-.01,top+.006,'fixed-stair-nosing');
    escVisualBox(builder,frame,'ledWarm',s0-.006,s0,u0,u1,top-.02,top-.01,'fixed-stair-led');
    previous=top;
  }
  escSweep(builder,'concrete',frame,u0,u0+.04,-.35,-.02,0,frame.L);
  escSweep(builder,'concrete',frame,u1-.04,u1,-.35,-.02,0,frame.L);
  escSweep(builder,'concrete',frame,u0,u1,-.35,-.30,0,frame.L);
  escSweep(builder,'glass',frame,u1-.012,u1+.012,.02,.90,0,frame.L);
  stairsRailTube(frame,u1,.95);
  stairsRailSupports(frame,u1);
  stairsRailTube(frame,.4,.95);
  stairsRailSupports(frame,.4);
  stairsFixedRecords.push({frame,count,run,u0,u1,start,end});
}

function buildStairsAndRails(){
  if(stairsRailsBuilt)return stairsFixedRecords;
  stairsRailsBuilt=true;
  for(const spec of LAYOUT.escalators)buildFixedStairs(escFrame(spec));

  glassRail(1,-22.1,-5.1,-22.1,-2.8);
  glassRail(1,-22.1,2.8,-22.1,5.1);
  glassRail(1,1.1,-5.1,1.1,5.1);
  glassRail(1,-22.1,-5.1,1.1,-5.1);
  glassRail(1,-22.1,5.1,1.1,5.1);
  glassRail(1,3.9,-5.1,3.9,5.1);
  glassRail(1,16.1,-5.1,16.1,5.1);
  glassRail(1,3.9,-5.1,16.1,-5.1);
  glassRail(1,3.9,5.1,16.1,5.1);

  glassRail(2,.9,-3.5,.9,3.5);
  glassRail(2,16.1,-3.5,16.1,-2.8);
  glassRail(2,16.1,2.8,16.1,3.5);
  glassRail(2,.9,-3.5,16.1,-3.5);
  glassRail(2,.9,3.5,16.1,3.5);

  glassRail(0,32.9,-.1,32.9,14.1);
  glassRail(0,39.1,-.1,39.1,14.1);
  glassRail(0,32.9,-.1,39.1,-.1);
  glassRail(0,32.9,14.1,33.2,14.1);
  glassRail(0,38.8,14.1,39.1,14.1);

  glassRail(0,-14.1,-4.1,-14.1,4.1);
  glassRail(0,12.1,-4.1,12.1,4.1);
  glassRail(0,-14.1,-4.1,12.1,-4.1);
  glassRail(0,-14.1,4.1,12.1,4.1);
  const builder=builders[0];
  builder.box('stoneDark',-14.3,.12,-4.15,-14.15,.57,4.15,{solid:false,tag:'verriere-muret-x0'});
  builder.box('stoneDark',12.15,.12,-4.15,12.3,.57,4.15,{solid:false,tag:'verriere-muret-x1'});
  builder.box('stoneDark',-14.3,.12,-4.3,12.3,.57,-4.15,{solid:false,tag:'verriere-muret-z0'});
  builder.box('stoneDark',-14.3,.12,4.15,12.3,.57,4.3,{solid:false,tag:'verriere-muret-z1'});
  return stairsFixedRecords;
}

window.STATION.buildStairsAndRails=buildStairsAndRails;
window.STATION.glassRail=glassRail;
window.STATION.fixedStairs=stairsFixedRecords;
