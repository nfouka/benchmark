const uiStyle=document.createElement('style');
uiStyle.textContent=`
#station-ui{position:fixed;inset:0;z-index:20;pointer-events:none;font-family:"Segoe UI",Arial,sans-serif;color:#e8edf2;font-size:13px;line-height:1.25}
#station-ui [hidden]{display:none!important}
.ui-menu{position:absolute;inset:0;display:block;pointer-events:auto;background:linear-gradient(90deg,rgba(3,6,9,.28),rgba(3,6,9,0) 72%)}
.ui-menu-shade{position:absolute;left:0;top:0;bottom:0;width:min(52vw,680px);background:linear-gradient(90deg,rgba(3,6,9,.72),rgba(3,6,9,.12));backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);mask-image:linear-gradient(90deg,#000 0%,#000 48%,transparent 100%);-webkit-mask-image:linear-gradient(90deg,#000 0%,#000 48%,transparent 100%);pointer-events:none}
.ui-menu-panel{position:absolute;left:24px;top:16px;width:min(390px,calc(100vw - 48px));max-height:calc(100vh - 32px);padding:16px 18px;display:flex;flex-direction:column;gap:9px;overflow:hidden;background:rgba(5,9,13,.88);border:1px solid #34404a;border-radius:12px;box-shadow:0 16px 50px rgba(0,0,0,.35);pointer-events:auto}
.ui-brand{display:grid;gap:2px}
.ui-logo{font-size:15px;font-weight:600;letter-spacing:.16em;color:#1fb8a6}
.ui-brand h1{margin:0;font-size:30px;font-weight:300;letter-spacing:.02em}
.ui-brand p{margin:0;color:#9aa8b3;font-size:13px}
.ui-primary,.ui-secondary,.ui-teleports button,.ui-quality-buttons button{appearance:none;border:1px solid #46515c;border-radius:6px;background:#111a22;color:#e8edf2;font:inherit;font-size:13px;min-height:34px;padding:7px 10px;cursor:pointer}
.ui-primary{min-height:40px;background:#1fb8a6;border-color:#1fb8a6;color:#06110f;font-weight:600}
.ui-primary:hover,.ui-secondary:hover,.ui-teleports button:hover,.ui-quality-buttons button:hover{background:#1d2b35;border-color:#1fb8a6}
.ui-primary:hover{background:#35cdbb;color:#06110f}
.ui-primary:focus-visible,.ui-secondary:focus-visible,.ui-teleports button:focus-visible,.ui-quality-buttons button:focus-visible,input:focus-visible{outline:2px solid #f2c14e;outline-offset:2px}
.ui-section{display:grid;gap:5px}
.ui-label{font-size:13px;color:#b9c6d0;font-weight:600}
.ui-teleports{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.ui-teleports button{display:flex;align-items:center;gap:7px;text-align:left}
.ui-dot{width:9px;height:9px;border-radius:50%;flex:0 0 auto;box-shadow:0 0 0 1px rgba(255,255,255,.25)}
.ui-settings{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px}
.ui-setting{display:grid;gap:4px;min-width:0}
.ui-setting-wide{grid-column:1/-1}
.ui-setting>span:first-child{display:flex;justify-content:space-between;gap:6px;font-size:13px}
.ui-setting input[type=range]{width:100%;min-height:18px;margin:0;accent-color:#1fb8a6}
.ui-range-labels{display:flex;justify-content:space-between;gap:8px;color:#9aa8b3;font-size:13px}
.ui-quality-buttons{display:flex;gap:5px}
.ui-quality-buttons button{flex:1;min-height:30px;padding:4px 6px}
.ui-quality-buttons button.is-active{border-color:#1fb8a6;background:#173b3a;color:#e8edf2}
.ui-note{min-height:16px;color:#9aa8b3;font-size:13px}
.ui-checks{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px 12px;font-size:13px}
.ui-checks label{display:flex;align-items:center;gap:5px;cursor:pointer}
.ui-checks input{accent-color:#1fb8a6}
.ui-keys{margin:0;color:#b9c6d0;font-size:13px}
.ui-hud{position:absolute;inset:0;pointer-events:none}
.ui-level{position:absolute;left:18px;bottom:18px;display:flex;align-items:center;gap:7px;padding:6px 9px;background:rgba(5,9,13,.55);border:1px solid rgba(70,81,92,.7);border-radius:6px;font-size:13px;transition:opacity .18s ease}
.ui-level-dot{width:7px;height:7px;border-radius:50%;background:#1fb8a6}
.ui-reticle{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;background:rgba(232,237,242,.75);box-shadow:0 0 0 1px rgba(0,0,0,.35)}
.ui-message{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);padding:6px 10px;background:rgba(5,9,13,.72);border:1px solid #34404a;border-radius:6px;font-size:13px;white-space:nowrap}
.ui-fps{position:absolute;right:18px;bottom:18px;padding:5px 8px;background:rgba(5,9,13,.55);border-radius:5px;font-size:13px}
@media(max-height:760px){.ui-menu-panel{gap:7px;padding:12px 16px}.ui-brand h1{font-size:26px}.ui-primary{min-height:36px}}
`;
document.head.appendChild(uiStyle);
const uiRoot=document.createElement('div');
uiRoot.id='station-ui';
uiRoot.innerHTML=`
<div id="ui-menu" class="ui-menu" role="dialog" aria-modal="true" aria-labelledby="ui-title" aria-hidden="true" hidden>
  <div class="ui-menu-shade"></div>
  <section class="ui-menu-panel">
    <header class="ui-brand">
      <div class="ui-logo">Ondéa</div>
      <h1 id="ui-title">Verrière</h1>
      <p>Station de métro</p>
    </header>
    <button id="ui-explore" class="ui-primary" type="button">Explorer la station</button>
    <button id="ui-combat" class="ui-secondary" type="button" hidden>Mode combat</button>
    <div class="ui-section">
      <span class="ui-label">Téléportation</span>
      <div class="ui-teleports">
        <button id="ui-teleport-0" type="button" data-ui-level="0"><span class="ui-dot" style="background:#ff7a3d"></span>Rue</button>
        <button id="ui-teleport-1" type="button" data-ui-level="1"><span class="ui-dot" style="background:#1fb8a6"></span>Mezzanine</button>
        <button id="ui-teleport-2" type="button" data-ui-level="2"><span class="ui-dot" style="background:#f2c14e"></span>Quai A</button>
        <button id="ui-teleport-3" type="button" data-ui-level="3"><span class="ui-dot" style="background:#5dffa0"></span>Quai B</button>
      </div>
    </div>
    <div class="ui-settings">
      <label class="ui-setting ui-setting-wide" for="ui-brightness">
        <span>Luminosité <output id="ui-brightness-value" for="ui-brightness">80 %</output></span>
        <input id="ui-brightness" type="range" min="0" max="100" step="1" value="80">
        <span class="ui-range-labels"><span>Panne de courant</span><span>Plein éclairage</span></span>
      </label>
      <div class="ui-setting ui-setting-wide">
        <span class="ui-label">Qualité</span>
        <div class="ui-quality-buttons">
          <button id="ui-quality-BASSE" type="button" data-ui-quality="BASSE" aria-pressed="false">Basse</button>
          <button id="ui-quality-MOYENNE" type="button" data-ui-quality="MOYENNE" aria-pressed="false">Moyenne</button>
          <button id="ui-quality-HAUTE" type="button" data-ui-quality="HAUTE" aria-pressed="false">Haute</button>
        </div>
        <span id="ui-quality-auto" class="ui-note" hidden>choisie automatiquement</span>
      </div>
      <label class="ui-setting" for="ui-volume">
        <span>Volume <output id="ui-volume-value" for="ui-volume">72 %</output></span>
        <input id="ui-volume" type="range" min="0" max="100" step="1" value="72">
      </label>
      <label class="ui-setting" for="ui-sensitivity">
        <span>Sensibilité souris <output id="ui-sensitivity-value" for="ui-sensitivity">1,00</output></span>
        <input id="ui-sensitivity" type="range" min="0.2" max="2" step="0.05" value="1">
      </label>
      <div class="ui-checks">
        <label><input id="ui-invert" type="checkbox">Inverser l’axe vertical</label>
        <label><input id="ui-bob" type="checkbox">Balancement de la caméra</label>
      </div>
    </div>
    <p class="ui-keys">ZQSD / WASD / flèches · Maj · Espace · Échap</p>
  </section>
</div>
<div class="ui-hud">
  <div id="ui-level" hidden><span class="ui-level-dot"></span><span id="ui-level-text">Rue</span></div>
  <div id="ui-reticle" aria-hidden="true" hidden></div>
  <div id="ui-message" role="status" hidden></div>
  <div id="ui-fps" hidden></div>
</div>`;
playerUI.appendChild(uiRoot);
const uiMenu=document.getElementById('ui-menu');
const uiExplore=document.getElementById('ui-explore');
const uiCombat=document.getElementById('ui-combat');
const uiBrightness=document.getElementById('ui-brightness');
const uiBrightnessValue=document.getElementById('ui-brightness-value');
const uiVolume=document.getElementById('ui-volume');
const uiVolumeValue=document.getElementById('ui-volume-value');
const uiSensitivity=document.getElementById('ui-sensitivity');
const uiSensitivityValue=document.getElementById('ui-sensitivity-value');
const uiInvert=document.getElementById('ui-invert');
const uiBob=document.getElementById('ui-bob');
const uiQualityAuto=document.getElementById('ui-quality-auto');
const uiLevel=document.getElementById('ui-level');
const uiLevelText=document.getElementById('ui-level-text');
const uiReticle=document.getElementById('ui-reticle');
const uiMessage=document.getElementById('ui-message');
const uiFps=document.getElementById('ui-fps');
const uiTeleportButtons=[...document.querySelectorAll('[data-ui-level]')];
const uiQualityButtons=[...document.querySelectorAll('[data-ui-quality]')];
let uiHasExplored=!Game.paused;
let uiFpsVisible=false;
let uiLastLevel=-1;
let uiLevelFadeTimer=0;
let uiMessageUntil=0;
let uiMenuWasVisible=false;

