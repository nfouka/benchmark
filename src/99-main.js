const mainCanvas=document.getElementById('scene');
const mainRenderer=new THREE.WebGLRenderer({canvas:mainCanvas,antialias:true});
mainRenderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));
mainRenderer.setSize(window.innerWidth,window.innerHeight);
const mainScene=new THREE.Scene();
mainScene.background=new THREE.Color(0x05070a);
const mainCamera=new THREE.PerspectiveCamera(55,window.innerWidth/window.innerHeight,0.1,500);
mainCamera.position.set(5,4,7);
mainCamera.lookAt(0,0,0);
Game.scene=mainScene;
Game.camera=mainCamera;
Game.renderer=mainRenderer;
const mainCube=new THREE.Mesh(
  new THREE.BoxGeometry(1.4,1.4,1.4),
  new THREE.MeshStandardMaterial({color:LINES.A.color,roughness:0.3,metalness:0.25})
);
mainScene.add(mainCube);
mainScene.add(new THREE.HemisphereLight(0xddeeff,0x202028,2));
const mainLight=new THREE.DirectionalLight(0xffffff,2);
mainLight.position.set(4,8,6);
mainScene.add(mainLight);
const mainLoading=document.getElementById('loading');
let mainPreviousTime=performance.now();
let mainFirstFrame=true;
function mainFrame(now){
  const dt=Math.min((now-mainPreviousTime)/1000,0.05);
  mainPreviousTime=now;
  Game.time+=dt;
  mainCube.rotation.y+=dt*0.4;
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
