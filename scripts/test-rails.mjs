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
  await page.waitForFunction(()=>window.STATION&&window.STATION.player&&window.STATION.fixedStairs&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  const results=await page.evaluate(()=>{
    const S=window.STATION;
    const output={rails:[],corridors:[],passerelle:null,shops:[],gates:[],partitions:[],platformDoors:[]};
    const assert=(condition,message)=>{
      if(!condition)throw new Error(message);
    };
    const clear=()=>{
      S.input.down.clear();
      S.input.fire=false;
      S.input.aim=false;
    };
    const place=(x,y,z,level,yaw)=>{
      const p=S.player;
      clear();
      p.pos.set(x,y,z);
      p.vel.set(0,0,0);
      p.carry.set(0,0,0);
      p.yaw=yaw;
      p.lastYaw=yaw;
      p.pitch=0;
      p.level=level;
      p.onGround=true;
      p.ramp=null;
      p.safePos.copy(p.pos);
      p.safeTimer=0;
      p.stuckTimer=0;
      p.trackTimer=0;
      p.jumpBuffer=0;
      p.coyote=0;
      p.spaceHeld=false;
      S.Game.paused=false;
    };
    const overlap=()=>{
      const p=S.player;
      return S.collision.overlapsSolid(p.pos.x-p.radius,p.pos.y,p.pos.z-p.radius,p.pos.x+p.radius,p.pos.y+p.height,p.pos.z+p.radius);
    };
    const runRail=(name,x,z,level,yaw)=>{
      const p=S.player;
      const ground=S.collision.groundHeightAt(x,z,S.LEVEL_Y[level]+.3,p.radius);
      assert(ground!==null,`${name}: aucun sol de départ`);
      place(x,ground,z,level,yaw);
      assert(!overlap(),`${name}: position initiale incrustée`);
      S.input.down.add('KeyW');
      S.input.down.add('ShiftLeft');
      S.input.down.add('Space');
      let teleported=false;
      let minY=p.pos.y;
      for(let i=0;i<45;i++){
        const before=p.pos.clone();
        S.step(.05,1);
        if(before.distanceTo(p.pos)>2)teleported=true;
        minY=Math.min(minY,p.pos.y);
      }
      clear();
      assert(!teleported,`${name}: téléportation de sécurité`);
      assert(minY>=S.LEVEL_Y[level]-.25,`${name}: passage au niveau inférieur (${minY})`);
      output.rails.push({name,final:p.pos.toArray(),minY});
    };
    runRail('H1-gauche-bas',-23,-4,1,Math.PI/2);
    runRail('H1-gauche-haut',-23,4,1,Math.PI/2);
    runRail('H1-passerelle',2,0,1,-Math.PI/2);
    runRail('H1-sud',-10,-6,1,Math.PI);
    runRail('H2-passerelle',2.5,0,1,Math.PI/2);
    runRail('H2-est',17,0,1,-Math.PI/2);
    runRail('H2-nord',10,6,1,0);
    runRail('quaiA-ouest',0,3,2,Math.PI/2);
    runRail('quaiA-est-bas',17,-3,2,-Math.PI/2);
    runRail('quaiA-sud',8,-4.5,2,Math.PI);
    runRail('rue-tremie-ouest',32,7,0,Math.PI/2);
    runRail('rue-verriere-ouest',-15,0,0,Math.PI/2);

    const walkwayGround=S.collision.groundHeightAt(2.5,-6,S.LEVEL_Y[1]+.3,S.player.radius);
    assert(walkwayGround!==null,'passerelle: aucun sol de départ');
    place(2.5,walkwayGround,-6,1,Math.PI);
    S.input.down.add('KeyW');
    S.input.down.add('ShiftLeft');
    let walkwayTeleported=false;
    for(let i=0;i<50;i++){
      const before=S.player.pos.clone();
      S.step(.05,1);
      if(before.distanceTo(S.player.pos)>2)walkwayTeleported=true;
    }
    clear();
    assert(!walkwayTeleported,'passerelle: téléportation de sécurité');
    assert(S.player.pos.z>5.2,'passerelle: traversée bloquée');
    output.passerelle={final:S.player.pos.toArray()};

    const enter=(record,atTop)=>{
      const p=S.player;
      const point=atTop?record.top:record.bottom;
      const direction=record.longDir.clone().multiplyScalar(atTop?-1:1);
      const yaw=Math.atan2(direction.x,-direction.z);
      place(point.x,point.y,point.z,atTop?record.topLevel:record.bottomLevel,yaw);
      p.ramp=record.ramp;
      assert(!overlap(),`${record.group}/${record.kind}/${atTop?'haut':'bas'}: position initiale incrustée`);
      S.input.down.add('KeyW');
      S.input.down.add('ShiftLeft');
      let entered=false;
      let teleported=false;
      for(let i=0;i<35;i++){
        const before=p.pos.clone();
        S.step(.05,1);
        if(before.distanceTo(p.pos)>2)teleported=true;
        const s=S.escToLocal(record.group,p.pos.x,p.pos.z).s;
        if((!atTop&&s>.12)||(atTop&&s<record.L-.12)){
          entered=true;
          break;
        }
      }
      clear();
      assert(entered,`${record.group}/${record.kind}/${atTop?'haut':'bas'}: entrée bloquée`);
      assert(!teleported,`${record.group}/${record.kind}/${atTop?'haut':'bas'}: téléportation de sécurité`);
      output.corridors.push({group:record.group,kind:record.kind,end:atTop?'haut':'bas',final:p.pos.toArray()});
    };
    for(const record of S.escalators){
      enter(record,false);
      enter(record,true);
    }
    const shops=S.shops||[];
    assert(shops.length===4,'boutiques: quatre boutiques attendues');
    for(const shop of shops){
      const north=shop.side==='north';
      const outsideZ=north?shop.facade+2:shop.facade-2;
      const ground=S.collision.groundHeightAt(shop.doorX,outsideZ,S.LEVEL_Y[1]+.3,S.player.radius);
      assert(ground!==null,`${shop.id}: aucun sol dehors`);
      place(shop.doorX,ground,outsideZ,1,north?0:Math.PI);
      assert(!overlap(),`${shop.id}: position initiale incrustée`);
      S.input.down.add('KeyW');
      S.input.down.add('ShiftLeft');
      let entered=false;
      for(let i=0;i<30;i++){
        S.step(.05,1);
        if(north?S.player.pos.z<shop.facade-.8:S.player.pos.z>shop.facade+.8){entered=true;break;}
      }
      clear();
      assert(entered,`${shop.id}: entrée bloquée`);
      place(S.player.pos.x,S.player.pos.y,S.player.pos.z,1,north?Math.PI:0);
      assert(!overlap(),`${shop.id}: position intérieure incrustée`);
      S.input.down.add('KeyW');
      S.input.down.add('ShiftLeft');
      let exited=false;
      for(let i=0;i<30;i++){
        S.step(.05,1);
        if(north?S.player.pos.z>shop.facade+.8:S.player.pos.z<shop.facade-.8){exited=true;break;}
      }
      clear();
      assert(exited,`${shop.id}: sortie bloquée`);
      output.shops.push({id:shop.id,entered:true,exited:true,final:S.player.pos.toArray()});
    }
    const gates=S.gates||[];
    assert(gates.length===8,'portillons: huit passages attendus');
    const crossGate=(gate,fromLeft)=>{
      const p=S.player;
      const startX=fromLeft?20.5:23.5;
      const yaw=fromLeft?Math.PI/2:-Math.PI/2;
      const ground=S.collision.groundHeightAt(startX,gate.center,S.LEVEL_Y[1]+.3,p.radius);
      assert(ground!==null,`portillon ${gate.index}: aucun sol de départ`);
      place(startX,ground,gate.center,1,yaw);
      assert(!overlap(),`portillon ${gate.index}: position initiale incrustée`);
      S.step(.05,8);
      assert(gate.open>.99,`portillon ${gate.index}: ouverture automatique`);
      S.input.down.add('KeyW');
      S.input.down.add('ShiftLeft');
      let crossed=false;
      let teleported=false;
      for(let i=0;i<35;i++){
        const before=p.pos.clone();
        S.step(.05,1);
        if(before.distanceTo(p.pos)>2)teleported=true;
        if(fromLeft?p.pos.x>22.8:p.pos.x<21.2){crossed=true;break;}
      }
      clear();
      assert(crossed,`portillon ${gate.index}: traversée bloquée`);
      assert(!teleported,`portillon ${gate.index}: téléportation de sécurité`);
      assert(!overlap(),`portillon ${gate.index}: position finale incrustée`);
      output.gates.push({index:gate.index,direction:fromLeft?'est':'ouest',final:p.pos.toArray(),open:gate.open});
    };
    for(const gate of gates){
      crossGate(gate,true);
      crossGate(gate,false);
    }
    const blockPartition=(startX,yaw)=>{
      const p=S.player;
      const z=-10;
      const ground=S.collision.groundHeightAt(startX,z,S.LEVEL_Y[1]+.3,p.radius);
      assert(ground!==null,'cloison: aucun sol de départ');
      place(startX,ground,z,1,yaw);
      assert(!overlap(),'cloison: position initiale incrustée');
      S.input.down.add('KeyW');
      S.input.down.add('ShiftLeft');
      let teleported=false;
      for(let i=0;i<30;i++){
        const before=p.pos.clone();
        S.step(.05,1);
        if(before.distanceTo(p.pos)>2)teleported=true;
      }
      clear();
      assert(!teleported,'cloison: téléportation de sécurité');
      assert(yaw>0?p.pos.x<22:p.pos.x>22,'cloison: traversée autorisée');
      output.partitions.push({direction:yaw>0?'est':'ouest',final:p.pos.toArray()});
    };
    blockPartition(20.5,Math.PI/2);
    blockPartition(23.5,-Math.PI/2);
    const insideGate=gates[0];
    place(22,S.LEVEL_Y[1],insideGate.center,1,0);
    S.step(.05,1);
    assert(insideGate.leaves.every((leaf)=>leaf.solid.enabled===false),'portillon: solide actif dans le passage');
    assert(!overlap(),'portillon: joueur incrusté dans le passage');
    const farGround=S.collision.groundHeightAt(28,0,S.LEVEL_Y[1]+.3,S.player.radius);
    assert(farGround!==null,'portillon: aucun sol pour le test forcé');
    place(28,farGround,0,1,0);
    S.gatesForceOpen(true);
    S.step(.05,8);
    assert(gates.every((gate)=>gate.open>.99),'portillon: ouverture forcée');
    S.gatesForceOpen(false);
    S.step(.05,20);
    assert(gates.every((gate)=>gate.open<.01),'portillon: fermeture automatique');
    assert(gates.every((gate)=>gate.leaves.every((leaf)=>leaf.solid.enabled)),'portillon: solide inactif fermé');
    output.forceOpen={opened:true,closed:true};
    S.setTrainsRunning(false);
    for(const id of ['A1','A2','B1','B2']){
      const api=S.platformDoors[id];
      assert(api&&api.doors.length===12,`${id}: douze portes attendues`);
      api.setOpen(1);
      assert(api.doors.every((door)=>door.solid.enabled===false),`${id}: solide actif portes ouvertes`);
      api.setOpen(0);
      assert(api.doors.every((door)=>door.solid.enabled),`${id}: solide inactif portes fermées`);
    }
    const platformSpecs=[
      {id:'A1',level:2,x:2.25,z:8,yaw:Math.PI,axis:'z',sign:1},
      {id:'A2',level:2,x:2.25,z:-8,yaw:0,axis:'z',sign:-1},
      {id:'B1',level:3,x:8,z:2.25,yaw:Math.PI/2,axis:'x',sign:1},
      {id:'B2',level:3,x:-8,z:2.25,yaw:-Math.PI/2,axis:'x',sign:-1}
    ];
    for(const spec of platformSpecs){
      const api=S.platformDoors[spec.id];
      const ground=S.collision.groundHeightAt(spec.x,spec.z,S.LEVEL_Y[spec.level]+.3,S.player.radius);
      assert(ground!==null,`${spec.id}: aucun sol de départ`);
      api.setOpen(0);
      place(spec.x,ground,spec.z,spec.level,spec.yaw);
      assert(!overlap(),`${spec.id}: position initiale incrustée`);
      S.input.down.add('KeyW');
      S.input.down.add('ShiftLeft');
      for(let i=0;i<35;i++)S.step(.05,1);
      clear();
      const closedPosition=S.player.pos;
      const closedCrossed=spec.axis==='z'?closedPosition.z*spec.sign>9.1:closedPosition.x*spec.sign>9.1;
      assert(!closedCrossed,`${spec.id}: traversée portes fermées`);
      assert(!overlap(),`${spec.id}: joueur incrusté portes fermées`);
      api.setOpen(1);
      place(spec.x,ground,spec.z,spec.level,spec.yaw);
      S.input.down.add('KeyW');
      S.input.down.add('ShiftLeft');
      let openCrossed=false;
      for(let i=0;i<35;i++){
        S.step(.05,1);
        const position=S.player.pos;
        if(spec.axis==='z'?position.z*spec.sign>9.1:position.x*spec.sign>9.1){openCrossed=true;break;}
      }
      clear();
      assert(openCrossed,`${spec.id}: traversée portes ouvertes`);
      place(spec.x,ground,spec.z,spec.level,spec.yaw);
      api.setOpen(0);
      output.platformDoors.push({id:spec.id,closed:true,open:true,final:S.player.pos.toArray()});
    }
    S.setTrainsRunning(true);
    return output;
  });
  if(errors.length)throw new Error(errors.join('\n'));
  console.log(JSON.stringify({status:'réussis',durationMs:Date.now()-started,results}));
}catch(error){
  console.error(`Échec des tests rails : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
