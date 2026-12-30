const renderReflectionMaterials={
  stone:{intensity:.8,puddle:false},
  terrazzo:{intensity:.5,puddle:false},
  stoneDark:{intensity:1,puddle:false},
  sidewalk:{intensity:.7,puddle:true},
  asphalt:{intensity:1,puddle:true}
};
let renderBuilt=false;
let renderPreset=null;
let renderComposer=null;
let renderBloom=null;
let renderOutputPass=null;
let renderReflectionTarget=null;
let renderLogicalWidth=0;
let renderLogicalHeight=0;
let renderDynamicPixelRatio=1;
let renderDynamicEnabled=true;
let renderLowFpsTime=0;
let renderFloorLowFpsTime=0;
let renderDynamicCooldown=0;
let renderQualityCooldown=0;
let renderFallbackTexture=null;
const renderReflectionUniforms={
  uReflectionTexture:{value:null},
  uReflectionTextureMatrix:{value:new THREE.Matrix4()},
  uReflY:{value:0},
  uReflectionEnabled:{value:0}
};
const renderMirrorCamera=new THREE.PerspectiveCamera();
const renderPlane=new THREE.Plane();
const renderPlanePoint=new THREE.Vector3();
const renderNormal=new THREE.Vector3(0,1,0);
const renderCameraPosition=new THREE.Vector3();
const renderView=new THREE.Vector3();
const renderLookTarget=new THREE.Vector3();
const renderLookAt=new THREE.Vector3();
const renderRotation=new THREE.Matrix4();
const renderClipPlane=new THREE.Vector4();
const renderQ=new THREE.Vector4();
const renderTextureMatrix=new THREE.Matrix4();
const renderSize=new THREE.Vector2();

function renderMakeFallbackTexture(){
  const texture=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat);
  texture.minFilter=THREE.NearestFilter;
  texture.magFilter=THREE.NearestFilter;
  texture.colorSpace=THREE.NoColorSpace;
  texture.needsUpdate=true;
  return texture;
}

