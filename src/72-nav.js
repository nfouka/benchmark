const NAV_CELL=.5;
const NAV_RADIUS=.35;
const NAV_HEIGHT=1.8;
const NAV_STEP_UP=.38;
const NAV_BUILD_BUDGET=3;
const NAV_SEARCH_BUDGET=.8;
const NAV_SLICE_CAPACITY=2048;
const navBuildSlice={data:new Float32Array(NAV_SLICE_CAPACITY),count:0,cursor:0};
const navSearchSlice={data:new Float32Array(NAV_SLICE_CAPACITY),count:0,cursor:0};
const navSliceScratch=new Float32Array(NAV_SLICE_CAPACITY);
const navLevelY=window.STATION.LEVEL_Y||[0,-7,-14,-22];
const navNeighborOffsets=[[1,0],[0,1],[1,1],[1,-1],[-1,0],[0,-1],[-1,-1],[-1,1]];
const navDirectionScratch={x:0,y:0,z:0,link:null};
let navReady=false;
let navBuildStarted=false;
let navBuildDone=false;
let navNodes=[];
let navLevelInfo=[];
let navLevelNodes=[];
let navRampRecords=[];
let navRampNodeLists=[];
let navDist=null;
let navDistBack=null;
let navRouteNext=null;
let navRouteNextBack=null;
let navRouteLink=null;
let navRouteLinkBack=null;
let navHeapNodes=null;
let navHeapDist=null;
let navHeapPos=null;
let navClosed=null;
let navHeapSize=0;
let navSearchActive=false;
let navSearchTargetNode=-1;
let navSearchCurrent=-1;
let navSearchEdgeIndex=0;
let navFieldVersion=0;
let navTargetSearchDone=false;
let navHasField=false;
let navHasTarget=false;
let navTargetNode=-1;
let navTargetPos=null;
let navTargetLevel=0;
let navLastPlayerNode=-1;
let navLastPlayerPos={x:0,y:0,z:0};
let navLastCombatTargetTime=-Infinity;
let navMaxBuildMs=0;
let navMaxSearchMs=0;
let navBuildState=null;

function navRecordSlice(state,duration){
  state.data[state.cursor]=duration;
  state.cursor=(state.cursor+1)%NAV_SLICE_CAPACITY;
  if(state.count<NAV_SLICE_CAPACITY)state.count++;
}

function navStatsForSlice(state){
  if(!state.count)return {count:0,p50:0,p99:0,max:0};
  navSliceScratch.fill(Infinity);
  const start=(state.cursor-state.count+NAV_SLICE_CAPACITY)%NAV_SLICE_CAPACITY;
  for(let i=0;i<state.count;i++)navSliceScratch[i]=state.data[(start+i)%NAV_SLICE_CAPACITY];
  navSliceScratch.sort();
  return {
    count:state.count,
    p50:navSliceScratch[Math.floor((state.count-1)*.5)],
    p99:navSliceScratch[Math.floor((state.count-1)*.99)],
    max:navSliceScratch[state.count-1]
  };
}

function navSliceStats(){
  return {build:navStatsForSlice(navBuildSlice),search:navStatsForSlice(navSearchSlice)};
}

function navArea(level){
  const layout=window.STATION.LAYOUT;
  const spec=layout&&layout.levels?layout.levels[level]:null;
  const area=spec&&(spec.playable||spec.island||spec.slab);
  if(area&&area.x&&area.z)return {x0:area.x[0],x1:area.x[1],z0:area.z[0],z1:area.z[1]};
  return {x0:-60,x1:70,z0:-50,z1:50};
}

