const lightingFixtures=[];
const lightingPool=[];
const lightingAllLights=[];
const lightingInactiveLights=[];
const lightingMaterials=new Set();
let lightingBuilt=false;
let lightingAssignmentTimer=0;
let lightingDirectional=null;
let lightingHemisphere=null;
let lightingEmergencyHemisphere=null;
let lightingLevelGain=1;
const lightingLevelGains=[1,.83,.65,.62];
let lightingPreset=null;
let lightingDirectionalLevel=0;
let lightingDirectionalFade=1;
let lightingDirectionalPhase='idle';
let lightingBackgroundBase=null;
let lightingFixtureId=0;
let lightingFogShaderInstalled=false;

function lightingLevelIndex(level){
  if(Number.isInteger(level)&&level>=0&&level<=3)return level;
  const index=LEVEL_Y.findIndex((y)=>Math.abs(y-level)<.001);
  if(index<0)throw new Error(`Niveau inconnu : ${level}`);
  return index;
}

function addFixture(level,spec={}){
  const index=lightingLevelIndex(level);
  const x=Number.isFinite(Number(spec.x))?Number(spec.x):0;
  const y=Number.isFinite(Number(spec.y))?Number(spec.y):LEVEL_Y[index];
  const z=Number.isFinite(Number(spec.z))?Number(spec.z):0;
  const fixture={
    id:lightingFixtureId++,
    level:index,
    x,y,z,
    position:new THREE.Vector3(x,y,z),
    color:spec.color??0xffffff,
    intensity:Math.max(0,Number(spec.intensity)||0),
    range:Math.max(.1,Number(spec.range)||18),
    emergency:!!spec.emergency
  };
  lightingFixtures.push(fixture);
  return fixture;
}

function lightingPopulateFixtures(){
  if(lightingFixtures.length)return;
  for(let x=-28;x<=42;x+=10){
    for(const z of [-11,11])addFixture(1,{x,y:-1.55,z,color:0xfff4e8,intensity:35,range:32});
  }
  addFixture(1,{x:0,y:-1.55,z:0,color:0xfff4e8,intensity:50,range:36});
  addFixture(1,{x:10,y:-1.55,z:0,color:0xfff4e8,intensity:50,range:36});
  let index=0;
  for(let x=-27;x<=27;x+=10){
    for(const z of [-6,6]){
      addFixture(2,{x,y:-8.9,z,color:index%3===0?0xffd2a1:0xddeeff,intensity:29,range:30});
      index++;
    }
  }
  index=0;
  for(let z=-27;z<=27;z+=10){
    for(const x of [-6,6]){
      addFixture(3,{x,y:-16.67,z,color:index%3===0?0xd8fff4:0xddeeff,intensity:20,range:30});
      index++;
    }
  }
  const street=[-24,-12,0,12,24,36];
  for(let i=0;i<street.length;i++)addFixture(0,{x:street[i],y:3.2,z:22,color:i%2?0xffd2a1:0xddeeff,intensity:10,range:28});
  addFixture(0,{x:36,y:3.2,z:12,color:0xfff4e8,intensity:12,range:28});
  for(let level=0;level<4;level++){
    const anchors=[];
    for(const spec of LAYOUT.escalators){
      const frame=escFrame(spec);
      if(frame.topLevel===level)anchors.push({frame,s:frame.L});
      if(frame.bottomLevel===level)anchors.push({frame,s:0});
    }
    for(let i=0;i<4;i++){
      const anchor=anchors[i%anchors.length];
      const s=anchor.s===0?.8:anchor.frame.L-.8;
      const u=i%2===0?-2.2:2.2;
      const point=escPoint(anchor.frame,s,u,0);
      addFixture(level,{x:point.x,y:LEVEL_Y[level]+2.4,z:point.z,color:i%2===0?0x5dffa0:0xff5a55,intensity:level===0?16:(level===3?56:45),range:14,emergency:true});
    }
  }
  for(const spec of streetFixtureSpecs)addFixture(spec.level,spec);
}

