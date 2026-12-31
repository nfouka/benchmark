import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const started=Date.now();
let browser;
try{
  browser=await puppeteer.launch({
    executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless:true,
    args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']
  });
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{const text=message.text();if(message.type()==='error'||((message.type()==='warn'||message.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(text)))errors.push(text);});
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?autostart=1`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.audio&&window.STATION.player&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const initial=await page.evaluate(()=>({ctx:window.STATION.audio.ctx,sourceCount:window.STATION.audio.sourceCount,paused:window.STATION.Game.paused}));
  if(initial.ctx!==null)throw new Error('AudioContext créé avant un geste');
  await page.evaluate(()=>window.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  await page.keyboard.press('KeyA');
  await page.waitForFunction(()=>window.STATION.audio.ctx&&window.STATION.audio.ctx.state==='running'&&window.STATION.audio.ctx.currentTime>0,{timeout:5000});
  const results=[];
  const failures=[];
  for(let level=0;level<4;level++){
    const measurement=await page.evaluate((level)=>{
      const S=window.STATION;
      S.Game.renderPaused=true;
      S.teleportTo(level);
      S.Game.paused=false;
      S.input.down.clear();
      S.audio.start();
      S.step(.05,2);
      return {level,state:S.audio.ctx.state,measure:S.audio.measure(),sources:S.audio.sourceCount};
    },level);
    await new Promise((resolve)=>setTimeout(resolve,120));
    const measured=await page.evaluate(()=>{
      const S=window.STATION;
      S.step(.05,2);
      return {measure:S.audio.measure(),master:S.audio.master.gain.value,buses:Object.values(S.audio.buses).map((bus)=>bus.gain.value),rainGain:S.audio.rainLoop?S.audio.rainLoop.gain.gain.value:null,ctxTime:S.audio.ctx.currentTime};
    });
    results.push({level,state:measurement.state,...measured});
    if(measured.measure.rms<=0||!Number.isFinite(measured.measure.rms))failures.push(`niveau ${level}: niveau audio nul ou NaN`);
    if(!Number.isFinite(measured.master)||measured.buses.some((value)=>!Number.isFinite(value)))failures.push(`niveau ${level}: paramètre NaN`);
  }
  const simulated=await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.paused=false;
    S.input.down.clear();
    const before={sources:S.audio.sourceCount,loops:S.audio.loopCount,oneShots:S.audio.oneShotCount};
    S.step(.05,1200);
    const after={sources:S.audio.sourceCount,loops:S.audio.loopCount,oneShots:S.audio.oneShotCount,time:S.Game.time};
    return {before,after};
  });
  results.push({simulated});
  if(simulated.after.sources>32)failures.push('plus de 32 sources simultanées');
  if(simulated.after.loops!==simulated.before.loops)failures.push('nombre de boucles instable');
  await page.evaluate(()=>{
    const S=window.STATION;
    S.setTrainsRunning(false);
    S.playNoise({duration:.1,gain:.05});
    S.makeVoice(440,.1,{gain:.05});
    S.step(.05,20);
  });
  const cleaned=await page.evaluate(()=>({oneShots:window.STATION.audio.oneShotCount,sources:window.STATION.audio.sourceCount}));
  results.push({cleaned});
  if(cleaned.oneShots!==0)failures.push('sources à usage unique non déconnectées');
  const durationMs=Date.now()-started;
  if(durationMs>=30000)failures.push(`durée ${durationMs} ms >= 30000 ms`);
  if(errors.length)failures.push(...errors);
  const status=failures.length?'échec':'réussis';
  console.log(JSON.stringify({status,durationMs,initial,results,failures,errors},null,2));
  if(status==='échec')process.exitCode=1;
}catch(error){
  console.error(`Échec du test audio : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
