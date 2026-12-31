import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const args=process.argv.slice(2);
const forceHighPerformanceGPU=args.includes('--force_high_performance_gpu');
const integrated=args.includes('--integrated');
const gpuArgs=[];
if(forceHighPerformanceGPU)gpuArgs.push('--force_high_performance_gpu');
if(integrated)gpuArgs.push('--force_low_power_gpu');
const started=Date.now();
const views=[
  {level:0,view:'36,1.62,24,0,0'},
  {level:1,view:'28,-5.4,0,-90,-3'},
  {level:2,view:'-28,-12.4,6,90,0'},
  {level:3,view:'5,-20.4,26,0,0'}
];
const qualities=['BASSE','MOYENNE','HAUTE'];
let browser;
try{
  browser=await puppeteer.launch({
    executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless:false,
    args:['--no-sandbox','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-dev-shm-usage','--disable-gpu-vsync','--disable-frame-rate-limit','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',...gpuArgs]
  });
  const page=await browser.newPage();
  await page.setViewport({width:640,height:360,deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',(error)=>errors.push(error.message));
  page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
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
  const settle=async()=>page.evaluate(()=>window.STATION.step(.05,10));
  const initialUrl=`${pathToFileURL(path.resolve('station-metro.html')).href}?view=${encodeURIComponent(views[0].view)}&quality=HAUTE&dynres=0`;
  await page.goto(initialUrl,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.STATION&&window.STATION.render,{timeout:60000});
  await page.evaluate(()=>{window.STATION.Game.renderPaused=true;});
  for(const quality of qualities){
    await page.evaluate(async(name)=>{
      const S=window.STATION;
      await S.applyQuality(name);
      S.step(.05,2);
      S.Game.renderer.compile(S.Game.scene,S.Game.camera);
    },quality);
    await setView(views[0].view);
    await page.evaluate(()=>{
      window.STATION.step(.05,2);
      window.STATION.renderFrame(1/60);
    });
  }
  await page.setViewport({width:1920,height:1080,deviceScaleFactor:1});
  await page.evaluate(()=>{
    const S=window.STATION;
    S.Game.renderer.setSize(window.innerWidth,window.innerHeight);
    S.renderResize();
    S.step(.05,10);
  });
  const results=[];
  let gpu='inconnu';
  for(const item of views){
    await setView(item.view);
    await settle();
    for(const quality of qualities){
      await page.evaluate(async(name)=>{
        await window.STATION.applyQuality(name);
        window.STATION.step(.05,10);
      },quality);
      const measurement=await page.evaluate(()=>{
        const S=window.STATION;
        const renderer=S.Game.renderer;
        const gl=renderer.getContext();
        const pixel=new Uint8Array(4);
        const synchronize=()=>{
          renderer.setRenderTarget(null);
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        };
        renderer.info.autoReset=false;
        for(let i=0;i<4;i++){
          S.renderFrame(1/60);
          synchronize();
        }
        const start=performance.now();
        for(let i=0;i<20;i++){
          S.renderFrame(1/60);
          synchronize();
        }
        const totalMs=performance.now()-start;
        const extension=gl.getExtension('WEBGL_debug_renderer_info');
        const gpuName=extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):S.Game.gpuName||'inconnu';
        return {
          quality:S.Game.quality,
          autoQuality:S.Game.autoQuality,
          ms:totalMs/20,
          totalMs,
          frames:20,
          warmup:4,
          calls:renderer.info.render.calls,
          triangles:renderer.info.render.triangles,
          gpu:gpuName,
          pixelRatio:renderer.getPixelRatio(),
          reflection:S.render.reflectionTarget?{width:S.render.reflectionTarget.width,height:S.render.reflectionTarget.height}:null,
          composer:S.render.composer?{samples:S.render.composer.renderTarget1.samples,width:S.render.composer.renderTarget1.width,height:S.render.composer.renderTarget1.height}:null
        };
      });
      if(measurement.calls<=100)throw new Error(`Appels de dessin insuffisants : ${measurement.calls}`);
      gpu=measurement.gpu;
      results.push({level:item.level,view:item.view,...measurement});
    }
  }
  const durationMs=Date.now()-started;
  if(errors.length)throw new Error(errors.join('\n'));
  const status=durationMs<45000?'réussis':'échec';
  console.log(JSON.stringify({status,durationMs,gpu,results},null,2));
  if(status!=='réussis')process.exitCode=1;
}catch(error){
  console.error(`Échec du test perf : ${error.message}`);
  process.exitCode=1;
}finally{
  if(browser)await browser.close();
}
