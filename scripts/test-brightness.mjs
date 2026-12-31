import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const started=Date.now();
const views=[
  {level:0,view:'36,1.62,24,0,0'},
  {level:1,view:'28,-5.4,0,-90,-3'},
  {level:2,view:'-28,-12.4,6,90,0'},
  {level:3,view:'5,-20.4,26,0,0'}
];
const brightnessValues=[0,.05,.25,.5,.75,.8,1];
let browser;
try{
  browser=await puppeteer.launch({
    executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless:true,
    args:['--no-sandbox','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage']
  });
  const page=await browser.newPage();
  await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{const text=message.text();if(message.type()==='error'||((message.type()==='warn'||message.type()==='warning')&&/GL_INVALID|WebGL|THREE/.test(text)))errors.push(text);});
  const results=[];
  const failures=[];
  const setView=async(view)=>{
    await page.evaluate((value)=>{
      const S=window.STATION;
      const [x,y,z,yaw,pitch]=value.split(',').map(Number);
      const camera=S.Game.camera;
      camera.position.set(x,y,z);
      const yawRadians=yaw*Math.PI/180;
      const pitchRadians=pitch*Math.PI/180;
      const cosPitch=Math.cos(pitchRadians);
      const direction=new THREE.Vector3(Math.sin(yawRadians)*cosPitch,Math.sin(pitchRadians),-Math.cos(yawRadians)*cosPitch);
      camera.lookAt(camera.position.clone().add(direction));
      camera.updateMatrixWorld();
    },view);
  };
  const initialUrl=`${pathToFileURL(path.resolve('station-metro.html')).href}?view=${encodeURIComponent(views[0].view)}&quality=HAUTE`;
  await page.goto(initialUrl,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.lighting&&document.getElementById('loading').classList.contains('is-hidden'),{timeout:60000});
  await page.evaluate(()=>{const S=window.STATION;S.Game.paused=true;S.input.down.clear();});
  for(const item of views){
    await setView(item.view);
    await page.evaluate(()=>{
      const S=window.STATION;
      S.setBrightness(.8);
      for(const light of S.lighting.pool){
        const data=light.userData;
        data.fixture=null;data.pendingFixture=null;data.phase='idle';data.fade=1;light.intensity=0;
      }
      S.lighting.assign();
      S.step(.05,120);
      S.updateLevelVisibility(S.Game.camera);
    });
    const measurements=await page.evaluate((values)=>{
      const S=window.STATION;
      const output=[];
      for(const value of values){
        S.setBrightness(value);
        if(value===0){
          for(const light of S.lighting.pool){
            const data=light.userData;
            data.fixture=null;data.pendingFixture=null;data.phase='idle';data.fade=1;light.intensity=0;
          }
          S.lighting.assign();
        }
        S.step(.05,120);
        S.Game.renderer.render(S.Game.scene,S.Game.camera);
        const renderer=S.Game.renderer;
        const gl=renderer.getContext();
        const width=renderer.domElement.width;
        const height=renderer.domElement.height;
        const pixels=new Uint8Array(width*height*4);
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        let sum=0;
        let clipped=0;
        for(let i=0;i<pixels.length;i+=4){
          const luminance=(pixels[i]+pixels[i+1]+pixels[i+2])/3;
          sum+=luminance;
          if(luminance>=250)clipped++;
        }
        output.push({brightness:value,average:sum/(width*height),clipped:clipped/(width*height)});
      }
      return output;
    },brightnessValues);
    results.push({level:item.level,view:item.view,measurements});
    const byValue=new Map(measurements.map((measurement)=>[measurement.brightness,measurement]));
    const ordered=brightnessValues.map((value)=>byValue.get(value).average);
    for(let i=1;i<ordered.length;i++){
      if(!(ordered[i]>ordered[i-1]))failures.push(`niveau ${item.level}: monotonie ${ordered[i-1]} -> ${ordered[i]}`);
    }
    const inRange=(value,min,max)=>value>=min&&value<=max;
    if(item.level===0){
      if(!inRange(byValue.get(.8).average,25,60))failures.push(`rue: moyenne 0.8=${byValue.get(.8).average}`);
    }else{
      if(!inRange(byValue.get(0).average,9,20))failures.push(`niveau ${item.level}: secours 0=${byValue.get(0).average}`);
      if(!inRange(byValue.get(.05).average,9,20))failures.push(`niveau ${item.level}: secours 0.05=${byValue.get(.05).average}`);
      if(!inRange(byValue.get(.5).average,60,85))failures.push(`niveau ${item.level}: moyenne 0.5=${byValue.get(.5).average}`);
      if(!inRange(byValue.get(.8).average,105,135))failures.push(`niveau ${item.level}: moyenne 0.8=${byValue.get(.8).average}`);
      if(!inRange(byValue.get(1).average,130,165))failures.push(`niveau ${item.level}: moyenne 1=${byValue.get(1).average}`);
      if(byValue.get(1).clipped>=.015)failures.push(`niveau ${item.level}: pixels 250+=${byValue.get(1).clipped}`);
    }
  }
  if(errors.length)failures.push(errors.join('\n'));
  const durationMs=Date.now()-started;
  if(durationMs>=90000)failures.push(`durée ${durationMs} ms >= 90000 ms`);
  console.log(JSON.stringify({status:failures.length?'échec':'réussis',durationMs,results,failures},null,2));
  if(failures.length)process.exitCode=1;
}catch(error){
  console.error(`Échec du test brightness : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
