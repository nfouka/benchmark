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
    const meshes=S.zombieModels.meshes.marcheur.map(mesh=>({part:mesh.userData.zombiePart,hasBox:!!mesh.geometry.boundingBox,box:mesh.geometry.boundingBox?{min:mesh.geometry.boundingBox.min.toArray(),max:mesh.geometry.boundingBox.max.toArray()}:null}));
    return {meshes,active:S.zombieModels.active.marcheur.length};
  });
  console.log(JSON.stringify(result,null,2));
}catch(error){
  console.error(error.stack);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
