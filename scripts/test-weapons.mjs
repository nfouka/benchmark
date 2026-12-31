// Armes et effets. Lancer : bash ../seul.sh node scripts/test-weapons.mjs
import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

let browser;
try{
  // Tant que 99-main.js n'appelle pas weaponsBuild, on l'insère dans une copie (l'appel est sans effet s'il est doublé).
  const html=await readFile('station-metro.html','utf8');
  await mkdir('essais',{recursive:true});
  await writeFile('essais/arme-test.html',html.replace('await renderPrecompile();','weaponsBuild();await renderPrecompile();'),'utf8');
  browser=await puppeteer.launch({
    executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,
    args:['--no-sandbox','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu']
  });
  const page=await browser.newPage();
  await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',(e)=>errors.push(e.message));
  page.on('console',(m)=>{const t=m.text();if(m.type()==='error'||((m.type()==='warn'||m.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(t)))errors.push(t);});
  await page.goto(`${pathToFileURL(path.resolve('essais/arme-test.html')).href}?autostart=1&dynres=0&quality=HAUTE`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.weapons&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:90000});
  await new Promise((r)=>setTimeout(r,1500));

  const results=await page.evaluate(async()=>{
    const S=window.STATION,W=S.weapons,D=W.debug,G=S.Game;
    const out={};
    const fails=[];
    const check=(ok,message)=>{if(!ok)fails.push(message);};
    const dt=1/60;
    const step=(n)=>S.step(dt,n,true);
    const frame=()=>new Promise((r)=>requestAnimationFrame(()=>r()));
    const gl=G.renderer.getContext();
    const pixel=new Uint8Array(4);
    const renderTime=()=>{const a=performance.now();S.renderFrame(dt,dt);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return performance.now()-a;};
    const median=(list)=>[...list].sort((a,b)=>a-b)[list.length>>1];
    G.paused=true;
    const place=(x,y,z,yaw,pitch)=>{S.teleportTo(y>-3?0:y>-10?1:y>-18?2:3);S.player.pos.set(x,y,z);S.player.safePos.copy(S.player.pos);S.player.yaw=S.player.lastYaw=yaw;S.player.pitch=pitch;S.player.vel.set(0,0,0);S.player.eyeY=y+1.62;};
    const click=()=>{S.input.fire=true;step(1);S.input.fire=false;step(1);};
    const arm=(i)=>{S.input.fire=false;S.input.aim=false;S.effects.clear();W.reset();if(i)W.select(i);step(45);};
    const events={};
    W.onEvent((name)=>{events[name]=(events[name]||0)+1;});

    // --- Visite : rien de visible.
    place(28,-7,3,-Math.PI/2,0);
    step(30);
    const hidden=()=>!D.root.visible&&!S.effects.group.visible&&D.light.intensity===0;
    check(G.mode==='visite'&&hidden(),'visible en mode visite au départ');

    // --- Aucune compilation ni saccade au premier tir.
    await frame();await frame();
    const programsStart=G.renderer.info.programs.length;
    const before=[];
    for(let i=0;i<20;i++){before.push(renderTime());await frame();}
    G.mode='combat';
    step(45);
    const idle=[];
    for(let i=0;i<20;i++){step(1);idle.push(renderTime());await frame();}
    // Premiers tirs comparés aux mêmes tirs rejoués, à chaud.
    const volley=async()=>{
      const times=[];
      for(let weapon=0;weapon<3;weapon++){
        arm(weapon);
        place(28,-7,3,-Math.PI/2,-.5);
        step(2);for(let i=0;i<4;i++){renderTime();await frame();}
        S.input.fire=true;
        for(let i=0;i<8;i++){step(1);times.push(renderTime());await frame();}
        S.input.fire=false;
      }
      return times;
    };
    const shotFrames=await volley(),warmFrames=await volley();
    out.compilation={programmesAvant:programsStart,programmesApres:G.renderer.info.programs.length,
      imageCombatRepos_ms:+median(idle).toFixed(2),imagePremiersTirsMax_ms:+Math.max(...shotFrames).toFixed(2),imageTirsAChaudMax_ms:+Math.max(...warmFrames).toFixed(2),imagePremiersTirsMediane_ms:+median(shotFrames).toFixed(2),imageVisite_ms:+median(before).toFixed(2)};
    check(G.renderer.info.programs.length===programsStart,`shader compilé en jeu (${programsStart} -> ${G.renderer.info.programs.length})`);
    check(Math.max(...shotFrames)<Math.max(...warmFrames)*1.25+12,'saccade au premier tir');

    // --- Munitions et cadence.
    arm(0);
    let w=W.current;
    check(w.id==='pistolet'&&w.mag===12&&w.reserve===48,'munitions de départ');
    S.input.fire=true;step(60);S.input.fire=false;step(2);
    check(w.mag===11,`pistolet semi-automatique : ${12-w.mag} coups en maintenant`);
    arm(0);
    let n=0;for(let i=0;i<30;i++){click();n++;}
    const pistolPerSecond=12-W.current.mag;
    check(pistolPerSecond>=5&&pistolPerSecond<=6,`cadence pistolet ${pistolPerSecond} en 1 s`);
    arm(1);S.input.fire=true;step(60);S.input.fire=false;
    const riflePerSecond=30-W.current.mag;
    check(riflePerSecond>=10&&riflePerSecond<=11,`cadence fusil ${riflePerSecond} en 1 s`);
    arm(2);S.input.fire=true;step(120);S.input.fire=false;
    check(W.current.mag===5,'pompe : un coup par appui');
    arm(2);for(let i=0;i<60;i++)click();
    const pumpPer2s=6-W.current.mag;
    check(pumpPer2s===3,`cadence pompe ${pumpPer2s} en 2 s`);
    W.reset();
    check(W.addAmmo('pistolet',999)===48&&W.list[0].reserve===96&&W.addAmmo('pistolet',5)===0,'addAmmo plafonné');
    out.cadence={pistolet_1s:pistolPerSecond,fusil_1s:riflePerSecond,pompe_2s:pumpPer2s};
    // Chargeur vide : clic à vide puis rechargement.
    arm(0);W.current.mag=0;events.vide=0;click();
    check(events.vide===1&&W.reloading,'vide puis rechargement');

    // --- Rechargements complets.
    out.rechargement={};
    for(let i=0;i<3;i++){
      arm(i);w=W.current;
      w.mag=0;const reserve=w.reserve;
      events.recharge=0;
      check(W.reload(),`reload refusé ${w.id}`);
      let steps=0,last=0,monotone=true;
      while(W.reloading&&steps<600){step(1);steps++;if(W.reloading&&W.reloadProgress<last-1e-9)monotone=false;last=W.reloadProgress;}
      check(w.mag===w.magSize&&w.reserve===reserve-w.magSize&&events.recharge===1&&monotone,`rechargement ${w.id} : ${w.mag}/${w.reserve}`);
      out.rechargement[w.id]=+(steps*dt).toFixed(2);
    }
    // Interrompu : cartouche par cartouche puis tir.
    arm(2);w=W.current;w.mag=1;W.reload();step(100);
    const loaded=w.mag;
    check(loaded>=2&&loaded<6,`pompe en cours de rechargement : ${loaded}`);
    const shotsBefore=events.tir||0,shellsBefore=events.cartouche||0;
    events.cartouche=shellsBefore;
    click();
    for(let i=0;i<90&&(events.tir||0)===shotsBefore;i++)step(1);
    // La cartouche déjà en main est introduite avant le tir.
    const inserted=loaded-1+(events.cartouche||0)-shellsBefore;
    check((events.tir||0)===shotsBefore+1&&!W.reloading&&w.mag===inserted&&inserted<5,`pompe interrompue : mag ${w.mag}, introduites ${inserted}`);
    check(w.reserve===24-inserted,'réserve pompe après interruption');
    out.rechargement.pompeInterrompueApres=inserted;
    // Interrompu par un changement d'arme.
    arm(1);w=W.current;w.mag=4;W.reload();step(50);W.select(0);step(60);
    check(w.mag===4&&w.reserve===90&&!W.reloading&&W.current.id==='pistolet','rechargement fusil annulé par changement');

    // --- Dispersion.
    arm(1);step(30);
    const rest=W.spread;
    S.input.fire=true;step(60);const peak=W.spread;S.input.fire=false;step(90);
    const after=W.spread;
    S.input.aim=true;step(40);const aimed=W.spread;S.input.aim=false;
    out.dispersion_mrad={repos:+(rest*1000).toFixed(1),rafale:+(peak*1000).toFixed(1),retour:+(after*1000).toFixed(1),visee:+(aimed*1000).toFixed(1)};
    check(peak>rest*2.5&&after<rest*1.15&&aimed<rest*.5,'dispersion');

    // --- Visée centrée.
    const project=(model,y,z)=>{
      const v=new THREE.Vector3(0,y,z);
      model.group.localToWorld(v);
      v.applyMatrix4(G.camera.matrixWorldInverse).applyMatrix4(D.view.projectionMatrix);
      return Math.hypot(v.x*640,v.y*360);
    };
    out.visee={};
    for(let i=0;i<3;i++){
      arm(i);place(28,-7,3,-Math.PI/2,0);
      S.input.aim=true;step(60);
      G.scene.updateMatrixWorld(true);
      const model=D.models[i];
      const front=project(model,model.sightY,model.frontZ),back=project(model,model.sightY,model.rearZ);
      out.visee[W.current.id]={avant_px:+front.toFixed(2),arriere_px:+back.toFixed(2),champ:+G.camera.fov.toFixed(1),aiming:W.aiming};
      check(front<2&&back<2&&G.camera.fov<60&&W.aiming>.99,`visée ${W.current.id}`);
      S.input.aim=false;step(60);
      check(Math.abs(G.camera.fov-72)<.2,'champ de vision non restauré');
    }

    // --- Pièces en contact (écart maximal 3 mm), mains enfants de la pièce tenue.
    const limit=.003;
    const piecesOf=(model)=>{
      const list=[];
      model.group.traverse((group)=>{
        for(const p of group.userData.pieces||[]){
          const position=p.mesh.geometry.attributes.position;
          const vertices=[];
          for(let i=p.start;i<p.start+p.count;i++)vertices.push(new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(p.mesh.matrixWorld));
          list.push({name:`${group.name}/${p.name}`,vertices,box:new THREE.Box3().setFromPoints(vertices)});
        }
      });
      return list;
    };
    const tri=new THREE.Triangle(),closest=new THREE.Vector3(),ray=new THREE.Ray(),hit=new THREE.Vector3(),edge=new THREE.Vector3();
    const near=(a,b)=>{
      const grown=b.box.clone().expandByScalar(limit);
      const reach=a.box.clone().expandByScalar(limit);
      const triangles=[];
      for(let i=0;i<b.vertices.length;i+=3){
        const t=new THREE.Box3().setFromPoints([b.vertices[i],b.vertices[i+1],b.vertices[i+2]]);
        if(t.intersectsBox(reach))triangles.push(i);
      }
      for(const v of a.vertices){
        if(!grown.containsPoint(v))continue;
        for(const i of triangles){
          tri.set(b.vertices[i],b.vertices[i+1],b.vertices[i+2]);
          tri.closestPointToPoint(v,closest);
          if(closest.distanceToSquared(v)<=limit*limit)return true;
        }
      }
      // Pièces qui se traversent sans sommet proche : arêtes contre triangles.
      for(let j=0;j<a.vertices.length;j+=3)for(let k=0;k<3;k++){
        const p=a.vertices[j+k],q=a.vertices[j+(k+1)%3];
        const length=edge.subVectors(q,p).length();
        if(length<1e-6)continue;
        ray.set(p,edge.divideScalar(length));
        for(const i of triangles){
          if(ray.intersectTriangle(b.vertices[i],b.vertices[i+1],b.vertices[i+2],false,hit)&&hit.distanceTo(p)<=length)return true;
        }
      }
      return false;
    };
    out.contacts={};
    for(let i=0;i<3;i++){
      arm(i);
      const model=D.models[i];
      if(model.shell){model.shell.position.set(0,-.042,-.035);}
      G.scene.updateMatrixWorld(true);
      const list=piecesOf(model);
      const root=list.map((_,k)=>k);
      const find=(k)=>root[k]===k?k:(root[k]=find(root[k]));
      for(let a=0;a<list.length;a++)for(let b=a+1;b<list.length;b++){
        if(find(a)===find(b))continue;
        if(!list[a].box.clone().expandByScalar(limit).intersectsBox(list[b].box))continue;
        // La cartouche, hors de l'arme, ne doit tenir qu'à la main.
        if(near(list[a],list[b])||near(list[b],list[a]))root[find(a)]=find(b);
      }
      const clusters={};
      list.forEach((p,k)=>{(clusters[find(k)]||(clusters[find(k)]=[])).push(p.name);});
      let groups=Object.values(clusters).sort((a,b)=>b.length-a.length);
      // La cartouche en main forme un ensemble séparé tant qu'elle n'est pas introduite.
      const shellGroup=groups.find((g)=>g.some((name)=>name.startsWith('cartouche/')));
      if(shellGroup&&shellGroup!==groups[0]&&shellGroup.every((name)=>/^(cartouche|main à la cartouche|avant-bras)\//.test(name)))groups=groups.filter((g)=>g!==shellGroup);
      out.contacts[W.list[i].id]={pieces:list.length,ensembles:groups.length,isolees:groups.slice(1).map((g)=>g.slice(0,4))};
      check(groups.length===1,`pièces détachées ${W.list[i].id}`);
      check(model.support.parent===(model.pump||model.body),'main de soutien mal rattachée');
      if(model.magHand)check(model.magHand.parent===model.mag,'main au chargeur mal rattachée');
      if(model.shellHand)check(model.shellHand.parent.parent===model.shell,'main à la cartouche mal rattachée');
    }

    // --- Avant-bras sortant de l'écran (repos, visée, rechargement).
    let worst=-9;
    const armCheck=()=>{
      G.scene.updateMatrixWorld(true);
      D.models[W.index].group.traverse((o)=>{
        if(!o.userData.wrist)return;
        let p=o;while(p&&p.visible)p=p.parent;
        if(p)return;
        const v=new THREE.Vector3(0,-.55,0).applyMatrix4(o.matrixWorld).applyMatrix4(G.camera.matrixWorldInverse);
        if(v.z>-.02)return;
        v.applyMatrix4(D.view.projectionMatrix);
        if(Math.abs(v.x)<1&&v.y>-1)worst=Math.max(worst,v.y);
      });
    };
    for(let i=0;i<3;i++){
      arm(i);armCheck();
      S.input.aim=true;step(40);armCheck();S.input.aim=false;step(30);
      W.current.mag=0;W.reload();
      for(let k=0;k<100&&W.reloading;k++){step(3);armCheck();}
    }
    out.avantBrasVisibleEnBout=worst>-9;
    check(worst===-9,`bout d'avant-bras visible (y=${worst.toFixed(2)})`);

    // --- Impacts sur mur et sol.
    const holes=S.effects.group.children[0];
    const normalOf=(index)=>{
      const m=new THREE.Matrix4();holes.getMatrixAt(index,m);
      return new THREE.Vector3(0,0,1).transformDirection(m);
    };
    arm(0);place(28,-7,3,-Math.PI/2,-1.2);click();step(5);
    const floorNormal=normalOf(0);
    check(S.effects.decals===1&&floorNormal.y>.95,`impact au sol (${S.effects.decals}, ${floorNormal.y.toFixed(2)})`);
    arm(0);place(28,-7,8,Math.PI,.05);click();step(5);
    const wallNormal=normalOf(0);
    check(S.effects.decals===1&&Math.abs(wallNormal.y)<.2,`impact au mur (${S.effects.decals}, ${wallNormal.y.toFixed(2)})`);
    // Les marques se posent sur la surface affichée, pas seulement sur la boîte de collision.
    const meshes=[];
    for(const root of [...G.levels,G.world])root.traverse((o)=>{if(o.isMesh&&!o.material.transparent)meshes.push(o);});
    const caster=new THREE.Raycaster();
    let offset=0,samples=0;
    for(const [x,z,yaw,pitch] of [[28,10.5,Math.PI,.05],[28,10.5,Math.PI-.25,-.05],[28,12.5,Math.PI-.14,-.07],[30,3,Math.PI/2,0],[28,-10,0,.02]]){
      arm(0);place(x,-7,z,yaw,pitch);step(30);click();
      if(!S.effects.decals)continue;
      const m=new THREE.Matrix4();holes.getMatrixAt(0,m);
      const at=new THREE.Vector3().setFromMatrixPosition(m),eye=G.camera.position.clone();
      G.scene.updateMatrixWorld(true);
      caster.set(eye,at.clone().sub(eye).normalize());
      const seen=caster.intersectObjects(meshes,false)[0];
      if(seen){offset=Math.max(offset,Math.abs(seen.distance-at.distanceTo(eye)));samples++;}
    }
    out.marqueSurSurface={tirs:samples,ecartMax_mm:+(offset*1000).toFixed(1)};
    check(samples>=3&&offset<.012,`marque noyée ou flottante (${(offset*1000).toFixed(0)} mm sur ${samples})`);
    arm(1);place(28,-7,8,Math.PI,.05);W.addAmmo('fusil',180);
    for(let r=0;r<4;r++){S.input.fire=true;step(200);S.input.fire=false;W.reload();step(160);}
    out.impacts={marquesMax:S.effects.decals,capacite:holes.instanceMatrix.count};
    check(holes.instanceMatrix.count===80&&S.effects.decals===80,'marques limitées à 80');

    // --- Ennemis simulés.
    const log=[];
    const target={name:'cible'};
    const center=new THREE.Vector3();
    const reused={z:target,zone:'torse',distance:0,point:new THREE.Vector3(),normal:new THREE.Vector3()};
    let zone='torse';
    S.zombies={
      raycast(origin,dir,max){
        const along=center.clone().sub(origin).dot(dir);
        if(along<0||along>max)return null;
        if(reused.point.copy(origin).addScaledVector(dir,along).distanceTo(center)>.6)return null;
        reused.distance=along;reused.zone=zone;reused.normal.copy(dir).negate();
        return reused;
      },
      damage(z,amount,hitZone){log.push({amount,zone:hitZone,z});return {killed:false,zone:hitZone};}
    };
    const touches=[];
    W.onEvent((name,data)=>{if(name==='touche')touches.push({zone:data.zone,z:data.z});});
    const shootAt=(i,z)=>{
      arm(i);place(28,-7,3,-Math.PI/2,0);step(20);
      center.set(25,-7+1.62,3);zone=z;log.length=0;touches.length=0;
      click();
      return log.map((e)=>+e.amount.toFixed(1));
    };
    const head=shootAt(0,'tete'),torso=shootAt(0,'torse'),limb=shootAt(1,'membre'),pellets=shootAt(2,'torse');
    out.degats={pistoletTete:head,pistoletTorse:torso,fusilMembre:limb,pompe:{plombsAuBut:pellets.length,degatsParPlomb:pellets[0]}};
    check(head[0]===85&&torso[0]===34&&limb[0]===15.6&&pellets.length===9&&pellets.every((a)=>a===14)&&touches.length===1,'dégâts');
    check(S.effects.decals===0,'marque sur le décor à travers un ennemi');
    center.set(25,-30,3);
    delete S.zombies;

    // --- Retour en visite.
    G.mode='visite';step(5);
    check(hidden()&&Math.abs(G.camera.fov-72)<.2,'visible après retour en visite');
    S.input.fire=true;const tirs=events.tir;step(20);S.input.fire=false;
    check(events.tir===tirs,'tir en mode visite');

    // --- Coût.
    const stepCost=(mode,firing)=>{
      G.mode=mode;
      const samples=[];
      for(let r=0;r<9;r++){
        if(mode==='combat'){arm(1);place(28,-7,8,Math.PI,0);S.input.fire=firing;}
        const a=performance.now();step(120);samples.push((performance.now()-a)/120);
        S.input.fire=false;
      }
      return median(samples);
    };
    const shot=[];
    G.mode='combat';
    for(let r=0;r<20;r++){arm(2);place(28,-7,8,Math.PI,0);step(20);S.input.fire=true;const a=performance.now();step(1);shot.push(performance.now()-a);S.input.fire=false;}
    out.imageDeTirPompe_ms=+median(shot).toFixed(2);
    const visitCpu=stepCost('visite',false),idleCpu=stepCost('combat',false),fireCpu=stepCost('combat',true);
    const gpu=async(mode)=>{
      G.mode=mode;place(28,-7,3,-Math.PI/2,0);step(60);
      const samples=[];
      for(let i=0;i<60;i++){step(1);samples.push(renderTime());await frame();}
      return median(samples);
    };
    const gv=await gpu('visite'),gc=await gpu('combat'),gv2=await gpu('visite'),gc2=await gpu('combat');
    // Surcoût de dessin : images alternées avec et sans l'arme, pour annuler la dérive de la carte graphique.
    G.mode='combat';arm(1);place(28,-7,3,-Math.PI/2,0);step(60);
    const withGun=[],without=[],calls={};
    for(let i=0;i<120;i++){
      const shown=i%2===0;
      D.root.visible=shown;
      (shown?withGun:without).push(renderTime());
      calls[shown]={appels:G.renderer.info.render.calls,triangles:G.renderer.info.render.triangles};
      await frame();
    }
    D.root.visible=true;
    out.dessinArme={surcout_ms:+(median(withGun)-median(without)).toFixed(2),appels:calls.true.appels-calls.false.appels,triangles:calls.true.triangles-calls.false.triangles,image_ms:+median(without).toFixed(1)};
    out.cout_ms={majRepos:+(idleCpu-visitCpu).toFixed(3),majEnTir:+(fireCpu-visitCpu).toFixed(3),renduModeCombat:+((gc+gc2-gv-gv2)/2).toFixed(3),imageVisite:+((gv+gv2)/2).toFixed(2)};
    check(fireCpu-visitCpu<.6,`mise à jour ${(fireCpu-visitCpu).toFixed(3)} ms`);
    return {out,fails};
  });
  console.log(JSON.stringify(results.out,null,1));
  if(errors.length)results.fails.push(...errors.slice(0,5));
  if(results.fails.length){console.error('ÉCHECS :\n- '+results.fails.join('\n- '));process.exitCode=1;}
  else console.log('test-weapons : tout passe');
}catch(error){
  console.error(`Échec du test weapons : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
