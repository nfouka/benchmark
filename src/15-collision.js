const solids=[];
const dynamicSolids=[];
const ramps=[];
const collisionGrid=new Map();
const COLLISION_CELL=2;
const collisionRayScratch={dist:0,nx:0,ny:0,nz:0};
let collisionRayMark=0;

function collisionCell(cx,cz){
  const zMap=collisionGrid.get(cx);
  return zMap?zMap.get(cz)||null:null;
}

function collisionMakeSolid(x0,y0,z0,x1,y1,z1,opts){
  const options=opts||{};
  return {
    x0:Math.min(x0,x1),y0:Math.min(y0,y1),z0:Math.min(z0,z1),
    x1:Math.max(x0,x1),y1:Math.max(y0,y1),z1:Math.max(z0,z1),
    enabled:options.enabled??true,tag:options.tag??''
  };
}

function addSolid(x0,y0,z0,x1,y1,z1,opts={}){
  const solid=collisionMakeSolid(x0,y0,z0,x1,y1,z1,opts);
  solids.push(solid);
  const cx0=Math.floor(solid.x0/COLLISION_CELL);
  const cx1=Math.floor(solid.x1/COLLISION_CELL);
  const cz0=Math.floor(solid.z0/COLLISION_CELL);
  const cz1=Math.floor(solid.z1/COLLISION_CELL);
  for(let cx=cx0;cx<=cx1;cx++){
    let zMap=collisionGrid.get(cx);
    if(!zMap){zMap=new Map();collisionGrid.set(cx,zMap);}
    for(let cz=cz0;cz<=cz1;cz++){
      let list=zMap.get(cz);
      if(!list){list=[];zMap.set(cz,list);}
      list.push(solid);
    }
  }
  return solid;
}

function addDynamicSolid(x0,y0,z0,x1,y1,z1,opts={}){
  const solid=collisionMakeSolid(x0,y0,z0,x1,y1,z1,opts);
  dynamicSolids.push(solid);
  return solid;
}

function addRamp(spec){
  const ramp={
    x0:Math.min(spec.x0,spec.x1),x1:Math.max(spec.x0,spec.x1),
    z0:Math.min(spec.z0,spec.z1),z1:Math.max(spec.z0,spec.z1),
    heightAt:spec.heightAt,info:spec.info??null,enabled:spec.enabled??true
  };
  ramps.push(ramp);
  return ramp;
}

function collisionScanBox(x0,z0,x1,z1,fn){
  const cx0=Math.floor(Math.min(x0,x1)/COLLISION_CELL);
  const cx1=Math.floor(Math.max(x0,x1)/COLLISION_CELL);
  const cz0=Math.floor(Math.min(z0,z1)/COLLISION_CELL);
  const cz1=Math.floor(Math.max(z0,z1)/COLLISION_CELL);
  for(let cx=cx0;cx<=cx1;cx++){
    const zMap=collisionGrid.get(cx);
    if(!zMap)continue;
    for(let cz=cz0;cz<=cz1;cz++){
      const list=zMap.get(cz);
      if(list)for(let i=0;i<list.length;i++)fn(list[i]);
    }
  }
  for(let i=0;i<dynamicSolids.length;i++)fn(dynamicSolids[i]);
}

function collisionCanOccupy(x,y,z,radius,height){
  let free=true;
  collisionScanBox(x-radius,z-radius,x+radius,z+radius,(solid)=>{
    if(!free||solid.enabled===false||solid.y1<=y+.02||solid.y0>=y+height-.001)return;
    if(x+radius>solid.x0&&x-radius<solid.x1&&z+radius>solid.z0&&z-radius<solid.z1)free=false;
  });
  return free;
}

function collisionFindOverlap(x,y,z,radius,height){
  let found=null;
  collisionScanBox(x-radius,z-radius,x+radius,z+radius,(solid)=>{
    if(found||solid.enabled===false||solid.y1<=y+.02||solid.y0>=y+height-.001)return;
    if(x+radius>solid.x0&&x-radius<solid.x1&&z+radius>solid.z0&&z-radius<solid.z1)found=solid;
  });
  return found;
}