function navInitBuild(){
  navBuildStarted=true;
  navBuildSlice.count=0;
  navBuildSlice.cursor=0;
  navSearchSlice.count=0;
  navSearchSlice.cursor=0;
  navBuildDone=false;
  navReady=false;
  navNodes=[];
  navLevelInfo=[];
  navLevelNodes=navLevelY.map(()=>[]);
  navRampRecords=window.STATION.escalators||[];
  navRampNodeLists=[];
  navDist=null;
  navDistBack=null;
  navRouteNext=null;
  navRouteNextBack=null;
  navRouteLink=null;
  navRouteLinkBack=null;
  navHeapNodes=null;
  navHeapDist=null;
  navHeapPos=null;
  navClosed=null;
  navHeapSize=0;
  navSearchActive=false;
  navSearchTargetNode=-1;
  navSearchCurrent=-1;
  navSearchEdgeIndex=0;
  navFieldVersion=0;
  navTargetSearchDone=false;
  navHasField=false;
  navHasTarget=false;
  navTargetPos=null;
  navTargetNode=-1;
  navTargetLevel=0;
  navLastPlayerNode=-1;
  navLastCombatTargetTime=-Infinity;
  for(let level=0;level<navLevelY.length;level++){
    const area=navArea(level);
    const cols=Math.max(1,Math.floor((area.x1-area.x0)/NAV_CELL));
    const rows=Math.max(1,Math.floor((area.z1-area.z0)/NAV_CELL));
    const count=cols*rows;
    navLevelInfo.push({x0:area.x0,z0:area.z0,x1:area.x1,z1:area.z1,cols,rows,walkable:new Uint8Array(count),nodeAt:new Int32Array(count).fill(-1)});
  }
  navBuildState={level:0,c:0,r:0,phase:'grid',link:0,ramp:null};
}

function navRectContains(rect,x,z,margin){
  return rect&&rect.x&&rect.z&&x>=rect.x[0]-margin&&x<=rect.x[1]+margin&&z>=rect.z[0]-margin&&z<=rect.z[1]+margin;
}

function navCellExcluded(level,x,z){
  const layout=window.STATION.LAYOUT;
  const spec=layout&&layout.levels?layout.levels[level]:null;
  if(!spec)return false;
  const holes=spec.holes||[];
  for(let i=0;i<holes.length;i++)if(navRectContains(holes[i],x,z,NAV_RADIUS))return true;
  if(navRectContains(spec.hole,x,z,NAV_RADIUS)||navRectContains(spec.ceilingOpening,x,z,NAV_RADIUS))return true;
  const tracks=spec.tracks||[];
  for(let i=0;i<tracks.length;i++){
    const track=tracks[i];
    if(track.axis==='x'&&Math.abs(z-track.z)<1.4+NAV_RADIUS)return true;
    if(track.axis==='z'&&Math.abs(x-track.x)<1.4+NAV_RADIUS)return true;
  }
  return false;
}

function navIsGate(solid){
  return typeof solid.tag==='string'&&/vantail|portillon/i.test(solid.tag);
}

function navBodyFree(x,y,z){
  let free=true;
  const scan=(solid)=>{
    if(!free||solid.enabled===false||navIsGate(solid))return;
    if(solid.y1<=y+.02||solid.y0>=y+NAV_HEIGHT-.001)return;
    if(solid.y0<=y+.02&&solid.y1<=y+NAV_STEP_UP)return;
    if(x+NAV_RADIUS>solid.x0&&x-NAV_RADIUS<solid.x1&&z+NAV_RADIUS>solid.z0&&z-NAV_RADIUS<solid.z1)free=false;
  };
  if(typeof collisionScanBox==='function')collisionScanBox(x-NAV_RADIUS,z-NAV_RADIUS,x+NAV_RADIUS,z+NAV_RADIUS,scan);
  else{
    for(let i=0;i<solids.length;i++)scan(solids[i]);
    for(let i=0;i<dynamicSolids.length;i++)scan(dynamicSolids[i]);
  }
  return free;
}

function navEdgeCost(from,to,link){
  const a=navNodes[from];
  const b=navNodes[to];
  if(!link)return a.c!==b.c&&a.r!==b.r?1.414:1;
  return Math.max(1,Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/NAV_CELL);
}

function navAddEdge(from,to,link){
  const edge={from,to,link:link||null,cost:navEdgeCost(from,to,link)};
  navNodes[from].adj.push(edge);
  navNodes[to].rev.push(edge);
}

