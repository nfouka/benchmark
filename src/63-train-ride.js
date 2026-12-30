let trainRideBuilt=false;
const trainRideRecords={};
let trainRideMessageElement=null;
let trainRideLastMessage='';
const trainRideSeatOffsets=[-5.5,-3.5,-1,1,3.5,5.5];

function trainRideMod(value,period){
  return ((value%period)+period)%period;
}

function trainRideTrainPosition(record,s){
  return new THREE.Vector3(record.base.x+record.direction.x*s,record.base.y,record.base.z+record.direction.z*s);
}

function trainRidePosition(record,x,y,z,reference){
  const angle=record.group.rotation.y;
  const c=Math.cos(angle);
  const s=Math.sin(angle);
  const base=reference||record.group.position;
  return new THREE.Vector3(base.x+c*x+s*z,base.y+y,base.z-s*x+c*z);
}

function trainRideLocal(record,position,reference){
  const angle=record.group.rotation.y;
  const c=Math.cos(angle);
  const s=Math.sin(angle);
  const base=reference||record.group.position;
  const dx=position.x-base.x;
  const dz=position.z-base.z;
  return {x:c*dx-s*dz,y:position.y-base.y,z:s*dx+c*dz};
}

function trainRideContains(record,position,reference){
  const local=trainRideLocal(record,position,reference);
  return local.x>=-27.2&&local.x<=27.2&&local.z>=-1.45&&local.z<=1.45&&local.y>=-.05&&local.y<=2.7;
}

function trainRideSetSolid(record,item,reference){
  const box=item.box;
  let minX=Infinity,minY=Infinity,minZ=Infinity;
  let maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
  for(const x of [box.x0,box.x1])for(const y of [box.y0,box.y1])for(const z of [box.z0,box.z1]){
    const point=trainRidePosition(record,x,y,z,reference);
    minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);
    minY=Math.min(minY,point.y);maxY=Math.max(maxY,point.y);
    minZ=Math.min(minZ,point.z);maxZ=Math.max(maxZ,point.z);
  }
  const solid=item.solid;
  solid.x0=minX;solid.y0=minY;solid.z0=minZ;
  solid.x1=maxX;solid.y1=maxY;solid.z1=maxZ;
  let enabled=trainsRunning&&record.group.visible;
  if(item.kind==='door')enabled=enabled&&record.k<.85;
  if(item.kind==='bridge')enabled=enabled&&['ouverture','arret','fermeture'].includes(record.state)&&Math.abs(record.s)<.05;
  solid.enabled=enabled;
}

function trainRideAdd(record,box,kind,tag){
  const solid=addDynamicSolid(0,0,0,0,0,0,{tag,enabled:false});
  const item={solid,box,kind};
  record.rideSolids.push(item);
  trainRideSetSolid(record,item,record.group.position);
  return item;
}

function trainRideBuildSolids(record){
  const side=record.platformSide;
  record.rideSolids=[];
  trainRideAdd(record,{x0:-27.2,x1:27.2,y0:-.12,y1:0,z0:-1.25,z1:1.25},'floor',`train-ride-${record.id}-floor`);
  trainRideAdd(record,{x0:-27.2,x1:27.2,y0:-.12,y1:0,z0:side*1.25,z1:side*2},'bridge',`train-ride-${record.id}-bridge`);
  trainRideAdd(record,{x0:-27.2,x1:27.2,y0:0,y1:2.7,z0:-side*1.4-.06,z1:-side*1.4+.06},'wall',`train-ride-${record.id}-opposite`);
  for(const center of record.model.carCenters){
    const x0=center-9;
    const x1=center+9;
    let cursor=x0;
    for(const offset of LAYOUT.train.doors.offsets){
      const doorX=center+offset;
      const a=doorX-.75;
      const b=doorX+.75;
      if(a>cursor)trainRideAdd(record,{x0:cursor,x1:a,y0:0,y1:2.7,z0:side*1.4-.06,z1:side*1.4+.06},'wall',`train-ride-${record.id}-wall`);
      cursor=Math.max(cursor,b);
      trainRideAdd(record,{x0:a,x1:b,y0:0,y1:2.4,z0:side*1.4-.07,z1:side*1.4+.07},'door',`train-ride-${record.id}-door`);
    }
    if(cursor<x1)trainRideAdd(record,{x0:cursor,x1:x1,y0:0,y1:2.7,z0:side*1.4-.06,z1:side*1.4+.06},'wall',`train-ride-${record.id}-wall`);
    for(const offset of trainRideSeatOffsets)for(const seatSide of [-1,1]){
      const x=center+offset;
      const z=seatSide*1.02;
      trainRideAdd(record,{x0:x-.36,x1:x+.36,y0:.3,y1:1.25,z0:z-.29,z1:z+.29},'seat',`train-ride-${record.id}-seat`);
    }
  }
  trainRideAdd(record,{x0:-27.35,x1:-27.15,y0:0,y1:2.7,z0:-1.4,z1:1.4},'end',`train-ride-${record.id}-end`);
  trainRideAdd(record,{x0:27.15,x1:27.35,y0:0,y1:2.7,z0:-1.4,z1:1.4},'end',`train-ride-${record.id}-end`);
  trainRideAdd(record,{x0:-27.2,x1:27.2,y0:2.7,y1:2.82,z0:-1.25,z1:1.25},'ceiling',`train-ride-${record.id}-ceiling`);
}

