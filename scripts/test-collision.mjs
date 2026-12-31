import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

let browser;
try {
  browser=await puppeteer.launch({
    executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless:true,
    args:['--no-sandbox']
  });
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{const text=message.text();if(message.type()==='error'||((message.type()==='warn'||message.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(text)))errors.push(text);});
  await page.goto(pathToFileURL(path.resolve('station-metro.html')).href,{waitUntil:'load',timeout:60000});
  const result=await page.evaluate(()=>{
    const C=window.STATION.collision;
    const ox=1000;
    const oy=100;
    const oz=1000;
    const assert=(condition,message)=>{if(!condition)throw new Error(message);};
    const makeBody=(x,y,z)=>({pos:new THREE.Vector3(x,y,z),radius:.3,height:1.8,stepUp:.38,onGround:true,ramp:null});
    const floor=(x0,x1,z0,z1)=>C.addSolid(x0,oy-.2,z0,x1,oy,z1,{tag:'test-floor'});
    const testGroup=new THREE.Group();
    testGroup.name='Scène de test collisions';
    window.STATION.Game.scene.add(testGroup);
    const checks={};

    floor(ox-2,ox+8,oz-2,oz+2);
    C.addSolid(ox+2,oy,oz-1,ox+3,oy+2,oz+1,{tag:'mur'});
    const wallBody=makeBody(ox,oy,oz);
    const wallHit=C.moveBody(wallBody,2,0,0);
    checks.mur=wallHit.hitX&&wallBody.pos.x<=ox+1.72;
    assert(checks.mur,'Le mur doit bloquer le déplacement X');

    floor(ox-2,ox+8,oz+3,oz+7);
    C.addSolid(ox+2,oy,oz+4,ox+3,oy+.3,oz+6,{tag:'marche-0.3'});
    const stepBody=makeBody(ox,oy,oz+5);
    C.moveBody(stepBody,2.5,0,0);
    checks.marche0_3=Math.abs(stepBody.pos.y-(oy+.3))<.03&&stepBody.pos.x>ox+2;
    assert(checks.marche0_3,'La marche de 0,3 m doit être franchie');

    floor(ox+3,ox+10,oz+8,oz+12);
    C.addSolid(ox+6,oy,oz+9,ox+7,oy+1,oz+11,{tag:'mur-1m'});
    const tallBody=makeBody(ox+4,oy,oz+10);
    const tallHit=C.moveBody(tallBody,2,0,0);
    checks.refus1m=tallHit.hitX&&tallBody.pos.x<=ox+5.72;
    assert(checks.refus1m,'Un obstacle de 1 m ne doit pas être franchi');

    const rx=ox+20;
    const rz=oz+20;
    floor(rx-1,rx+6,rz-2,rz+2);
    const ramp=C.addRamp({x0:rx,x1:rx+4,z0:rz-1,z1:rz+1,heightAt:(x)=>oy+(x-rx)*.25,info:'rampe-test'});
    const rampBody=makeBody(rx,oy,rz);
    rampBody.radius=.25;
    C.moveBody(rampBody,3.5,0,0);
    checks.rampeMontee=Math.abs(rampBody.pos.y-(oy+.875))<.04&&rampBody.onGround;
    assert(checks.rampeMontee,'La rampe doit être suivie à la montée');
    C.moveBody(rampBody,-3.5,0,0);
    checks.rampeDescente=Math.abs(rampBody.pos.y-oy)<.04&&rampBody.onGround;
    assert(checks.rampeDescente,'La rampe doit être suivie à la descente');
    assert(ramp.info==='rampe-test','Les informations de rampe doivent être conservées');

    const cx=ox+40;
    const cz=oz+40;
    floor(cx-1,cx+1,cz-1,cz+1);
    C.addSolid(cx-1,oy+2,cz-1,cx+1,oy+2.2,cz+1,{tag:'plafond'});
    const jumpBody=makeBody(cx,oy,cz);
    jumpBody.radius=.25;
    jumpBody.onGround=false;
    const jumpHit=C.moveBody(jumpBody,0,1,0);
    checks.plafond=jumpHit.hitCeil&&jumpBody.pos.y<=oy+.21;
    assert(checks.plafond,'Le plafond doit arrêter la montée');

    const dx=ox+60;
    const dz=oz+60;
    floor(dx-2,dx+2,dz-2,dz+2);
    const door=C.addDynamicSolid(dx,oy,dz,dx+1,oy+2,dz+2,{tag:'porte-dynamique'});
    const pushedBody=makeBody(dx+.5,oy,dz+1);
    pushedBody.radius=.25;
    C.moveBody(pushedBody,0,0,0);
    checks.desiscrustation=!C.overlapsSolid(pushedBody.pos.x-.25,oy,pushedBody.pos.z-.25,pushedBody.pos.x+.25,oy+1.8,pushedBody.pos.z+.25);
    assert(checks.desiscrustation,'Le corps doit être désincrusté de la porte dynamique');
    door.enabled=false;

    const rayX=ox+80;
    const rayZ=oz+80;
    const rayWall=C.addSolid(rayX+3,oy,rayZ-1,rayX+4,oy+2,rayZ+1,{tag:'ray-wall'});
    const ray=C.raycastWorld(new THREE.Vector3(rayX,oy+1,rayZ),new THREE.Vector3(1,0,0),10);
    checks.raycast=!!ray&&Math.abs(ray.dist-3)<.001&&ray.solid===rayWall&&Math.abs(ray.normal.x+1)<.001;
    assert(checks.raycast,'Le raycast doit toucher le mur à 3 m');
    checks.debug= C.debugCollisions() instanceof THREE.Group;
    assert(checks.debug,'debugCollisions doit retourner un Group');
    return checks;
  });
  if(errors.length)throw new Error(errors.join('\n'));
  console.log(JSON.stringify({result,status:'réussis'}));
} catch(error) {
  console.error(`Échec des tests collisions : ${error.message}`);
  process.exitCode=1;
} finally {
  if(browser)await browser.close();
}
