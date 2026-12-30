const escalatorRecords=[];
const escalatorFrames=new Map();
let escalatorsBuilt=false;

function escProfile(H,s){
  const L=H/Math.tan(Math.PI/6)+2.4;
  const landing=1.2;
  const transition=.4;
  const slope=Math.tan(Math.PI/6);
  if(s<=landing)return 0;
  if(s>=L-landing)return H;
  const bottomDistance=s-landing;
  const topDistance=L-landing-s;
  if(bottomDistance<transition){
    const t=bottomDistance/transition;
    return bottomDistance*slope*t*t*(3-2*t);
  }
  if(topDistance<transition){
    const t=topDistance/transition;
    return H-topDistance*slope*t*t*(3-2*t);
  }
  return bottomDistance*slope;
}

function escFrame(group){
  const id=typeof group==='string'?group:(group.id||group.group);
  if(escalatorFrames.has(id))return escalatorFrames.get(id);
  const spec=LAYOUT.escalators.find((item)=>item.id===id);
  if(!spec)throw new Error(`Groupe escalator inconnu : ${id}`);
  const axis=spec.axis;
  const low=axis==='z'?spec.lowZ:spec.lowX;
  const high=axis==='z'?spec.highZ:spec.highX;
  const sign=Math.sign(high-low)||1;
  const fromY=LEVEL_Y[spec.fromLevel];
  const toY=LEVEL_Y[spec.toLevel];
  const bottomLevel=fromY<=toY?spec.fromLevel:spec.toLevel;
  const topLevel=fromY<=toY?spec.toLevel:spec.fromLevel;
  const baseY=LEVEL_Y[bottomLevel];
  const topY=LEVEL_Y[topLevel];
  const H=topY-baseY;
  const L=Math.abs(high-low)||H/Math.tan(Math.PI/6)+2.4;
  const frame={spec,id,axis,low,high,sign,bottomLevel,topLevel,baseY,topY,H,L,
    longDir:axis==='z'?new THREE.Vector3(0,0,sign):new THREE.Vector3(sign,0,0)};
  escalatorFrames.set(id,frame);
  return frame;
}

function escPoint(frame,s,u,y){
  if(frame.axis==='z')return new THREE.Vector3(36+u,frame.baseY+y,frame.low+frame.sign*s);
  return new THREE.Vector3(frame.low+frame.sign*s,frame.baseY+y,u);
}

function escToWorld(group,s,u){
  const frame=escFrame(group);
  return escPoint(frame,s,u,escProfile(frame.H,s));
}

function escToLocal(group,x,z){
  const frame=escFrame(group);
  return {
    s:frame.axis==='z'?(z-frame.low)*frame.sign:(x-frame.low)*frame.sign,
    u:frame.axis==='z'?x-36:z
  };
}

function escBounds(frame,s0,s1,u0,u1){
  const a=escPoint(frame,s0,u0,0);
  const b=escPoint(frame,s1,u1,0);
  return {x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),z0:Math.min(a.z,b.z),z1:Math.max(a.z,b.z)};
}

function escSolid(frame,s0,s1,u0,u1,y0,y1,tag){
  const bounds=escBounds(frame,s0,s1,u0,u1);
  return addSolid(bounds.x0,frame.baseY+y0,bounds.z0,bounds.x1,frame.baseY+y1,bounds.z1,{tag});
}

function escSurface(frame,u0,u1){
  const material=builderMaterial('concrete');
  const step=.5;
  for(let s=0;s<frame.L;s+=step){
    const end=Math.min(frame.L,s+step);
    const y0=escProfile(frame.H,s)+.01;
    const y1=escProfile(frame.H,end)+.01;
    const vertices=[
      escPoint(frame,s,u0,y0).toArray(),
      escPoint(frame,end,u0,y1).toArray(),
      escPoint(frame,end,u1,y1).toArray(),
      escPoint(frame,s,u1,y0).toArray()
    ];
    worldBuilder._quad(material,vertices,[0,1,0]);
  }
}

function escTransportUpdate(){
  player.carry.set(0,0,0);
  if(!player.onGround||!player.ramp||!player.ramp.info)return;
  const info=player.ramp.info;
  if(info.kind!=='up'&&info.kind!=='down')return;
  player.carry.copy(info.longDir).multiplyScalar(.5*info.direction);
}

function buildEscalators(){
  if(escalatorsBuilt)return escalatorRecords;
  escalatorsBuilt=true;
  for(const spec of LAYOUT.escalators){
    const frame=escFrame(spec);
    const corridors=[
      {kind:'up',u:spec.corridors.up},
      {kind:'down',u:spec.corridors.down},
      {kind:'stairs',u:spec.corridors.fixedStairs}
    ];
    for(const corridor of corridors){
      const [u0,u1]=corridor.u;
      const center=(u0+u1)*.5;
      const direction=corridor.kind==='up'?1:corridor.kind==='down'?-1:0;
      const info={
        group:spec.id,kind:corridor.kind,from:spec.fromLevel,to:spec.toLevel,
        bottomLevel:frame.bottomLevel,topLevel:frame.topLevel,
        longDir:frame.longDir.clone(),direction,L:frame.L
      };
      const bounds=escBounds(frame,0,frame.L,u0,u1);
      const ramp=addRamp({
        x0:bounds.x0,x1:bounds.x1,z0:bounds.z0,z1:bounds.z1,
        heightAt:(x,z)=>{
          const local=escToLocal(frame,x,z);
          if(local.s<-.0001||local.s>frame.L+.0001||local.u<u0-.0001||local.u>u1+.0001)return null;
          return frame.baseY+escProfile(frame.H,local.s);
        },
        info
      });
      const record={
        group:spec.id,kind:corridor.kind,from:spec.fromLevel,to:spec.toLevel,
        bottom:escToWorld(spec,0,center),top:escToWorld(spec,frame.L,center),ramp,
        bottomLevel:frame.bottomLevel,topLevel:frame.topLevel,
        longDir:frame.longDir.clone(),direction,L:frame.L
      };
      escalatorRecords.push(record);
      if(corridor.kind==='stairs')escSurface(frame,u0,u1);
    }
    for(const u of [-2.8,-1.2,.4,2.8]){
      for(let s=0;s<frame.L;s+=.5){
        const end=Math.min(frame.L,s+.5);
        const h=escProfile(frame.H,(s+end)*.5);
        escSolid(frame,s,end,u-.08,u+.08,h-.9,h+1.05,`escalator-balustrade-${spec.id}-${u}`);
      }
    }
    for(const corridor of corridors){
      const [u0,u1]=corridor.u;
      for(let s=0;s<frame.L;s+=.5){
        const end=Math.min(frame.L,s+.5);
        const h=Math.min(escProfile(frame.H,s),escProfile(frame.H,end));
        const bottom=h-.95;
        if(bottom<0)continue;
        escSolid(frame,s,end,u0,u1,bottom,h-.25,`escalator-fill-${spec.id}-${corridor.kind}`);
      }
    }
  }
  window.STATION.escalators=escalatorRecords;
  return escalatorRecords;
}

onUpdate(escTransportUpdate);
window.STATION.escalators=escalatorRecords;
window.STATION.buildEscalators=buildEscalators;
window.STATION.escProfile=escProfile;
window.STATION.escToWorld=escToWorld;
window.STATION.escToLocal=escToLocal;
