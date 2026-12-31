import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const started=Date.now();
let browser;
const failures=[];
try{
  browser=await puppeteer.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?zoo=2&autostart=1&quality=BASSE&dynres=0`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.zombieModels&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const result=await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.paused=true;
    S.Game.renderPaused=true;
    S.input.down.clear();
    const matrix=new THREE.Matrix4();
    const vector=new THREE.Vector3();
    const failures=[];
    let maxSlip=0;
    let minFoot=Infinity;
    let maxFoot=-Infinity;
    let nan=false;
    let backwardKnee=false;
    const previous=new Map();
    const footMeshes={};
    for(const type of ['marcheur','rapide','massif']){
      footMeshes[type]=S.zombieModels.meshes[type].filter((mesh)=>mesh.userData.zombiePart==='pieds G'||mesh.userData.zombiePart==='pieds D');
    }
    const measure=(z)=>{
      const feet=[];
      for(const mesh of footMeshes[z.type]){
        mesh.getMatrixAt(z.slot,matrix);
        const box=mesh.geometry.boundingBox;
        let minY=Infinity;
        for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
          vector.set(x,y,z).applyMatrix4(matrix);
          if(!Number.isFinite(vector.y))nan=true;
          minY=Math.min(minY,vector.y);
        }
        const position=vector.set(0,0,0).applyMatrix4(matrix);
        feet.push({part:mesh.userData.zombiePart,minY:minY-z.pos.y,x:position.x,z:position.z});
      }
      return feet;
    };
    for(let step=0;step<240;step++){
      S.step(.05,1,true);
      for(const type of ['marcheur','rapide','massif']){
        const active=S.zombieModels.active[type];
        for(const z of active){
          if(!z.active||z.slot<0||z.slot>=active.length||active[z.slot]!==z)failures.push(`slot invalide ${type}`);
          for(const mesh of S.zombieModels.meshes[type])if(mesh.count!==active.length)failures.push(`count invalide ${type}`);
          for(const angle of z.angles)if(!Number.isFinite(angle))nan=true;
          if(!Number.isFinite(z.pos.x)||!Number.isFinite(z.pos.y)||!Number.isFinite(z.pos.z))nan=true;
          const feet=measure(z);
          const lowest=Math.min(feet[0].minY,feet[1].minY);
          minFoot=Math.min(minFoot,lowest);
          maxFoot=Math.max(maxFoot,lowest);
          if(lowest<-.02||lowest>.03)failures.push(`pied hors sol ${type} ${lowest}`);
          for(const foot of feet){
            const key=`${type}/${z.slot}/${foot.part}`;
            const old=previous.get(key);
            const phase=z.phase+(foot.part==='pieds D'?.5:0);
            const stance=(phase%1)<.5;
            if(old&&old.stance&&stance&&old.yaw===z.yaw){
              const slip=Math.hypot(foot.x-old.x,foot.z-old.z);
              maxSlip=Math.max(maxSlip,slip);
              if(slip>.03)failures.push(`glissement ${type} ${slip}`);
            }
            previous.set(key,{x:foot.x,z:foot.z,stance,yaw:z.yaw});
          }
          for(const [thigh,calf] of [[7,9],[8,10]]){
            const knee=z.angles[calf*3];
            if(knee>.0001)backwardKnee=true;
          }
        }
      }
    }
    const zoo=S.zombieModels.zoo2.map((z)=>({type:z.type,speed:z.speed,state:z.state,pos:z.pos.toArray(),direction:z.zooDirection}));
    for(const type of ['marcheur','rapide','massif']){
      for(const z of [...S.zombieModels.active[type]])S.zombieModels.release(z);
    }
    for(let i=0;i<200;i++){
      const type=['marcheur','rapide','massif'][i%3];
      const z=S.zombieModels.spawn(type,new THREE.Vector3(-20,-14,6),0);
      if(!z){failures.push(`spawn impossible ${type}`);continue;}
      S.zombieModels.release(z);
      for(const mesh of S.zombieModels.meshes[type])if(mesh.count!==S.zombieModels.active[type].length)failures.push(`count après cycle ${type}`);
    }
    return {failures:[...new Set(failures)],maxSlip,minFoot,maxFoot,nan,backwardKnee,zoo};
  });
  if(errors.length)failures.push(...errors);
  if(result.nan)failures.push('NaN détecté');
  if(result.backwardKnee)failures.push('genou plié à l’envers');
  if(result.maxSlip>=.03)failures.push(`glissement maximal ${result.maxSlip}`);
  if(result.minFoot<-.02||result.maxFoot>.03)failures.push(`pied hors sol ${result.minFoot} ${result.maxFoot}`);
  failures.push(...result.failures);
  const durationMs=Date.now()-started;
  if(durationMs>=40000)failures.push(`durée ${durationMs} ms >= 40000 ms`);
  console.log(JSON.stringify({status:failures.length?'échec':'réussis',failures:[...new Set(failures)],maxSlip:result.maxSlip,minFoot:result.minFoot,maxFoot:result.maxFoot,nan:result.nan,backwardKnee:result.backwardKnee,durationMs,zoo:result.zoo},null,2));
  if(failures.length)process.exitCode=1;
}catch(error){
  console.error(`Échec des tests animation : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