function lightingFocus(){
  if(player.freeView&&Game.camera)return Game.camera.position;
  return player.pos;
}

function lightingFocusLevel(focus){
  return player.freeView?levelOf(focus.y):player.level;
}

function lightingNearAtrium(focus){
  return focus.x>-24&&focus.x<18&&Math.abs(focus.z)<7;
}

function lightingBrightnessCurve(){
  return Math.pow(clamp(Game.brightness,0,1),1.8);
}

function lightingEmergencyFactor(){
  return 1-smoothstep(.1,.35,Game.brightness);
}

function lightingScore(fixture,focus,focusLevel){
  const dx=focus.x-fixture.position.x;
  const dy=focus.y-fixture.position.y;
  const dz=focus.z-fixture.position.z;
  const distanceSquared=dx*dx+dy*dy+dz*dz;
  let score=fixture.intensity/(1+distanceSquared/60);
  if(fixture.level===focusLevel)score*=1.5;
  else if(Math.abs(fixture.level-focusLevel)===1){
    if(!lightingNearAtrium(focus))return 0;
    score*=.45;
  }else return 0;
  const weight=fixture.emergency?(Game.brightness<.2?100:.08+4*lightingEmergencyFactor()):Math.max(.001,lightingBrightnessCurve());
  return score*weight;
}

function lightingSetFixture(light,fixture){
  light.userData.fixture=fixture;
  if(!fixture)return;
  light.position.copy(fixture.position);
  light.color.set(fixture.color);
  light.distance=fixture.range;
}

function lightingRequestAssignment(light,fixture){
  const data=light.userData;
  if(data.phase!=='idle'||data.fixture===fixture)return;
  if(!data.fixture&&fixture){
    lightingSetFixture(light,fixture);
    data.phase='up';
    data.fade=0;
  }else{
    data.pendingFixture=fixture;
    data.phase='down';
  }
}

function lightingUpdateLight(light,dt){
  const data=light.userData;
  if(data.phase==='down'){
    data.fade=Math.max(0,data.fade-dt/.12);
    if(data.fade<=0){
      const next=data.pendingFixture;
      data.pendingFixture=null;
      lightingSetFixture(light,next);
      if(next){
        data.phase='up';
        data.fade=0;
      }else{
        data.phase='idle';
        data.fade=1;
      }
    }
  }else if(data.phase==='up'){
    data.fade=Math.min(1,data.fade+dt/.25);
    if(data.fade>=1)data.phase='idle';
  }
  const fixture=data.fixture;
  const factor=fixture?(fixture.emergency?lightingEmergencyFactor():lightingBrightnessCurve()*lightingLevelGain):0;
  light.intensity=Math.max(.0001,fixture?fixture.intensity*factor*data.fade:0);
}

function lightingAssign(){
  if(!lightingBuilt)return;
  const focus=lightingFocus();
  const focusLevel=lightingFocusLevel(focus);
  const ranked=lightingFixtures.map((fixture)=>({fixture,score:lightingScore(fixture,focus,focusLevel)}))
    .filter((entry)=>entry.score>0&&Number.isFinite(entry.score))
    .sort((a,b)=>b.score-a.score);
  const count=Math.min(lightingPool.length,ranked.length);
  const cutoff=count?ranked[count-1].score:0;
  const previous=new Set();
  for(const light of lightingPool){
    if(light.userData.fixture)previous.add(light.userData.fixture.id);
  }
  const selected=[];
  const selectedIds=new Set();
  for(const entry of ranked){
    if(selected.length>=lightingPool.length)break;
    if(previous.has(entry.fixture.id)&&entry.score>=cutoff*.82){
      selected.push(entry.fixture);
      selectedIds.add(entry.fixture.id);
    }
  }
  for(const entry of ranked){
    if(selected.length>=lightingPool.length)break;
    if(!selectedIds.has(entry.fixture.id)){
      selected.push(entry.fixture);
      selectedIds.add(entry.fixture.id);
    }
  }
  const used=new Set();
  for(const light of lightingPool){
    const data=light.userData;
    if(data.phase!=='idle'){
      if(data.fixture)used.add(data.fixture.id);
      if(data.pendingFixture)used.add(data.pendingFixture.id);
    }
  }
  const desired=new Array(lightingPool.length).fill(null);
  for(let i=0;i<lightingPool.length;i++){
    const data=lightingPool[i].userData;
    const fixture=data.fixture;
    if(data.phase==='idle'&&fixture&&selectedIds.has(fixture.id)&&!used.has(fixture.id)){
      desired[i]=fixture;
      used.add(fixture.id);
    }
  }
  for(let i=0;i<lightingPool.length;i++){
    if(desired[i])continue;
    const fixture=selected.find((item)=>!used.has(item.id))||null;
    if(fixture){
      desired[i]=fixture;
      used.add(fixture.id);
    }
  }
  for(let i=0;i<lightingPool.length;i++){
    if(lightingPool[i].userData.phase==='idle')lightingRequestAssignment(lightingPool[i],desired[i]);
  }
  lightingAssignmentTimer=0;
}