function overlapsSolid(x0,y0,z0,x1,y1,z1){
  const qx0=Math.min(x0,x1);
  const qx1=Math.max(x0,x1);
  const qy0=Math.min(y0,y1);
  const qy1=Math.max(y0,y1);
  const qz0=Math.min(z0,z1);
  const qz1=Math.max(z0,z1);
  let found=false;
  collisionScanBox(qx0,qz0,qx1,qz1,(solid)=>{
    if(found||solid.enabled===false)return;
    if(solid.x0<qx1&&solid.x1>qx0&&solid.y0<qy1&&solid.y1>qy0&&solid.z0<qz1&&solid.z1>qz0)found=true;
  });
  return found;
}

function groundHeightAt(x,z,yMax,radius=0){
  let best=null;
  const consider=(solid)=>{
    if(solid.enabled===false||solid.y1>yMax+.000001)return;
    const inside=radius>0
      ? x+radius>solid.x0&&x-radius<solid.x1&&z+radius>solid.z0&&z-radius<solid.z1
      : x>=solid.x0&&x<=solid.x1&&z>=solid.z0&&z<=solid.z1;
    if(inside&&(best===null||solid.y1>best))best=solid.y1;
  };
  if(radius>0){
    collisionScanBox(x-radius,z-radius,x+radius,z+radius,consider);
  }else{
    const list=collisionCell(Math.floor(x/COLLISION_CELL),Math.floor(z/COLLISION_CELL));
    if(list)for(let i=0;i<list.length;i++)consider(list[i]);
    for(let i=0;i<dynamicSolids.length;i++)consider(dynamicSolids[i]);
  }
  for(let i=0;i<ramps.length;i++){
    const ramp=ramps[i];
    if(ramp.enabled===false||x<ramp.x0||x>ramp.x1||z<ramp.z0||z>ramp.z1)continue;
    const height=ramp.heightAt(x,z);
    if(typeof height!=='number'||!Number.isFinite(height)||height>yMax+.000001)continue;
    if(best===null||height>best)best=height;
  }
  return best;
}

function collisionMoveAxis(body,axis,delta){
  if(delta===0)return false;
  const pos=body.pos;
  const radius=body.radius;
  const height=body.height;
  const start=axis==='x'?pos.x:pos.z;
  const end=start+delta;
  let hit=false;
  for(let attempt=0;attempt<6;attempt++){
    let block=null;
    let face=0;
    const consider=(solid)=>{
      if(solid.enabled===false||solid.y1<=pos.y+.02||solid.y0>=pos.y+height-.001)return;
      if(axis==='x'){
        if(pos.z+radius<=solid.z0||pos.z-radius>=solid.z1)return;
        if(delta>0){
          if(start+radius<=solid.x0+.000001&&end+radius>solid.x0){
            const candidate=solid.x0-radius;
            if(candidate>=start-.000001&&(!block||candidate<face)){block=solid;face=candidate;}
          }
        }else if(start-radius>=solid.x1-.000001&&end-radius<solid.x1){
          const candidate=solid.x1+radius;
          if(candidate<=start+.000001&&(!block||candidate>face)){block=solid;face=candidate;}
        }
      }else{
        if(pos.x+radius<=solid.x0||pos.x-radius>=solid.x1)return;
        if(delta>0){
          if(start+radius<=solid.z0+.000001&&end+radius>solid.z0){
            const candidate=solid.z0-radius;
            if(candidate>=start-.000001&&(!block||candidate<face)){block=solid;face=candidate;}
          }
        }else if(start-radius>=solid.z1-.000001&&end-radius<solid.z1){
          const candidate=solid.z1+radius;
          if(candidate<=start+.000001&&(!block||candidate>face)){block=solid;face=candidate;}
        }
      }
    };
    let scanX0,scanX1,scanZ0,scanZ1;
    if(axis==='x'){
      scanX0=Math.min(start,end)-radius;
      scanX1=Math.max(start,end)+radius;
      scanZ0=pos.z-radius;
      scanZ1=pos.z+radius;
    }else{
      scanX0=pos.x-radius;
      scanX1=pos.x+radius;
      scanZ0=Math.min(start,end)-radius;
      scanZ1=Math.max(start,end)+radius;
    }
    collisionScanBox(scanX0,scanZ0,scanX1,scanZ1,consider);
    if(!block){
      if(axis==='x')pos.x=end;
      else pos.z=end;
      return hit;
    }
    const top=block.y1;
    const step=top-pos.y;
    const targetX=axis==='x'?end:pos.x;
    const targetZ=axis==='z'?end:pos.z;
    if(step>.02&&step<=body.stepUp+.000001&&collisionCanOccupy(targetX,top,targetZ,radius,height)){
      pos.y=top;
      body.onGround=true;
      body.ramp=null;
      body._stepUp=true;
      continue;
    }
    if(axis==='x')pos.x=face;
    else pos.z=face;
    return true;
  }
  return true;
}

