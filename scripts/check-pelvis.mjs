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
    const z=S.zombieModels.active.marcheur[0];
    const rows=[];
    for(let i=0;i<12;i++){
      S.zombieModels.update(.05);
      rows.push({phase:z.phase,blend:z.stateBlend,pelvisY:z.pelvisY,angles:Array.from(z.angles.slice(0,21))});
    }
    return rows;
  });
  console.log(JSON.stringify(result,null,2));
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