function lightingApplyMaterials(){
  const curve=lightingBrightnessCurve();
  for(const material of lightingMaterials){
    const base=material.userData.baseEmissiveIntensity;
    if(typeof base!=='number')continue;
    material.emissiveIntensity=base*(material.userData.dimmable?curve:1);
  }
}

function lightingApplyGlobal(){
  const curve=lightingBrightnessCurve();
  if(ceilingWood)ceilingWood.color.setScalar(.08+.92*curve*lightingLevelGain);
  if(lightingHemisphere)lightingHemisphere.intensity=1.0*curve*lightingLevelGain;
  if(lightingEmergencyHemisphere)lightingEmergencyHemisphere.intensity=.125*lightingEmergencyFactor();
  if(!Game.scene)return;
  const environmentGain=lightingFocusLevel(lightingFocus())===0 ? 1-.6*smoothstep(.25,.8,Game.brightness) : 1;
  Game.scene.environmentIntensity=Game.brightness<=0?0:Math.max(.02,1.0*curve*lightingLevelGain*environmentGain);
  if(lightingBackgroundBase&&Game.scene.background&&Game.scene.background.isColor){
    Game.scene.background.copy(lightingBackgroundBase).multiplyScalar(Game.brightness<=0?0:curve*lightingLevelGain);
  }
}

function lightingSetBrightness(value){
  const numeric=Number(value);
  if(!Number.isFinite(numeric))return Game.brightness;
  Game.brightness=clamp(numeric,0,1);
  lightingApplyMaterials();
  lightingApplyGlobal();
  if(lightingBuilt){
    lightingAssign();
    for(const light of lightingPool)lightingUpdateLight(light,0);
  }
  return Game.brightness;
}

function lightingCeilingForLevel(level){
  return level===0?12:LAYOUT.levels[level].ceilingY;
}

function lightingUpdateDirectional(dt,focus){
  const focusLevel=lightingFocusLevel(focus);
  if(lightingDirectionalPhase==='idle'&&focusLevel!==lightingDirectionalLevel)lightingDirectionalPhase='down';
  if(lightingDirectionalPhase==='down'){
    lightingDirectionalFade=Math.max(0,lightingDirectionalFade-dt/.12);
    if(lightingDirectionalFade<=0){
      lightingDirectionalLevel=focusLevel;
      lightingDirectionalPhase='up';
      lightingDirectionalFade=0;
    }
  }else if(lightingDirectionalPhase==='up'){
    lightingDirectionalFade=Math.min(1,lightingDirectionalFade+dt/.25);
    if(lightingDirectionalFade>=1)lightingDirectionalPhase='idle';
  }
  const level=lightingDirectionalLevel;
  const floorY=LEVEL_Y[level];
  const ceilingY=lightingCeilingForLevel(level);
  const mapSize=lightingPreset.shadow>0?lightingPreset.shadow:1024;
  const texel=28/mapSize;
  const x=Math.round(focus.x/texel)*texel;
  const z=Math.round(focus.z/texel)*texel;
  const angle=12*Math.PI/180;
  const distance=30;
  const cos=Math.cos(angle);
  const sin=Math.sin(angle);
  lightingDirectional.target.position.set(x,floorY,z);
  lightingDirectional.position.set(x+sin*distance,floorY+cos*distance,z);
  lightingDirectional.intensity=Math.max(.0001,.30*lightingBrightnessCurve()*lightingDirectionalFade*lightingLevelGain);
  if(lightingPreset.shadow>0){
    const near=Math.max(0,distance-(ceilingY-floorY-.08)/cos);
    const camera=lightingDirectional.shadow.camera;
    camera.near=near;
    camera.far=near+38;
    camera.left=-14;
    camera.right=14;
    camera.top=14;
    camera.bottom=-14;
    camera.updateProjectionMatrix();
  }
}