function navEdgeFree(a,b){
  for(let i=1;i<5;i++){
    const t=i/5;
    const x=a.x+(b.x-a.x)*t;
    const y=a.y+(b.y-a.y)*t;
    const z=a.z+(b.z-a.z)*t;
    if(!navBodyFree(x,y,z))return false;
  }
  return true;
}

function navAddNode(level,c,r,x,y,z,ramp=null){
  const index=navNodes.length;
  navNodes.push({x,y,z,level,c,r,ramp,adj:[],rev:[]});
  if(!ramp){
    const info=navLevelInfo[level];
    info.nodeAt[r*info.cols+c]=index;
    navLevelNodes[level].push(index);
    for(let i=0;i<navNeighborOffsets.length;i++){
      const dc=navNeighborOffsets[i][0];
      const dr=navNeighborOffsets[i][1];
      const nc=c+dc;
      const nr=r+dr;
      if(nc<0||nr<0||nc>=info.cols||nr>=info.rows)continue;
      const other=info.nodeAt[nr*info.cols+nc];
      if(other<0)continue;
      if(dc!==0&&dr!==0&&(info.nodeAt[r*info.cols+nc]<0||info.nodeAt[nr*info.cols+c]<0))continue;
      if(!navEdgeFree(navNodes[index],navNodes[other]))continue;
      navAddEdge(index,other,null);
      navAddEdge(other,index,null);
    }
  }
  return index;
}

function navComputeCell(level,c,r){
  const info=navLevelInfo[level];
  const index=r*info.cols+c;
  const x=info.x0+(c+.5)*NAV_CELL;
  const z=info.z0+(r+.5)*NAV_CELL;
  if(x>info.x1||z>info.z1||navCellExcluded(level,x,z))return;
  const y=navLevelY[level];
  const ground=groundHeightAt(x,z,y+.1,0);
  if(typeof ground!=='number'||Math.abs(ground-y)>.1||!navBodyFree(x,y,z))return;
  info.walkable[index]=1;
  navAddNode(level,c,r,x,y,z);
}

function navNearestNode(level,pos,maxCells=8,other=null,routeOnly=false,fromPos=null,requireNext=false){
  const info=navLevelInfo[level];
  if(!info)return -1;
  const c=Math.floor((pos.x-info.x0)/NAV_CELL);
  const r=Math.floor((pos.z-info.z0)/NAV_CELL);
  let best=-1;
  let bestDistance=Infinity;
  for(let radius=0;radius<=maxCells;radius++){
    let ringBest=-1;
    let ringBestDistance=Infinity;
    for(let dc=-radius;dc<=radius;dc++){
      for(let dr=-radius;dr<=radius;dr++){
        if(Math.max(Math.abs(dc),Math.abs(dr))!==radius)continue;
        const nc=c+dc;
        const nr=r+dr;
        if(nc<0||nr<0||nc>=info.cols||nr>=info.rows)continue;
        const node=info.nodeAt[nr*info.cols+nc];
        if(node<0)continue;
        const dx=navNodes[node].x-pos.x;
        const dz=navNodes[node].z-pos.z;
        const distance=dx*dx+dz*dz;
        if(distance>=ringBestDistance)continue;
        if(other&&!navEdgeFree(navNodes[node],navNodes[other]))continue;
        if(routeOnly&&(!navHasField||!Number.isFinite(navDist[node])))continue;
        if(requireNext&&navRouteNext[node]<0)continue;
        if(fromPos&&!navEdgeFree(fromPos,navNodes[node]))continue;
        ringBest=node;
        ringBestDistance=distance;
      }
    }
    if((other||routeOnly||fromPos)&&ringBest>=0)return ringBest;
    if(ringBestDistance<bestDistance){bestDistance=ringBestDistance;best=ringBest;}
  }
  return best;
}

