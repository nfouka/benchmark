const mainCanvas=document.getElementById('scene');
const mainRenderer=new THREE.WebGLRenderer({canvas:mainCanvas,antialias:true,powerPreference:'high-performance'});

function mainSelectQuality(){
  const params=new URLSearchParams(window.location.search);
  const requested=String(params.get('quality')||'').toUpperCase();
  let stored='';
  try{stored=String(localStorage.getItem('verrière.quality')||localStorage.getItem('verriere.quality')||'').toUpperCase();}catch{}
  let gpuName='inconnu';
  try{
    const gl=mainRenderer.getContext();
    const extension=gl.getExtension('WEBGL_debug_renderer_info');
    if(extension)gpuName=gl.getParameter(extension.UNMASKED_RENDERER_WEBGL);
  }catch{}
  Game.gpuName=String(gpuName);
  let quality='';
  let autoQuality=false;
  if(QUALITY_PRESETS[requested])quality=requested;
  else if(QUALITY_PRESETS[stored])quality=stored;
  else{
    const lowPower=/intel.*(?:uhd|hd|iris)|swiftshader|microsoft basic/i.test(Game.gpuName);
    quality=lowPower?'BASSE':'HAUTE';
    autoQuality=true;
  }
  Game.quality=quality;
  Game.autoQuality=autoQuality;
  try{
    localStorage.setItem('verrière.quality',quality);
    localStorage.setItem('verriere.quality',quality);
  }catch{}
}
mainSelectQuality();
mainRenderer.setPixelRatio(renderEffectivePixelRatio(QUALITY_PRESETS[Game.quality].pixelRatio,QUALITY_PRESETS[Game.quality]));
mainRenderer.setSize(window.innerWidth,window.innerHeight);
const mainScene=new THREE.Scene();
mainScene.background=new THREE.Color(0x05070a);
const mainCamera=new THREE.PerspectiveCamera(72,window.innerWidth/window.innerHeight,0.1,500);
mainCamera.position.set(0,2,34);
mainCamera.lookAt(0,-7,0);
Game.scene=mainScene;
Game.camera=mainCamera;
Game.renderer=mainRenderer;
for(const level of Game.levels)mainScene.add(level);
mainScene.add(Game.world);
initMaterials();
buildStructure();
buildEscalators();
buildEscalatorVisuals();
buildStairsAndRails();
buildCeilings();
buildStreet();
buildShops();
buildGates();
buildMezzSigns();
buildMezzFurniture();
  buildPlatformDoors();
  buildPlatformFurniture();
  buildPlatformPosters();
  buildInfoScreens();
  finishBuilders();
buildTrains();
buildTunnelDetails();
buildTrainRide();
buildLighting(mainScene,mainRenderer);
buildRender(mainScene,mainRenderer);
function mainApplyView(){
  const params=new URLSearchParams(window.location.search);
  const view=params.get('view');
  if(!view)return;
  const values=view.split(',').map((value)=>Number(value));
  if(values.length!==5||!values.every(Number.isFinite))return;
  const [x,y,z,yaw,pitch]=values;
  mainCamera.position.set(x,y,z);
  const yawRadians=yaw*Math.PI/180;
  const pitchRadians=pitch*Math.PI/180;
  const cosPitch=Math.cos(pitchRadians);
  const direction=new THREE.Vector3(Math.sin(yawRadians)*cosPitch,Math.sin(pitchRadians),-Math.cos(yawRadians)*cosPitch);
  mainCamera.lookAt(mainCamera.position.clone().add(direction));
  if(Game.scene&&Game.camera)streetUpdateAtmosphere(0);
}
mainApplyView();
window.STATION.applyView=mainApplyView;
if(!player.freeView)player.spawn(0);
const mainLoading=document.getElementById('loading');
let mainPreviousTime=performance.now();
let mainFirstFrame=true;
function mainFrame(now){
  const rawDt=(now-mainPreviousTime)/1000;
  const dt=Math.min(rawDt,0.05);
  mainPreviousTime=now;
  Game.time+=dt;
  for(const update of Game.updaters) update(dt,Game.time);
  if(!Game.renderPaused)renderStation(dt,rawDt);
  if(mainFirstFrame){
    mainLoading.classList.add('is-hidden');
    mainFirstFrame=false;
  }
  requestAnimationFrame(mainFrame);
}
window.addEventListener('resize',()=>{
  mainCamera.aspect=window.innerWidth/window.innerHeight;
  mainCamera.updateProjectionMatrix();
  mainRenderer.setSize(window.innerWidth,window.innerHeight);
  if(window.STATION.renderResize)window.STATION.renderResize();
});
requestAnimationFrame(mainFrame);