function lightingInstallContactShader(){
  const materials=[MAT.concrete,MAT.stone,MAT.terrazzo,MAT.stoneDark];
  for(const material of materials){
    if(!material||material.userData.stationContactShader)continue;
    material.userData.stationContactShader=true;
    material.onBeforeCompile=(shader)=>{
      shader.vertexShader=`varying vec3 vStationContactWorldPosition;\nvarying vec3 vStationContactWorldNormal;\n${shader.vertexShader}`;
      shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
        vec4 stationContactPosition=vec4(transformed,1.0);
        #ifdef USE_BATCHING
          stationContactPosition=batchingMatrix*stationContactPosition;
        #endif
        #ifdef USE_INSTANCING
          stationContactPosition=instanceMatrix*stationContactPosition;
        #endif
        stationContactPosition=modelMatrix*stationContactPosition;
        vStationContactWorldPosition=stationContactPosition.xyz;
        vec3 stationContactNormal=objectNormal;
        #ifdef USE_BATCHING
          stationContactNormal=mat3(batchingMatrix)*stationContactNormal;
        #endif
        #ifdef USE_INSTANCING
          stationContactNormal=mat3(instanceMatrix)*stationContactNormal;
        #endif
        vStationContactWorldNormal=normalize(mat3(modelMatrix)*stationContactNormal);
      `);
      shader.fragmentShader=`varying vec3 vStationContactWorldPosition;\nvarying vec3 vStationContactWorldNormal;\n${shader.fragmentShader}`;
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
        float stationContactDistance=100.0;
        float stationContactY=vStationContactWorldPosition.y;
        stationContactDistance=min(stationContactDistance,abs(stationContactY-0.0));
        stationContactDistance=min(stationContactDistance,abs(stationContactY-12.0));
        stationContactDistance=min(stationContactDistance,abs(stationContactY+7.0));
        stationContactDistance=min(stationContactDistance,abs(stationContactY+0.6));
        stationContactDistance=min(stationContactDistance,abs(stationContactY+14.0));
        stationContactDistance=min(stationContactDistance,abs(stationContactY+7.6));
        stationContactDistance=min(stationContactDistance,abs(stationContactY+22.0));
        stationContactDistance=min(stationContactDistance,abs(stationContactY+15.6));
        float stationContactVertical=1.0-smoothstep(.35,.75,abs(normalize(vStationContactWorldNormal).y));
        float stationContactFactor=mix(1.0,mix(.55,1.0,smoothstep(0.0,1.2,stationContactDistance)),stationContactVertical);
        #if defined( RE_IndirectDiffuse )
          irradiance*=stationContactFactor;
          iblIrradiance*=stationContactFactor;
        #endif
        #if defined( RE_IndirectSpecular )
          radiance*=stationContactFactor;
        #endif
        #include <lights_fragment_end>
      `);
    };
    material.customProgramCacheKey=()=> 'station-contact-v1';
    material.needsUpdate=true;
  }
}

