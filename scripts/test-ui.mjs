import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { tmpdir } from 'node:os';

const started=Date.now();
const capturePath=path.join(tmpdir(),'ui-menu.png');
const failures=[];
const errors=[];
let browser;
try{
  browser=await puppeteer.launch({
    executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless:true,
    args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']
  });
  const page=await browser.newPage();
  await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{const text=message.text();if(message.type()==='error'||((message.type()==='warn'||message.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(text)))errors.push(text);});
  const url=`${pathToFileURL(path.resolve('station-metro.html')).href}?quality=HAUTE&dynres=0`;
  await page.goto(url,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.ui&&window.STATION.lighting&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.renderPaused=true;
    S.Game.paused=true;
    S.input.down.clear();
    S.ui.refresh();
  });
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('loading')).opacity==='0',{timeout:2000});
  const layout=await page.evaluate(()=>{
    const S=window.STATION;
    const panel=document.querySelector('.ui-menu-panel');
    const visible=(element)=>!element.hidden&&getComputedStyle(element).display!=='none';
    const smallText=[...panel.querySelectorAll('button,label,p,span,output')].filter((element)=>visible(element)).map((element)=>({text:element.textContent.trim(),size:parseFloat(getComputedStyle(element).fontSize)})).filter((item)=>item.size<13);
    return {
      menuVisible:visible(S.ui.menu),
      combatVisible:visible(S.ui.combat),
      pageScroll:document.documentElement.scrollHeight>window.innerHeight+1,
      panelScroll:panel.scrollHeight>panel.clientHeight+1,
      smallText
    };
  });
  if(!layout.menuVisible)failures.push('menu absent au chargement');
  if(!layout.combatVisible)failures.push('bouton « Mode combat » absent alors que l’API combat existe');
  const combatSansApi=await page.evaluate(()=>{
    const S=window.STATION;
    const api=S.combat;
    delete S.combat;
    S.ui.refresh();
    const visible=!S.ui.combat.hidden&&getComputedStyle(S.ui.combat).display!=='none';
    S.combat=api;
    S.ui.refresh();
    return visible;
  });
  if(combatSansApi)failures.push('bouton combat visible sans API combat');
  if(layout.pageScroll||layout.panelScroll)failures.push('défilement du menu à 1280×720');
  if(layout.smallText.length)failures.push(`texte inférieur à 13 px: ${JSON.stringify(layout.smallText)}`);
  await page.screenshot({path:capturePath});
  for(let level=0;level<4;level++){
    await page.click(`#ui-teleport-${level}`);
    await page.waitForFunction((index)=>window.STATION.player.level===index,{timeout:2000},level);
  }
  const brightnessBefore=await page.evaluate(()=>({value:window.STATION.Game.brightness,intensity:window.STATION.lighting.hemisphere.intensity}));
  await page.$eval('#ui-brightness',(element)=>{
    element.value='20';
    element.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const brightnessAfter=await page.evaluate(()=>({value:window.STATION.Game.brightness,intensity:window.STATION.lighting.hemisphere.intensity}));
  if(Math.abs(brightnessAfter.value-.2)>.001)failures.push(`curseur luminosité: ${brightnessAfter.value}`);
  if(!(brightnessAfter.intensity<brightnessBefore.intensity))failures.push('curseur luminosité sans effet sur les lumières');
  await page.$eval('#ui-volume',(element)=>{
    element.value='50';
    element.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const volume=await page.evaluate(()=>window.STATION.audio.volume);
  if(Math.abs(volume-.5)>.001)failures.push(`volume: ${volume}`);
  await page.$eval('#ui-sensitivity',(element)=>{
    element.value='1.5';
    element.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const sensitivity=await page.evaluate(()=>window.STATION.player.mouseSensitivity);
  if(Math.abs(sensitivity-1.5)>.001)failures.push(`sensibilité: ${sensitivity}`);
  await page.click('#ui-invert');
  if(!await page.evaluate(()=>window.STATION.player.invertY))failures.push('inversion verticale non appliquée');
  const bobBefore=await page.evaluate(()=>window.STATION.player.bobEnabled);
  await page.click('#ui-bob');
  if(await page.evaluate(()=>window.STATION.player.bobEnabled)===bobBefore)failures.push('balancement de caméra non appliqué');
  for(const quality of ['BASSE','MOYENNE','HAUTE']){
    await page.evaluate(async(name)=>{await window.STATION.ui.setQuality(name);},quality);
    const state=await page.evaluate(()=>({
      quality:window.STATION.Game.quality,
      preset:window.STATION.render.preset?Object.keys(window.STATION.render.preset).length:0,
      stored:localStorage.getItem('verrière.quality'),
      legacy:localStorage.getItem('verriere.quality')
    }));
    if(state.quality!==quality||!state.preset)failures.push(`qualité ${quality} non appliquée en direct`);
    if(state.stored!==quality||state.legacy!==quality)failures.push(`qualité ${quality} non enregistrée`);
  }
  await page.evaluate(()=>{window.STATION.Game.autoQuality=true;window.STATION.ui.refresh();});
  if(await page.evaluate(()=>document.getElementById('ui-quality-auto').hidden))failures.push('mention qualité automatique absente');
  await page.evaluate(()=>{window.STATION.Game.autoQuality=false;window.STATION.ui.refresh();});
  await page.setViewport({width:1920,height:1080,deviceScaleFactor:1});
  await page.evaluate(()=>window.STATION.ui.refresh());
  const wideLayout=await page.evaluate(()=>{
    const panel=document.querySelector('.ui-menu-panel');
    return {pageScroll:document.documentElement.scrollHeight>window.innerHeight+1,panelScroll:panel.scrollHeight>panel.clientHeight+1};
  });
  if(wideLayout.pageScroll||wideLayout.panelScroll)failures.push('défilement du menu à 1920×1080');
  await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
  await page.evaluate(()=>window.STATION.ui.refresh());
  await page.click('#ui-explore');
  await new Promise((resolve)=>setTimeout(resolve,180));
  if(await page.evaluate(()=>window.STATION.Game.paused))await page.click('#ui-explore');
  await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.paused=false;
    S.input.down.clear();
    if(document.activeElement)document.activeElement.blur();
    S.ui.refresh();
  });
  const hud=await page.evaluate(()=>({levelHidden:document.getElementById('ui-level').hidden,reticleHidden:document.getElementById('ui-reticle').hidden,menuHidden:document.getElementById('ui-menu').hidden}));
  if(hud.levelHidden||hud.reticleHidden||!hud.menuHidden)failures.push('repère en jeu incorrect');
  await page.keyboard.press('2');
  await page.waitForFunction(()=>window.STATION.player.level===1,{timeout:2000});
  const keyBrightness=await page.evaluate(()=>window.STATION.Game.brightness);
  await page.keyboard.press('Minus');
  const keyBrightnessAfter=await page.evaluate(()=>window.STATION.Game.brightness);
  if(!(keyBrightnessAfter<keyBrightness))failures.push('touche Minus sans effet sur la luminosité');
  await page.keyboard.press('F3');
  if(await page.evaluate(()=>document.getElementById('ui-fps').hidden))failures.push('F3 ne affiche pas les FPS');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>window.STATION.Game.paused&&!document.getElementById('ui-menu').hidden,{timeout:2000});
  if(errors.length)failures.push(...errors);
  const durationMs=Date.now()-started;
  if(durationMs>=30000)failures.push(`durée ${durationMs} ms >= 30000 ms`);
  console.log(JSON.stringify({status:failures.length?'échec':'réussis',durationMs,layout,wideLayout,brightnessBefore,brightnessAfter,failures,errors,capture:capturePath},null,2));
  if(failures.length)process.exitCode=1;
}catch(error){
  console.error(`Échec du test UI : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