function navStartRampLink(record){
  const bottom=record.bottom;
  const top=record.top;
  const count=Math.max(1,Math.ceil(record.L/NAV_CELL));
  const ids=new Int32Array(count+1);
  for(let i=0;i<=count;i++){
    const t=i/count;
    const x=bottom.x+(top.x-bottom.x)*t;
    const z=bottom.z+(top.z-bottom.z)*t;
    let y=record.ramp.heightAt(x,z);
    if(typeof y!=='number'||!Number.isFinite(y))y=bottom.y+(top.y-bottom.y)*t;
    ids[i]=navAddNode(i===0?record.bottomLevel:i===count?record.topLevel:record.bottomLevel,-1,-1,x,y,z,record);
  }
  navRampNodeLists.push({record,ids});
  for(let i=0;i<count;i++){
    if(record.kind==='up')navAddEdge(ids[i],ids[i+1],record);
    else if(record.kind==='down')navAddEdge(ids[i+1],ids[i],record);
    else{
      navAddEdge(ids[i],ids[i+1],record);
      navAddEdge(ids[i+1],ids[i],record);
    }
  }
  const tasks=[];
  const addTask=(level,pos,rampNode,fromGrid,both)=>{
    const info=navLevelInfo[level];
    const c=Math.floor((pos.x-info.x0)/NAV_CELL);
    const r=Math.floor((pos.z-info.z0)/NAV_CELL);
    const candidates=[];
    for(let radius=0;radius<=10;radius++){
      for(let dc=-radius;dc<=radius;dc++){
        for(let dr=-radius;dr<=radius;dr++){
          if(Math.max(Math.abs(dc),Math.abs(dr))!==radius)continue;
          const nc=c+dc;
          const nr=r+dr;
          if(nc<0||nr<0||nc>=info.cols||nr>=info.rows)continue;
          const node=info.nodeAt[nr*info.cols+nc];
          if(node<0)continue;
          const dx=navNodes[node].x-pos.x;
          const dz=navNodes[node].z-pos.z;
          candidates.push({node,distance:dx*dx+dz*dz});
        }
      }
    }
    candidates.sort((a,b)=>a.distance-b.distance);
    tasks.push({rampNode,fromGrid,both,candidates,index:0});
  };
  if(record.kind==='up'){
    addTask(record.bottomLevel,bottom,ids[0],true,false);
    addTask(record.topLevel,top,ids[count],false,false);
  }else if(record.kind==='down'){
    addTask(record.topLevel,top,ids[count],true,false);
    addTask(record.bottomLevel,bottom,ids[0],false,false);
  }else{
    addTask(record.bottomLevel,bottom,ids[0],true,true);
    addTask(record.topLevel,top,ids[count],true,true);
  }
  return {record,ids,tasks,task:0};
}

function navAdvanceRampLink(){
  const state=navBuildState;
  if(!state.ramp){
    if(state.link>=navRampRecords.length){
      navFinalizeGraph();
      navBuildDone=true;
      navReady=true;
      return;
    }
    state.ramp=navStartRampLink(navRampRecords[state.link++]);
    return;
  }
  const ramp=state.ramp;
  if(ramp.task>=ramp.tasks.length){state.ramp=null;return;}
  const task=ramp.tasks[ramp.task];
  if(task.index>=task.candidates.length){ramp.task++;if(ramp.task>=ramp.tasks.length)state.ramp=null;return;}
  const candidate=task.candidates[task.index++];
  if(navEdgeFree(navNodes[candidate.node],navNodes[task.rampNode])){
    if(task.both||task.fromGrid)navAddEdge(candidate.node,task.rampNode,null);
    if(task.both||!task.fromGrid)navAddEdge(task.rampNode,candidate.node,null);
    ramp.task++;
  }
  if(ramp.task>=ramp.tasks.length)state.ramp=null;
}

function navFinalizeGraph(){
  if(navBuildDone)return;
  const count=navNodes.length;
  navDist=new Float32Array(count);
  navDist.fill(Infinity);
  navDistBack=new Float32Array(count);
  navRouteNext=new Int32Array(count);
  navRouteNext.fill(-1);
  navRouteNextBack=new Int32Array(count);
  navRouteLink=new Array(count).fill(null);
  navRouteLinkBack=new Array(count).fill(null);
  navHeapNodes=new Int32Array(count);
  navHeapDist=new Float32Array(count);
  navHeapPos=new Int32Array(count);
  navClosed=new Uint8Array(count);
  navHeapSize=0;
  navSearchActive=false;
  navSearchTargetNode=-1;
  navSearchCurrent=-1;
  navSearchEdgeIndex=0;
  navFieldVersion++;
  navTargetSearchDone=false;
  navHasField=false;
}

