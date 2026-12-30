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
    if(message.type()==='error')errors.push(message.text());
  });
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?autostart=1`,{waitUntil:'load',timeout:20000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.player&&window.STATION.Game.renderer&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:20000});
  const results=await page.evaluate(()=>{
    const S=window.STATION;
    const assert=(condition,message)=>{
      if(!condition)throw new Error(message);
    };
    const overlap=(player)=>S.collision.overlapsSolid(
      player.pos.x-player.radius,player.pos.y,player.pos.z-player.radius,
      player.pos.x+player.radius,player.pos.y+player.height,player.pos.z+player.radius
    );
    const output=[];
    for(let level=0;level<4;level++){
      S.teleportTo(level);
      S.Game.paused=false;
      S.input.down.clear();
      const player=S.player;
      assert(player.onGround,`Le joueur n'est pas au sol au niveau ${level}`);
      assert(Math.abs(player.pos.y-S.LEVEL_Y[level])<.05,`Position de départ incorrecte au niveau ${level}`);
      assert(!overlap(player),`Joueur incrusté au départ du niveau ${level}`);
      let seed=(0x51a7+level*977)>>>0;
      const rng=()=>{
        seed=(seed+0x6D2B79F5)|0;
        let value=seed;
        value=Math.imul(value^(value>>>15),value|1);
        value^=value+Math.imul(value^(value>>>7),value|61);
        value^=(value^(value>>>14))>>>0;
        return (value>>>0)/4294967296;
      };
      const keys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'];
      for(let chunk=0;chunk<120;chunk++){
        S.input.down.clear();
        S.input.down.add(keys[Math.floor(rng()*keys.length)]);
        if(rng()<.35)S.input.down.add('ShiftLeft');
        if(rng()<.12)S.input.down.add('Space');
        S.step(.05,10);
        const pos=player.pos;
        assert(Number.isFinite(pos.x)&&Number.isFinite(pos.y)&&Number.isFinite(pos.z),`Position non finie au niveau ${level}`);
        assert(pos.y>=-30,`Chute sous y=-30 au niveau ${level}`);
        assert(Math.abs(pos.x)<=240&&Math.abs(pos.z)<=240,`Joueur hors limites au niveau ${level}`);
        assert(!overlap(player),`Joueur coincé au niveau ${level}, position ${pos.toArray().join(',')}`);
        if(player.onGround){
          const ground=S.collision.groundHeightAt(pos.x,pos.z,pos.y+.03);
          assert(ground!==null&&Math.abs(pos.y-ground)<.2,`Joueur sous le sol au niveau ${level}`);
        }
      }
      S.input.down.clear();
      output.push({level,final:player.pos.toArray(),currentLevel:player.level,onGround:player.onGround,lastSurface:player.lastFootstep?player.lastFootstep.type:null});
    }
    return output;
  });
  if(errors.length)throw new Error(errors.join('\n'));
  console.log(JSON.stringify({status:'réussis',results}));
}catch(error){
  console.error(`Échec des tests joueur : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
