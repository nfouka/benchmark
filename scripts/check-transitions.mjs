import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

let browser;
try{
  browser=await puppeteer.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage();
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?zoo=2&autostart=1&quality=BASSE&dynres=0`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.zombieModels&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const result=await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.paused=true;
    S.Game.renderPaused=true;
    const failures=[];
    const z=S.zombieModels.active.marcheur[0];
    z.setState('course');
    const before=Array.from(z.angles);
    S.zombieModels.update(.075);
    const middle=Array.from(z.angles);
    S.zombieModels.update(.075);
    const after=Array.from(z.angles);
    if(!(middle.some((v,i)=>Math.abs(v-before[i])>.0001)))failures.push('aucune transition');
    if(z.stateBlend!==1)failures.push(`blend ${z.stateBlend}`);
    const zoo=S.zombieModels.zoo2;
    const initial=zoo.map(z=>({type:z.type,x:z.pos.x,direction:z.zooDirection}));
    for(let i=0;i<100;i++)S.step(.1,1,true);
    const final=zoo.map(z=>({type:z.type,x:z.pos.x,direction:z.zooDirection}));
    for(const z of zoo){
      if(z.pos.x< -26.0001||z.pos.x> -13.9999)failures.push(`hors bounds ${z.type} ${z.pos.x}`);
      if(z.pos.z!==6||z.pos.y!==-14)failures.push(`hors quai ${z.type}`);
    }
    return {failures,before:before.slice(21,27),middle:middle.slice(21,27),after:after.slice(21,27),initial,final};
  });
  console.log(JSON.stringify(result,null,2));
  if(result.failures.length)process.exitCode=1;
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