function uiShowMessage(text){
  uiMessage.textContent=text;
  uiMessageUntil=(Number(Game.time)||0)+2;
  uiMessage.hidden=false;
}

function uiSetBrightness(value){
  const numeric=clamp(Number(value)||0,0,1);
  if(window.STATION.setBrightness)window.STATION.setBrightness(numeric);
  else Game.brightness=numeric;
  uiBrightness.value=String(Math.round(numeric*100));
  uiBrightnessValue.textContent=`${Math.round(numeric*100)} %`;
}

function uiSetQuality(name){
  const key=String(name||'').toUpperCase();
  if(!QUALITY_PRESETS[key])return;
  Game.autoQuality=false;
  let pending;
  if(window.STATION.applyQuality)pending=window.STATION.applyQuality(key);
  else{
    Game.quality=key;
    pending=Promise.resolve(Game.quality);
  }
  try{
    localStorage.setItem('verrière.quality',key);
    localStorage.setItem('verriere.quality',key);
  }catch{}
  uiRefresh();
  return pending;
}

function uiRefresh(){
  if(!Game.paused)uiHasExplored=true;
  const show=Game.paused&&!player.freeView;
  const inGame=!Game.paused&&!player.freeView;
  uiMenu.hidden=!show;
  uiMenu.setAttribute('aria-hidden',String(!show));
  uiExplore.textContent=uiHasExplored?'Reprendre':'Explorer la station';
  uiCombat.hidden=!window.STATION.combat;
  const brightness=Math.round(clamp(Game.brightness,0,1)*100);
  uiBrightness.value=String(brightness);
  uiBrightnessValue.textContent=`${brightness} %`;
  const volume=window.STATION.audio?window.STATION.audio.volume:.72;
  uiVolume.value=String(Math.round(clamp(volume,0,1)*100));
  uiVolumeValue.textContent=`${Math.round(clamp(volume,0,1)*100)} %`;
  uiSensitivity.value=String(player.mouseSensitivity||1);
  uiSensitivityValue.textContent=Number(player.mouseSensitivity||1).toFixed(2).replace('.',',');
  uiInvert.checked=!!player.invertY;
  uiBob.checked=!!player.bobEnabled;
  for(const button of uiQualityButtons){
    const active=String(Game.quality).toUpperCase()===button.dataset.uiQuality;
    button.classList.toggle('is-active',active);
    button.setAttribute('aria-pressed',String(active));
  }
  uiQualityAuto.hidden=!Game.autoQuality;
  uiQualityAuto.textContent=Game.autoQuality?'choisie automatiquement':'';
  const level=clamp(Math.round(player.level),0,3);
  if(level!==uiLastLevel){
    uiLastLevel=level;
    uiLevelText.textContent=LEVEL_NAMES[level]||'';
    uiLevel.style.opacity='0';
    clearTimeout(uiLevelFadeTimer);
    uiLevelFadeTimer=setTimeout(()=>{if(uiLastLevel===level)uiLevel.style.opacity='1';},120);
  }
  uiLevel.hidden=!inGame;
  uiReticle.hidden=!inGame;
  uiFps.hidden=!(inGame&&uiFpsVisible);
  if(inGame&&uiFpsVisible&&Game.stats)uiFps.textContent=`${Math.round(Number(Game.stats.fps)||0)} FPS · ${Number(Game.stats.ms||0).toFixed(1)} ms`;
  if(uiMessageUntil&&(Number(Game.time)||0)>=uiMessageUntil){
    uiMessage.hidden=true;
    uiMessageUntil=0;
  }
  if(show&&!uiMenuWasVisible){
    uiMenuWasVisible=true;
    setTimeout(()=>{if(!uiMenu.hidden)uiExplore.focus({preventScroll:true});},0);
  }else if(!show)uiMenuWasVisible=false;
}

