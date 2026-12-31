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
    z.yaw=0;
    const matrix=new THREE.Matrix4();
    const rows=[];
    for(let i=0;i<5;i++){
      S.zombieModels.update(.05);
      const parts={};
      for(const mesh of S.zombieModels.meshes.marcheur){
        if(!['bassin','cuisses G','mollets G','pieds G'].includes(mesh.userData.zombiePart))continue;
        mesh.getMatrixAt(z.slot,matrix);
        const position=new THREE.Vector3().setFromMatrixPosition(matrix);
        const quaternion=new THREE.Quaternion().setFromRotationMatrix(matrix);
        const euler=new THREE.Euler().setFromQuaternion(quaternion,'XYZ');
        parts[mesh.userData.zombiePart]={position:position.toArray(),euler:[euler.x,euler.y,euler.z]};
      }
      rows.push({phase:z.phase,pelvisY:z.pelvisY,parts});
    }
    return rows;
  });
  console.log(JSON.stringify(result,null,2));
}catch(error){
  console.error(error.stack);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