function lightingInstallFogShader(){
  if(lightingFogShaderInstalled)return;
  lightingFogShaderInstalled=true;
  THREE.ShaderChunk.fog_pars_vertex=`
    #ifdef USE_FOG
      varying float vFogDepth;
      varying vec3 vStationFogWorldPosition;
    #endif
  `;
  THREE.ShaderChunk.fog_vertex=`
    #ifdef USE_FOG
      vFogDepth=-mvPosition.z;
      vec4 stationFogPosition=vec4(transformed,1.0);
      #ifdef USE_BATCHING
        stationFogPosition=batchingMatrix*stationFogPosition;
      #endif
      #ifdef USE_INSTANCING
        stationFogPosition=instanceMatrix*stationFogPosition;
      #endif
      stationFogPosition=modelMatrix*stationFogPosition;
      vStationFogWorldPosition=stationFogPosition.xyz;
    #endif
  `;
  THREE.ShaderChunk.fog_pars_fragment=`
    #ifdef USE_FOG
      uniform vec3 fogColor;
      varying float vFogDepth;
      varying vec3 vStationFogWorldPosition;
      #ifdef FOG_EXP2
        uniform float fogDensity;
      #else
        uniform float fogNear;
        uniform float fogFar;
      #endif
    #endif
  `;
  THREE.ShaderChunk.fog_fragment=`
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        float fogFactor=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
      #else
        float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
      #endif
      float stationFogHeight=smoothstep(-0.7,-0.55,vStationFogWorldPosition.y);
      float stationFogCamera=step(-1.5,cameraPosition.y);
      fogFactor*=stationFogHeight*stationFogCamera;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);
    #endif
  `;
}

function lightingCreateLight(){
  const light=new THREE.PointLight(0xffffff,0,18,1.5);
  light.name=`station-point-${lightingAllLights.length}`;
  light.castShadow=false;
  light.userData.fixture=null;
  light.userData.pendingFixture=null;
  light.userData.phase='idle';
  light.userData.fade=1;
  lightingAllLights.push(light);
  Game.scene.add(light);
  return light;
}

function lightingSetLightCount(count){
  if(!lightingBuilt)return;
  const target=clamp(Math.round(Number(count)||0),0,9);
  while(lightingPool.length>target){
    const light=lightingPool.pop();
    const data=light.userData;
    data.fixture=null;
    data.pendingFixture=null;
    data.phase='idle';
    data.fade=0;
    light.intensity=0;
    lightingInactiveLights.push(light);
  }
  while(lightingPool.length<target){
    const light=lightingInactiveLights.pop()||lightingCreateLight();
    const data=light.userData;
    data.fixture=null;
    data.pendingFixture=null;
    data.phase='idle';
    data.fade=0;
    lightingPool.push(light);
  }
  lightingAssign();
  for(const light of lightingPool)lightingUpdateLight(light,0);
}

function lightingApplyQuality(preset){
  if(!lightingBuilt||!preset)return;
  lightingPreset=preset;
  const renderer=Game.renderer;
  renderer.shadowMap.enabled=preset.shadow>0;
  if(lightingDirectional){
    lightingDirectional.castShadow=preset.shadow>0;
    const size=preset.shadow>0?preset.shadow:1024;
    const shadow=lightingDirectional.shadow;
    if(shadow.mapSize.x!==size||shadow.mapSize.y!==size){
      if(shadow.map){shadow.map.dispose();shadow.map=null;}
      shadow.mapSize.set(size,size);
    }
    shadow.needsUpdate=true;
  }
  lightingSetLightCount(preset.lights);
  lightingUpdateDirectional(0,lightingFocus());
}

