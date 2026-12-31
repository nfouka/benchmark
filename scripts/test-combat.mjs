import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

// Teste le mode combat avec de faux zombies et de fausses armes conformes au contrat.
const started=Date.now();
const captures=path.resolve('essais');
await mkdir(captures,{recursive:true});
const failures=[];
const errors=[];
const report={};
const check=(ok,message)=>{if(!ok)failures.push(message);};
let browser;

function installFakes(){
  const S=window.STATION;
  const deaths=[],attacks=[],voices=[],events=[];
  const spawns=[];
  const body=new THREE.CapsuleGeometry(.28,1.1,4,10);
  const eye=new THREE.BoxGeometry(.06,.04,.02);
  const skin=new THREE.MeshStandardMaterial({color:0x56665a,emissive:0x111a12});
  const glow=new THREE.MeshBasicMaterial({color:0xffc04a});
  const zombies={
    list:[],
    get aliveCount(){return this.list.filter((z)=>!z.dead).length;},
    spawn(type,pos,opts){
      const mesh=new THREE.Group();
      const trunk=new THREE.Mesh(body,skin);
      trunk.position.y=.85;
      mesh.add(trunk);
      for(const x of [-.09,.09]){const e=new THREE.Mesh(eye,glow);e.position.set(x,1.55,-.27);mesh.add(e);}
      mesh.traverse((o)=>{o.userData.noReflect=true;});
      if(type==='massif')mesh.scale.set(1.4,1.15,1.4);
      mesh.position.copy(pos);
      S.Game.scene.add(mesh);
      const health=(type==='massif'?300:type==='rapide'?60:100)*opts.healthMul;
      const z={type,pos:mesh.position,health,maxHealth:health,dead:false,mesh};
      this.list.push(z);
      // contrôle indépendant : distance, champ de la caméra, obstacle, accessibilité
      const camera=S.Game.camera;
      camera.updateMatrixWorld();
      const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const inView=[.3,1,1.6].some((h)=>{
        const point=new THREE.Vector3(pos.x,pos.y+h,pos.z);
        if(!frustum.containsPoint(point))return false;
        const dir=point.clone().sub(camera.position);
        return !S.raycastWorld(camera.position,dir,dir.length()-.2);
      });
      spawns.push({type,wave:S.combat.wave,distance:pos.distanceTo(S.player.pos),inView,path:S.nav.distance(pos),level:S.LEVEL_Y.indexOf(pos.y),own:S.player.level,speedMul:opts.speedMul,healthMul:opts.healthMul});
      return z;
    },
    clear(){for(const z of this.list)S.Game.scene.remove(z.mesh);this.list.length=0;},
    raycast(){return null;},
    damage(z,amount,zone){
      if(z.dead)return {killed:false,zone};
      z.health-=amount;
      if(z.health<=0){
        z.dead=true;
        S.Game.scene.remove(z.mesh);
        this.list.splice(this.list.indexOf(z),1);
        for(const cb of deaths)cb(z,{zone});
      }
      return {killed:z.dead,zone};
    },
    onDeath(cb){deaths.push(cb);},
    onAttack(cb){attacks.push(cb);},
    onVoice(cb){voices.push(cb);}
  };
  const make=(id,nom,magSize,reserveMax)=>({id,nom,mag:magSize,magSize,reserve:Math.floor(reserveMax/2),reserveMax,unlocked:false});
  const weapons={
    list:[make('pistolet','Pistolet',12,96),make('fusil','Fusil d’assaut',30,180),make('pompe','Fusil à pompe',6,36)],
    index:0,enabled:false,reloading:false,reloadProgress:0,spread:.02,aiming:0,
    get current(){return this.list[this.index];},
    setEnabled(v){this.enabled=!!v;},
    select(i){if(this.list[i]&&this.list[i].unlocked){this.index=i;this.send('change');}},
    reload(){this.reloading=true;this.reloadProgress=0;this.send('rechargement');},
    reset(){for(const w of this.list){w.mag=w.magSize;w.reserve=Math.floor(w.reserveMax/2);w.unlocked=w.id==='pistolet';}this.index=0;this.reloading=false;},
    addAmmo(id,n){const w=this.list.find((x)=>x.id===id);const add=Math.min(n,w.reserveMax-w.reserve);w.reserve+=add;return add;},
    onEvent(cb){events.push(cb);},
    send(name,data){for(const cb of events)cb(name,data);}
  };
  S.zombies=zombies;
  S.weapons=weapons;
  S.effects={blood(){},impact(){},clear(){}};
  window.__fake={spawns,attack:(z,d)=>attacks.forEach((cb)=>cb(z,d)),voice:(z,n)=>voices.forEach((cb)=>cb(z,n))};
  // fait avancer le jeu jusqu'à une condition (temps simulé)
  window.__until=(test,seconds,each)=>{
    for(let i=0;i<seconds*20;i++){
      if(test())return true;
      S.Game.paused=false;
      S.step(.05,1);
      if(each)each(i);
    }
    return test();
  };
  window.__killAll=(zone='torse')=>{for(const z of [...zombies.list])zombies.damage(z,1e6,zone);};
}