function collisionDepenetrate(body){
  const pos=body.pos;
  const radius=body.radius;
  const height=body.height;
  for(let iteration=0;iteration<8;iteration++){
    const solid=collisionFindOverlap(pos.x,pos.y,pos.z,radius,height);
    if(!solid)return;
    let bestDelta=Infinity;
    let bestX=pos.x;
    let bestZ=pos.z;
    let bestFree=false;
    const consider=(x,z)=>{
      const delta=Math.abs(x-pos.x)+Math.abs(z-pos.z);
      const free=collisionCanOccupy(x,pos.y,z,radius,height);
      if((free&&!bestFree)||(free===bestFree&&delta<bestDelta)){
        bestDelta=delta;
        bestX=x;
        bestZ=z;
        bestFree=free;
      }
    };
    consider(solid.x0-radius,pos.z);
    consider(solid.x1+radius,pos.z);
    consider(pos.x,solid.z0-radius);
    consider(pos.x,solid.z1+radius);
    pos.x=bestX;
    pos.z=bestZ;
  }
}

function moveBody(body,dx,dy,dz){
  body.radius=body.radius??.35;
  body.height=body.height??1.8;
  body.stepUp=body.stepUp??.38;
  dx=dx||0;
  dy=dy||0;
  dz=dz||0;
  const distance=Math.sqrt(dx*dx+dy*dy+dz*dz);
  const steps=Math.max(1,Math.ceil(distance/.15));
  const sx=dx/steps;
  const sy=dy/steps;
  const sz=dz/steps;
  let hitX=false;
  let hitZ=false;
  let hitCeil=false;
  let mounted=false;
  for(let i=0;i<steps;i++){
    body._stepUp=false;
    if(collisionMoveAxis(body,'x',sx))hitX=true;
    if(collisionMoveAxis(body,'z',sz))hitZ=true;
    if(body._stepUp){mounted=true;body._stepUp=false;}
    const pos=body.pos;
    const oldY=pos.y;
    if(sy>0){
      let ceiling=Infinity;
      collisionScanBox(pos.x-body.radius,pos.z-body.radius,pos.x+body.radius,pos.z+body.radius,(solid)=>{
        if(solid.enabled===false||solid.y1<=oldY+.02)return;
        if(pos.x+body.radius<=solid.x0||pos.x-body.radius>=solid.x1||pos.z+body.radius<=solid.z0||pos.z-body.radius>=solid.z1)return;
        const head=oldY+body.height;
        if(solid.y0>=head-.02&&solid.y0<head+sy&&solid.y0<ceiling)ceiling=solid.y0;
      });
      if(ceiling<Infinity){
        pos.y=Math.min(oldY+sy,ceiling-body.height);
        hitCeil=true;
      }else pos.y=oldY+sy;
      body.onGround=false;
      body.ramp=null;
      continue;
    }
    pos.y=oldY+sy;
    let ground=groundHeightAt(pos.x,pos.z,oldY+.02,body.radius);
    let rampRef=null;
    for(let i=0;i<ramps.length;i++){
      const ramp=ramps[i];
      if(ramp.enabled===false||pos.x<ramp.x0||pos.x>ramp.x1||pos.z<ramp.z0||pos.z>ramp.z1)continue;
      const height=ramp.heightAt(pos.x,pos.z);
      if(typeof height!=='number'||!Number.isFinite(height)||oldY<height-.5)continue;
      if(ground===null||height>=ground-.000001){ground=height;rampRef=ramp;}
    }
    if(ground!==null){
      const drop=oldY-ground;
      const snapDown=body.onGround&&drop<=.4&&(!mounted||drop<=body.stepUp+.02);
      const rampFollow=rampRef!==null;
      if(pos.y<=ground+.02||snapDown||rampFollow){
        pos.y=ground;
        body.onGround=true;
        body.ramp=rampRef;
      }else{
        body.onGround=false;
        body.ramp=null;
      }
    }else{
      body.onGround=false;
      body.ramp=null;
    }
    if(mounted&&(!body.onGround||(ground!==null&&Math.abs(pos.y-ground)<=.02)))mounted=false;
  }
  collisionDepenetrate(body);
  if(body.onGround){
    const finalGround=groundHeightAt(body.pos.x,body.pos.z,body.pos.y+.02,body.radius);
    if(finalGround!==null&&Math.abs(body.pos.y-finalGround)<=.4)body.pos.y=finalGround;
  }
  return {hitX,hitZ,hitCeil};
}