function buildLighting(scene=Game.scene,renderer=Game.renderer){
  if(lightingBuilt)return window.STATION.lighting;
  lightingInstallFogShader();
  const qualityParam=new URLSearchParams(window.location.search).get('quality');
  if(QUALITY_PRESETS[qualityParam])Game.quality=qualityParam;
  lightingPreset=QUALITY_PRESETS[Game.quality]||QUALITY_PRESETS.HAUTE;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.95;
  renderer.shadowMap.enabled=lightingPreset.shadow>0;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  lightingPopulateFixtures();
  const params=new URLSearchParams(window.location.search);
  const requested=params.has('brightness')?Number(params.get('brightness')):Game.brightness;
  Game.brightness=clamp(Number.isFinite(requested)?requested:Game.brightness,0,1);
  lightingHemisphere=new THREE.HemisphereLight(0xfff4e8,0xb8b8b0,1.0);
  lightingHemisphere.name='station-hemisphere';
  scene.add(lightingHemisphere);
  lightingEmergencyHemisphere=new THREE.HemisphereLight(0x5dffa0,0x163c38,0);
  lightingEmergencyHemisphere.name='station-emergency-hemisphere';
  scene.add(lightingEmergencyHemisphere);
  lightingDirectional=new THREE.DirectionalLight(0xfff1df,.55);
  lightingDirectional.name='station-directional';
  lightingDirectional.castShadow=lightingPreset.shadow>0;
  lightingDirectional.shadow.mapSize.set(lightingPreset.shadow||1024,lightingPreset.shadow||1024);
  lightingDirectional.shadow.bias=-.0004;
  lightingDirectional.shadow.normalBias=.025;
  lightingDirectional.shadow.radius=2;
  scene.add(lightingDirectional);
  scene.add(lightingDirectional.target);
  for(let i=0;i<9;i++)lightingCreateLight();
  lightingPool.push(...lightingAllLights.slice(0,lightingPreset.lights));
  lightingInactiveLights.push(...lightingAllLights.slice(lightingPreset.lights));
  for(const light of lightingInactiveLights){
    light.intensity=0;
    light.userData.fade=0;
  }
  lightingBackgroundBase=scene.background&&scene.background.isColor?scene.background.clone():null;
  scene.environment=makeEnvMap(renderer);
  scene.environmentIntensity=1;
  lightingInstallContactShader();
  scene.traverse((object)=>{
    const materials=Array.isArray(object.material)?object.material:[object.material];
    for(const material of materials){
      if(material&&material.userData&&material.userData.baseEmissiveIntensity!==undefined)lightingMaterials.add(material);
    }
  });
  for(const material of ledMaterials)lightingMaterials.add(material);
  lightingBuilt=true;
  lightingApplyMaterials();
  lightingApplyGlobal();
  lightingAssign();
  const focus=lightingFocus();
  lightingLevelGain=lightingLevelGains[lightingFocusLevel(focus)];
  lightingApplyGlobal();
  lightingDirectionalLevel=lightingFocusLevel(focus);
  lightingUpdateDirectional(0,focus);
  for(const light of lightingPool)lightingUpdateLight(light,0);
  onUpdate((dt)=>{
    dt=clamp(dt||0,0,.1);
    const focus=lightingFocus();
    const targetGain=lightingLevelGains[lightingFocusLevel(focus)];
    lightingLevelGain=damp(lightingLevelGain,targetGain,10,dt);
    lightingAssignmentTimer+=dt;
    if(lightingAssignmentTimer>=.2)lightingAssign();
    lightingUpdateDirectional(dt,focus);
    for(const light of lightingPool)lightingUpdateLight(light,dt);
    lightingApplyMaterials();
    lightingApplyGlobal();
  });
  window.STATION.setBrightness=lightingSetBrightness;
  window.STATION.addFixture=addFixture;
  window.STATION.lightingFixtures=lightingFixtures;
  window.STATION.lightingPool=lightingPool;
  window.STATION.lightingAllLights=lightingAllLights;
  window.STATION.lighting={fixtures:lightingFixtures,pool:lightingPool,allLights:lightingAllLights,directional:lightingDirectional,hemisphere:lightingHemisphere,emergencyHemisphere:lightingEmergencyHemisphere,setBrightness:lightingSetBrightness,assign:lightingAssign,setLightCount:lightingSetLightCount,applyQuality:lightingApplyQuality};
  window.STATION.applyLightingQuality=lightingApplyQuality;
  return window.STATION.lighting;
}

window.STATION.buildLighting=buildLighting;