// boîtes visibles de l'interface : hors écran ou superposées
function layoutProblems(){
  const visible=(e)=>{
    for(let n=e;n&&n!==document.body;n=n.parentElement){
      const style=getComputedStyle(n);
      if(n.hidden||style.display==='none'||Number(style.opacity)<.05)return false;
    }
    return true;
  };
  const ids=['uf-wave','uf-score','uf-health','uf-ammo','ui-level','uf-banner-title','uf-banner-sub','uf-countdown','uf-hint','uf-toast','uf-reload','uf-gain','ui-message','ui-fps'];
  const boxes=[];
  for(const id of ids){
    const element=document.getElementById(id);
    if(!element||!visible(element))continue;
    let rect=element.getBoundingClientRect();
    if(getComputedStyle(element).left==='0px'&&rect.width>=innerWidth-1||id.startsWith('uf-banner')){
      const range=document.createRange();
      range.selectNodeContents(element);
      rect=range.getBoundingClientRect();
    }
    if(rect.width&&rect.height)boxes.push({id,rect});
  }
  const problems=[];
  for(const {id,rect} of boxes)if(rect.left<-.5||rect.top<-.5||rect.right>innerWidth+.5||rect.bottom>innerHeight+.5)problems.push(`${id} hors écran`);
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
    const a=boxes[i].rect,b=boxes[j].rect;
    if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)problems.push(`${boxes[i].id} chevauche ${boxes[j].id}`);
  }
  for(const selector of ['.ui-menu-panel','.uf-end-panel']){
    const panel=document.querySelector(selector);
    if(!visible(panel))continue;
    const rect=panel.getBoundingClientRect();
    if(panel.scrollHeight>panel.clientHeight+1||rect.bottom>innerHeight+.5||rect.top<-.5)problems.push(`${selector} déborde (${panel.scrollHeight}/${panel.clientHeight})`);
  }
  if(document.documentElement.scrollHeight>innerHeight+1||document.documentElement.scrollWidth>innerWidth+1)problems.push('défilement de page');
  return problems;
}

