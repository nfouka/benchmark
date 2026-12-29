const mainCanvas=document.getElementById('scene');
const mainRenderer=new THREE.WebGLRenderer({canvas:mainCanvas,antialias:true});
mainRenderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));
mainRenderer.setSize(window.innerWidth,window.innerHeight);
const mainScene=new THREE.Scene();
mainScene.background=new THREE.Color(0x05070a);
const mainCamera=new THREE.PerspectiveCamera(55,window.innerWidth/window.innerHeight,0.1,500);
mainCamera.position.set(0,0,34);
mainCamera.lookAt(0,0,0);
Game.scene=mainScene;
Game.camera=mainCamera;
Game.renderer=mainRenderer;
for(const level of Game.levels)mainScene.add(level);
mainScene.add(Game.world);
initMaterials();
const mainEnvironment=makeEnvMap(mainRenderer);
mainScene.environment=mainEnvironment;
const mainPreviewMaterials=[
  MAT.concrete,MAT.concreteDark,MAT.stone,MAT.stoneDark,MAT.terrazzo,MAT.wood,
  MAT.steel,MAT.steelDark,MAT.aluminium,MAT.rubber,MAT.plastic,MAT.glass,
  MAT.glassDark,MAT.tactile,MAT.asphalt,MAT.sidewalk,MAT.ballast,MAT.rail,
  MAT.fabricA,MAT.fabricB,MAT.grille,MAT.ledWhite,MAT.ledWarm,MAT.ledA,
  MAT.ledB,MAT.ledEmergency,MAT.accentA,MAT.accentB,MAT.paintYellow,MAT.paintRed
];
const mainPreviewGeometry=new THREE.PlaneGeometry(4.8,4.8);
const mainPreviewUV=mainPreviewGeometry.attributes.uv;
const mainPreviewPosition=mainPreviewGeometry.attributes.position;
for(let i=0;i<mainPreviewUV.count;i++){
  mainPreviewUV.setXY(i,mainPreviewPosition.getX(i)+2.4,mainPreviewPosition.getY(i)+2.4);
}
mainPreviewUV.needsUpdate=true;
const mainPreviewGroup=new THREE.Group();
for(let i=0;i<mainPreviewMaterials.length;i++){
  const mesh=new THREE.Mesh(mainPreviewGeometry,mainPreviewMaterials[i]);
  mesh.position.set((i%6-2.5)*5.2,(2-Math.floor(i/6))*5.2,0);
  mainPreviewGroup.add(mesh);
}
mainScene.add(mainPreviewGroup);
const mainSign=makeSign((ctx,w,h)=>{
  ctx.fillStyle='#101820';
  ctx.fillRect(0,0,w,h);
  drawLogo(ctx,90,h/2,58);
  ctx.fillStyle='#f2f5f6';
  ctx.font=`300 ${h*.28}px ${FONT_FAMILY}`;
  ctx.textAlign='left';
  ctx.textBaseline='middle';
  ctx.fillText('Verrière',170,h*.43);
  ctx.fillStyle='#9fb0b8';
  ctx.font=`500 ${h*.12}px ${FONT_FAMILY}`;
  ctx.fillText('ONDÉA',170,h*.72);
  drawLineBadge(ctx,w-100,h/2,48,'A');
  drawLineBadge(ctx,w-210,h/2,48,'B');
},8,2,{pxPerM:128,emissive:.65,dimmable:true});
mainSign.mesh.position.set(0,15.5,0);
mainScene.add(mainSign.mesh);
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
