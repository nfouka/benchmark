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
  await page.waitForFunction(()=>window.STATION&&window.STATION.trains&&window.STATION.trainState&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const result=await page.evaluate(()=>{
    const S=window.STATION;
    const ids=['A1','A2','B1','B2'];
    const failures=[];
    let failureCount=0;
    const assert=(condition,message)=>{
      if(!condition){
        failureCount++;
        if(failures.length<20)failures.push(message);
      }
    };
    S.Game.renderPaused=true;
    S.Game.paused=true;
    S.input.down.clear();
    S.Game.time=0;
    S.step(0,1);
    const events=[];
    window.addEventListener('station:train',(event)=>events.push(event.detail));
    const previous={};
    const previousState={};
    const stopEntries={};
    for(const id of ids){
      const record=S.trains[id];
      assert(record&&record.group,`${id}: rame absente`);
      if(!record)continue;
      previous[id]=record.group.position.clone();
      previousState[id]=record.state;
      stopEntries[id]=0;
      let pointLights=0;
      record.group.traverse((object)=>{if(object.isPointLight)pointLights++;});
      assert(pointLights===0,`${id}: PointLight ajoutée`);
      assert(record.group.userData.trainStats.calls<=25,`${id}: budget appels`);
      assert(record.group.userData.trainStats.triangles<=60000,`${id}: budget triangles`);
      assert(record.model.headlights.cones,`${id}: cônes de phares absents`);
    }
    for(let i=0;i<3000;i++){
      S.step(.05,1);
      for(const id of ids){
        const record=S.trains[id];
        if(!record)continue;
        const position=record.group.position;
        assert(Number.isFinite(position.x)&&Number.isFinite(position.y)&&Number.isFinite(position.z),`${id}: position non finie`);
        const jump=position.distanceTo(previous[id]);
        assert(jump<2,`${id}: discontinuité ${jump}`);
        previous[id]=position.clone();
        if(record.state==='arret'&&previousState[id]!=='arret')stopEntries[id]++;
        previousState[id]=record.state;
        if(['ouverture','arret','fermeture'].includes(record.state))assert(Math.abs(record.s)<.02,`${id}: arrêt hors position`);
        const api=S.platformDoors[id];
        assert(api&&api.doors.every((door)=>Math.abs(door.open-record.k)<1e-6),`${id}: k rame/quai différent`);
        if(['approche','freinage','depart','absent'].includes(record.state)){
          assert(record.k===0,`${id}: portes ouvertes en mouvement`);
          assert(api&&api.doors.every((door)=>door.open===0),`${id}: quai ouvert en mouvement`);
        }
      }
    }
    for(const id of ids)assert(stopEntries[id]>=2,`${id}: deux arrêts attendus`);
    assert(events.length>0,'évènements station:train absents');
    return {stopEntries,eventCount:events.length,failureCount,failures};
  });
  const durationMs=Date.now()-started;
  if(durationMs>=40000){
    result.failureCount++;
    result.failures.push(`durée ${durationMs} ms >= 40000 ms`);
  }
  const status=result.failureCount||errors.length?'échec':'réussis';
  console.log(JSON.stringify({status,durationMs,results:result,errors},null,2));
  if(status==='échec')process.exitCode=1;
}catch(error){
  console.error(`Échec du test trains : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
