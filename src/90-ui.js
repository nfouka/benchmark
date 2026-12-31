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
@media(max-height:680px){.ui-menu-panel{gap:5px;padding:10px 16px;top:10px;max-height:calc(100vh - 20px)}.ui-brand{gap:0}.ui-brand h1{font-size:22px}.ui-brand p{display:none}.ui-primary{min-height:32px;padding:5px 10px}.ui-secondary,.ui-teleports button{min-height:30px;padding:4px 10px}.ui-settings{gap:5px 12px}.ui-section,.ui-setting{gap:3px}}
.ui-fight-status{margin:0;padding:6px 9px;border-left:2px solid #ff7a3d;background:rgba(255,122,61,.09);color:#e8edf2;font-size:13px}
.ui-hud.is-fight #ui-level{top:18px;bottom:auto;z-index:1}
.ui-hud.is-fight .ui-fps{top:128px;bottom:auto}
.uf{position:absolute;inset:0;pointer-events:none;font-variant-numeric:tabular-nums;text-shadow:0 1px 3px rgba(0,0,0,.85)}
.uf-box{position:absolute;padding:10px 14px;background:rgba(5,9,13,.62);border:1px solid rgba(70,81,92,.65);border-radius:8px}
.uf-small{color:#b9c6d0;font-size:13px;letter-spacing:.08em;text-transform:uppercase}
.uf-wave{left:50%;top:14px;transform:translateX(-50%);min-width:170px;text-align:center}
.uf-wave strong{display:block;font-size:24px;font-weight:300;letter-spacing:.04em}
.uf-score{right:18px;top:14px;min-width:150px;text-align:right}
.uf-score strong{display:block;font-size:28px;font-weight:300}
.uf-streak{color:#f2c14e;font-weight:600;min-height:16px}
.uf-health{left:18px;bottom:18px;width:236px}
.uf-health strong{font-size:38px;font-weight:300;line-height:1.05;margin-right:8px}
.uf-bar{position:relative;height:5px;margin-top:6px;background:#24303a;border-radius:3px;overflow:hidden}
.uf-bar i{position:absolute;left:0;top:0;bottom:0;width:100%;border-radius:3px;transform-origin:left}
.uf-bar .uf-ghost{background:#e8edf2;opacity:.55;transition:transform .5s ease .25s}
.uf-bar .uf-fill{background:#1fb8a6}
.uf-health.is-low strong,.uf-health.is-low .uf-small{color:#ff6a5c}
.uf-health.is-low .uf-fill{background:#ff4d42}
.uf-health.is-low{border-color:rgba(255,77,66,.75)}
.uf-ammo{right:18px;bottom:18px;width:276px;text-align:right}
.uf-count{display:flex;justify-content:flex-end;align-items:baseline;gap:8px}
.uf-count strong{font-size:40px;font-weight:300;line-height:1.05}
.uf-count span{font-size:18px;color:#b9c6d0}
.uf-ammo.is-empty strong{color:#ff6a5c}
.uf-weapons{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px}
.uf-weapon{position:relative;padding:4px 2px 2px;border:1px solid #34404a;border-radius:5px;text-align:center;color:#9aa8b3}
.uf-weapon svg{display:block;width:100%;height:24px;fill:currentColor}
.uf-weapon b{position:absolute;left:5px;top:2px;font-size:11px;font-weight:600}
.uf-weapon em{display:block;font-style:normal;font-size:11px;line-height:14px;white-space:nowrap}
.uf-weapon.is-current{border-color:#1fb8a6;background:rgba(31,184,166,.18);color:#e8edf2}
.uf-weapon.is-locked{color:#73818c;border-style:dashed}
.uf-cross{position:absolute;left:50%;top:50%}
.uf-cross i{position:absolute;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.6)}
.uf-cross i:nth-child(-n+2){width:2px;height:9px;left:-1px}
.uf-cross i:nth-child(n+3){width:9px;height:2px;top:-1px}
.uf-dot{position:absolute;left:50%;top:50%;width:2px;height:2px;margin:-1px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.6);border-radius:50%}
.uf-hit{position:absolute;left:50%;top:50%;opacity:0}
.uf-hit i{position:absolute;left:-1px;top:-5px;width:2px;height:10px;background:currentColor;box-shadow:0 0 2px rgba(0,0,0,.9)}
.uf-hit i:nth-child(1){transform:rotate(-45deg) translateY(-12px)}
.uf-hit i:nth-child(2){transform:rotate(45deg) translateY(-12px)}
.uf-hit i:nth-child(3){transform:rotate(135deg) translateY(-12px)}
.uf-hit i:nth-child(4){transform:rotate(-135deg) translateY(-12px)}
.uf-hit{color:#fff}
.uf-hit.is-head{color:#ffd35a}
.uf-hit.is-head i{height:14px;width:3px}
.uf-hit.is-kill{color:#ff5a48}
.uf-hit.is-kill i{height:16px;width:3px}
.uf-gain{position:absolute;left:calc(50% + 34px);top:calc(50% - 30px);font-size:15px;font-weight:600;color:#e8edf2;white-space:nowrap;opacity:0}
.uf-reload{position:absolute;left:50%;top:calc(50% + 48px);width:136px;margin-left:-68px;padding:3px 8px 7px;box-sizing:border-box;text-align:center;background:rgba(5,9,13,.6);border-radius:6px}
.uf-reload .uf-bar{margin-top:4px;height:4px}
.uf-reload .uf-bar i{background:#f2c14e}
.uf-banner{position:absolute;left:0;right:0;top:19%;text-align:center;opacity:0}
.uf-banner strong{display:block;font-size:40px;font-weight:300;letter-spacing:.14em;text-transform:uppercase}
.uf-banner span{display:inline-block;margin-top:4px;padding:3px 14px;border-top:1px solid #1fb8a6;font-size:15px;color:#cfd9e0}
.uf-center{position:absolute;left:0;right:0;text-align:center}
.uf-count-down{top:34%;font-size:72px;font-weight:200}
.uf-center span{display:inline-block;padding:4px 12px;background:rgba(5,9,13,.66);border-radius:6px}
.uf-hint{bottom:132px;font-size:13px;color:#cfd9e0}
.uf-toast{bottom:96px;font-size:15px;font-weight:600;color:#5dffa0;opacity:0}
.uf-vignette{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at center,rgba(120,0,0,0) 36%,rgba(120,4,2,.62) 70%,rgba(62,0,0,.96) 100%)}
.uf-dir{position:absolute;left:50%;top:50%;width:0;height:0;opacity:0}
.uf-dir svg{position:absolute;left:-70px;top:-142px;width:140px;height:40px;fill:#ff4d42;filter:drop-shadow(0 0 4px rgba(0,0,0,.7))}
.uf-end{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:auto;background:radial-gradient(ellipse at center,rgba(20,4,5,.7),rgba(3,4,6,.93))}
.uf-end-panel{width:min(460px,calc(100vw - 48px));padding:22px 26px;text-align:center;background:rgba(5,9,13,.9);border:1px solid #34404a;border-top:2px solid #ff4d42;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.uf-end h2{margin:2px 0 0;font-size:30px;font-weight:300;letter-spacing:.04em}
.uf-end-score{margin:12px 0 0;font-size:52px;font-weight:200;line-height:1.1}
.uf-end-best{margin:2px 0 14px;color:#9aa8b3}
.uf-end-best.is-new{color:#f2c14e;font-weight:600}
.uf-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 18px}
.uf-stats div{padding:8px 4px;background:#111a22;border:1px solid #2a353f;border-radius:6px}
.uf-stats dt{color:#9aa8b3;font-size:12px}
.uf-stats dd{margin:2px 0 0;font-size:20px;font-weight:300}
.uf-end-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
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
    <p id="ui-fight-status" class="ui-fight-status" hidden></p>
    <div id="ui-teleport-section" class="ui-section">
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
    <p class="ui-keys">ZQSD / WASD / flèches · Maj · Espace · Échap<br>Combat : clic tirer · clic droit viser · 1 2 3 armes · R recharger</p>
  </section>
</div>
<div class="ui-hud">
  <div id="ui-level" class="ui-level" hidden><span class="ui-level-dot"></span><span id="ui-level-text">Rue</span></div>
  <div id="ui-reticle" class="ui-reticle" aria-hidden="true" hidden></div>
  <div id="ui-message" class="ui-message" role="status" hidden></div>
  <div id="ui-fps" class="ui-fps" hidden></div>
  <div id="ui-fight" class="uf" hidden>
    <div id="uf-vignette" class="uf-vignette"></div>
    <div id="uf-dirs"><div class="uf-dir"><svg viewBox="0 0 140 40"><path d="M2 34Q70 -8 138 34L130 39Q70 8 10 39Z"/></svg></div><div class="uf-dir"><svg viewBox="0 0 140 40"><path d="M2 34Q70 -8 138 34L130 39Q70 8 10 39Z"/></svg></div><div class="uf-dir"><svg viewBox="0 0 140 40"><path d="M2 34Q70 -8 138 34L130 39Q70 8 10 39Z"/></svg></div><div class="uf-dir"><svg viewBox="0 0 140 40"><path d="M2 34Q70 -8 138 34L130 39Q70 8 10 39Z"/></svg></div></div>
    <div id="uf-aim">
      <div id="uf-cross" class="uf-cross" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <span class="uf-dot"></span>
      <div id="uf-hit" class="uf-hit" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div id="uf-gain" class="uf-gain"></div>
      <div id="uf-reload" class="uf-reload" hidden><span class="uf-small">Rechargement</span><div class="uf-bar"><i id="uf-reload-fill"></i></div></div>
    </div>
    <div id="uf-wave" class="uf-box uf-wave"><strong id="uf-wave-title"></strong><span id="uf-wave-info" class="uf-small"></span></div>
    <div id="uf-score" class="uf-box uf-score"><span class="uf-small">Score</span><strong id="uf-score-value">0</strong><div id="uf-streak" class="uf-streak"></div></div>
    <div id="uf-banner" class="uf-banner" role="status"><strong id="uf-banner-title"></strong><span id="uf-banner-sub"></span></div>
    <div id="uf-countdown" class="uf-center uf-count-down" hidden></div>
    <div id="uf-hint" class="uf-center uf-hint" hidden><span>Clic : tirer · clic droit : viser · 1 2 3 : armes · R : recharger · Échap : pause</span></div>
    <div id="uf-toast" class="uf-center uf-toast"><span id="uf-toast-text"></span></div>
    <div id="uf-health" class="uf-box uf-health"><span class="uf-small">Santé</span><div><strong id="uf-health-value">100</strong></div><div class="uf-bar"><i id="uf-health-ghost" class="uf-ghost"></i><i id="uf-health-fill" class="uf-fill"></i></div></div>
    <div id="uf-ammo" class="uf-box uf-ammo"><span id="uf-weapon-name" class="uf-small"></span><div class="uf-count"><strong id="uf-mag">0</strong><span id="uf-reserve"></span></div><div class="uf-weapons"><div class="uf-weapon" data-uf-weapon="0"><b>1</b><svg viewBox="0 0 64 24" aria-hidden="true"><path d="M14 6h34v6H34l-3 3h-3l-3 8h-9l3-11h-4zM48 7h3v3h-3z"/></svg><em>Pistolet</em></div><div class="uf-weapon" data-uf-weapon="1"><b>2</b><svg viewBox="0 0 64 24" aria-hidden="true"><path d="M2 9l12-2v-1h22V4h4v2h9v2h13v2H49v3H37l4 10h-6l-4-10h-5l-2 7h-5l1-7h-6L4 17H2z"/></svg><em>Fusil</em></div><div class="uf-weapon" data-uf-weapon="2"><b>3</b><svg viewBox="0 0 64 24" aria-hidden="true"><path d="M2 11l13-4h13V6h34v3H30v1h32v3H50v2H36v-2h-7l-3 4h-5l1-4h-5L4 19H2z"/></svg><em>Pompe</em></div></div></div>
  </div>
</div>
<div id="ui-end" class="uf uf-end" role="dialog" aria-modal="true" aria-labelledby="ui-end-title" hidden>
  <div class="uf-end-panel">
    <span class="uf-small">Mode combat</span>
    <h2 id="ui-end-title">Vous êtes tombé</h2>
    <p id="ui-end-score" class="uf-end-score">0</p>
    <p id="ui-end-best" class="uf-end-best"></p>
    <dl class="uf-stats">
      <div><dt>Vague atteinte</dt><dd id="ui-end-wave"></dd></div>
      <div><dt>Ennemis abattus</dt><dd id="ui-end-kills"></dd></div>
      <div><dt>Tirs à la tête</dt><dd id="ui-end-heads"></dd></div>
      <div><dt>Précision</dt><dd id="ui-end-accuracy"></dd></div>
      <div><dt>Durée</dt><dd id="ui-end-time"></dd></div>
      <div><dt>Meilleur score</dt><dd id="ui-end-record"></dd></div>
    </dl>
    <div class="uf-end-actions">
      <button id="ui-end-replay" class="ui-primary" type="button">Rejouer</button>
      <button id="ui-end-quit" class="ui-secondary" type="button">Retour à la visite</button>
    </div>
  </div>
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

/* ---------- interface de combat ---------- */
const uiById=(id)=>document.getElementById(id);
const uiFightStatus=uiById('ui-fight-status');
const uiTeleportSection=uiById('ui-teleport-section');
const uiHud=uiRoot.querySelector('.ui-hud');
const uiFight={
  root:uiById('ui-fight'),vignette:uiById('uf-vignette'),aim:uiById('uf-aim'),cross:uiById('uf-cross'),
  hit:uiById('uf-hit'),gain:uiById('uf-gain'),reload:uiById('uf-reload'),reloadFill:uiById('uf-reload-fill'),
  wave:uiById('uf-wave'),waveTitle:uiById('uf-wave-title'),waveInfo:uiById('uf-wave-info'),
  score:uiById('uf-score-value'),streak:uiById('uf-streak'),
  banner:uiById('uf-banner'),bannerTitle:uiById('uf-banner-title'),bannerSub:uiById('uf-banner-sub'),
  countdown:uiById('uf-countdown'),hint:uiById('uf-hint'),toast:uiById('uf-toast'),toastText:uiById('uf-toast-text'),
  health:uiById('uf-health'),healthValue:uiById('uf-health-value'),healthFill:uiById('uf-health-fill'),healthGhost:uiById('uf-health-ghost'),
  ammo:uiById('uf-ammo'),weaponName:uiById('uf-weapon-name'),mag:uiById('uf-mag'),reserve:uiById('uf-reserve'),
  end:uiById('ui-end'),replay:uiById('ui-end-replay'),quit:uiById('ui-end-quit')
};
const uiCrossLines=[...uiFight.cross.children];
const uiWeaponSlots=[...uiRoot.querySelectorAll('[data-uf-weapon]')];
const uiDirections=[...uiById('uf-dirs').children].map((element)=>({element,x:0,z:0,until:0}));
const uiFightTimers={hit:0,gain:0,banner:0,bannerStart:0,toast:0,hurt:0,direction:0};
let uiEndShown=false;

function uiText(element,text){
  if(element.uiCache!==text){element.uiCache=text;element.textContent=text;}
}

function uiStyleValue(element,name,value){
  const key=`ui_${name}`;
  if(element[key]!==value){element[key]=value;element.style[name]=value;}
}

function uiNumber(value){
  return Math.round(Number(value)||0).toLocaleString('fr-FR');
}

function uiDuration(seconds){
  const total=Math.floor(Number(seconds)||0);
  return `${Math.floor(total/60)} min ${String(total%60).padStart(2,'0')} s`;
}

function uiFightClear(){
  for(const key of Object.keys(uiFightTimers))uiFightTimers[key]=0;
  for(const item of uiDirections)item.until=0;
}

function uiFightEvent(name,data){
  const now=Number(Game.time)||0;
  if(name==='debut'||name==='stop'){uiFightClear();uiEndShown=false;}
  else if(name==='annonce'){
    uiText(uiFight.bannerTitle,data.titre);
    uiText(uiFight.bannerSub,data.sous);
    uiFight.bannerSub.hidden=!data.sous;
    uiFightTimers.bannerStart=now;
    uiFightTimers.banner=now+data.duree;
  }else if(name==='arme'&&data.nom==='touche'&&data.donnees){
    const hit=data.donnees;
    const active=now<uiFightTimers.hit;
    // une mort ou un tir à la tête ne doit pas être écrasé par le plomb suivant
    const kill=!!hit.killed||(active&&uiFight.hit.classList.contains('is-kill'));
    const head=hit.zone==='tete'||(active&&uiFight.hit.classList.contains('is-head'));
    uiFight.hit.classList.toggle('is-kill',kill);
    uiFight.hit.classList.toggle('is-head',head);
    uiFightTimers.hit=now+(kill?.42:.18);
  }else if(name==='abattu'){
    uiText(uiFight.gain,`+${data.points}${data.head?' · tête':''}`);
    uiFightTimers.gain=now+.9;
  }else if(name==='coup'){
    uiFightTimers.hurt=now+.7;
    const source=data.source;
    if(source){
      const item=uiDirections[uiFightTimers.direction++%uiDirections.length];
      item.x=source.x;item.z=source.z;item.until=now+1.4;
    }
  }else if(name==='ramassage'){
    uiText(uiFight.toastText,data.type==='soins'?`Trousse de soins · +${data.quantite} santé`:`Munitions · +${data.quantite} cartouches`);
    uiFightTimers.toast=now+1.8;
  }
}

function uiFightEnd(fight,over){
  uiFight.end.hidden=!over;
  if(!over){uiEndShown=false;return;}
  if(uiEndShown)return;
  uiEndShown=true;
  uiText(uiById('ui-end-score'),uiNumber(fight.score));
  const best=uiById('ui-end-best');
  uiText(best,fight.newBest?'Nouveau record !':`Record à battre : ${uiNumber(fight.best)}`);
  best.classList.toggle('is-new',fight.newBest);
  uiText(uiById('ui-end-wave'),String(fight.wave));
  uiText(uiById('ui-end-kills'),String(fight.kills));
  uiText(uiById('ui-end-heads'),String(fight.headshots));
  uiText(uiById('ui-end-accuracy'),`${Math.round(fight.accuracy*100)} %`);
  uiText(uiById('ui-end-time'),uiDuration(fight.time));
  uiText(uiById('ui-end-record'),uiNumber(fight.best));
  // délai : une touche encore enfoncée au moment de tomber ne doit pas relancer
  setTimeout(()=>{if(uiEndShown)uiFight.replay.focus({preventScroll:true});},700);
}

function uiFightWeapons(){
  const weapons=window.STATION.weapons;
  uiFight.ammo.hidden=!weapons;
  if(!weapons)return;
  const current=weapons.list[weapons.index]||weapons.current;
  for(let i=0;i<uiWeaponSlots.length;i++){
    const slot=uiWeaponSlots[i];
    const weapon=weapons.list[i];
    const locked=!weapon||!weapon.unlocked;
    slot.classList.toggle('is-current',weapon===current);
    slot.classList.toggle('is-locked',locked);
    uiText(slot.querySelector('em'),locked?`vague ${i+1}`:`${weapon.mag+weapon.reserve}`);
  }
  if(!current)return;
  uiText(uiFight.weaponName,current.nom);
  uiText(uiFight.mag,String(current.mag));
  uiText(uiFight.reserve,`/ ${Number.isFinite(current.reserve)?current.reserve:'∞'}`);
  uiFight.ammo.classList.toggle('is-empty',current.mag<=Math.floor(current.magSize*.25));
}

function uiFightRefresh(inGame,fighting,over){
  const fight=window.STATION.combat;
  uiHud.classList.toggle('is-fight',fighting);
  uiFight.root.hidden=!(fighting&&inGame&&!over);
  if(!fighting){uiFight.end.hidden=true;uiEndShown=false;return;}
  uiFightEnd(fight,over);
  if(uiFight.root.hidden)return;
  const now=Number(Game.time)||0;
  const state=fight.state;
  const dead=state==='mort';
  const weapons=window.STATION.weapons;

  uiFight.aim.hidden=dead;
  uiFight.health.hidden=dead;
  uiFight.wave.hidden=dead;
  const health=Math.ceil(fight.health);
  uiText(uiFight.healthValue,String(health));
  uiStyleValue(uiFight.healthFill,'transform',`scaleX(${health/100})`);
  uiStyleValue(uiFight.healthGhost,'transform',`scaleX(${health/100})`);
  uiFight.health.classList.toggle('is-low',health<30);
  uiFightWeapons();
  if(dead)uiFight.ammo.hidden=true;

  if(state==='preparation'){
    uiText(uiFight.waveTitle,'Préparez-vous');
    uiText(uiFight.waveInfo,fight.waitingNav?'analyse de la station…':'la première vague arrive');
  }else if(state==='pause-vague'){
    uiText(uiFight.waveTitle,`Vague ${fight.wave} repoussée`);
    uiText(uiFight.waveInfo,`prochaine dans ${Math.ceil(fight.countdown)} s`);
  }else{
    uiText(uiFight.waveTitle,`Vague ${fight.wave}`);
    uiText(uiFight.waveInfo,`${fight.remaining} ennemi${fight.remaining>1?'s':''}`);
  }
  uiText(uiFight.score,uiNumber(fight.score));
  uiText(uiFight.streak,fight.streak>1?`Série ×${fight.streak}`:'');

  const counting=state==='preparation'&&!fight.waitingNav&&fight.countdown>0;
  uiFight.countdown.hidden=!counting;
  if(counting)uiText(uiFight.countdown,String(Math.ceil(fight.countdown)));
  uiFight.hint.hidden=state!=='preparation';

  const banner=now<uiFightTimers.banner?Math.min(1,(now-uiFightTimers.bannerStart)*5,(uiFightTimers.banner-now)*2.5):0;
  uiStyleValue(uiFight.banner,'opacity',dead?'0':banner.toFixed(2));
  uiStyleValue(uiFight.hit,'opacity',now<uiFightTimers.hit?'1':'0');
  uiStyleValue(uiFight.gain,'opacity',now<uiFightTimers.gain?Math.min(1,(uiFightTimers.gain-now)*2.5).toFixed(2):'0');
  uiStyleValue(uiFight.toast,'opacity',now<uiFightTimers.toast?Math.min(1,(uiFightTimers.toast-now)*2).toFixed(2):'0');

  if(weapons){
    const fov=(Game.camera?Game.camera.fov:72)*Math.PI/360;
    const gap=Math.round(4+Math.min(90,Math.tan(Math.max(0,weapons.spread||0))/Math.tan(fov)*window.innerHeight/2));
    if(uiFight.cross.uiGap!==gap){
      uiFight.cross.uiGap=gap;
      uiCrossLines[0].style.top=`${-gap-8}px`;
      uiCrossLines[1].style.top=`${gap}px`;
      uiCrossLines[2].style.left=`${-gap-8}px`;
      uiCrossLines[3].style.left=`${gap}px`;
    }
    uiStyleValue(uiFight.cross,'opacity',(1-clamp(weapons.aiming||0,0,1)).toFixed(2));
    uiFight.reload.hidden=!weapons.reloading;
    if(weapons.reloading)uiStyleValue(uiFight.reloadFill,'transform',`scaleX(${clamp(weapons.reloadProgress,0,1).toFixed(3)})`);
  }

  const flash=clamp((uiFightTimers.hurt-now)/.7,0,1);
  const low=health<30?.8+.18*Math.sin(now*6):0;
  uiStyleValue(uiFight.vignette,'opacity',(dead?1:Math.min(1,Math.max(flash*.75,low))).toFixed(2));
  for(const item of uiDirections){
    const left=item.until-now;
    if(left<=0||dead){uiStyleValue(item.element,'opacity','0');continue;}
    const dx=item.x-player.pos.x,dz=item.z-player.pos.z;
    const sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
    const angle=Math.atan2(dx*cos+dz*sin,dx*sin-dz*cos);
    uiStyleValue(item.element,'transform',`rotate(${angle.toFixed(3)}rad)`);
    uiStyleValue(item.element,'opacity',Math.min(1,left).toFixed(2));
  }
}

if(window.STATION.combat)window.STATION.combat.onEvent(uiFightEvent);
uiFight.replay.addEventListener('click',()=>{
  if(window.STATION.audio)window.STATION.audio.start();
  window.STATION.combat.restart();
  uiRefresh();
  playerRequestLock();
});
uiFight.quit.addEventListener('click',()=>{
  window.STATION.combat.stop();
  uiRefresh();
  playerRequestLock();
});
uiFight.end.addEventListener('keydown',(event)=>{if(event.code!=='Escape')event.stopPropagation();});
window.addEventListener('station:combat-fin',uiRefresh);

function uiRefresh(){
  if(!Game.paused)uiHasExplored=true;
  const fight=window.STATION.combat;
  const fighting=!!fight&&fight.state!=='arret';
  const over=fighting&&fight.state==='mort'&&(fight.deathDone||Game.paused);
  const show=Game.paused&&!player.freeView&&!over;
  const inGame=!Game.paused&&!player.freeView;
  uiMenu.hidden=!show;
  uiMenu.setAttribute('aria-hidden',String(!show));
  uiText(uiExplore,fighting?'Reprendre le combat':uiHasExplored?'Reprendre':'Explorer la station');
  uiCombat.hidden=!fight;
  uiText(uiCombat,fighting?'Quitter le combat':'Mode combat');
  uiTeleportSection.hidden=fighting;
  uiFightStatus.hidden=!fighting;
  if(fighting&&show)uiText(uiFightStatus,`Combat en pause · ${fight.wave?`vague ${fight.wave}`:'préparation'} · ${uiNumber(fight.score)} points · santé ${Math.ceil(fight.health)}`);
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
  uiReticle.hidden=!inGame||fighting;
  uiFightRefresh(inGame,fighting,over);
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
  const fight=window.STATION.combat;
  if(!fight)return;
  if(fight.state!=='arret'){
    fight.stop();
    uiHasExplored=true;
    uiRefresh();
    return;
  }
  if(window.STATION.audio)window.STATION.audio.start();
  fight.start();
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