function collisionRayBox(ox,oy,oz,dx,dy,dz,solid,maxDist){
  let tmin=0;
  let tmax=maxDist;
  let nx=0;
  let ny=0;
  let nz=0;
  if(Math.abs(dx)<1e-12){
    if(ox<solid.x0||ox>solid.x1)return false;
  }else{
    let near;
    let far;
    if(dx>0){near=(solid.x0-ox)/dx;far=(solid.x1-ox)/dx;}
    else{near=(solid.x1-ox)/dx;far=(solid.x0-ox)/dx;}
    if(near>tmin){tmin=near;nx=dx>0?-1:1;ny=0;nz=0;}
    if(far<tmax)tmax=far;
    if(tmin>tmax)return false;
  }
  if(Math.abs(dy)<1e-12){
    if(oy<solid.y0||oy>solid.y1)return false;
  }else{
    let near;
    let far;
    if(dy>0){near=(solid.y0-oy)/dy;far=(solid.y1-oy)/dy;}
    else{near=(solid.y1-oy)/dy;far=(solid.y0-oy)/dy;}
    if(near>tmin){tmin=near;nx=0;ny=dy>0?-1:1;nz=0;}
    if(far<tmax)tmax=far;
    if(tmin>tmax)return false;
  }
  if(Math.abs(dz)<1e-12){
    if(oz<solid.z0||oz>solid.z1)return false;
  }else{
    let near;
    let far;
    if(dz>0){near=(solid.z0-oz)/dz;far=(solid.z1-oz)/dz;}
    else{near=(solid.z1-oz)/dz;far=(solid.z0-oz)/dz;}
    if(near>tmin){tmin=near;nx=0;ny=0;nz=dz>0?-1:1;}
    if(far<tmax)tmax=far;
    if(tmin>tmax)return false;
  }
  collisionRayScratch.dist=tmin;
  collisionRayScratch.nx=nx;
  collisionRayScratch.ny=ny;
  collisionRayScratch.nz=nz;
  return true;
}

function collisionRayTestSolid(solid,ox,oy,oz,dx,dy,dz,best){
  if(solid.enabled===false)return;
  if(!collisionRayBox(ox,oy,oz,dx,dy,dz,solid,best.dist))return;
  if(collisionRayScratch.dist<=best.dist){
    best.dist=collisionRayScratch.dist;
    best.solid=solid;
    best.ramp=null;
    best.nx=collisionRayScratch.nx;
    best.ny=collisionRayScratch.ny;
    best.nz=collisionRayScratch.nz;
  }
}

