import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const started=Date.now();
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
  await page.waitForFunction(()=>window.STATION&&window.STATION.player&&window.STATION.Game.renderer&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const results=await page.evaluate(()=>{
    const S=window.STATION;
    const assert=(condition,message)=>{
      if(!condition)throw new Error(message);
    };
    const overlap=(player)=>S.collision.overlapsSolid(
      player.pos.x-player.radius,player.pos.y,player.pos.z-player.radius,
      player.pos.x+player.radius,player.pos.y+player.height,player.pos.z+player.radius
    );
    const nearbySolids=(player)=>{
      const p=player.pos;
      const margin=1;
      return [...S.collision.solids,...S.collision.dynamicSolids]
        .filter((solid)=>solid.enabled!==false&&
          solid.x1>=p.x-player.radius-margin&&solid.x0<=p.x+player.radius+margin&&
          solid.z1>=p.z-player.radius-margin&&solid.z0<=p.z+player.radius+margin&&
          solid.y1>=p.y-.5&&solid.y0<=p.y+player.height+.5)
        .slice(0,12)
        .map((solid)=>({tag:solid.tag||'',box:[solid.x0,solid.y0,solid.z0,solid.x1,solid.y1,solid.z1]}));
    };
    const output=[];
    const seeds=[0x51a7,0x9e3779b9,0x85ebca6b];
    for(let level=0;level<4;level++){
      for(let seedIndex=0;seedIndex<seeds.length;seedIndex++){
        S.teleportTo(level);
        S.Game.paused=false;
        S.input.down.clear();
        const player=S.player;
        assert(player.onGround,`Le joueur n'est pas au sol au niveau ${level}, graine ${seedIndex}`);
        assert(Math.abs(player.pos.y-S.LEVEL_Y[level])<.05,`Position de départ incorrecte au niveau ${level}, graine ${seedIndex}`);
        assert(!overlap(player),`Joueur incrusté au départ du niveau ${level}, graine ${seedIndex}`);
        let seed=(seeds[seedIndex]^Math.imul(level+1,0x9e3779b1))>>>0;
        const rng=()=>{
          seed=(seed+0x6D2B79F5)|0;
          let value=seed;
          value=Math.imul(value^(value>>>15),value|1);
          value^=value+Math.imul(value^(value>>>7),value|61);
          return ((value^(value>>>14))>>>0)/4294967296;
        };
        let tick=0;
        let yawChanges=0;
        let distance=0;
        let teleports=0;
        let stuckChanges=0;
        const quadrants=new Set();
        while(tick<1200){
          const duration=.5+rng()*1.5;
          const yaw=rng()*Math.PI*2-Math.PI;
          player.yaw=yaw;
          player.lastYaw=yaw;
          const quadrant=Math.min(3,Math.floor((yaw+Math.PI)/(Math.PI*2)*4));
          quadrants.add(quadrant);
          yawChanges++;
          S.input.down.clear();
          S.input.down.add('KeyW');
          if(rng()<.35)S.input.down.add('ShiftLeft');
          if(rng()<.12)S.input.down.add('Space');
          const chunkStart=player.pos.clone();
          const steps=Math.min(Math.max(1,Math.round(duration/.05)),1200-tick);
          let teleported=false;
          for(let i=0;i<steps;i++){
            const previous=player.pos.clone();
            S.step(.05,1);
            const pos=player.pos;
            const delta=Math.hypot(pos.x-previous.x,pos.z-previous.z);
            if(delta>=1){
              teleported=true;
              teleports++;
            }else distance+=delta;
            assert(Number.isFinite(pos.x)&&Number.isFinite(pos.y)&&Number.isFinite(pos.z),`Position non finie au niveau ${level}, graine ${seedIndex}`);
            assert(pos.y>=-30,`Chute sous y=-30 au niveau ${level}, graine ${seedIndex}`);
            assert(Math.abs(pos.x)<=240&&Math.abs(pos.z)<=240,`Joueur hors limites au niveau ${level}, graine ${seedIndex}`);
            assert(!overlap(player),`Joueur coincé au niveau ${level}, graine ${seedIndex}, position ${pos.toArray().join(',')}, solidesVoisins=${JSON.stringify(nearbySolids(player))}`);
            if(player.onGround){
              const ground=S.collision.groundHeightAt(pos.x,pos.z,pos.y+.03,player.radius);
              assert(ground!==null&&Math.abs(pos.y-ground)<.2,`Joueur sous le sol au niveau ${level}, graine ${seedIndex}, position ${pos.toArray().join(',')}`);
            }
          }
          tick+=steps;
          const chunkDistance=teleported?0:Math.hypot(player.pos.x-chunkStart.x,player.pos.z-chunkStart.z);
          if(chunkDistance<.2){
            stuckChanges++;
            if(stuckChanges>=5){
              throw new Error(`Blocage niveau ${level}, graine ${seedIndex}, position ${player.pos.toArray().join(',')}, solidesVoisins=${JSON.stringify(nearbySolids(player))}`);
            }
          }else stuckChanges=0;
        }
        S.input.down.clear();
        assert(quadrants.size===4,`Yaw ne couvre pas les 4 quadrants au niveau ${level}, graine ${seedIndex}: ${[...quadrants].join(',')}`);
        assert(!overlap(player),`Joueur incrusté à la fin du niveau ${level}, graine ${seedIndex}, solidesVoisins=${JSON.stringify(nearbySolids(player))}`);
        output.push({
          level,seed:seedIndex,elapsed:Number((tick*.05).toFixed(2)),distance:Number(distance.toFixed(2)),teleports,
          yawChanges,quadrants:[...quadrants].sort(),final:player.pos.toArray(),currentLevel:player.level,
          onGround:player.onGround,lastSurface:player.lastFootstep?player.lastFootstep.type:null
        });
      }
    }
    return output;
  });
  if(errors.length)throw new Error(errors.join('\n'));
  console.log(JSON.stringify({status:'réussis',durationMs:Date.now()-started,results}));
}catch(error){
  console.error(`Échec des tests joueur : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