function trainRideApply(record,state,position){
  record.state=state.state;
  record.s=state.s;
  record.k=state.k;
  record.velocity=state.velocity;
  record.group.visible=state.visible!==false;
  record.group.position.copy(position);
  if(record.lastState!==state.state){
    record.lastState=state.state;
    window.dispatchEvent(new CustomEvent('station:train',{detail:{id:record.id,state:state.state}}));
  }
  const api=platformDoors[record.id];
  const current=api&&api.doors.length?api.doors[0].open:0;
  if(record.lastK!==state.k||(api&&Math.abs(current-state.k)>1e-6)){
    record.model.setDoors(state.k,record.platformSide);
    if(api)api.setOpen(state.k);
    record.lastK=state.k;
  }
}

function trainRideTransport(record,oldPosition,newPosition){
  if(player.train===record.id)player.pos.add(newPosition.clone().sub(oldPosition));
  record.ridePreviousPosition.copy(newPosition);
  record.ridePreviousVisible=record.group.visible;
}

function trainRideBoard(record){
  if(player.train===record.id)return;
  player.train=record.id;
  const level=record.line==='A'?2:3;
  player.safePos.copy(level===2?new THREE.Vector3(-28,-14,6):new THREE.Vector3(5,-22,26));
  player.safeTimer=0;
  player.stuckTimer=0;
  player.trackTimer=0;
}

function trainRideMessage(text){
  if(trainRideLastMessage===text)return;
  trainRideLastMessage=text;
  window.dispatchEvent(new CustomEvent('station:message',{detail:{text}}));
  if(trainRideMessageElement){
    trainRideMessageElement.textContent=text;
    trainRideMessageElement.style.display='block';
  }
}

function trainRideDoorBlocked(record,reference){
  const local=trainRideLocal(record,player.pos,reference);
  if(local.y<-.1||local.y>2.7)return false;
  for(const center of record.model.carCenters)for(const offset of LAYOUT.train.doors.offsets){
    if(Math.abs(local.x-(center+offset))<.95&&Math.abs(local.z-record.platformSide*1.4)<.85)return true;
  }
  return false;
}

function trainRideAlignedPhase(record,phase){
  let best=null;
  for(let n=-40;n<=40;n++){
    const candidate=(record.rideWrappedS+12*n+200)/16;
    if(candidate+1e-8<phase||candidate>10)continue;
    if(best===null||candidate<best)best=candidate;
  }
  return best;
}