function raycastWorld(origin,dir,maxDist){
  const length=Math.sqrt(dir.x*dir.x+dir.y*dir.y+dir.z*dir.z);
  if(length<1e-12||maxDist<0)return null;
  const ox=origin.x;
  const oy=origin.y;
  const oz=origin.z;
  const dx=dir.x/length;
  const dy=dir.y/length;
  const dz=dir.z/length;
  const best={dist:maxDist,solid:null,ramp:null,nx:0,ny:1,nz:0};
  collisionRayMark++;
  const mark=collisionRayMark;
  let cx=Math.floor(ox/COLLISION_CELL);
  let cz=Math.floor(oz/COLLISION_CELL);
  let stepX=0;
  let stepZ=0;
  let tMaxX=Infinity;
  let tMaxZ=Infinity;
  let tDeltaX=Infinity;
  let tDeltaZ=Infinity;
  if(dx>0){
    stepX=1;
    tMaxX=((cx+1)*COLLISION_CELL-ox)/dx;
    tDeltaX=COLLISION_CELL/dx;
  }else if(dx<0){
    stepX=-1;
    tMaxX=(cx*COLLISION_CELL-ox)/dx;
    tDeltaX=-COLLISION_CELL/dx;
  }
  if(dz>0){
    stepZ=1;
    tMaxZ=((cz+1)*COLLISION_CELL-oz)/dz;
    tDeltaZ=COLLISION_CELL/dz;
  }else if(dz<0){
    stepZ=-1;
    tMaxZ=(cz*COLLISION_CELL-oz)/dz;
    tDeltaZ=-COLLISION_CELL/dz;
  }
  tMaxX=Math.max(0,tMaxX);
  tMaxZ=Math.max(0,tMaxZ);
  let currentT=0;
  while(currentT<=maxDist){
    const list=collisionCell(cx,cz);
    if(list){
      for(let i=0;i<list.length;i++){
        const solid=list[i];
        if(solid._rayMark===mark)continue;
        solid._rayMark=mark;
        collisionRayTestSolid(solid,ox,oy,oz,dx,dy,dz,best);
      }
    }
    const next=Math.min(tMaxX,tMaxZ);
    if(!Number.isFinite(next)||next>maxDist)break;
    if(tMaxX<tMaxZ){
      cx+=stepX;
      currentT=tMaxX;
      tMaxX+=tDeltaX;
    }else{
      cz+=stepZ;
      currentT=tMaxZ;
      tMaxZ+=tDeltaZ;
    }
  }
  for(let i=0;i<dynamicSolids.length;i++)collisionRayTestSolid(dynamicSolids[i],ox,oy,oz,dx,dy,dz,best);
  for(let i=0;i<ramps.length;i++){
    const ramp=ramps[i];
    if(ramp.enabled===false)continue;
    let enter=0;
    let exit=best.dist;
    let valid=true;
    if(Math.abs(dx)<1e-12){
      if(ox<ramp.x0||ox>ramp.x1)valid=false;
    }else{
      let a=(ramp.x0-ox)/dx;
      let b=(ramp.x1-ox)/dx;
      if(a>b){const temp=a;a=b;b=temp;}
      enter=Math.max(enter,a);
      exit=Math.min(exit,b);
    }
    if(Math.abs(dz)<1e-12){
      if(oz<ramp.z0||oz>ramp.z1)valid=false;
    }else{
      let a=(ramp.z0-oz)/dz;
      let b=(ramp.z1-oz)/dz;
      if(a>b){const temp=a;a=b;b=temp;}
      enter=Math.max(enter,a);
      exit=Math.min(exit,b);
    }
    if(!valid||enter>exit)continue;
    const steps=Math.max(1,Math.ceil((exit-enter)/.25));
    let previousT=enter;
    let previousF=null;
    for(let j=0;j<=steps;j++){
      const t=enter+(exit-enter)*j/steps;
      const x=ox+dx*t;
      const y=oy+dy*t;
      const z=oz+dz*t;
      const height=ramp.heightAt(x,z);
      if(typeof height!=='number'||!Number.isFinite(height)){previousF=null;continue;}
      const f=y-height;
      if(Math.abs(f)<.000001&&t<=best.dist){best.dist=t;best.solid=null;best.ramp=ramp;}
      if(previousF!==null&&((previousF>0&&f<=0)||(previousF<0&&f>=0))){
        let a=previousT;
        let b=t;
        let fa=previousF;
        for(let k=0;k<12;k++){
          const mid=(a+b)*.5;
          const mh=ramp.heightAt(ox+dx*mid,oz+dz*mid);
          if(typeof mh!=='number'||!Number.isFinite(mh))break;
          const mf=oy+dy*mid-mh;
          if((fa>0&&mf<=0)||(fa<0&&mf>=0))b=mid;
          else{a=mid;fa=mf;}
        }
        const hitT=(a+b)*.5;
        if(hitT<=best.dist){best.dist=hitT;best.solid=null;best.ramp=ramp;}
      }
      previousT=t;
      previousF=f;
    }
  }
  if(!best.solid&&!best.ramp)return null;
  const point=new THREE.Vector3(ox+dx*best.dist,oy+dy*best.dist,oz+dz*best.dist);
  let normal;
  if(best.ramp){
    const epsilon=.01;
    const hX1=best.ramp.heightAt(point.x+epsilon,point.z);
    const hX0=best.ramp.heightAt(point.x-epsilon,point.z);
    const hZ1=best.ramp.heightAt(point.x,point.z+epsilon);
    const hZ0=best.ramp.heightAt(point.x,point.z-epsilon);
    let nx=0;
    let ny=1;
    let nz=0;
    if(typeof hX1==='number'&&typeof hX0==='number')nx=-(hX1-hX0)/(2*epsilon);
    if(typeof hZ1==='number'&&typeof hZ0==='number')nz=-(hZ1-hZ0)/(2*epsilon);
    const normalLength=Math.sqrt(nx*nx+ny*ny+nz*nz);
    normal=new THREE.Vector3(nx/normalLength,ny/normalLength,nz/normalLength);
  }else normal=new THREE.Vector3(best.nx,best.ny,best.nz);
  return {dist:best.dist,point,normal,solid:best.solid,ramp:best.ramp};
}