try{
  browser=await puppeteer.launch({
    executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless:true,
    args:['--no-sandbox','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage','--force_high_performance_gpu','--autoplay-policy=no-user-gesture-required']
  });
  const page=await browser.newPage();
  await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{const text=message.text();if(message.type()==='error'||((message.type()==='warn'||message.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(text)))errors.push(text);});
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?quality=MOYENNE&dynres=0`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.combat&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  await page.evaluate(()=>{window.STATION.Game.renderPaused=true;localStorage.removeItem('verrière.combat.record');window.STATION.combat.best=0;});
  await page.evaluate(installFakes);
  await page.addScriptTag({content:`window.__layout=${layoutProblems.toString()}`});

  const sizes=[[1280,720],[1920,1080],[1024,640]];
  const shoot=async(name,list=[[1280,720]],keepPaused=false,wait=350,before=null)=>{
    for(const [width,height] of sizes){
      await page.setViewport({width,height,deviceScaleFactor:1});
      await page.evaluate((paused)=>{const S=window.STATION;S.Game.paused=paused;S.Game.renderPaused=false;S.ui.refresh();},keepPaused);
      if(before)await page.evaluate(before);
      await new Promise((resolve)=>setTimeout(resolve,list.some((s)=>s[0]===width)?wait:80));
      const problems=await page.evaluate(()=>window.__layout());
      for(const problem of problems)failures.push(`${name} ${width}×${height} : ${problem}`);
      if(list.some((s)=>s[0]===width))await page.screenshot({path:path.join(captures,`${name}-${width}.png`)});
      await page.evaluate(()=>{window.STATION.Game.renderPaused=true;});
    }
    await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
  };

  // position de visite à retrouver après le combat
  const visit=await page.evaluate(()=>{
    const S=window.STATION;
    S.teleportTo(2);
    S.player.pos.set(-20,-14,6);
    S.player.yaw=1.1;
    return {pos:S.player.pos.toArray(),yaw:S.player.yaw,sources:S.audio.sourceCount};
  });
  await page.evaluate(()=>window.STATION.ui.refresh());
  await shoot('menu',[[1280,720],[1024,640]],true);
  await page.click('#ui-combat');
  const begun=await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.paused=false;
    S.audio.start();
    return {state:S.combat.state,mode:S.Game.mode,level:S.player.level,health:S.combat.health,weapons:S.weapons.enabled,locked:S.weapons.list.map((w)=>w.unlocked)};
  });
  check(begun.state==='preparation'&&begun.mode==='combat'&&begun.level===1&&begun.health===100&&begun.weapons,`démarrage incorrect ${JSON.stringify(begun)}`);
  check(String(begun.locked)==='true,false,false','armes verrouillées au départ');
  await page.waitForFunction(()=>window.STATION.audio.ctx&&window.STATION.audio.ctx.state==='running',{timeout:5000});

  const navStart=Date.now();
  check(await page.evaluate(()=>window.__until(()=>window.STATION.combat.countdown<2.5&&!window.STATION.combat.waitingNav,150)),'navigation jamais prête');
  report.preparationMs=Date.now()-navStart;
  await shoot('preparation');
  check(await page.evaluate(()=>window.__until(()=>window.STATION.combat.state==='vague',8)),'vague 1 jamais lancée');

  await shoot('annonce',[[1280,720],[1024,640]]);

  // quatre vagues : on abat les ennemis au fur et à mesure
  const waves=[];
  for(let wave=1;wave<=4;wave++){
    const result=await page.evaluate((wave)=>{
      const S=window.STATION,F=window.__fake;
      const first=F.spawns.length;
      const unlocked=S.weapons.list.map((w)=>w.unlocked);
      const pickups=S.combat.pickups.map((p)=>S.nav.distance(p.pos));
      const scoreBefore=S.combat.score;
      window.__until(()=>S.zombies.aliveCount>=3,30);
      let maxAlive=0;
      const done=window.__until(()=>S.combat.state==='pause-vague',150,(i)=>{
        maxAlive=Math.max(maxAlive,S.zombies.aliveCount);
        if(i%50===49)window.__killAll(i%100===99?'tete':'torse');
      });
      const list=F.spawns.slice(first);
      return {wave,done,unlocked,pickups,maxAlive,gained:S.combat.score-scoreBefore,count:list.length,
        types:list.reduce((o,s)=>(o[s.type]=(o[s.type]||0)+1,o),{}),speedMul:list[0]&&list[0].speedMul,healthMul:list[0]&&list[0].healthMul};
    },wave);
    waves.push(result);
    check(result.done,`vague ${wave} non terminée`);
    check(result.pickups.length>=2&&result.pickups.every(Number.isFinite),`vague ${wave} : objets absents ou inaccessibles (${result.pickups})`);
    if(wave<4){
      check(await page.evaluate(()=>window.__until(()=>window.STATION.combat.state==='vague',12)),`reprise après la vague ${wave}`);
    }
  }
  report.waves=waves.map(({pickups,...w})=>({...w,pickups:pickups.length}));
  check(waves.every((w,i)=>!i||w.count>waves[i-1].count&&w.healthMul>waves[i-1].healthMul&&w.speedMul>waves[i-1].speedMul),'difficulté non croissante');
  check(!waves[0].types.rapide&&!waves[0].types.massif&&waves[1].types.rapide>0&&!waves[1].types.massif&&waves[2].types.massif>0,'arrivée des types');
  check(String(waves[1].unlocked)==='true,true,false'&&String(waves[2].unlocked)==='true,true,true','déblocage des armes');

  const spawnStats=await page.evaluate(()=>{
    const list=window.__fake.spawns;
    return {total:list.length,minDistance:Math.min(...list.map((s)=>s.distance)),inView:list.filter((s)=>s.inView).length,
      unreachable:list.filter((s)=>!Number.isFinite(s.path)).length,maxPath:Math.max(...list.map((s)=>s.path)),
      sameLevel:list.filter((s)=>s.level===s.own).length,near:list.filter((s)=>Math.abs(s.level-s.own)<=1).length};
  });
  report.spawns=spawnStats;
  check(spawnStats.minDistance>=12,`apparition trop proche : ${spawnStats.minDistance}`);
  check(spawnStats.inView===0,`${spawnStats.inView} apparitions à la vue du joueur`);
  check(spawnStats.unreachable===0,`${spawnStats.unreachable} apparitions inaccessibles`);
  check(spawnStats.sameLevel/spawnStats.total>.4&&spawnStats.near/spawnStats.total>.85,'répartition des niveaux');

  // plafond de 24 ennemis vivants à une vague avancée
  const cap=await page.evaluate(()=>{
    const S=window.STATION;
    S.combat.wave=9;
    window.__until(()=>S.combat.state==='vague',12);
    let max=0;
    window.__until(()=>false,45,()=>{max=Math.max(max,S.zombies.aliveCount);});
    return {max,remaining:S.combat.remaining,wave:S.combat.wave};
  });
  report.cap=cap;
  check(cap.max===24,`plafond d’ennemis : ${cap.max}`);

  // score : tête, série et bonus
  const score=await page.evaluate(()=>{
    const S=window.STATION;
    window.__until(()=>false,5);
    const a=S.zombies.list.find((z)=>z.type==='marcheur');
    let before=S.combat.score;
    S.zombies.damage(a,1e6,'tete');
    const head=S.combat.score-before;
    const b=S.zombies.list.find((z)=>z.type==='marcheur');
    before=S.combat.score;
    S.zombies.damage(b,1e6,'torse');
    return {head,second:S.combat.score-before,streak:S.combat.streak,kills:S.combat.kills,heads:S.combat.headshots};
  });
  report.score=score;
  check(score.head===150&&score.second===110&&score.streak===2,`score ${JSON.stringify(score)}`);

  // vue d'une vague en cours, ennemis placés devant le joueur
  await page.evaluate(()=>{
    const S=window.STATION;
    S.teleportTo(1);
    S.zombies.list.slice(0,4).forEach((z,i)=>{z.pos.set(22.5-i*2.2,-7,-2.2+i*1.5);z.mesh.rotation.y=-Math.PI/2;});
    const z=S.zombies.list[0];
    S.weapons.spread=.035;
    window.__fake.spawns.length;
    S.weapons.send('tir');
    S.weapons.send('touche',{z,zone:'tete',killed:false,point:z.pos});
    S.zombies.damage(S.zombies.list[5],1e6,'tete');
    S.step(.05,1);
  });
  await shoot('vague',[[1280,720],[1920,1080],[1024,640]]);
  // marque de touche, tête, mort et message de ramassage, captés au vif
  await shoot('touche',[[1280,720]],false,60,()=>{
    const S=window.STATION,z=S.zombies.list[0];
    S.weapons.send('touche',{z,zone:'tete',killed:true,point:z.pos});
    S.zombies.damage(S.zombies.list[S.zombies.list.length-1],1e6,'tete');
    S.weapons.send('tir');
  });
  await page.evaluate(()=>{
    const S=window.STATION,p=S.player;
    S.Game.paused=false;
    window.__fake.attack({pos:{x:p.pos.x,y:p.pos.y,z:p.pos.z+2}},18);
    window.__fake.attack({pos:{x:p.pos.x-3,y:p.pos.y,z:p.pos.z}},14);
    S.step(.05,1);
  });
  await shoot('coup');
  await page.evaluate(()=>{const S=window.STATION;S.Game.paused=false;S.combat.damagePlayer(48,{x:S.player.pos.x,z:S.player.pos.z-4});S.step(.05,4);});
  await shoot('sante-basse',[[1920,1080]]);
  await page.evaluate(()=>{const S=window.STATION;S.weapons.select(1);S.weapons.list[1].mag=4;S.Game.paused=false;S.weapons.reload();S.weapons.reloadProgress=.6;S.step(.05,2);});
  await shoot('rechargement',[[1280,720],[1024,640]]);
  await page.evaluate(()=>{window.STATION.weapons.reloading=false;});

  // régénération jusqu'à 40 après 6 s sans coup
  const regen=await page.evaluate(()=>{
    const S=window.STATION;
    window.__killAll();
    S.zombies.clear();
    S.combat.health=12;
    S.combat.damagePlayer(2);
    window.__until(()=>false,5.5,()=>S.zombies.clear());
    const before=S.combat.health;
    window.__until(()=>false,12,()=>S.zombies.clear());
    return {before,after:S.combat.health};
  });
  report.regen=regen;
  check(regen.before===10&&Math.abs(regen.after-40)<.01,`régénération ${JSON.stringify(regen)}`);

  // objets : ramassés seulement s'ils servent
  const pickup=await page.evaluate(()=>{
    const S=window.STATION;
    const out={};
    const place=(kind)=>{
      window.__until(()=>S.combat.pickups.some((p)=>p.kind===kind),40,(i)=>{
        S.zombies.clear();
        if(i%20===0&&S.combat.state==='vague'){for(const w of S.weapons.list){w.mag=w.magSize;}}
        if(S.combat.state==='pause-vague')S.combat.health=Math.min(S.combat.health,50);
      });
      return S.combat.pickups.find((p)=>p.kind===kind);
    };
    for(const kind of ['soins','munitions']){
      const item=place(kind);
      if(!item){out[kind]='absent';continue;}
      S.combat.health=100;
      for(const w of S.weapons.list)w.reserve=w.reserveMax;
      const stand=()=>{S.Game.paused=false;S.player.pos.copy(item.pos);S.player.level=S.LEVEL_Y.indexOf(item.pos.y);S.step(.01,1);};
      stand();
      const ignored=item.active;
      if(kind==='soins')S.combat.health=30;else for(const w of S.weapons.list)w.reserve=0;
      stand();
      out[kind]={ignored,taken:!item.active,health:Math.round(S.combat.health),reserve:S.weapons.list[0].reserve};
    }
    // expiration
    const last=S.combat.pickups[0];
    if(last){S.player.pos.set(28,-7,0);S.player.level=1;last.age=last.life-.02;S.Game.paused=false;S.step(.05,1);out.expired=!last.active;}
    return out;
  });
  report.pickup=pickup;
  check(pickup.soins.ignored&&pickup.soins.taken&&pickup.soins.health===65,`trousse ${JSON.stringify(pickup.soins)}`);
  check(pickup.munitions.ignored&&pickup.munitions.taken&&pickup.munitions.reserve===24,`munitions ${JSON.stringify(pickup.munitions)}`);
  check(pickup.expired!==false,'objet non expiré');

  // à bord d'une rame : plus d'apparitions, vague suspendue
  const aboard=await page.evaluate(()=>{
    const S=window.STATION;
    window.__until(()=>S.combat.state==='vague',15,()=>S.zombies.clear());
    S.player.train='essai';
    const before=window.__fake.spawns.length;
    const wave=S.combat.wave;
    window.__until(()=>false,6);
    const result={spawned:window.__fake.spawns.length-before,sameWave:S.combat.wave===wave,state:S.combat.state};
    S.player.train=null;
    S.teleportTo(1);
    return result;
  });
  report.aboard=aboard;
  check(aboard.spawned===0&&aboard.sameWave&&aboard.state==='vague',`à bord ${JSON.stringify(aboard)}`);

  // objets lisibles pendant une panne de courant
  await page.evaluate(()=>{
    const S=window.STATION;
    S.zombies.clear();
    window.__until(()=>S.combat.state==='vague',15,()=>S.zombies.clear());
    S.ui.setBrightness(0);
    S.teleportTo(1);
    S.player.pitch=-.35;
    S.combat.health=60;
    for(let i=S.combat.pickups.length-1;i>=0;i--)S.combat.pickups[i].age=S.combat.pickups[i].life;
    S.step(.01,1);
    for(const w of S.weapons.list)w.reserve=w.reserveMax;
    S.zombies.spawn('massif',new THREE.Vector3(24.5,-7,0),{speedMul:1,healthMul:1});
    const z=S.zombies.list[S.zombies.list.length-1];
    window.__until(()=>S.combat.pickups.length>0,1,()=>{if(!z.dead){S.zombies.damage(z,1e6,'torse');}});
    S.zombies.clear();
    const item=S.combat.pickups[0];
    if(item){item.pos.set(25.2,-7,.5);item.root.position.set(25.2,-6.55,.5);item.life=60;item.age=0;}
    S.step(.05,4);
  });
  await shoot('panne');
  await page.evaluate(()=>window.STATION.ui.setBrightness(.8));

  // son : niveaux et durées des tampons, rendu hors ligne d'une rafale, voix
  const sound=await page.evaluate(async()=>{
    const S=window.STATION,A=S.combatAudio;
    const buffers={};
    for(const [name,value] of Object.entries(A.buffers)){
      (Array.isArray(value)?value:[value]).forEach((buffer,i)=>{
        const data=buffer.getChannelData(0);
        let peak=0,sum=0,finite=true;
        for(const v of data){peak=Math.max(peak,Math.abs(v));sum+=v*v;if(!Number.isFinite(v))finite=false;}
        buffers[Array.isArray(value)?`${name}#${i}`:name]={peak:+peak.toFixed(2),rms:+Math.sqrt(sum/data.length).toFixed(3),s:+buffer.duration.toFixed(2),finite};
      });
    }
    const burst=async(name)=>{
      const rate=S.audio.ctx.sampleRate;
      const ctx=new OfflineAudioContext(1,rate*2,rate);
      const chain=ctx.createGain();chain.gain.value=A.output.gain.value*S.audio.buses.effets.gain.value*S.audio.master.gain.value;
      const comp=ctx.createDynamicsCompressor();
      for(const key of ['threshold','knee','ratio','attack','release'])comp[key].value=S.audio.compressor[key].value;
      chain.connect(comp);comp.connect(ctx.destination);
      for(let i=0;i<10;i++){const src=ctx.createBufferSource();src.buffer=A.buffers[name];src.connect(chain);src.start(i*.1);}
      const out=(await ctx.startRendering()).getChannelData(0);
      let peak=0,clipped=0;
      for(const v of out){peak=Math.max(peak,Math.abs(v));if(Math.abs(v)>=.99)clipped++;}
      return {peak:+peak.toFixed(2),clipped};
    };
    const bursts={pistolet:await burst('pistolet'),fusil:await burst('fusil'),pompe:await burst('pompe')};
    S.Game.paused=false;
    S.combat.health=20;
    const zombie={type:'rapide',pos:S.player.pos.clone().add(new THREE.Vector3(4,0,0))};
    for(let i=0;i<20;i++)window.__fake.voice(zombie,i%3?'grogne':'attaque');
    const voices=A.voiceCount;
    let live=0;
    for(let i=0;i<20;i++){S.weapons.send('tir');S.step(.05,2);live=Math.max(live,A.playing);}
    return {buffers,bursts,voices,live,on:A.on,master:S.audio.master.gain.value,sources:S.audio.sourceCount};
  });
  await new Promise((resolve)=>setTimeout(resolve,250));
  sound.analyser=await page.evaluate(()=>window.STATION.audio.measure());
  report.sound=sound;
  check(Object.values(sound.buffers).every((b)=>b.finite&&b.peak>0&&b.peak<=.86),'tampon sonore invalide');
  check(Object.values(sound.bursts).every((b)=>b.clipped===0),'saturation à 10 tirs par seconde');
  check(sound.voices===5,`voix simultanées : ${sound.voices}`);
  check(sound.sources<=32,'plus de 32 sources');

  // menu en pause
  await page.evaluate(()=>{const S=window.STATION;S.setPaused(true);S.ui.refresh();});
  const pause=await page.evaluate(()=>({resume:document.getElementById('ui-explore').textContent,quit:document.getElementById('ui-combat').textContent,teleport:document.getElementById('ui-teleport-section').hidden,hud:document.getElementById('ui-fight').hidden}));
  check(pause.resume==='Reprendre le combat'&&pause.quit==='Quitter le combat'&&pause.teleport&&pause.hud,`menu en pause ${JSON.stringify(pause)}`);
  await shoot('pause',[[1280,720],[1024,640]],true);

  // mort, écran de fin, record
  const death=await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.paused=false;
    S.weapons.send('tir');
    S.combat.damagePlayer(500,{x:0,z:0});
    const state=S.combat.state;
    const early=!document.getElementById('ui-end').hidden;
    for(let i=0;i<30;i++)S.step(.05,1,true);
    S.ui.refresh();
    const score=S.combat.score;
    S.combat.damagePlayer(10);
    return {state,early,score,best:S.combat.best,stored:Number(localStorage.getItem('verrière.combat.record')),end:!document.getElementById('ui-end').hidden,menu:!document.getElementById('ui-menu').hidden,paused:S.Game.paused,weapons:S.weapons.enabled,health:S.combat.health,
      text:document.getElementById('ui-end').textContent.replace(/\s+/g,' ').trim()};
  });
  report.death=death;
  check(death.state==='mort'&&death.end&&!death.menu&&death.paused&&!death.weapons&&death.health===0,`mort ${JSON.stringify(death)}`);
  check(death.score>0&&death.best===death.score&&death.stored===death.score,'meilleur score non enregistré');
  await shoot('fin',[[1280,720],[1920,1080],[1024,640]],true);

  await page.click('#ui-end-replay');
  const replay=await page.evaluate(()=>{
    const S=window.STATION,c=S.combat;
    return {state:c.state,health:c.health,score:c.score,wave:c.wave,kills:c.kills,best:c.best,zombies:S.zombies.list.length,pickups:c.pickups.length,enabled:S.player.enabled,end:!document.getElementById('ui-end').hidden,level:S.player.level};
  });
  report.replay=replay;
  check(replay.state==='preparation'&&replay.health===100&&replay.score===0&&replay.wave===0&&replay.kills===0&&replay.best===death.score&&replay.zombies===0&&replay.pickups===0&&replay.enabled&&!replay.end&&replay.level===1,`rejouer ${JSON.stringify(replay)}`);

  // seconde mort, plus faible : le record reste, puis retour à la visite
  await page.evaluate(()=>{
    const S=window.STATION;
    window.__until(()=>S.combat.state==='vague',20);
    window.__until(()=>false,3);
    S.combat.damagePlayer(500);
    for(let i=0;i<30;i++)S.step(.05,1,true);
    S.ui.refresh();
  });
  const second=await page.evaluate(()=>({best:window.STATION.combat.best,newBest:window.STATION.combat.newBest}));
  check(second.best===death.score&&!second.newBest,`record écrasé ${JSON.stringify(second)}`);
  await page.click('#ui-end-quit');
  const back=await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.paused=false;
    S.step(.05,20);
    return {mode:S.Game.mode,state:S.combat.state,pos:S.player.pos.toArray(),yaw:S.player.yaw,enabled:S.player.enabled,
      hud:document.getElementById('ui-fight').hidden,end:document.getElementById('ui-end').hidden,reticle:!document.getElementById('ui-reticle').hidden,
      zombies:S.zombies.list.length,pickups:S.combat.pickups.length,sounds:S.combatAudio.playing,soundOn:S.combatAudio.on,weapons:S.weapons.enabled};
  });
  report.back=back;
  check(back.mode==='visite'&&back.state==='arret'&&back.hud&&back.end&&back.reticle&&back.enabled&&!back.weapons,`retour ${JSON.stringify(back)}`);
  check(back.zombies===0&&back.pickups===0&&back.sounds===0&&!back.soundOn,'restes du combat en visite');
  check(back.pos.every((v,i)=>Math.abs(v-visit.pos[i])<.3)&&Math.abs(back.yaw-visit.yaw)<.01,`position non restaurée ${back.pos} / ${visit.pos}`);
  const silent=await page.evaluate(()=>{
    const S=window.STATION;
    const zombie={type:'massif',pos:S.player.pos.clone()};
    window.__fake.voice(zombie,'grogne');
    S.weapons.send('tir');
    S.combat.damagePlayer(10);
    S.step(.05,10);
    return {playing:S.combatAudio.playing,health:S.combat.health};
  });
  check(silent.playing===0,'son de combat en visite');
  // quitter depuis le menu en pause (comme Échap : le verrou de la souris est rendu d'abord)
  const pauseGame=()=>page.evaluate(async()=>{const S=window.STATION;if(document.pointerLockElement)document.exitPointerLock();await new Promise((r)=>setTimeout(r,250));S.setPaused(true);S.ui.refresh();});
  await pauseGame();
  await page.click('#ui-combat');
  await new Promise((resolve)=>setTimeout(resolve,400));
  await pauseGame();
  await page.click('#ui-combat');
  const quit=await page.evaluate(()=>({mode:window.STATION.Game.mode,button:document.getElementById('ui-combat').textContent,menu:!document.getElementById('ui-menu').hidden}));
  check(quit.mode==='visite'&&quit.button==='Mode combat'&&quit.menu,`quitter depuis la pause ${JSON.stringify(quit)}`);

  if(errors.length)failures.push(...errors);
}catch(error){
  failures.push(`exception : ${error.message}`);
}finally{
  if(browser)await browser.close();
}
console.log(JSON.stringify({status:failures.length?'échec':'réussis',durationMs:Date.now()-started,failures:[...new Set(failures)],report,captures},null,1));
if(failures.length)process.exitCode=1;