function trainRideUpdate(dt){
  if(!trainsBuilt||!trainRideBuilt)return;
  dt=clamp(dt||0,0,.05);
  const time=Number(Game.time)||0;
  if(!trainsRunning){
    for(const record of Object.values(trainMotionRecords)){
      record.rideActive=false;
      record.rideHold=false;
      for(const item of record.rideSolids||[])trainRideSetSolid(record,item,record.group.position);
    }
    if(player.train){
      const level=player.level;
      player.train=null;
      teleportTo(level);
    }
    return;
  }
  for(const record of Object.values(trainMotionRecords)){
    const oldPosition=record.ridePreviousPosition?record.ridePreviousPosition.clone():record.group.position.clone();
    const oldVisible=record.ridePreviousVisible!==false;
    const phase=trainMotionPhase(time+record.phase+(record.motionPhaseOffset||0));
    const normalState={state:record.state,s:record.s,k:record.k,velocity:record.velocity,visible:record.group.visible,phase};
    const insideOld=trainRideContains(record,player.pos,oldPosition);
    if(player.train===record.id&&(!insideOld||(!oldVisible&&!record.rideActive))){
      player.train=null;
      record.rideActive=false;
      record.rideHold=false;
    }else if(!player.train&&insideOld&&oldVisible)trainRideBoard(record);
    if(player.train!==record.id&&record.rideActive){
      record.rideActive=false;
      record.rideHold=false;
    }
    const blocked=trainRideDoorBlocked(record,oldPosition);
    let newState=normalState;
    let newPosition=record.group.position.clone();
    let hold=false;
    if(blocked&&['ouverture','fermeture','depart'].includes(normalState.state)&&Math.abs(normalState.s)<.25){
      hold=true;
      record.rideActive=false;
      newState={state:'arret',s:0,k:1,velocity:0,visible:true,phase};
      newPosition=trainRideTrainPosition(record,0);
    }
    record.rideHold=hold;
    if(player.train===record.id&&!hold){
      if(normalState.state==='absent'){
        if(!record.rideActive){
          record.rideActive=true;
          record.rideRawS=normalState.s;
          record.rideWrappedS=trainRideMod(normalState.s-150,12)+150;
          trainRideMessage('Prochain arrêt : Verrière');
        }else record.rideRawS-=16*dt;
        const wrapped=trainRideMod(record.rideRawS-150,12)+150;
        record.rideWrappedS=wrapped;
        newState={state:'absent',s:wrapped,k:0,velocity:-16,visible:true,phase};
        newPosition=trainRideTrainPosition(record,wrapped);
      }else if(record.rideActive&&phase<10){
        const aligned=trainRideAlignedPhase(record,phase);
        if(aligned!==null){
          const oldOffset=record.motionPhaseOffset||0;
          record.motionPhaseOffset=oldOffset+aligned-phase;
          const normal=trainState(time+record.phase+record.motionPhaseOffset);
          newState=normal;
          newPosition=trainRideTrainPosition(record,normal.s);
          record.rideActive=false;
          record.rideWrappedS=normal.s;
        }else{
          newState={state:'absent',s:record.rideWrappedS,k:0,velocity:0,visible:true,phase};
          newPosition=trainRideTrainPosition(record,record.rideWrappedS);
        }
      }else if(record.rideActive)record.rideActive=false;
    }
    const safetyOpen=blocked&&(
      (player.train===record.id&&['approche','freinage','ouverture','fermeture','depart','absent'].includes(newState.state))||
      ['ouverture','fermeture','depart'].includes(normalState.state)
    );
    if(safetyOpen)newState={...newState,k:1};
    if((player.train===record.id&&(normalState.state==='fermeture'||safetyOpen))||hold)trainRideMessage('Attention à la fermeture des portes');
    trainRideApply(record,newState,newPosition);
    trainRideTransport(record,oldPosition,newPosition);
    for(const item of record.rideSolids)trainRideSetSolid(record,item,record.group.position);
  }
  if(!player.train&&playerOnTrack()){
    for(const record of Object.values(trainMotionRecords)){
      if(!record.group.visible||!['approche','freinage','arret','ouverture','fermeture','depart'].includes(record.state))continue;
      if(player.pos.distanceTo(record.group.position)<45){
        const level=player.level;
        teleportTo(level);
        player.fade=.8;
        break;
      }
    }
  }
}

function buildTrainRide(){
  if(trainRideBuilt)return trainRideRecords;
  trainRideBuilt=true;
  for(const record of Object.values(trainMotionRecords)){
    record.rideActive=false;
    record.rideHold=false;
    record.rideRawS=record.s;
    record.rideWrappedS=record.s;
    record.ridePreviousPosition=record.group.position.clone();
    record.ridePreviousVisible=record.group.visible;
    record.motionPhaseOffset=record.motionPhaseOffset||0;
    trainRideBuildSolids(record);
    trainRideRecords[record.id]=record;
  }
  const ui=document.getElementById('ui');
  if(ui&&!trainRideMessageElement){
    trainRideMessageElement=document.createElement('div');
    Object.assign(trainRideMessageElement.style,{
      position:'fixed',left:'50%',bottom:'18px',transform:'translateX(-50%)',
      color:'#e8edf2',font:'13px "Segoe UI", Arial, sans-serif',padding:'6px 10px',
      background:'rgba(5,7,10,.65)',border:'1px solid #34404a',borderRadius:'4px',display:'none'
    });
    ui.appendChild(trainRideMessageElement);
  }
  window.STATION.trainRide={records:trainRideRecords,build:buildTrainRide,update:trainRideUpdate,message:trainRideMessage};
  window.STATION.buildTrainRide=buildTrainRide;
  window.STATION.trainRideBuilt=true;
  trainRideUpdate(0);
  return trainRideRecords;
}

window.STATION.buildTrainRide=buildTrainRide;
onUpdate(trainRideUpdate);
