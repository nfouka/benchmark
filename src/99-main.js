const mainCanvas=document.getElementById('scene');
const mainRenderer=new THREE.WebGLRenderer({canvas:mainCanvas,antialias:true});
mainRenderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));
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
finishBuilders();
const mainEnvironment=makeEnvMap(mainRenderer);
mainScene.environment=mainEnvironment;
mainScene.add(new THREE.HemisphereLight(0xddeeff,0x202028,1.4));
const mainLights=[
  [0,3,0,0xffe4c4,70,38],
  [0,-4,0,0xddeeff,55,32],
  [0,-11,0,0xffd2a1,65,34],
  [0,-19,0,0xddeeff,55,34]
];
for(const [x,y,z,color,intensity,distance] of mainLights){
  const light=new THREE.PointLight(color,intensity,distance,2);
  light.position.set(x,y,z);
  mainScene.add(light);
}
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
}
mainApplyView();
window.STATION.applyView=mainApplyView;
if(!player.freeView)player.spawn(0);
const mainLoading=document.getElementById('loading');
let mainPreviousTime=performance.now();
let mainFirstFrame=true;
function mainFrame(now){
  const dt=Math.min((now-mainPreviousTime)/1000,0.05);
  mainPreviousTime=now;
  Game.time+=dt;
  for(const update of Game.updaters) update(dt,Game.time);
  mainRenderer.render(mainScene,mainCamera);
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
});
requestAnimationFrame(mainFrame);