function renderInstallReflectionMaterial(material,name){
  const config=renderReflectionMaterials[name];
  if(!material||!config||material.userData.stationReflectionShader)return;
  const previous=material.onBeforeCompile;
  const previousCacheKey=typeof material.customProgramCacheKey==='function'?material.customProgramCacheKey.call(material):material.customProgramCacheKey;
  material.userData.stationReflectionShader=true;
  material.userData.reflectionIntensity=config.intensity;
  material.onBeforeCompile=(shader)=>{
    shader.uniforms.uReflectionTexture=renderReflectionUniforms.uReflectionTexture;
    shader.uniforms.uReflectionTextureMatrix=renderReflectionUniforms.uReflectionTextureMatrix;
    shader.uniforms.uReflY=renderReflectionUniforms.uReflY;
    shader.uniforms.uReflectionEnabled=renderReflectionUniforms.uReflectionEnabled;
    shader.uniforms.uReflectionIntensity={value:config.intensity};
    shader.uniforms.uReflectionPuddle={value:config.puddle?1:0};
    shader.vertexShader=`uniform mat4 uReflectionTextureMatrix;
      varying vec3 vStationReflectionWorldPosition;
      varying vec3 vStationReflectionWorldNormal;
      varying vec4 vStationReflectionUv;
      ${shader.vertexShader}`;
    shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
      vec4 stationReflectionPosition=vec4(transformed,1.0);
      #ifdef USE_BATCHING
        stationReflectionPosition=batchingMatrix*stationReflectionPosition;
      #endif
      #ifdef USE_INSTANCING
        stationReflectionPosition=instanceMatrix*stationReflectionPosition;
      #endif
      stationReflectionPosition=modelMatrix*stationReflectionPosition;
      vStationReflectionWorldPosition=stationReflectionPosition.xyz;
      vec3 stationReflectionNormal=objectNormal;
      #ifdef USE_BATCHING
        stationReflectionNormal=mat3(batchingMatrix)*stationReflectionNormal;
      #endif
      #ifdef USE_INSTANCING
        stationReflectionNormal=mat3(instanceMatrix)*stationReflectionNormal;
      #endif
      vStationReflectionWorldNormal=normalize(mat3(modelMatrix)*stationReflectionNormal);
      vStationReflectionUv=uReflectionTextureMatrix*vec4(vStationReflectionWorldPosition,1.0);
    `);
    shader.fragmentShader=`uniform sampler2D uReflectionTexture;
      uniform float uReflY;
      uniform float uReflectionEnabled;
      uniform float uReflectionIntensity;
      uniform float uReflectionPuddle;
      varying vec3 vStationReflectionWorldPosition;
      varying vec3 vStationReflectionWorldNormal;
      varying vec4 vStationReflectionUv;
      ${shader.fragmentShader}`;
    shader.fragmentShader=shader.fragmentShader.replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;',`vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
      float stationReflectionTolerance=mix(.06,.14,step(abs(uReflY),.001));
      float stationReflectionMask=step(.0001,normalize(vStationReflectionWorldNormal).y)*step(abs(vStationReflectionWorldPosition.y-uReflY),stationReflectionTolerance)*step(.5,uReflectionEnabled);
      stationReflectionMask*=step(.0001,vStationReflectionUv.w);
      vec3 stationReflectionViewDir=normalize(cameraPosition-vStationReflectionWorldPosition);
      float stationReflectionFacing=clamp(dot(normalize(vStationReflectionWorldNormal),stationReflectionViewDir),0.0,1.0);
      float stationReflectionFresnel=mix(.06,.55,pow(1.0-stationReflectionFacing,2.0));
      vec2 stationReflectionNormalOffset=vec2(0.0);
      #ifdef USE_NORMALMAP
        stationReflectionNormalOffset=(texture2D(normalMap,vNormalMapUv).xy*2.0-1.0)*normalScale*.02;
      #endif
      vec2 stationReflectionUv=clamp(vStationReflectionUv.xy/max(vStationReflectionUv.w,.0001)+stationReflectionNormalOffset,0.0,1.0);
      float stationReflectionLod=clamp(1.0+roughness*3.0,1.0,4.0);
      float stationReflectionPuddle=1.0-smoothstep(.08,.35,roughness);
      float stationReflectionIntensity=uReflectionIntensity*mix(1.0,mix(.2,1.0,stationReflectionPuddle),uReflectionPuddle);
      vec3 stationReflectionColor=vec3(0.0);
      if(stationReflectionMask>.5)stationReflectionColor=textureLod(uReflectionTexture,stationReflectionUv,stationReflectionLod).rgb;
      outgoingLight+=stationReflectionColor*stationReflectionFresnel*stationReflectionIntensity*stationReflectionMask;
    `);
    if(previous)previous(shader);
  };
  material.customProgramCacheKey=()=>`station-reflection-v1-${name}-${previousCacheKey||'base'}`;
  material.needsUpdate=true;
}

function renderDisposeComposer(){
  if(renderBloom)renderBloom.dispose();
  if(renderOutputPass)renderOutputPass.dispose();
  if(renderComposer)renderComposer.dispose();
  renderComposer=null;
  renderBloom=null;
  renderOutputPass=null;
}

function renderCreateComposer(){
  renderDisposeComposer();
  const renderer=Game.renderer;
  const size=renderer.getSize(new THREE.Vector2());
  const target=new THREE.WebGLRenderTarget(size.x,size.y,{
    type:THREE.HalfFloatType,
    samples:renderPreset.msaa,
    depthBuffer:true,
    stencilBuffer:false
  });
  renderComposer=new THREE.EffectComposer(renderer,target);
  renderComposer.setPixelRatio(renderer.getPixelRatio());
  renderComposer.setSize(size.x,size.y);
  const renderPass=new THREE.RenderPass(Game.scene,Game.camera);
  renderBloom=new THREE.UnrealBloomPass(new THREE.Vector2(size.x/2,size.y/2),.28,.6,1);
  renderOutputPass=new THREE.OutputPass();
  renderComposer.addPass(renderPass);
  renderComposer.addPass(renderBloom);
  renderComposer.addPass(renderOutputPass);
  renderComposer.setSize(size.x,size.y);
}

function renderEnsureReflectionTarget(){
  const renderer=Game.renderer;
  if(!renderPreset||renderPreset.reflection<=0){
    if(renderReflectionTarget){
      renderReflectionTarget.dispose();
      renderReflectionTarget=null;
    }
    renderReflectionUniforms.uReflectionEnabled.value=0;
    renderReflectionUniforms.uReflectionTexture.value=renderFallbackTexture;
    return;
  }
  const width=Math.max(1,Math.round(renderer.domElement.width*renderPreset.reflection));
  const height=Math.max(1,Math.round(renderer.domElement.height*renderPreset.reflection));
  if(!renderReflectionTarget||renderReflectionTarget.width!==width||renderReflectionTarget.height!==height){
    if(renderReflectionTarget)renderReflectionTarget.dispose();
    renderReflectionTarget=new THREE.WebGLRenderTarget(width,height,{
      type:THREE.HalfFloatType,
      generateMipmaps:true,
      minFilter:THREE.LinearMipmapLinearFilter,
      magFilter:THREE.LinearFilter,
      colorSpace:THREE.LinearSRGBColorSpace,
      depthBuffer:true,
      stencilBuffer:false,
      samples:0
    });
    renderReflectionTarget.texture.name='station-planar-reflection';
  }
  renderReflectionUniforms.uReflectionTexture.value=renderReflectionTarget.texture;
  renderReflectionUniforms.uReflectionEnabled.value=1;
}

function renderPixelRatioLimit(preset=renderPreset){
  if(!preset)return 1;
  const dpr=window.devicePixelRatio||1;
  return preset===QUALITY_PRESETS.BASSE?.75*Math.min(dpr,1):Math.min(dpr,preset.pixelRatio);
}

function renderEffectivePixelRatio(value,preset=renderPreset){
  if(!preset)return 1;
  const limit=renderPixelRatioLimit(preset);
  const floor=Math.min(.6,limit);
  const requested=Number.isFinite(value)?value:preset.pixelRatio;
  return clamp(requested,floor,limit);
}

function renderResize(){
  if(!renderBuilt)return;
  const renderer=Game.renderer;
  const effective=renderEffectivePixelRatio(renderDynamicPixelRatio,renderPreset);
  if(effective!==renderDynamicPixelRatio){
    renderDynamicPixelRatio=effective;
    renderer.setPixelRatio(effective);
  }
  const size=renderer.getSize(renderSize);
  renderLogicalWidth=size.x;
  renderLogicalHeight=size.y;
  renderEnsureReflectionTarget();
  if(renderPreset.bloom){
    if(!renderComposer)renderCreateComposer();
    else{
      renderComposer.setPixelRatio(renderer.getPixelRatio());
      renderComposer.setSize(renderLogicalWidth,renderLogicalHeight);
    }
  }
}

function renderApplyPixelRatio(value){
  if(!renderPreset)return;
  renderDynamicPixelRatio=renderEffectivePixelRatio(value,renderPreset);
  const renderer=Game.renderer;
  renderer.setPixelRatio(renderDynamicPixelRatio);
  renderer.setSize(renderLogicalWidth||window.innerWidth,renderLogicalHeight||window.innerHeight);
  renderResize();
}

function renderApplyQuality(name){
  const key=String(name||'').toUpperCase();
  const preset=QUALITY_PRESETS[key];
  if(!preset)return Game.quality;
  Game.quality=key;
  renderPreset=preset;
  renderDynamicPixelRatio=renderEffectivePixelRatio(preset.pixelRatio,preset);
  renderLowFpsTime=0;
  renderFloorLowFpsTime=0;
  renderDynamicCooldown=0;
  if(lightingApplyQuality)lightingApplyQuality(preset);
  const renderer=Game.renderer;
  renderer.setPixelRatio(renderDynamicPixelRatio);
  renderer.setSize(window.innerWidth,window.innerHeight);
  if(renderPreset.bloom)renderCreateComposer();
  else renderDisposeComposer();
  renderResize();
  return Game.quality;
}

function renderUpdateMirrorCamera(camera,floorY){
  camera.updateMatrixWorld();
  renderPlanePoint.set(0,floorY,0);
  renderNormal.set(0,1,0);
  renderCameraPosition.setFromMatrixPosition(camera.matrixWorld);
  renderView.subVectors(renderPlanePoint,renderCameraPosition);
  renderView.reflect(renderNormal).negate().add(renderPlanePoint);
  renderRotation.extractRotation(camera.matrixWorld);
  renderLookAt.set(0,0,-1).applyMatrix4(renderRotation).add(renderCameraPosition);
  renderLookTarget.subVectors(renderPlanePoint,renderLookAt);
  renderLookTarget.reflect(renderNormal).negate().add(renderPlanePoint);
  renderMirrorCamera.position.copy(renderView);
  renderMirrorCamera.up.set(0,1,0).applyMatrix4(renderRotation).reflect(renderNormal);
  renderMirrorCamera.lookAt(renderLookTarget);
  renderMirrorCamera.near=camera.near;
  renderMirrorCamera.far=camera.far;
  renderMirrorCamera.fov=camera.fov;
  renderMirrorCamera.aspect=camera.aspect;
  renderMirrorCamera.updateMatrixWorld();
  renderMirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
  renderMirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  renderTextureMatrix.set(
    .5,0,0,.5,
    0,.5,0,.5,
    0,0,.5,.5,
    0,0,0,1
  );
  renderTextureMatrix.multiply(renderMirrorCamera.projectionMatrix);
  renderTextureMatrix.multiply(renderMirrorCamera.matrixWorldInverse);
  renderReflectionUniforms.uReflectionTextureMatrix.value=renderTextureMatrix;
  renderPlane.setFromNormalAndCoplanarPoint(renderNormal,renderPlanePoint);
  renderPlane.applyMatrix4(renderMirrorCamera.matrixWorldInverse);
  renderClipPlane.set(renderPlane.normal.x,renderPlane.normal.y,renderPlane.normal.z,renderPlane.constant);
  const projection=renderMirrorCamera.projectionMatrix;
  renderQ.set(
    (Math.sign(renderClipPlane.x)+projection.elements[8])/projection.elements[0],
    (Math.sign(renderClipPlane.y)+projection.elements[9])/projection.elements[5],
    -1,
    (1+projection.elements[10])/projection.elements[14]
  );
  renderClipPlane.multiplyScalar(2/renderClipPlane.dot(renderQ));
  projection.elements[2]=renderClipPlane.x;
  projection.elements[6]=renderClipPlane.y;
  projection.elements[10]=renderClipPlane.z+1-.003;
  projection.elements[14]=renderClipPlane.w;
  renderMirrorCamera.projectionMatrixInverse.copy(projection).invert();
}

function renderUpdateReflection(){
  const renderer=Game.renderer;
  const camera=Game.camera;
  if(!camera)return;
  const focus=player.freeView?camera.position:player.pos;
  const floorY=LEVEL_Y[levelOf(focus.y)];
  renderReflectionUniforms.uReflY.value=floorY;
  if(!renderPreset||renderPreset.reflection<=0||!renderReflectionTarget)return;
  renderUpdateMirrorCamera(camera,floorY);
  const currentTarget=renderer.getRenderTarget();
  const currentXr=renderer.xr.enabled;
  const currentShadow=renderer.shadowMap.autoUpdate;
  const currentTone=renderer.toneMapping;
  const currentEnabled=renderReflectionUniforms.uReflectionEnabled.value;
  const hidden=[];
  Game.scene.traverse((object)=>{
    const material=object.material;
    const materialNoReflect=Array.isArray(material)?material.some((entry)=>entry&&entry.userData&&entry.userData.noReflect):material&&material.userData&&material.userData.noReflect;
    if((object.userData&&object.userData.noReflect)||materialNoReflect){
      hidden.push([object,object.visible]);
      object.visible=false;
    }
  });
  try{
    renderReflectionUniforms.uReflectionEnabled.value=0;
    renderer.xr.enabled=false;
    renderer.shadowMap.autoUpdate=false;
    renderer.toneMapping=THREE.NoToneMapping;
    renderer.setRenderTarget(renderReflectionTarget);
    renderer.state.buffers.depth.setMask(true);
    if(!renderer.autoClear)renderer.clear();
    renderer.render(Game.scene,renderMirrorCamera);
  }finally{
    for(const [object,visible] of hidden)object.visible=visible;
    renderReflectionUniforms.uReflectionEnabled.value=currentEnabled;
    renderer.setRenderTarget(currentTarget);
    renderer.xr.enabled=currentXr;
    renderer.shadowMap.autoUpdate=currentShadow;
    renderer.toneMapping=currentTone;
    if(camera.viewport)renderer.state.viewport(camera.viewport);
  }
}

function renderUpdateStats(frameDt,ms){
  const safeDt=clamp(frameDt||1/60,.001,.25);
  Game.stats.fps=damp(Game.stats.fps,1/safeDt,3,safeDt);
  Game.stats.ms=damp(Game.stats.ms,ms,5,safeDt);
  renderDynamicCooldown=Math.max(0,renderDynamicCooldown-safeDt);
  renderQualityCooldown=Math.max(0,renderQualityCooldown-safeDt);
  if(!renderDynamicEnabled||player.freeView){
    renderLowFpsTime=0;
    renderFloorLowFpsTime=0;
    return;
  }
  const floor=Math.min(.6,renderPixelRatioLimit(renderPreset));
  if(Game.stats.fps<45){
    renderLowFpsTime+=safeDt;
    if(renderLowFpsTime>=3&&renderDynamicCooldown<=0&&renderDynamicPixelRatio>floor+.0001){
      renderApplyPixelRatio(renderDynamicPixelRatio-.1);
      renderLowFpsTime=0;
      renderDynamicCooldown=2;
    }
  }else renderLowFpsTime=0;
  if(Game.stats.fps<35&&renderDynamicPixelRatio<=floor+.0001)renderFloorLowFpsTime+=safeDt;
  else renderFloorLowFpsTime=0;
  if(renderFloorLowFpsTime>=6&&renderQualityCooldown<=0){
    const order=['BASSE','MOYENNE','HAUTE'];
    const current=String(Game.quality).toUpperCase();
    const index=order.indexOf(current);
    const lower=index>0?order[index-1]:null;
    if(lower){
      renderApplyQuality(lower);
      renderQualityCooldown=60;
    }
    renderFloorLowFpsTime=0;
  }
}

function renderHoleDistance(position,hole){
  const dx=Math.max(hole.x[0]-position.x,0,position.x-hole.x[1]);
  const dz=Math.max(hole.z[0]-position.z,0,position.z-hole.z[1]);
  return Math.hypot(dx,dz);
}

function updateLevelVisibility(camera){
  if(!camera||!Game.levels||!Game.world)return;
  const position=camera.position;
  const level=levelOf(position.y);
  const visible=[false,false,false,false];
  if(level===0){
    visible[0]=true;
    visible[1]=true;
    const holes=LAYOUT.levels[0].holes;
    visible[2]=renderHoleDistance(position,holes[1])<25||renderHoleDistance(position,holes[0])<25;
  }else if(level===1){
    visible[0]=true;
    visible[1]=true;
    visible[2]=true;
    visible[3]=true;
  }else if(level===2){
    visible[1]=true;
    visible[2]=true;
    visible[3]=true;
    visible[0]=Math.abs(position.z)<9&&position.x>=-24&&position.x<=18;
  }else{
    visible[1]=true;
    visible[2]=true;
    visible[3]=true;
  }
  for(let i=0;i<Game.levels.length;i++)Game.levels[i].visible=visible[i];
  Game.world.visible=true;
  return visible;
}

function renderStation(dt=0,frameDt=dt){
  if(!renderBuilt)return;
  updateLevelVisibility(Game.camera);
  const renderer=Game.renderer;
  const size=renderer.getSize(renderSize);
  if(size.x!==renderLogicalWidth||size.y!==renderLogicalHeight)renderResize();
  renderer.info.reset();
  const started=performance.now();
  renderUpdateReflection();
  renderReflectionUniforms.uReflectionEnabled.value=renderPreset.reflection>0?1:0;
  try{
    if(renderPreset.bloom&&renderComposer)renderComposer.render(dt||1/60);
    else renderer.render(Game.scene,Game.camera);
  }finally{
    renderReflectionUniforms.uReflectionEnabled.value=0;
  }
  renderUpdateStats(frameDt,performance.now()-started);
}

function buildRender(scene=Game.scene,renderer=Game.renderer){
  if(renderBuilt)return window.STATION.render;
  renderBuilt=true;
  const params=new URLSearchParams(window.location.search);
  const requested=params.get('quality');
  if(QUALITY_PRESETS[requested])Game.quality=requested;
  renderPreset=QUALITY_PRESETS[Game.quality]||QUALITY_PRESETS.HAUTE;
  renderDynamicEnabled=params.get('dynres')!=='0'&&!params.has('view');
  renderQualityCooldown=0;
  renderFloorLowFpsTime=0;
  renderFallbackTexture=renderMakeFallbackTexture();
  renderReflectionUniforms.uReflectionTexture.value=renderFallbackTexture;
  for(const [name,material] of Object.entries(renderReflectionMaterials))renderInstallReflectionMaterial(MAT[name],name);
  Game.stats={fps:60,ms:0};
  renderer.info.autoReset=false;
  renderDynamicPixelRatio=renderEffectivePixelRatio(renderPreset.pixelRatio,renderPreset);
  renderer.setPixelRatio(renderDynamicPixelRatio);
  renderer.setSize(window.innerWidth,window.innerHeight);
  if(lightingApplyQuality)lightingApplyQuality(renderPreset);
  if(renderPreset.bloom)renderCreateComposer();
  else renderDisposeComposer();
  renderResize();
  window.STATION.renderFrame=renderStation;
  window.STATION.updateLevelVisibility=updateLevelVisibility;
  window.STATION.applyQuality=renderApplyQuality;
  window.STATION.renderResize=renderResize;
  window.STATION.buildRender=buildRender;
  window.STATION.render={
    get preset(){return renderPreset;},
    get reflectionTarget(){return renderReflectionTarget;},
    get reflectionCamera(){return renderMirrorCamera;},
    get composer(){return renderComposer;},
    get bloom(){return renderBloom;},
    get outputPass(){return renderOutputPass;},
    get pixelRatio(){return renderDynamicPixelRatio;},
    get dynamicEnabled(){return renderDynamicEnabled;},
    get uniforms(){return renderReflectionUniforms;},
    updateLevelVisibility,
    render:renderStation,
    applyQuality:renderApplyQuality,
    resize:renderResize
  };
  return window.STATION.render;
}
