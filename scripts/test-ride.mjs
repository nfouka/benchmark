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
  page.on('console',(message)=>{const text=message.text();if(message.type()==='error'||((message.type()==='warn'||message.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(text)))errors.push(text);});
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?autostart=1`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.trainRide&&window.STATION.player&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const results=await page.evaluate(()=>{
    const S=window.STATION;
    const output=[];
    const specs=[
      {id:'A1',level:2,x:2.25,z:8,yaw:Math.PI,reverse:0,axis:'z',sign:1},
      {id:'B2',level:3,x:-8,z:2.25,yaw:-Math.PI/2,reverse:Math.PI/2,axis:'x',sign:-1}
    ];
    const local=(record,position)=>{
      const angle=record.group.rotation.y;
      const c=Math.cos(angle);
      const s=Math.sin(angle);
      const dx=position.x-record.group.position.x;
      const dz=position.z-record.group.position.z;
      return {x:c*dx-s*dz,y:position.y-record.group.position.y,z:s*dx+c*dz};
    };
    for(const spec of specs){
      const record=S.trains[spec.id];
      const p=S.player;
      const failures=[];
      const assert=(condition,message)=>{if(!condition)failures.push(message);};
      S.teleportTo(0);
      S.input.down.clear();
      S.Game.renderPaused=true;
      S.Game.paused=true;
      const offset=record.motionPhaseOffset||0;
      S.Game.time=((16-record.phase-offset)%75+75)%75;
      S.step(0,1);
      const ground=S.collision.groundHeightAt(spec.x,spec.z,S.LEVEL_Y[spec.level]+.3,p.radius);
      assert(ground!==null,`${spec.id}: sol de départ absent`);
      p.pos.set(spec.x,ground??S.LEVEL_Y[spec.level],spec.z);
      p.vel.set(0,0,0);
      p.carry.set(0,0,0);
      p.train=null;
      p.yaw=spec.yaw;
      p.lastYaw=spec.yaw;
      p.pitch=0;
      p.level=spec.level;
      p.onGround=true;
      p.ramp=null;
      p.safePos.copy(p.pos);
      p.safeTimer=0;
      p.stuckTimer=0;
      p.trackTimer=0;
      p.jumpBuffer=0;
      p.coyote=0;
      p.spaceHeld=false;
      S.Game.paused=false;
      S.input.down.add('KeyW');
      S.input.down.add('ShiftLeft');
      let entered=false;
      for(let i=0;i<45;i++){
        S.step(.05,1);
        if(p.train===spec.id){entered=true;break;}
      }
      S.input.down.clear();
      assert(entered,`${spec.id}: entrée à bord impossible`);
      if(entered){p.vel.set(0,0,0);S.step(.05,1);}
      const entry=entered?local(record,p.pos):{x:0,y:0,z:0};
      let departed=false;
      let absentSeen=false;
      let finalStop=false;
      let maxError=0;
      let minY=p.pos.y;
      let unexpectedExit=false;
      for(let i=0;i<1800;i++){
        S.step(.05,1);
        minY=Math.min(minY,p.pos.y);
        if(['depart','absent'].includes(record.state))departed=true;
        if(record.state==='absent'&&p.train===spec.id){
          absentSeen=true;
          assert(record.group.visible,`${spec.id}: rame invisible pendant le trajet`);
          assert(Math.abs(record.velocity+16)<.001,`${spec.id}: vitesse de trajet incorrecte`);
        }
        if(departed&&p.train!==spec.id&&record.state!=='arret')unexpectedExit=true;
        if(p.train===spec.id){
          const current=local(record,p.pos);
          const error=Math.hypot(current.x-entry.x,current.z-entry.z);
          maxError=Math.max(maxError,error);
        }
        if(departed&&record.state==='arret'&&record.k>.99){finalStop=true;break;}
      }
      S.input.down.clear();
      assert(finalStop,`${spec.id}: retour à Verrière impossible`);
      assert(absentSeen,`${spec.id}: état absent non parcouru`);
      assert(maxError<.02,`${spec.id}: écart relatif ${maxError}`);
      assert(!unexpectedExit,`${spec.id}: sortie inattendue pendant le trajet`);
      assert(minY>=S.LEVEL_Y[spec.level]-.25,`${spec.id}: chute (${minY})`);
      assert(p.train===spec.id,`${spec.id}: joueur non à bord à l’arrêt`);
      p.yaw=spec.reverse;
      p.lastYaw=spec.reverse;
      S.input.down.add('KeyW');
      let exited=false;
      for(let i=0;i<45;i++){
        S.step(.05,1);
        if(p.train!==spec.id){exited=true;break;}
      }
      S.input.down.clear();
      const onPlatform=spec.axis==='z'?Math.abs(p.pos.z)<9.3:Math.abs(p.pos.x)<9.3;
      assert(exited&&onPlatform,`${spec.id}: sortie sur le quai impossible`);
      assert(p.level===spec.level,`${spec.id}: niveau du quai modifié`);
      output.push({id:spec.id,entered,absentSeen,finalStop,exited,maxError,minY,final:p.pos.toArray(),failures});
    }
    {
      const record=S.trains.A1;
      const p=S.player;
      const failures=[];
      S.teleportTo(0);
      S.input.down.clear();
      S.Game.paused=true;
      const offset=record.motionPhaseOffset||0;
      S.Game.time=((30.5-record.phase-offset)%75+75)%75;
      S.step(0,1);
      const angle=record.group.rotation.y;
      const c=Math.cos(angle);
      const s=Math.sin(angle);
      const x=2.25;
      const z=record.platformSide*1.1;
      p.pos.set(record.group.position.x+c*x+s*z,record.group.position.y,record.group.position.z-s*x+c*z);
      p.vel.set(0,0,0);
      p.carry.set(0,0,0);
      p.train='A1';
      p.level=2;
      p.onGround=true;
      p.ramp=null;
      p.safePos.set(-28,-14,6);
      p.safeTimer=0;
      p.stuckTimer=0;
      p.trackTimer=0;
      record.ridePreviousPosition.copy(record.group.position);
      record.ridePreviousVisible=true;
      S.Game.paused=false;
      S.step(.05,1);
      const api=S.platformDoors.A1;
      if(record.k!==1)failures.push('porte rame non rouverte');
      if(!api.doors.every((door)=>door.open===1))failures.push('porte quai non rouverte');
      output.push({id:'sécurité-portes',failures});
    }
    {
      const record=S.trains.A1;
      const p=S.player;
      const failures=[];
      S.teleportTo(0);
      S.input.down.clear();
      S.Game.paused=true;
      const offset=record.motionPhaseOffset||0;
      S.Game.time=((5-record.phase-offset)%75+75)%75;
      S.step(0,1);
      p.pos.copy(record.group.position);
      p.pos.y=S.LEVEL_Y[2]-1;
      p.vel.set(0,0,0);
      p.carry.set(0,0,0);
      p.train=null;
      p.level=2;
      p.onGround=true;
      p.ramp=null;
      p.fade=0;
      S.Game.paused=false;
      S.step(.05,1);
      if(p.level!==2)failures.push('retour au quai incorrect');
      if(p.fade<=0)failures.push('fondu absent');
      output.push({id:'sécurité-voie',failures});
    }
    return output;
  });
  const durationMs=Date.now()-started;
  const failureCount=results.reduce((sum,result)=>sum+result.failures.length,0)+(errors.length?1:0)+(durationMs>=60000?1:0);
  if(durationMs>=60000)results.push({id:'durée',failures:[`durée ${durationMs} ms >= 60000 ms`]});
  const status=failureCount?'échec':'réussis';
  console.log(JSON.stringify({status,durationMs,results,errors},null,2));
  if(status==='échec')process.exitCode=1;
}catch(error){
  console.error(`Échec du test ride : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
