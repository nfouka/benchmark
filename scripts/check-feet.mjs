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
    const matrix=new THREE.Matrix4();
    const vector=new THREE.Vector3();
    const rows=[];
    const failures=[];
    for(let step=0;step<30;step++){
      S.zombieModels.update(.05);
      const row={step,types:{}};
      for(const type of ['marcheur','rapide','massif']){
        const z=S.zombieModels.active[type][0];
        const feet=[];
        for(const mesh of S.zombieModels.meshes[type]){
          if(mesh.userData.zombiePart!=='pieds G'&&mesh.userData.zombiePart!=='pieds D')continue;
          if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
          mesh.getMatrixAt(z.slot,matrix);
          if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
          const box=mesh.geometry.boundingBox;
          if(!box){failures.push('bounding box absente');continue;}
          let minY=Infinity;
          for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const zz of [box.min.z,box.max.z]){
            vector.set(x,y,zz).applyMatrix4(matrix);
            minY=Math.min(minY,vector.y-z.pos.y);
          }
          feet.push({part:mesh.userData.zombiePart,minY});
        }
        row.types[type]={phase:z.phase,pelvisY:z.pelvisY,feet};
      }
      rows.push(row);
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