function navAdvanceBuild(budget){
  const start=performance.now();
  while(performance.now()-start<budget){
    const state=navBuildState;
    if(state.phase==='grid'){
      if(state.level>=navLevelInfo.length){state.phase='links';state.link=0;continue;}
      const info=navLevelInfo[state.level];
      if(state.r>=info.rows){state.level++;state.c=0;state.r=0;continue;}
      if(state.c>=info.cols){state.c=0;state.r++;continue;}
      navComputeCell(state.level,state.c,state.r);
      state.c++;
    }else{
      if(!state.ramp&&state.link>=navRampRecords.length){navFinalizeGraph();navBuildDone=true;navReady=true;break;}
      navAdvanceRampLink();
    }
  }
  const duration=performance.now()-start;
  navMaxBuildMs=Math.max(navMaxBuildMs,duration);
  navRecordSlice(navBuildSlice,duration);
}

function navLevelForPos(pos,hint){
  if(Number.isInteger(hint)&&hint>=0&&hint<navLevelY.length&&Math.abs(pos.y-navLevelY[hint])<=1.5)return hint;
  let best=0;
  let bestDistance=Infinity;
  for(let level=0;level<navLevelY.length;level++){
    const distance=Math.abs(pos.y-navLevelY[level]);
    if(distance<bestDistance){bestDistance=distance;best=level;}
  }
  return best;
}

function navRampNodeForPos(pos){
  let best=-1;
  let bestDistance=Infinity;
  for(let i=0;i<navRampNodeLists.length;i++){
    const item=navRampNodeLists[i];
    const record=item.record;
    const ramp=record.ramp;
    if(pos.x<ramp.x0-.05||pos.x>ramp.x1+.05||pos.z<ramp.z0-.05||pos.z>ramp.z1+.05)continue;
    const height=ramp.heightAt(pos.x,pos.z);
    if(typeof height!=='number'||!Number.isFinite(height)||Math.abs(pos.y-height)>.35)continue;
    const ids=item.ids;
    for(let j=0;j<ids.length;j++){
      const node=navNodes[ids[j]];
      const dx=node.x-pos.x;
      const dy=node.y-pos.y;
      const dz=node.z-pos.z;
      const distance=dx*dx+dy*dy+dz*dz;
      if(distance<bestDistance){bestDistance=distance;best=ids[j];}
    }
  }
  return best;
}

function navNodeForPos(pos,hint,fromPos=null){
  const rampNode=navRampNodeForPos(pos);
  if(rampNode>=0&&(!fromPos||navEdgeFree(fromPos,navNodes[rampNode])))return rampNode;
  const level=navLevelForPos(pos,hint);
  return navNearestNode(level,pos,5,null,false,fromPos);
}

function navRouteNodeForPos(pos,hint,fromPos=null,requireNext=false){
  if(!navHasField)return -1;
  const rampNode=navRampNodeForPos(pos);
  if(rampNode>=0&&Number.isFinite(navDist[rampNode])&&(!requireNext||navRouteNext[rampNode]>=0)&&(!fromPos||navEdgeFree(fromPos,navNodes[rampNode])))return rampNode;
  const level=navLevelForPos(pos,hint);
  return navNearestNode(level,pos,5,null,true,fromPos,requireNext);
}

function navCurrentPlayerNode(){
  if(!player||!player.pos)return navLastPlayerNode;
  if(player.train||player.onGround===false)return navLastPlayerNode;
  const node=navNodeForPos(player.pos,player.level,player.pos);
  if(node>=0){
    navLastPlayerNode=node;
    navLastPlayerPos.x=navNodes[node].x;
    navLastPlayerPos.y=navNodes[node].y;
    navLastPlayerPos.z=navNodes[node].z;
  }
  return node>=0?node:navLastPlayerNode;
}

