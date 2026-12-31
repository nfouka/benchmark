import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const args=process.argv.slice(2);
const jobs=[];

if(args[0]==='--batch'){
  const source=args[1];
  if(!source)throw new Error('Usage : node scripts/shot.mjs --batch fichier.json');
  let data;
  try{
    data=JSON.parse(source);
  }catch{
    data=JSON.parse(await readFile(source,'utf8'));
  }
  const list=Array.isArray(data)?data:data.jobs;
  if(!Array.isArray(list))throw new Error('Le batch doit contenir un tableau ou une clé jobs.');
  for(const item of list){
    if(!item.output)throw new Error('Chaque capture de batch doit avoir une sortie.');
    jobs.push({output:item.output,view:item.view||'0,2,34,0,0',query:item.query||item.params||''});
  }
}else{
  if(!args[0])throw new Error('Usage : node scripts/shot.mjs sortie.png "x,y,z,yaw,pitch" ["autre=param&..."]');
  jobs.push({output:args[0],view:args[1]||'0,2,34,0,0',query:args[2]||''});
}

function captureUrl(job){
  const params=new URLSearchParams();
  if(job.view)params.set('view',job.view);
  const extra=String(job.query||'').replace(/^\?/,'');
  if(extra)for(const [key,value] of new URLSearchParams(extra))params.set(key,value);
  const base=pathToFileURL(path.resolve('station-metro.html')).href;
  return `${base}?${params.toString()}`;
}

let browser;
try{
  browser=await puppeteer.launch({
    executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless:true,
    args:['--no-sandbox','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage','--force_high_performance_gpu']
  });
  const page=await browser.newPage();
  await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
  let errors=[];
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{
    const text=message.text();
    if(message.type()==='error'||((message.type()==='warn'||message.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(text)))errors.push(text);
  });
  for(const job of jobs){
    errors=[];
    await page.goto(captureUrl(job),{waitUntil:'load',timeout:60000});
    await page.waitForFunction(()=>window.STATION&&window.STATION.Game&&window.STATION.Game.renderer&&document.getElementById('loading')&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
    await page.waitForFunction(()=>!window.STATION.lighting||window.STATION.lighting.pool.every((light)=>light.userData.phase==='idle'),{timeout:60000});
    await new Promise((resolve)=>setTimeout(resolve,700));
    const render=await page.evaluate(()=>({
      calls:window.STATION.Game.renderer.info.render.calls,
      triangles:window.STATION.Game.renderer.info.render.triangles,
      geometries:window.STATION.Game.renderer.info.memory.geometries,
      textures:window.STATION.Game.renderer.info.memory.textures
    }));
    const output=path.resolve(job.output);
    await page.screenshot({path:output});
    console.log(JSON.stringify({output,view:job.view,render,errors}));
    if(errors.length)throw new Error(errors.join('\n'));
  }
}catch(error){
  console.error(`Échec des captures : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
