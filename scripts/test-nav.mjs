import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const started=Date.now();
let browser;
try{
  browser=await puppeteer.launch({
    executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless:true,
    args:['--no-sandbox']
  });
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{
    const text=message.text();
    if(message.type()==='error'||((message.type()==='warn'||message.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(text)))errors.push(text);
  });
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?autostart=1&quality=BASSE&dynres=0`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.nav&&window.STATION.collision&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const result=await page.evaluate(async()=>{
    const S=window.STATION;
    S.Game.paused=true;
    S.Game.renderPaused=true;
    S.input.down.clear();
    S.gatesForceOpen(true);
    for(let i=0;i<8;i++)S.step(.05,1,true);
    S.Game.paused=true;
    S.Game.renderPaused=true;
    S.input.down.clear();
    S.Game.mode='visite';
    await S.nav.ensure();
    const spawns=[[36,0,24],[28,-7,0],[-28,-14,6],[5,-22,26]];
    const pairs=[[0,1],[1,0],[1,2],[2,1],[2,3],[3,2],[0,2],[2,0],[0,3],[3,0],[1,3],[3,1]];
    const makeBody=(pos)=>({
      pos:pos.clone(),radius:.35,height:1.8,stepUp:.38,onGround:true,ramp:null,
      navNode:-1,navApproach:false,navDirX:0,navDirZ:0,navFieldVersion:-1,
      out:{x:0,y:0,z:0,link:null},arrived:false,counted:false,failure:'',stuck:0,maxStep:0,links:new Set(),switched:false
    });
    const advance=(body,target)=>{
      if(body.arrived||body.failure)return;
      if(body.pos.distanceTo(target)<1){body.arrived=true;return;}
      const direction=S.nav.direction(body.pos,body.out,body);
      if(!Number.isFinite(direction.x)||!Number.isFinite(direction.z)||Math.hypot(direction.x,direction.z)<.01){
        body.failure=`direction nulle à ${body.pos.toArray().join(',')}`;
        return;
      }
      if(direction.link){
        body.links.add(`${direction.link.group}/${direction.link.kind}`);
        if(direction.link.kind==='up'||direction.link.kind==='down'){
          const allowedX=direction.link.longDir.x*direction.link.direction;
          const allowedZ=direction.link.longDir.z*direction.link.direction;
          if(direction.x*allowedX+direction.z*allowedZ<-.05){body.failure=`contresens sur ${direction.link.group}/${direction.link.kind}`;return;}
        }
      }
      const before=body.pos.clone();
      const beforeY=before.y;
      S.collision.moveBody(body,direction.x*3*.05,0,direction.z*3*.05);
      const delta=body.pos.distanceTo(before);
      body.maxStep=Math.max(body.maxStep,delta);
      if(delta>.5){body.failure=`téléportation ${delta.toFixed(3)} m`;return;}
      if(!Number.isFinite(body.pos.x)||!Number.isFinite(body.pos.y)||!Number.isFinite(body.pos.z)){body.failure='position non finie';return;}
      if(S.collision.overlapsSolid(body.pos.x-body.radius,body.pos.y,body.pos.z-body.radius,body.pos.x+body.radius,body.pos.y+body.height,body.pos.z+body.radius)){body.failure=`chevauchement à ${body.pos.toArray().join(',')}`;return;}
      if(direction.link&&(direction.link.kind==='up'||direction.link.kind==='down')){
        const dy=body.pos.y-beforeY;
        if((direction.link.kind==='up'&&dy<-.05)||(direction.link.kind==='down'&&dy>.05)){body.failure=`verticalité incorrecte sur ${direction.link.group}/${direction.link.kind}`;return;}
      }
      if(delta<.001)body.stuck++;else body.stuck=0;
      if(body.stuck>=12)body.failure=`blocage à ${body.pos.toArray().join(',')}`;
    };
    const serialize=(body,steps,initialDistance)=>{
      const finalDistance=body.pos.distanceTo(body.target||body.pos);
      const output={
        status:body.arrived?'ok':'échec',travelTime:Number((steps*.05).toFixed(2)),links:[...body.links],
        maxStep:Number(body.maxStep.toFixed(3)),initialDistance:Number(initialDistance.toFixed(3)),
        finalDistance:Number(finalDistance.toFixed(3)),distanceFinite:Number.isFinite(initialDistance)&&Number.isFinite(finalDistance),
        maxCalcMs:Number(S.nav.maxCalcMs.toFixed(2))
      };
      if(body.failure)output.error=body.failure;
      output.position=body.pos.toArray();
      return output;
    };
    const drive=async(body,target,switchTarget=null,switchAfter=100)=>{
      body.target=target;
      const initialDistance=S.nav.distance(body.pos);
      let steps=0;
      for(;steps<5000;steps++){
        if(switchTarget&&!body.switched&&steps>=switchAfter){
          S.nav.setTarget(switchTarget);
          await S.nav.ensure();
          target=switchTarget;
          body.target=target;
          body.switched=true;
        }
        advance(body,target);
        if(body.arrived||body.failure)break;
      }
      if(!body.arrived&&!body.failure)body.failure=`cible non atteinte après ${steps} pas`;
      return serialize(body,steps,initialDistance);
    };
    const routeResults=[];
    for(const [from,to] of pairs){
      const body=makeBody(new THREE.Vector3(...spawns[from]));
      const target=new THREE.Vector3(...spawns[to]);
      S.nav.setTarget(target);
      await S.nav.ensure();
      routeResults.push(await drive(body,target));
    }
    const switchBody=makeBody(new THREE.Vector3(...spawns[2]));
    const quaiATarget=new THREE.Vector3(28,-14,6);
    const mezzanineTarget=new THREE.Vector3(28,-7,0);
    S.nav.setTarget(quaiATarget);
    await S.nav.ensure();
    const switchResult=await drive(switchBody,quaiATarget,mezzanineTarget,100);
    const incrementalTargetA=new THREE.Vector3(28,-7,0);
    const incrementalTargetB=new THREE.Vector3(5,-22,26);
    S.nav.setTarget(incrementalTargetA);
    await S.nav.ensure();
    const incrementalBody=makeBody(new THREE.Vector3(36,0,24));
    S.player.pos.copy(incrementalTargetB);
    S.player.train=null;
    S.player.onGround=true;
    S.player.ramp=null;
    S.player.level=3;
    S.player.vel.set(0,0,0);
    S.player.carry.set(0,0,0);
    S.Game.mode='combat';
    S.nav.setTarget(incrementalTargetB);
    const during=[];
    for(let i=0;i<3;i++){
      S.step(.05,1,true);
      const direction=S.nav.direction(incrementalBody.pos,incrementalBody.out,incrementalBody);
      during.push({
        searching:S.nav.searching,hasField:S.nav.hasField,direction:Number(Math.hypot(direction.x,direction.z).toFixed(3)),
        distance:S.nav.distance(incrementalBody.pos),maxSearchMs:Number(S.nav.maxSearchMs.toFixed(3))
      });
    }
    await S.nav.ensure();
    const incrementalDirection=S.nav.direction(incrementalBody.pos,incrementalBody.out,incrementalBody);
    const incrementalAfter={
      targetReady:S.nav.targetReady,hasField:S.nav.hasField,distance:S.nav.distance(incrementalBody.pos),
      direction:Number(Math.hypot(incrementalDirection.x,incrementalDirection.z).toFixed(3))
    };
    S.Game.mode='visite';
    const simultaneousTarget=new THREE.Vector3(5,-22,26);
    S.nav.setTarget(simultaneousTarget);
    await S.nav.ensure();
    const points=[];
    const offsets=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1]];
    for(let level=0;level<4;level++){
      const base=spawns[level];
      for(const [dx,dz] of offsets)points.push(new THREE.Vector3(base[0]+dx,base[1],base[2]+dz));
    }
    const randomPoint=S.nav.randomPoint(0,1);
    const randomPointValid=!!randomPoint&&Number.isFinite(S.nav.distance(randomPoint));
    const bodies=points.map((point)=>makeBody(point));
    for(const body of bodies){body.target=simultaneousTarget;body.initialDistance=S.nav.distance(body.pos);}
    let arrived=0;
    let maxSteps=0;
    for(let step=0;step<5000&&arrived<24;step++){
      for(const body of bodies){
        advance(body,simultaneousTarget);
        if(body.arrived&&!body.counted){body.counted=true;arrived++;}
      }
      maxSteps=step+1;
    }
    const simultaneousResults=bodies.map((body)=>{
      if(!body.arrived&&!body.failure)body.failure='cible non atteinte après 5000 pas';
      const output=serialize(body,maxSteps,body.initialDistance);
      output.targetDistance=Number(body.pos.distanceTo(simultaneousTarget).toFixed(3));
      return output;
    });
    let recalcIndex=0;
    while(S.nav.sliceStats().search.count<100){
      const target=new THREE.Vector3(...spawns[recalcIndex++%spawns.length]);
      const current=S.nav.target;
      if(current&&current.x===target.x&&current.y===target.y&&current.z===target.z)continue;
      S.nav.setTarget(target);
      await S.nav.ensure();
    }
    const sliceStats=S.nav.sliceStats();
    return {
      ready:S.nav.ready,targetReady:S.nav.targetReady,maxCalcMs:Number(S.nav.maxCalcMs.toFixed(2)),
      maxBuildMs:Number(S.nav.maxBuildMs.toFixed(2)),maxSearchMs:Number(S.nav.maxSearchMs.toFixed(2)),
      routeResults,switchResult,during,incrementalAfter,randomPointValid,sliceStats,
      simultaneous:{total:bodies.length,arrived,maxSteps,results:simultaneousResults}
    };
  });
  if(errors.length)throw new Error(errors.join('\n'));
  const failed=result.routeResults.filter((item)=>item.status!=='ok'||!item.distanceFinite);
  if(result.switchResult.status!=='ok'||!result.switchResult.distanceFinite)failed.push({status:'échec',error:'changement de cible',details:result.switchResult});
  if(!result.ready||!result.targetReady)failed.push({status:'échec',error:'navigation non prête'});
  if(!result.during.some((item)=>item.searching))failed.push({status:'échec',error:'recherche incrémentale non observée'});
  if(result.during.some((item)=>!item.hasField||(item.searching&&item.direction<.01)||!Number.isFinite(item.distance)))failed.push({status:'échec',error:'champ ancien indisponible pendant le recalcul',details:result.during});
  if(!result.incrementalAfter.targetReady||!Number.isFinite(result.incrementalAfter.distance)||result.incrementalAfter.direction<.01)failed.push({status:'échec',error:'champ nouveau invalide',details:result.incrementalAfter});
  if(!result.randomPointValid)failed.push({status:'échec',error:'randomPoint hors du champ de distance'});
  if(result.simultaneous.total!==24||result.simultaneous.arrived!==24)failed.push({status:'échec',error:`agents simultanés ${result.simultaneous.arrived}/${result.simultaneous.total}`,details:result.simultaneous.results.filter((item)=>item.status!=='ok')});
  if(result.simultaneous.results.some((item)=>!item.distanceFinite))failed.push({status:'échec',error:'distance non finie pour un agent simultané'});
  if(result.sliceStats.build.p99>=8)failed.push({status:'échec',error:`construction p99 ${result.sliceStats.build.p99} ms >= 8 ms`});
  if(result.sliceStats.search.p99>1)failed.push({status:'échec',error:`recherche p99 ${result.sliceStats.search.p99} ms > 1 ms`});
  const durationMs=Date.now()-started;
  if(durationMs>=60000)failed.push({status:'échec',error:`durée ${durationMs} ms >= 60000 ms`});
  const failures=failed.map((item)=>item.error||(item.distanceFinite===false?'distance non finie':'échec de navigation'));
  console.log(JSON.stringify({status:failed.length?'échec':'réussis',failures,build:result.sliceStats.build,search:result.sliceStats.search,durationMs,maxCalcMs:result.maxCalcMs,maxBuildMs:result.maxBuildMs,maxSearchMs:result.maxSearchMs,routeResults:result.routeResults,switchResult:result.switchResult,during:result.during,incrementalAfter:result.incrementalAfter,randomPointValid:result.randomPointValid,simultaneous:result.simultaneous},null,2));
  if(failed.length)process.exitCode=1;
}catch(error){
  console.error(`Échec des tests navigation : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