function navPlayerTarget(){
  const node=navCurrentPlayerNode();
  if(node>=0)return navNodes[node];
  return player&&player.pos?player.pos:null;
}

function navHeapSwap(a,b){
  const node=navHeapNodes[a];
  navHeapNodes[a]=navHeapNodes[b];
  navHeapNodes[b]=node;
  const distance=navHeapDist[a];
  navHeapDist[a]=navHeapDist[b];
  navHeapDist[b]=distance;
  navHeapPos[navHeapNodes[a]]=a;
  navHeapPos[navHeapNodes[b]]=b;
}

function navHeapUp(index){
  while(index>0){
    const parent=(index-1)>>1;
    if(navHeapDist[parent]<=navHeapDist[index])break;
    navHeapSwap(parent,index);
    index=parent;
  }
}

function navHeapDown(index){
  while(true){
    const left=index*2+1;
    if(left>=navHeapSize)break;
    const right=left+1;
    let smallest=left;
    if(right<navHeapSize&&navHeapDist[right]<navHeapDist[left])smallest=right;
    if(navHeapDist[index]<=navHeapDist[smallest])break;
    navHeapSwap(index,smallest);
    index=smallest;
  }
}

function navHeapPush(node){
  const index=navHeapSize++;
  navHeapNodes[index]=node;
  navHeapDist[index]=navDistBack[node];
  navHeapPos[node]=index;
  navHeapUp(index);
}

function navHeapUpdate(node){
  const index=navHeapPos[node];
  if(index<0){navHeapPush(node);return;}
  navHeapDist[index]=navDistBack[node];
  navHeapUp(index);
}

function navHeapPop(){
  const node=navHeapNodes[0];
  navHeapPos[node]=-1;
  navHeapSize--;
  if(navHeapSize>0){
    navHeapNodes[0]=navHeapNodes[navHeapSize];
    navHeapDist[0]=navHeapDist[navHeapSize];
    navHeapPos[navHeapNodes[0]]=0;
    navHeapDown(0);
  }
  return node;
}

function navStartTargetSearch(){
  if(navTargetNode<0||!navDistBack){navSearchActive=false;navTargetSearchDone=false;return;}
  navSearchCurrent=-1;
  navSearchEdgeIndex=0;
  navDistBack.fill(Infinity);
  navRouteNextBack.fill(-1);
  navRouteLinkBack.fill(null);
  navHeapPos.fill(-1);
  navClosed.fill(0);
  navHeapSize=0;
  navDistBack[navTargetNode]=0;
  navRouteNextBack[navTargetNode]=-1;
  navRouteLinkBack[navTargetNode]=null;
  navHeapPush(navTargetNode);
  navSearchActive=true;
  navSearchTargetNode=navTargetNode;
  navTargetSearchDone=false;
}

function navFinishSearch(){
  if(!navSearchActive||navSearchCurrent>=0||navHeapSize>0)return;
  const dist=navDist;
  navDist=navDistBack;
  navDistBack=dist;
  const next=navRouteNext;
  navRouteNext=navRouteNextBack;
  navRouteNextBack=next;
  const link=navRouteLink;
  navRouteLink=navRouteLinkBack;
  navRouteLinkBack=link;
  navSearchActive=false;
  navSearchCurrent=-1;
  navSearchEdgeIndex=0;
  navHasField=true;
  navFieldVersion++;
  if(navSearchTargetNode===navTargetNode)navTargetSearchDone=true;
}