uiExplore.addEventListener('click',()=>{
  if(window.STATION.audio)window.STATION.audio.start();
  playerRequestLock();
});
uiCombat.addEventListener('click',()=>{
  if(!window.STATION.combat)return;
  Game.mode='combat';
  window.dispatchEvent(new CustomEvent('station:mode',{detail:{mode:'combat'}}));
  if(window.STATION.audio)window.STATION.audio.start();
  playerRequestLock();
});
for(const button of uiTeleportButtons){
  button.addEventListener('click',()=>{
    const level=Number(button.dataset.uiLevel);
    teleportTo(level);
    uiShowMessage(LEVEL_NAMES[level]);
  });
}
for(const button of uiQualityButtons)button.addEventListener('click',()=>uiSetQuality(button.dataset.uiQuality));
uiBrightness.addEventListener('input',()=>uiSetBrightness(Number(uiBrightness.value)/100));
uiVolume.addEventListener('input',()=>{
  const numeric=clamp(Number(uiVolume.value)/100,0,1);
  if(window.STATION.audio)window.STATION.audio.setVolume(numeric);
  uiVolumeValue.textContent=`${Math.round(numeric*100)} %`;
});
uiSensitivity.addEventListener('input',()=>{
  player.mouseSensitivity=clamp(Number(uiSensitivity.value)||1,.2,2);
  uiSensitivityValue.textContent=player.mouseSensitivity.toFixed(2).replace('.',',');
});
uiInvert.addEventListener('change',()=>{player.invertY=uiInvert.checked;});
uiBob.addEventListener('change',()=>{player.bobEnabled=uiBob.checked;});
uiMenu.addEventListener('pointerdown',()=>{if(window.STATION.audio)window.STATION.audio.start();});
uiMenu.addEventListener('keydown',(event)=>{
  if(event.code==='Escape')return;
  if(window.STATION.audio)window.STATION.audio.start();
  event.stopPropagation();
});
uiMenu.addEventListener('keyup',(event)=>{if(event.code!=='Escape')event.stopPropagation();});
window.addEventListener('station:pause',uiRefresh);
window.addEventListener('station:resume',()=>{uiHasExplored=true;uiRefresh();});
window.addEventListener('keydown',(event)=>{
  if(Game.paused||player.freeView)return;
  if(event.target&&event.target.closest&&event.target.closest('#ui-menu'))return;
  if(event.code==='F3'){
    event.preventDefault();
    uiFpsVisible=!uiFpsVisible;
    uiRefresh();
    return;
  }
  const brightnessKeys={Minus:-.05,Equal:.05,NumpadSubtract:-.05,NumpadAdd:.05};
  if(brightnessKeys[event.code]){
    event.preventDefault();
    uiSetBrightness(Game.brightness+brightnessKeys[event.code]);
    uiShowMessage(`Luminosité ${Math.round(Game.brightness*100)} %`);
    return;
  }
  const teleportKeys={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Numpad1:0,Numpad2:1,Numpad3:2,Numpad4:3};
  if(Game.mode==='visite'&&teleportKeys[event.code]!==undefined){
    event.preventDefault();
    const level=teleportKeys[event.code];
    teleportTo(level);
    uiShowMessage(LEVEL_NAMES[level]);
  }
});
onUpdate(uiRefresh);
window.STATION.ui={menu:uiMenu,explore:uiExplore,combat:uiCombat,brightness:uiBrightness,volume:uiVolume,sensitivity:uiSensitivity,invert:uiInvert,bob:uiBob,level:uiLevel,message:uiMessage,fps:uiFps,setBrightness:uiSetBrightness,setQuality:uiSetQuality,showMessage:uiShowMessage,refresh:uiRefresh};
uiRefresh();
