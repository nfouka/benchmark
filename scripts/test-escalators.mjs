import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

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
  page.on('console',(message)=>{
    const text=message.text();
    if(message.type()==='error'||((message.type()==='warn'||message.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(text)))errors.push(text);
  });
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?autostart=1`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.escalators&&window.STATION.escalators.length===9&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const results=await page.evaluate(()=>{
    const S=window.STATION;
    const output=[];
    const assert=(condition,message)=>{
      if(!condition)throw new Error(message);
    };
    const place=(record,atTop)=>{
      const player=S.player;
      const point=atTop?record.top:record.bottom;
      player.pos.copy(point);
      player.vel.set(0,0,0);
      player.carry.set(0,0,0);
      player.onGround=true;
      player.ramp=record.ramp;
      player.level=atTop?record.topLevel:record.bottomLevel;
      player.safePos.copy(point);
      player.safeTimer=0;
      player.stuckTimer=0;
      player.trackTimer=0;
      S.Game.paused=false;
      S.input.down.clear();
    };
    const localS=(record)=>S.escToLocal(record.group,S.player.pos.x,S.player.pos.z).s;
    const overlap=()=>{
      const player=S.player;
      return S.collision.overlapsSolid(
        player.pos.x-player.radius,player.pos.y,player.pos.z-player.radius,
        player.pos.x+player.radius,player.pos.y+player.height,player.pos.z+player.radius
      );
    };
    for(const record of S.escalators){
      try{
        if(record.kind==='up'||record.kind==='down'){
          const atTop=record.kind==='down';
          place(record,atTop);
          const expectedY=atTop?record.bottom.y:record.top.y;
          const maxSteps=Math.ceil((record.L/.5+5)/.05);
          let arrived=false;
          for(let i=0;i<maxSteps;i++){
            S.step(.05,1);
            const s=localS(record);
            if((!atTop&&s>=record.L-.08)||(atTop&&s<=.08)){
              arrived=true;
              break;
            }
          }
          assert(arrived,`${record.group}/${record.kind}: transport incomplet`);
          assert(Math.abs(S.player.pos.y-expectedY)<.15,`${record.group}/${record.kind}: mauvais niveau`);
          assert(S.player.onGround,`${record.group}/${record.kind}: joueur non au sol`);
          assert(!overlap(),`${record.group}/${record.kind}: joueur incrusté`);
          output.push({group:record.group,kind:record.kind,status:'ok',final:S.player.pos.toArray(),ramp:!!S.player.ramp});
        }else{
          const walk=(atTop)=>{
            place(record,atTop);
            const direction=record.longDir.clone().multiplyScalar(atTop?-1:1);
            const yaw=Math.atan2(direction.x,-direction.z);
            S.player.yaw=yaw;
            S.player.lastYaw=yaw;
            S.input.down.add('KeyW');
            const expectedY=atTop?record.bottom.y:record.top.y;
            const maxSteps=Math.ceil((record.L/3.2+5)/.05);
            let arrived=false;
            for(let i=0;i<maxSteps;i++){
              S.step(.05,1);
              const s=localS(record);
              if((!atTop&&s>=record.L-.08)||(atTop&&s<=.08)){
                arrived=true;
                break;
              }
            }
            S.input.down.clear();
            assert(arrived,`${record.group}/stairs ${atTop?'descente':'montée'}: trajet incomplet`);
            assert(Math.abs(S.player.pos.y-expectedY)<.15,`${record.group}/stairs ${atTop?'descente':'montée'}: mauvais niveau`);
            assert(S.player.onGround,`${record.group}/stairs ${atTop?'descente':'montée'}: joueur non au sol`);
            assert(!overlap(),`${record.group}/stairs ${atTop?'descente':'montée'}: joueur incrusté`);
            return {direction:atTop?'down':'up',final:S.player.pos.toArray(),ramp:!!S.player.ramp};
          };
          const up=walk(false);
          const down=walk(true);
          output.push({group:record.group,kind:'stairs',status:'ok',up,down});
        }
      }catch(error){
        output.push({group:record.group,kind:record.kind,status:'échec',error:error.message});
        S.input.down.clear();
      }
    }
    return output;
  });
  if(errors.length)throw new Error(errors.join('\n'));
  const failed=results.filter((result)=>result.status!=='ok');
  console.log(JSON.stringify({status:failed.length?'échec':'réussis',results}));
  if(failed.length)process.exitCode=1;
}catch(error){
  console.error(`Échec des tests escalators : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