function navAdvanceSearch(budget){
  if(!navSearchActive)return;
  const start=performance.now();
  let work=0;
  while(navSearchActive&&((++work&15)||performance.now()-start<budget)){
    if(navSearchCurrent<0){
      if(navHeapSize===0){navFinishSearch();break;}
      navSearchCurrent=navHeapPop();
      if(navClosed[navSearchCurrent]){navSearchCurrent=-1;continue;}
      navClosed[navSearchCurrent]=1;
      navSearchEdgeIndex=0;
    }
    const current=navSearchCurrent;
    const edges=navNodes[current].rev;
    if(navSearchEdgeIndex>=edges.length){navSearchCurrent=-1;navSearchEdgeIndex=0;continue;}
    const edge=edges[navSearchEdgeIndex++];
    const from=edge.from;
    if(!navClosed[from]){
      const candidate=navDistBack[current]+edge.cost;
      if(candidate<navDistBack[from]){
        navDistBack[from]=candidate;
        navRouteNextBack[from]=current;
        navRouteLinkBack[from]=edge.link;
        navHeapUpdate(from);
      }
    }
    if(navSearchEdgeIndex>=edges.length){navSearchCurrent=-1;navSearchEdgeIndex=0;}
  }
  navFinishSearch();
  const duration=performance.now()-start;
  navMaxSearchMs=Math.max(navMaxSearchMs,duration);
  navRecordSlice(navSearchSlice,duration);
}

function navTargetNodeForPos(pos){
  if(!navBuildDone)return -1;
  return navNodeForPos(pos,navLevelForPos(pos));
}

function navAdvanceCombat(){
  if(!navBuildDone){navAdvanceBuild(NAV_BUILD_BUDGET);return;}
  navReady=true;
  if(navTargetPos&&navTargetNode<0)navTargetNode=navTargetNodeForPos(navTargetPos);
  if(navTargetNode>=0&&!navTargetSearchDone&&!navSearchActive)navStartTargetSearch();
  if(navSearchActive)navAdvanceSearch(NAV_SEARCH_BUDGET);
}

function navEnsure(){
  if(!navBuildStarted)navInitBuild();
  let guard=0;
  while(guard++<1000000){
    if(!navBuildDone){navAdvanceBuild(NAV_BUILD_BUDGET);continue;}
    navReady=true;
    if(navTargetPos&&navTargetNode<0)navTargetNode=navTargetNodeForPos(navTargetPos);
    if(navTargetNode>=0&&!navTargetSearchDone&&!navSearchActive)navStartTargetSearch();
    if(navSearchActive){navAdvanceSearch(NAV_SEARCH_BUDGET);continue;}
    break;
  }
  return nav;
}

function buildNav(){
  return navEnsure();
}

function navSetTarget(pos){
  if(!pos)return nav;
  if(!navTargetPos)navTargetPos={x:0,y:0,z:0};
  navTargetPos.x=pos.x;
  navTargetPos.y=pos.y;
  navTargetPos.z=pos.z;
  const level=navLevelForPos(pos);
  const node=navTargetNodeForPos(pos);
  const changed=!navHasTarget||node!==navTargetNode||level!==navTargetLevel;
  navTargetNode=node;
  navTargetLevel=level;
  navHasTarget=true;
  if(changed){
    navTargetSearchDone=false;
    if(navBuildDone&&node>=0)navStartTargetSearch();
  }
  return nav;
}

