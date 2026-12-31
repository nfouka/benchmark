// IA des zombies : poursuite, séparation, coups, tirs, morts, performance.
import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const started=Date.now();
let browser;
try{
  browser=await puppeteer.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,args:['--no-sandbox','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
  await page.goto(`${pathToFileURL(path.resolve('station-metro.html')).href}?autostart=1&quality=BASSE&dynres=0`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.zombies&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const result=await page.evaluate(async()=>{
    const S=window.STATION,Z=S.zombies,M=S.zombieModels;
    const types=['marcheur','rapide','massif'];
    const failures=[];
    const report={};
    const fail=(text)=>{if(failures.length<40)failures.push(text);};
    S.Game.paused=true;S.Game.renderPaused=true;S.Game.mode='combat';S.input.down.clear();
    await S.nav.ensure();
    const place=async(x,y,z)=>{
      S.player.pos.set(x,y,z);S.player.vel.set(0,0,0);S.player.carry.set(0,0,0);S.player.train=null;
      S.player.onGround=true;S.player.ramp=null;S.player.level=y>-3.5?0:y>-10.5?1:y>-18?2:3;
      for(let i=0;i<2;i++){S.step(.05,10,true);await S.nav.ensure();}
    };
    const attacks=[];
    let badAttack=0;
    const range={marcheur:1.3,rapide:1.35,massif:1.7};
    Z.onAttack((z,damage)=>{
      const distance=Math.hypot(z.pos.x-S.player.pos.x,z.pos.z-S.player.pos.z);
      if(distance>range[z.type]+.01||Math.abs(z.pos.y-S.player.pos.y)>1.2)badAttack++;
      attacks.push({z,type:z.type,damage,distance});
    });
    const pursue=async(label,from,to,maxSeconds)=>{
      Z.clear();
      await place(...to);
      const zombies=types.map((type,i)=>Z.spawn(type,new THREE.Vector3(from[0],from[1],from[2]+i*.8),{}));
      const reached=[null,null,null];
      let outside=0,fallen=0,jumps=0;
      const last=zombies.map((z)=>z.pos.clone());
      attacks.length=0;
      for(let step=0;step<maxSeconds*20;step++){
        S.step(.05,1,true);
        zombies.forEach((z,i)=>{
          if(z.pos.distanceTo(last[i])>1){jumps++;(report[label+"_reap"]||(report[label+"_reap"]=[])).push([types[i],...last[i].toArray().map((v)=>+v.toFixed(1))].join(" "));}
          last[i].copy(z.pos);
          if(z.pos.y<-22.3||(z.pos.y<-14.6&&z.pos.y>-15.4&&Math.abs(z.pos.z)>9.2))fallen++;
          if(Math.abs(z.pos.y+14)<.5&&Math.abs(z.pos.x)<32&&Math.abs(z.pos.z)>8.8)outside++;
          // arrivé = a frappé, ou fait la queue à moins de 2,5 m derrière les autres
          if(reached[i]===null&&(attacks.some((a)=>a.z===z)||(Math.abs(z.pos.y-S.player.pos.y)<.5&&z.pos.distanceTo(S.player.pos)<2.5&&attacks.length>0)))reached[i]=+((step+1)*.05).toFixed(1);
        });
        if(reached.every((t)=>t!==null))break;
      }
      report[label]={arriveeSecondes:reached,reapparitions:jumps,horsQuai:outside,chutes:fallen,
        positions:reached.some((t)=>t===null)?zombies.map((z)=>z.pos.toArray().map((v)=>+v.toFixed(1))):undefined};
      if(reached.some((t)=>t===null))fail(`${label} : joueur non rejoint`);
      if(outside||fallen)fail(`${label} : zombie hors zone`);
    };
    await pursue('quaiA',[24,-14,6],[-24,-14,7.4],70);
    await pursue('mezzanine_vers_quaiA',[10,-7,9],[20,-14,6],120);
    await pursue('quaiB_vers_mezzanine',[5,-22,20],[-28,-7,8],150);
    await pursue('rue_vers_mezzanine_portillons',[36,0,22],[8,-7,9],150);

    // champ recalculé en jeu : le joueur change de niveau et personne n'appelle nav.ensure()
    Z.clear();
    await place(-24,-14,6);
    S.player.pos.set(28,-7,0);S.player.level=1;
    let frames=0;
    for(let i=0;i<30;i++){S.step(.0167,1,true);frames++;}
    while(!S.nav.targetReady&&frames<600){S.step(.0167,1,true);frames++;}
    const late=Z.spawn('rapide',new THREE.Vector3(-20,-14,6),{});
    attacks.length=0;
    let seconds=0;
    while(seconds<70&&!attacks.length){S.step(.05,1,true);seconds+=.05;}
    report.champEnJeu={imagesPourSuivre:frames,premierCoupSecondes:attacks.length?+seconds.toFixed(1):null};
    if(!attacks.length)fail('champ en jeu : joueur non rejoint');

    // séparation : 8 zombies au même endroit
    Z.clear();
    await place(-24,-14,6);
    const crowd=[];
    for(let i=0;i<8;i++)crowd.push(Z.spawn(types[i%3],new THREE.Vector3(-14,-14,6),{}));
    S.step(.05,400,true);
    let minGap=Infinity,minPlayer=Infinity;
    for(let i=0;i<8;i++){
      minPlayer=Math.min(minPlayer,Math.hypot(crowd[i].pos.x-S.player.pos.x,crowd[i].pos.z-S.player.pos.z));
      for(let j=i+1;j<8;j++)minGap=Math.min(minGap,Math.hypot(crowd[i].pos.x-crowd[j].pos.x,crowd[i].pos.z-crowd[j].pos.z));
    }
    report.separation={ecartMin:+minGap.toFixed(2),distanceJoueurMin:+minPlayer.toFixed(2),coups:attacks.length,coupsHorsPortee:badAttack};
    if(minGap<.4)fail(`séparation insuffisante ${minGap}`);
    if(badAttack)fail('coup porté hors de portée');

    // hors de portée : aucun coup
    Z.clear();
    await place(-24,-14,6);
    attacks.length=0;
    const near=Z.spawn('marcheur',new THREE.Vector3(-22.9,-14,6),{});
    let armed=false;
    for(let i=0;i<60&&!armed;i++){S.step(.05,1,true);armed=near.state==='attaque';}
    S.player.pos.set(-28,-14,6);
    S.step(.05,20,true);
    report.esquive={attaqueLancee:armed,coups:attacks.length};
    if(!armed||attacks.length)fail('esquive : attaque absente ou coup à distance');

    // tirs : viser la tête, le torse, la cuisse
    const matrix=new THREE.Matrix4(),point=new THREE.Vector3(),origin=new THREE.Vector3(),dir=new THREE.Vector3();
    const centre=(z,part,local)=>{
      const mesh=M.meshes[z.type].find((m)=>m.userData.zombiePart===part);
      mesh.getMatrixAt(z.slot,matrix);
      if(local)point.set(...local);else mesh.geometry.boundingBox.getCenter(point);
      return point.applyMatrix4(matrix);
    };
    // vrai maillage affiché : un bras devant la tête la masque pour de bon
    const caster=new THREE.Raycaster();
    const ghost=new THREE.Mesh(undefined,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    ghost.matrixAutoUpdate=false;
    const wanted={tete:['tête','mâchoire'],torse:['torse','bassin'],membre:['bras G','bras D','avant-bras G','avant-bras D','cuisses G','cuisses D','mollets G','mollets D','pieds G','pieds D']};
    const drawnAlsoHidden=(z,expected,from,direction)=>{
      caster.set(from,direction);
      let best=Infinity,name='';
      for(const mesh of M.meshes[z.type]){
        ghost.geometry=mesh.geometry;
        mesh.getMatrixAt(z.slot,ghost.matrixWorld);
        const hits=caster.intersectObject(ghost,false);
        if(hits.length&&hits[0].distance<best){best=hits[0].distance;name=mesh.userData.zombiePart;}
      }
      return name!==''&&!wanted[expected].includes(name);
    };
    const shots={};
    Z.clear();
    await place(-24,-14,6);
    for(const type of types){
      const tally={tete:0,torse:0,membre:0,essais:0};
      for(const [state,time] of [['attente',.1],['marche',.3],['marche',.9],['attaque',.3],['attaque',.6]]){
        for(const angle of [0,.8,-1.4,Math.PI]){
          const z=Z.spawn(type,new THREE.Vector3(-18,-14,6),{});
          z.yaw=Math.PI/2+angle;
          z.setState(state);z.speed=state==='marche'?1:0;
          M.animate(z,time);z.stateBlend=1;M.animate(z,0);M.update(0);
          tally.essais++;
          const aim=(target,expected,from)=>{
            origin.copy(from);dir.copy(target).sub(origin).normalize();
            const hit=Z.raycast(origin,dir,60);
            if(hit&&hit.z===z&&hit.zone===expected)tally[expected]++;
            else if(hit&&hit.z===z&&drawnAlsoHidden(z,expected,origin,dir)){tally[expected]++;tally.masques=(tally.masques||0)+1;}
            else (report.rates||(report.rates=[])).push([type,expected,state,time,angle,hit&&hit.zone,hit&&+hit.distance.toFixed(2),+origin.distanceTo(target).toFixed(2)].join(' '));
            return hit;
          };
          const eye=new THREE.Vector3(-24,-12.38,6);
          const head=centre(z,'tête',null).clone();
          aim(head,'tete',eye);
          // torse et cuisse visés du côté dégagé (les bras tendus masquent la face)
          const sy=z.type==='massif'?1.3:z.type==='rapide'?.8:1;
          const chest=centre(z,'torse',[0,.2*sy,0]).clone();
          const back=new THREE.Vector3(Math.sin(z.yaw),0,Math.cos(z.yaw)).multiplyScalar(4).add(chest);
          aim(chest,'torse',back);
          const thigh=centre(z,'mollets G',[0,-.22,0]).clone();
          const side=new THREE.Vector3(-Math.cos(z.yaw),.2,Math.sin(z.yaw)).multiplyScalar(4).add(thigh);
          aim(thigh,'membre',side);
          Z.clear();
        }
      }
      shots[type]=tally;
      for(const zone of ['tete','torse','membre'])if(tally[zone]<tally.essais)fail(`${type} : ${zone} ${tally[zone]}/${tally.essais}`);
    }
    report.tirs=shots;

    // morts
    const vector=new THREE.Vector3();
    const extent=(z)=>{
      let low=Infinity,high=-Infinity;
      for(const mesh of M.meshes[z.type]){
        mesh.getMatrixAt(z.slot,matrix);
        const positions=mesh.geometry.attributes.position;
        for(let i=0;i<positions.count;i++){
          vector.fromBufferAttribute(positions,i).applyMatrix4(matrix);
          if(vector.y<low)low=vector.y;
          if(vector.y>high)high=vector.y;
        }
      }
      return [low-z.pos.y,high-z.pos.y];
    };
    const deaths={};
    let killed=0;
    Z.onDeath(()=>killed++);
    await place(-28,-14,6);
    for(const type of types){
      const stat={basMin:Infinity,basMax:-Infinity,hauteurMax:0,chutes:{},rendus:0};
      for(let n=0;n<10;n++){
        Z.clear();
        const z=Z.spawn(type,new THREE.Vector3(-16+(n%3),-14,6),{});
        S.step(.05,4+n,true);
        const a=n*2.2;
        const answer=Z.damage(z,9999,['tete','torse','membre'][n%3],new THREE.Vector3(Math.cos(a),0,Math.sin(a)),z.pos);
        if(!answer.killed)fail(`${type} non tué`);
        stat.chutes[z.fall]=(stat.chutes[z.fall]||0)+1;
        S.step(.05,50,true);
        const [low,high]=extent(z);
        stat.basMin=Math.min(stat.basMin,low);stat.basMax=Math.max(stat.basMax,low);
        stat.hauteurMax=Math.max(stat.hauteurMax,high-low);
        if(!z.settled)fail(`${type} pas encore au sol`);
        if(low<-.03||low>.06||high-low>=.7)fail(`${type} ${z.fall} mal couché : bas ${low.toFixed(3)} hauteur ${(high-low).toFixed(3)}`);
        S.step(.05,150,true);
        if(!z.active)stat.rendus++;else fail(`${type} instance non rendue`);
      }
      for(const key of ['basMin','basMax','hauteurMax'])stat[key]=+stat[key].toFixed(3);
      deaths[type]=stat;
    }
    report.morts=deaths;
    report.chutesDeclarees=killed;

    // plus de 8 corps : les plus anciens s'enfoncent
    Z.clear();
    const bodies=[];
    for(let i=0;i<12;i++){
      const z=Z.spawn(types[i%3],new THREE.Vector3(-18+i*.9,-14,i%2?5:7),{});
      bodies.push(z);
      Z.damage(z,9999,'torse',new THREE.Vector3(1,0,0),z.pos);
    }
    S.step(.05,70,true);
    report.corpsApres12Morts=Z.corpses.length;
    if(Z.corpses.length>8)fail(`${Z.corpses.length} corps au sol`);

    // performance : 30 zombies, coût ajouté par image
    const measure=()=>{const t=performance.now();S.step(.0167,300,true);return (performance.now()-t)/300;};
    Z.clear();
    await place(-28,-14,6);
    const base=measure();
    for(let i=0;i<30;i++)Z.spawn(types[i%3],new THREE.Vector3(-4+i%10*2.6,-14,4.5+Math.floor(i/10)*1.5),{});
    const loaded=measure();
    report.performance={zombies:Z.aliveCount,msParImage:+(loaded-base).toFixed(3),stationSeule:+base.toFixed(3)};
    if(Z.aliveCount!==30||loaded-base>=2.5)fail('performance 30 zombies');
    Z.clear();
    if(Z.list.length||Z.aliveCount||types.some((t)=>M.active[t].length))fail('clear incomplet');
    return {failures,report};
  });
  if(errors.length)result.failures.push(...errors.slice(0,5));
  console.log(JSON.stringify({status:result.failures.length?'échec':'réussis',failures:result.failures,...result.report,durationMs:Date.now()-started},null,1));
  if(result.failures.length)process.exitCode=1;
}catch(error){
  console.error(`Échec des tests IA : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