function debugCollisions(){
  const group=new THREE.Group();
  group.name='Collisions';
  const boxGeometry=new THREE.BoxGeometry(1,1,1);
  const edges=new THREE.EdgesGeometry(boxGeometry);
  const material=new THREE.LineBasicMaterial({color:0xff4fd8});
  const addBox=(solid)=>{
    const lines=new THREE.LineSegments(edges,material);
    lines.position.set((solid.x0+solid.x1)*.5,(solid.y0+solid.y1)*.5,(solid.z0+solid.z1)*.5);
    lines.scale.set(solid.x1-solid.x0,solid.y1-solid.y0,solid.z1-solid.z0);
    group.add(lines);
  };
  for(let i=0;i<solids.length;i++)addBox(solids[i]);
  for(let i=0;i<dynamicSolids.length;i++)addBox(dynamicSolids[i]);
  for(let i=0;i<ramps.length;i++){
    const ramp=ramps[i];
    const corners=[[ramp.x0,ramp.z0],[ramp.x1,ramp.z0],[ramp.x1,ramp.z1],[ramp.x0,ramp.z1]];
    const positions=[];
    for(let j=0;j<4;j++){
      const a=corners[j];
      const b=corners[(j+1)%4];
      const ha=ramp.heightAt(a[0],a[1]);
      const hb=ramp.heightAt(b[0],b[1]);
      if(typeof ha!=='number'||typeof hb!=='number')continue;
      positions.push(a[0],ha,a[1],b[0],hb,b[1]);
    }
    if(positions.length){
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      group.add(new THREE.LineSegments(geometry,material));
    }
  }
  return group;
}

window.STATION.collision={solids,dynamicSolids,ramps,addSolid,addDynamicSolid,addRamp,moveBody,overlapsSolid,groundHeightAt,raycastWorld,debugCollisions};
window.STATION.solids=solids;
window.STATION.dynamicSolids=dynamicSolids;
window.STATION.ramps=ramps;
window.STATION.addSolid=addSolid;
window.STATION.addDynamicSolid=addDynamicSolid;
window.STATION.addRamp=addRamp;
window.STATION.moveBody=moveBody;
window.STATION.overlapsSolid=overlapsSolid;
window.STATION.groundHeightAt=groundHeightAt;
window.STATION.raycastWorld=raycastWorld;
window.STATION.debugCollisions=debugCollisions;