function navDirection(pos,out,agent){
  const result=out||navDirectionScratch;
  const previousX=result.x;
  const previousZ=result.z;
  result.x=0;
  result.y=0;
  result.z=0;
  result.link=null;
  if(!navReady||!navHasField||!pos)return result;
  const state=agent||out;
  if(state&&state.navFieldVersion!==navFieldVersion){
    state.navNode=-1;
    state.navApproach=false;
    state.navFieldVersion=navFieldVersion;
  }
  const nearest=navRouteNodeForPos(pos,undefined,pos);
  if(nearest<0){
    if(navSearchActive){
      const x=state&&Number.isFinite(state.navDirX)?state.navDirX:previousX;
      const z=state&&Number.isFinite(state.navDirZ)?state.navDirZ:previousZ;
      if(Math.hypot(x,z)>.01){result.x=x;result.z=z;}
    }
    return result;
  }
  let current=state&&Number.isInteger(state.navNode)?state.navNode:-1;
  if(current<0||current>=navNodes.length||!Number.isFinite(navDist[current])||!navEdgeFree(pos,navNodes[current])){
    current=nearest;
    if(state){state.navNode=current;state.navApproach=true;}
  }
  let approach=state?!!state.navApproach:false;
  if(approach&&Math.hypot(pos.x-navNodes[current].x,pos.z-navNodes[current].z)<.25){approach=false;if(state)state.navApproach=false;}
  let next=navRouteNext[current];
  if(!approach&&next<0&&navSearchActive){
    const alternative=navRouteNodeForPos(pos,undefined,pos,true);
    if(alternative>=0&&alternative!==current){current=alternative;if(state)state.navNode=current;next=navRouteNext[current];}
  }
  if(!approach&&next<0)approach=true;
  let target=approach?navNodes[current]:navNodes[next];
  if(!navEdgeFree(pos,target)){
    if(!approach){approach=true;target=navNodes[current];}
    if(!navEdgeFree(pos,target)){
      current=nearest;
      target=navNodes[current];
      approach=true;
      next=navRouteNext[current];
      if(state){state.navNode=current;state.navApproach=true;}
    }
  }
  let dx=target.x-pos.x;
  let dz=target.z-pos.z;
  let length=Math.hypot(dx,dz);
  if(length<.0001&&!approach&&next>=0){
    target=navNodes[next];
    dx=target.x-pos.x;
    dz=target.z-pos.z;
    length=Math.hypot(dx,dz);
  }
  if(length<.0001){
    if(navSearchActive){
      const x=state&&Number.isFinite(state.navDirX)?state.navDirX:previousX;
      const z=state&&Number.isFinite(state.navDirZ)?state.navDirZ:previousZ;
      if(Math.hypot(x,z)>.01){result.x=x;result.z=z;}
    }
    return result;
  }
  result.x=dx/length;
  result.y=0;
  result.z=dz/length;
  result.link=approach?null:navRouteLink[current]||null;
  if(state){
    state.navDirX=result.x;
    state.navDirZ=result.z;
    const targetDistance=Math.hypot(pos.x-target.x,pos.z-target.z);
    if(targetDistance<.25){
      if(approach)state.navApproach=false;
      else if(next>=0){state.navNode=next;state.navApproach=false;}
    }
  }
  return result;
}

function navDistance(pos){
  if(!pos||!navHasField)return Infinity;
  const node=navRouteNodeForPos(pos,undefined,pos);
  if(node<0||!Number.isFinite(navDist[node]))return Infinity;
  return navDist[node]*NAV_CELL;
}

function navRandomPoint(level,minDist=0){
  if(!navHasField||!navLevelNodes[level]||!navLevelNodes[level].length)return null;
  const nodes=navLevelNodes[level];
  for(let attempt=0;attempt<64;attempt++){
    const node=nodes[Math.floor(Math.random()*nodes.length)];
    if(!Number.isFinite(navDist[node])||navDist[node]*NAV_CELL<minDist)continue;
    const point=new THREE.Vector3(navNodes[node].x,navNodes[node].y,navNodes[node].z);
    point.level=level;
    return point;
  }
  return null;
}

const nav={
  get ready(){return navReady;},
  get hasField(){return navHasField;},
  get searching(){return navSearchActive;},
  get targetReady(){return navHasField&&navTargetSearchDone&&!navSearchActive;},
  get maxCalcMs(){return Math.max(navMaxBuildMs,navMaxSearchMs);},
  get maxBuildMs(){return navMaxBuildMs;},
  get maxSearchMs(){return navMaxSearchMs;},
  ensure:navEnsure,
  buildNav,
  setTarget:navSetTarget,
  direction:navDirection,
  distance:navDistance,
  randomPoint:navRandomPoint,
  sliceStats:navSliceStats,
  get target(){return navTargetPos;},
  get links(){return navRampRecords;}
};
window.STATION.nav=nav;

onUpdate(()=>{
  if(!Game||Game.mode!=='combat')return;
  const now=Game.time||0;
  if(!navBuildStarted)navInitBuild();
  if(!navBuildDone){navAdvanceBuild(NAV_BUILD_BUDGET);return;}
  navReady=true;
  if(!navSearchActive&&now-navLastCombatTargetTime>=1/3){
    navLastCombatTargetTime=now;
    const target=navPlayerTarget();
    if(target)navSetTarget(target);
  }
  navAdvanceCombat();
});
