import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

let browser;
try{
  browser=await puppeteer.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage();
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?autostart=1&quality=BASSE&dynres=0`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.zombieModels&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const result=await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.paused=true;
    S.Game.renderPaused=true;
    const failures=[];
    const zs=[];
    for(let i=0;i<5;i++)zs.push(S.zombieModels.spawn('marcheur',new THREE.Vector3(-20+i,-14,6),0));
    const released=zs[1];
    const last=zs[4];
    const oldSlot=released.slot;
    S.zombieModels.release(released);
    if(last.slot!==oldSlot)failures.push(`last slot ${last.slot} != ${oldSlot}`);
    if(S.zombieModels.active.marcheur.length!==4)failures.push('active length');
    for(const mesh of S.zombieModels.meshes.marcheur)if(mesh.count!==4)failures.push('mesh count');
    for(let i=0;i<4;i++)if(S.zombieModels.active.marcheur[i].slot!==i)failures.push(`slot ${i}`);
    for(const z of [...S.zombieModels.active.marcheur])S.zombieModels.release(z);
    for(let i=0;i<200;i++){
      const z=S.zombieModels.spawn('marcheur',new THREE.Vector3(-20,-14,6),0);
      if(!z)failures.push('spawn');
      S.zombieModels.release(z);
    }
    return {failures,active:S.zombieModels.active.marcheur.length,free:S.zombieModels.free.marcheur.length};
  });
  console.log(JSON.stringify(result,null,2));
  if(result.failures.length)process.exitCode=1;
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
