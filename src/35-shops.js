const shopRecords=[];

function shopBox(builder,mat,x0,y0,z0,x1,y1,z1,tag,opts={}){
  return builder.box(mat,x0,y0,z0,x1,y1,z1,{solid:true,tag,...opts});
}

function shopVisualBox(builder,mat,x0,y0,z0,x1,y1,z1,tag,opts={}){
  return builder.box(mat,x0,y0,z0,x1,y1,z1,{solid:false,tag,...opts});
}

function shopMatrix(x,y,z,angle=0,scale=null){
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0,angle,0)),
    scale||new THREE.Vector3(1,1,1)
  );
}

function shopMatrixEuler(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),
    new THREE.Vector3(sx,sy,sz)
  );
}

function shopWallShelf(builder,x0,x1,z,y,tag){
  shopVisualBox(builder,'wood',x0,y,z-.18,x1,y+.08,z+.18,tag);
}

function shopWallGlowMaterial(){
  const texture=makeCanvasTexture(256,256,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#8a6a4f');
    gradient.addColorStop(.45,'#5b4a3a');
    gradient.addColorStop(1,'#2b2522');
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,w,h);
    const glow=ctx.createRadialGradient(w*.5,0,0,w*.5,0,w*.7);
    glow.addColorStop(0,'rgba(255,220,170,.32)');
    glow.addColorStop(1,'rgba(255,220,170,0)');
    ctx.fillStyle=glow;
    ctx.fillRect(0,0,w,h);
  },{repeat:1});
  const material=new THREE.MeshStandardMaterial({map:texture,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.16,roughness:.9,metalness:0});
  material.userData.baseEmissive=0xffffff;
  material.userData.baseEmissiveIntensity=.16;
  material.userData.dimmable=true;
  material.userData.noReflect=true;
  material.userData.receiveShadow=false;
  return material;
}

function shopAddWallGlow(builder,spec,material){
  const north=spec.side==='north';
  const matrix=shopMatrixEuler(
    (spec.x0+spec.x1)*.5,-5.45,north?-15.89:15.89,
    0,north?0:Math.PI,0,spec.x1-spec.x0-.3,2.75,1
  );
  builder.instances(new THREE.PlaneGeometry(1,1),material,[matrix],{castShadow:false});
}

function shopAddSign(builder,draw,w,h,x,y,z,angle=0,emissive=.8){
  const sign=makeSign(draw,w,h,{emissive,dimmable:true});
  const mesh=sign.mesh;
  mesh.position.set(x,y,z);
  mesh.rotation.y=angle;
  mesh.userData.noReflect=true;
  mesh.receiveShadow=false;
  builder.group.add(mesh);
  return sign;
}

function shopBuildShell(builder,spec){
  const north=spec.side==='north';
  const back=north?-16:16;
  const facade=north?-11.8:11.8;
  const z0=Math.min(back,facade);
  const z1=Math.max(back,facade);
  const zMid=(z0+z1)/2;
  const top=-3.6;
  const doorX=(spec.x0+spec.x1)/2;
  const doorHalf=.8;
  shopVisualBox(builder,spec.floor,spec.x0+.12,-7.01,z0+.12,spec.x1-.12,-6.995,z1-.12,`${spec.id}-sol`);
  shopBox(builder,'wood',spec.x0,-7,z0,spec.x0+.12,top,z1,`${spec.id}-joue-gauche`);
  shopBox(builder,'wood',spec.x1-.12,-7,z0,spec.x1,top,z1,`${spec.id}-joue-droite`);
  const backPanel=north?back+.06:back-.06;
  shopVisualBox(builder,'wood',spec.x0+.12,-7,backPanel-.03,spec.x1-.12,top,backPanel+.03,`${spec.id}-fond`);
  shopVisualBox(builder,'steelDark',spec.x0+.12,top-.12,z0+.12,spec.x1-.12,top,z1-.12,`${spec.id}-plafond`);
  shopVisualBox(builder,'ledWarm',spec.x0+.5,top-.16,zMid-.04,spec.x1-.5,top-.10,zMid+.04,`${spec.id}-led`);
  const leftEnd=doorX-doorHalf;
  const rightStart=doorX+doorHalf;
  if(leftEnd>spec.x0+.12)shopBox(builder,'glass',spec.x0+.12,-7,facade-.03,leftEnd,-4.5,facade+.03,`${spec.id}-vitre-gauche`);
  if(rightStart<spec.x1-.12)shopBox(builder,'glass',rightStart,-7,facade-.03,spec.x1-.12,-4.5,facade+.03,`${spec.id}-vitre-droite`);
  for(const x of [spec.x0+.12,doorX-doorHalf,doorX+doorHalf,spec.x1-.12]){
    shopBox(builder,'steelDark',x-.03,-7,facade-.08,x+.03,-4.5,facade+.08,`${spec.id}-menuiserie`);
  }
  shopBox(builder,'steelDark',spec.x0+.12,-4.5,facade-.08,spec.x1-.12,-4.42,facade+.08,`${spec.id}-traverse`);
  shopVisualBox(builder,'steelDark',spec.x0+.12,-4.5,facade-.08,spec.x1-.12,top,facade+.08,`${spec.id}-bandeau`);
  const signWidth=Math.min(6,spec.x1-spec.x0-1);
  shopAddSign(builder,(ctx,w,h)=>{
    ctx.fillStyle='#111820';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#f7e7c6';
    ctx.font=`700 ${Math.round(h*.55)}px ${FONT_FAMILY}`;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(spec.name,w*.5,h*.52);
  },signWidth,.55,doorX,-4.05,facade+(north?.09:-.09),north?0:Math.PI,.9);
  shopRecords.push({...spec,back,facade,doorX,doorWidth:1.6,top});
}

function shopTable(builder,x,z,tag){
  builder.cyl('wood',x,-6.25,z,.55,.12,{solid:true,segments:16,tag:`${tag}-table`});
  for(const dx of [-.35,.35])for(const dz of [-.35,.35]){
    shopVisualBox(builder,'steelDark',x+dx-.035,-7,z+dz-.035,x+dx+.035,-6.25,z+dz+.035,`${tag}-pied`);
  }
}

function shopChair(builder,x,z,tag){
  shopBox(builder,'wood',x-.22,-6.55,z-.22,x+.22,-6.1,z+.22,`${tag}-siege`);
  shopBox(builder,'steelDark',x-.22,-6.1,z-.22,x+.22,-5.55,z-.16,`${tag}-dossier`);
}

function shopPendant(builder,x,z,tag){
  builder.cyl('steelDark',x,-4.55,z,.025,.85,{solid:false,segments:8,tag:`${tag}-suspension`});
  builder.cyl('ledWarm',x,-4.7,z,.18,.12,{solid:false,segments:16,tag:`${tag}-suspension-led`});
}

function shopBuildCafe(builder,spec,colored){
  const counterX0=spec.x1-3.5;
  const counterX1=spec.x1-.5;
  shopBox(builder,'wood',counterX0,-7,-15.5,counterX1,-6.1,-14.5,`${spec.id}-comptoir`);
  shopBox(builder,'terrazzo',counterX0,-6.1,-15.5,counterX1,-5.95,-14.5,`${spec.id}-comptoir-pierre`);
  shopBox(builder,'steelDark',-23.4,-5.95,-15.25,-22.6,-5.25,-14.75,`${spec.id}-machine`);
  shopVisualBox(builder,'ledWarm',-23.35,-5.45,-14.74,-22.65,-5.35,-14.72,`${spec.id}-machine-led`);
  const levels=[-6.2,-5.6,-5.0,-4.4];
  const bottleMatrices=[];
  const bottleColors=[];
  const cupMatrices=[];
  const trayMatrices=[];
  const bottlePalette=[0x6b8f71,0xb86b4b,0xd5b36a,0x6c7f9e,0x4f6248,0x7a4b3a];
  const rng=makeRng(3100);
  let bottleIndex=0;
  for(const y of levels){
    shopWallShelf(builder,-30.5,-25.5,-15.55,y,`${spec.id}-etagere-${y}`);
    for(let x=-30.25;x<-25.7;x+=.42){
      const height=.22+rng()*.18;
      bottleMatrices.push(shopMatrixEuler(x,y+.08+height*.5,-15.55,0,0,0,.8+rng()*.4,height/.28,.8+rng()*.4));
      bottleColors.push(bottlePalette[bottleIndex++%bottlePalette.length]);
    }
    for(let x=-30.1;x<-25.8;x+=1.05)cupMatrices.push(shopMatrix(x,y+.14,-15.35));
  }
  for(const x of [-24.2,-23.8,-24.2,-23.8,-24.2,-23.8])cupMatrices.push(shopMatrix(x,-5.89,-14.8));
  bottleMatrices.push(shopMatrixEuler(-22.2,-5.78,-14.8,0,0,0,.7,1.2,.7));
  bottleColors.push(0x4f4f4f);
  trayMatrices.push(shopMatrixEuler(-24,-5.91,-14.8,0,0,0,.55,.06,.35));
  const tables=[[-29,-13],[-29,-15],[-23,-13]];
  for(let i=0;i<tables.length;i++){
    const [x,z]=tables[i];
    shopTable(builder,x,z,`${spec.id}-${i}`);
    shopChair(builder,x-.75,z,`${spec.id}-${i}-gauche`);
    shopChair(builder,x+.75,z,`${spec.id}-${i}-droite`);
    shopPendant(builder,x,z,`${spec.id}-${i}`);
    cupMatrices.push(shopMatrix(x,-6.07,z));
    bottleMatrices.push(shopMatrixEuler(x+.25,-6.07,z,0,0,0,.7,.7,.7));
    bottleColors.push(bottlePalette[(i+2)%bottlePalette.length]);
  }
  shopAddSign(builder,(ctx,w,h)=>{
    ctx.fillStyle='#172027';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#f4e7c8';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font=`700 ${Math.round(h*.18)}px ${FONT_FAMILY}`;
    ctx.fillText('CAFÉ',w*.5,h*.18);
    ctx.font=`500 ${Math.round(h*.13)}px ${FONT_FAMILY}`;
    ctx.fillText('ESPRESSO  1,50 €',w*.5,h*.43);
    ctx.fillText('THÉ  1,20 €',w*.5,h*.65);
    ctx.font=`500 ${Math.round(h*.11)}px ${FONT_FAMILY}`;
    ctx.fillText('Fait maison',w*.5,h*.84);
  },2.4,1,-22.5,-4.35,-15.85,0,.25);
  builder.instances(new THREE.CylinderGeometry(.06,.08,.28,10),colored,bottleMatrices,{colors:bottleColors,castShadow:false});
  builder.instances(new THREE.CylinderGeometry(.07,.09,.12,12),MAT.aluminium,cupMatrices,{castShadow:false});
  builder.instances(new THREE.BoxGeometry(1,1,1),'steelDark',trayMatrices,{castShadow:false});
}

function shopShelf(builder,shelf,tag){
  const levels=[-6.8,-6.2,-5.6,-5.0];
  if(shelf.axis==='x'){
    shopVisualBox(builder,'wood',shelf.x0,-7,shelf.z-.18,shelf.x1,-4.6,shelf.z-.14,`${tag}-fond`);
    shopVisualBox(builder,'steelDark',shelf.x0,-7,shelf.z-.18,shelf.x0+.06,-4.6,shelf.z+.18,`${tag}-cote`);
    shopVisualBox(builder,'steelDark',shelf.x1-.06,-7,shelf.z-.18,shelf.x1,-4.6,shelf.z+.18,`${tag}-cote`);
    for(const y of levels)shopVisualBox(builder,'wood',shelf.x0,y,shelf.z-.18,shelf.x1,y+.08,shelf.z+.18,`${tag}-etagere`);
    addSolid(shelf.x0,-7,shelf.z-.18,shelf.x1,-4.6,shelf.z+.18,{tag});
  }else{
    shopVisualBox(builder,'wood',shelf.x-.18,-7,shelf.z0,shelf.x-.14,-4.6,shelf.z1,`${tag}-fond`);
    shopVisualBox(builder,'steelDark',shelf.x-.18,-7,shelf.z0,shelf.x+.18,-4.6,shelf.z0+.06,`${tag}-cote`);
    shopVisualBox(builder,'steelDark',shelf.x-.18,-7,shelf.z1-.06,shelf.x+.18,-4.6,shelf.z1,`${tag}-cote`);
    for(const y of levels)shopVisualBox(builder,'wood',shelf.x-.18,y,shelf.z0,shelf.x+.18,y+.08,shelf.z1,`${tag}-etagere`);
    addSolid(shelf.x-.18,-7,shelf.z0,shelf.x+.18,-4.6,shelf.z1,{tag});
  }
}

function shopBuildBookstore(builder,spec,colored){
  const shelves=[
    {axis:'x',x0:-16.5,x1:-14.5,z:-15.55},
    {axis:'x',x0:-14,x1:-12,z:-15.55},
    {axis:'x',x0:-11.5,x1:-9.5,z:-15.55},
    {axis:'z',x:-16.55,z0:-15.3,z1:-12.5},
    {axis:'z',x:-9.45,z0:-15.3,z1:-12.5}
  ];
  const levels=[-6.8,-6.2,-5.6,-5.0];
  const palette=[0x6b3f3f,0x354b63,0x7a6238,0x4f6248,0x51445f,0x7a4b3a,0x2f4f4f,0x8a6a3a];
  const bookMatrices=[];
  const bookColors=[];
  const rng=makeRng(3200);
  let bookIndex=0;
  for(let i=0;i<shelves.length;i++){
    const shelf=shelves[i];
    shopShelf(builder,shelf,`${spec.id}-rayonnage-${i}`);
    for(const y of levels){
      const start=shelf.axis==='x'?shelf.x0:shelf.z0;
      const end=shelf.axis==='x'?shelf.x1:shelf.z1;
      let cursor=start+.1;
      while(cursor<end-.1){
        const thickness=.08+rng()*.1;
        const height=.22+rng()*.16;
        const lean=rng()<.12?(rng()-.5)*.35:0;
        const along=cursor+thickness*.5;
        const bottom=y+.08;
        if(shelf.axis==='x'){
          bookMatrices.push(shopMatrixEuler(along,bottom+height*.5,shelf.z,0,0,lean,thickness,height,.22));
        }else{
          bookMatrices.push(shopMatrixEuler(shelf.x,bottom+height*.5,along,lean,Math.PI/2,0,thickness,height,.22));
        }
        bookColors.push(palette[bookIndex++%palette.length]);
        cursor+=thickness+.025+rng()*.035;
      }
    }
  }
  shopTable(builder,-15,-13.5,`${spec.id}-nouveautes`);
  for(const [x,z] of [[-15.25,-13.5],[-14.75,-13.5],[-15,-13.25],[-15,-13.75]]){
    let bottom=-6.13;
    for(let j=0;j<3;j++){
      const height=.12+rng()*.06;
      bookMatrices.push(shopMatrixEuler(x,bottom+height*.5,z,0,(rng()-.5)*.25,0,.22,height,.16));
      bookColors.push(palette[bookIndex++%palette.length]);
      bottom+=height+.01;
    }
  }
  builder.instances(new THREE.BoxGeometry(1,1,1),colored,bookMatrices,{colors:bookColors,castShadow:false});
}

function shopBuildBakery(builder,spec,colored){
  const north=spec.side==='north';
  const backZ=north?-15.55:15.55;
  const displayX0=spec.x0+.5;
  const displayX1=spec.x0+1.5;
  const z0=north?-15.5:12.5;
  const z1=north?-12.5:15.5;
  shopBox(builder,'steelDark',displayX0,-7,z0,displayX1,-6.2,z1,`${spec.id}-vitrine-base`);
  shopBox(builder,'glass',displayX0,-6.2,z0,displayX1,-5.6,z1,`${spec.id}-vitrine-verre`);
  for(const z of [z0,z1])shopBox(builder,'steelDark',displayX0,-6.2,z-.04,displayX1,-5.6,z+.04,`${spec.id}-vitrine-cadre`);
  shopVisualBox(builder,'ledWhite',displayX0+.1,-5.65,z0+.1,displayX1-.1,-5.58,z1-.1,`${spec.id}-vitrine-led`);
  const levels=[-6.2,-5.6,-5.0];
  for(const y of levels)shopWallShelf(builder,-28.5,-23.5,backZ,y,`${spec.id}-etagere-${y}`);
  const basketPositions=[[-24,z0+.5],[-24,z1-.5],[-25,z0+.5],[-25,z1-.5]];
  for(let i=0;i<basketPositions.length;i++){
    const [x,z]=basketPositions[i];
    builder.cyl('wood',x,-7,z,.35,.35,{solid:true,segments:12,tag:`${spec.id}-panier-${i}`});
  }
  const breadMatrices=[];
  const breadColors=[];
  const pastryMatrices=[];
  const pastryColors=[];
  const trayMatrices=[];
  const breadPalette=[0xd59a52,0xb87938,0xe0b56b,0x9b6538];
  const pastryPalette=[0xe2b36a,0xc98545,0xf0d39a,0xb87938];
  let breadIndex=0;
  for(let i=0;i<5;i++){
    const z=lerp(z0+.4,z1-.4,i/4);
    if(i%2===0){
      breadMatrices.push(shopMatrix(-30,-5.9,z,0,new THREE.Vector3(1.35,.7,1)));
      breadColors.push(breadPalette[breadIndex++%breadPalette.length]);
    }else{
      pastryMatrices.push(shopMatrixEuler(-30,-5.9,z,Math.PI/2,0,0));
      pastryColors.push(pastryPalette[breadIndex++%pastryPalette.length]);
    }
  }
  for(const y of levels){
    for(let x=-28.2;x<-23.7;x+=.55){
      if(breadIndex%2===0){
        breadMatrices.push(shopMatrix(x,y+.2,backZ,0,new THREE.Vector3(1.35,.7,1)));
        breadColors.push(breadPalette[breadIndex++%breadPalette.length]);
      }else{
        pastryMatrices.push(shopMatrixEuler(x,y+.16,backZ,Math.PI/2,0,0));
        pastryColors.push(pastryPalette[breadIndex++%pastryPalette.length]);
      }
    }
  }
  for(let i=0;i<basketPositions.length;i++){
    const [x,z]=basketPositions[i];
    trayMatrices.push(shopMatrixEuler(x,-6.62,z,0,0,0,.55,.06,.35));
    pastryMatrices.push(shopMatrixEuler(x,-6.48,z,Math.PI/2,0,0));
    pastryColors.push(pastryPalette[i%pastryPalette.length]);
  }
  builder.instances(new THREE.SphereGeometry(.16,8,6),colored,breadMatrices,{colors:breadColors,castShadow:false});
  builder.instances(new THREE.TorusGeometry(.12,.04,6,12),colored,pastryMatrices,{colors:pastryColors,castShadow:false});
  builder.instances(new THREE.BoxGeometry(1,1,1),'steelDark',trayMatrices,{castShadow:false});
  shopAddSign(builder,(ctx,w,h)=>{
    ctx.fillStyle='#172027';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#f4e7c8';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font=`700 ${Math.round(h*.18)}px ${FONT_FAMILY}`;
    ctx.fillText('PAINS  2,50 €',w*.5,h*.25);
    ctx.fillText('CROISSANTS  1,80 €',w*.5,h*.55);
    ctx.font=`500 ${Math.round(h*.14)}px ${FONT_FAMILY}`;
    ctx.fillText('Fait maison',w*.5,h*.82);
  },2.6,.9,-27,-4.1,north?-15.85:15.85,north?0:Math.PI,.3);
}

function shopAddBouquet(parts,x,z,baseY,seed,flowering=true,stemCount=null){
  const rng=makeRng(seed);
  const count=stemCount||10+Math.floor(rng()*5);
  const greenPalette=[0x3f7d4e,0x5b9b62,0x2f6848,0x476b3f];
  const flowerPalette=[0xd65b7a,0xf0c44e,0xb76bd4,0xf2f0e6,0xe58b4e,0xc94b42];
  for(let i=0;i<count;i++){
    const angle=rng()*Math.PI*2;
    const height=flowering?.65+rng()*.65:1.5+rng()*.7;
    const spread=.04+rng()*.12;
    const sx=x+Math.cos(angle)*spread;
    const sz=z+Math.sin(angle)*spread;
    parts.stems.push(shopMatrixEuler(sx,baseY,sz,0,angle,0,flowering?1:1.35,height,flowering?1:1.35));
    parts.stemColors.push(greenPalette[(i+seed)%greenPalette.length]);
    const leafCount=flowering?2:5;
    for(let j=0;j<leafCount;j++){
      const t=.25+rng()*.65;
      const leafAngle=angle+(j%2?Math.PI:-Math.PI)+rng()*.5;
      const lx=sx+Math.cos(leafAngle)*(.06+rng()*.08);
      const lz=sz+Math.sin(leafAngle)*(.06+rng()*.08);
      const ly=baseY+height*t;
      const leafScale=flowering?.8+rng()*.5:1.1+rng()*.6;
      parts.leaves.push(shopMatrixEuler(lx,ly,lz,.35+rng()*.55,leafAngle,(rng()-.5)*.7,leafScale,leafScale,1));
      parts.leafColors.push(greenPalette[(i+j+seed)%greenPalette.length]);
    }
    if(flowering&&i%3===0){
      const flowerY=baseY+height;
      const petals=5+(rng()<.5?1:0);
      const color=flowerPalette[(i+seed)%flowerPalette.length];
      for(let p=0;p<petals;p++){
        const a=p/petals*Math.PI*2+rng()*.08;
        parts.petals.push(shopMatrixEuler(sx+Math.cos(a)*.065,flowerY,sz+Math.sin(a)*.065,.35,-a,0,1,1,1));
        parts.petalColors.push(color);
      }
      parts.centers.push(shopMatrix(sx,flowerY,sz));
      parts.centerColors.push(0xf2c14e);
    }
  }
}

function shopBuildFlorist(builder,spec,colored,botanical){
  const buckets=[[-15.4,14.6],[-14.7,14.6],[-15.4,15.4],[-14.7,15.4],[-15,15],[-11.2,14.6],[-10.5,14.6],[-11.2,15.4],[-10.5,15.4],[-10.8,15]];
  const tallPlants=[[-16.2,12.5,-7],[-9.8,12.5,-7],[-16.2,15.3,-6.75],[-9.8,15.3,-6.75]];
  shopBox(builder,'wood',-16.6,-7,14.2,-14.2,-6.75,15.7,`${spec.id}-gradin-gauche`);
  shopBox(builder,'wood',-11.8,-7,14.2,-9.4,-6.75,15.7,`${spec.id}-gradin-droit`);
  shopBox(builder,'wood',-16.7,-7,13,-15.7,-6.1,13.8,`${spec.id}-etabli`);
  shopVisualBox(builder,'steelDark',-16.55,-7,13.15,-16.47,-6.1,13.23,`${spec.id}-etabli-pied`);
  shopVisualBox(builder,'steelDark',-15.93,-7,13.57,-15.85,-6.1,13.65,`${spec.id}-etabli-pied`);
  const parts={stems:[],stemColors:[],leaves:[],leafColors:[],petals:[],petalColors:[],centers:[],centerColors:[]};
  const bucketMatrices=[];
  const greenPalette=[0x3f7d4e,0x5b9b62,0x2f6848,0x476b3f];
  for(let i=0;i<buckets.length;i++){
    const [x,z]=buckets[i];
    bucketMatrices.push(shopMatrix(x,-6.54,z));
    shopAddBouquet(parts,x,z,-6.33,4000+i,true);
  }
  for(let i=0;i<tallPlants.length;i++){
    const [x,z,baseY]=tallPlants[i];
    bucketMatrices.push(shopMatrixEuler(x,baseY+.25,z,0,0,0,1.2,1.2,1.2));
    addSolid(x-.25,baseY,z-.25,x+.25,baseY+.5,z+.25,{tag:`${spec.id}-plante-${i}`});
    shopAddBouquet(parts,x,z,baseY+.5,4100+i,false,3);
  }
  for(let i=0;i<3;i++){
    const x=-16.2,z=13.15+i*.25,baseY=-6.1;
    bucketMatrices.push(shopMatrixEuler(x,baseY+.105,z,0,0,0,.5,.5,.5));
    shopAddBouquet(parts,x,z,baseY+.21,4200+i,true,6);
  }
  for(let i=0;i<14;i++){
    const x=lerp(-16.5,-9.5,i/13);
    parts.stems.push(shopMatrixEuler(x,-3.82,14.8,0,0,Math.PI/2,.8,.45,.8));
    parts.stemColors.push(greenPalette[i%greenPalette.length]);
    for(let j=0;j<3;j++){
      parts.leaves.push(shopMatrixEuler(x,-3.85-(j%2)*.08,14.8+(j-1)*.08,.4+j*.35,i*.7+j,0,.9,1.1,1));
      parts.leafColors.push(greenPalette[(i+j)%greenPalette.length]);
    }
  }
  const stemGeometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,0,0),
    new THREE.Vector3(.035,.32,.015),
    new THREE.Vector3(-.025,.68,.035),
    new THREE.Vector3(.045,1,0)
  ]),8,.012,5,false);
  builder.instances(new THREE.CylinderGeometry(.22,.26,.42,12),'steel',bucketMatrices,{castShadow:false});
  builder.instances(stemGeometry,botanical,parts.stems,{colors:parts.stemColors,castShadow:false});
  builder.instances(new THREE.PlaneGeometry(.14,.34),botanical,parts.leaves,{colors:parts.leafColors,castShadow:false});
  builder.instances(new THREE.PlaneGeometry(.13,.22),botanical,parts.petals,{colors:parts.petalColors,castShadow:false});
  builder.instances(new THREE.SphereGeometry(.045,6,4),botanical,parts.centers,{colors:parts.centerColors,castShadow:false});
}

function shopBuildVending(builder){
  const screen=makeSign((ctx,w,h)=>{
    ctx.fillStyle='#10232d';
    ctx.fillRect(0,0,w,h);
    drawLogo(ctx,w*.16,h*.14,Math.min(w,h)*.09);
    ctx.fillStyle='#f5f7f8';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font=`700 ${Math.round(h*.12)}px ${FONT_FAMILY}`;
    ctx.fillText('BILLETS',w*.5,h*.25);
    ctx.font=`500 ${Math.round(h*.09)}px ${FONT_FAMILY}`;
    ctx.fillText('CAFÉ  1,50 €',w*.5,h*.48);
    ctx.fillText('EAU  1,20 €',w*.5,h*.65);
    ctx.fillStyle='#7de2b0';
    ctx.fillText('ACHAT RAPIDE',w*.5,h*.84);
  },1,1.4,{emissive:.9,dimmable:true});
  const matrices=[shopMatrix(-5,-5.8,15.12,Math.PI),shopMatrix(-3,-5.8,15.12,Math.PI)];
  const mesh=builder.instances(screen.mesh.geometry,screen.material,matrices,{castShadow:false});
  mesh.userData.noReflect=true;
  mesh.receiveShadow=false;
  for(const x of [-5,-3]){
    shopBox(builder,'aluminium',x-.6,-7,15.15,x+.6,-4.8,15.8,`vending-${x}-corps`);
    shopVisualBox(builder,'steelDark',x-.55,-6.9,15.12,x+.55,-6.82,15.16,`vending-${x}-bas`);
    shopVisualBox(builder,'ledWhite',x-.55,-5,15.12,x+.55,-4.92,15.16,`vending-${x}-haut`);
  }
}

function buildShops(){
  if(window.STATION.shopsBuilt)return window.STATION.shops;
  window.STATION.shopsBuilt=true;
  shopRecords.length=0;
  const shopGroup=new THREE.Group();
  shopGroup.userData.noReflect=true;
  Game.levels[1].add(shopGroup);
  const builder=new LevelBuilder('Boutiques',shopGroup);
  const colored=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,metalness:0});
  colored.userData.baseEmissive=0x000000;
  colored.userData.noReflect=true;
  const botanical=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,metalness:0,side:THREE.DoubleSide});
  botanical.userData.baseEmissive=0x000000;
  botanical.userData.noReflect=true;
  botanical.userData.receiveShadow=false;
  const wallGlow=shopWallGlowMaterial();
  const specs=[
    {id:'cafe',name:'Le Quai Doré',x0:-31,x1:-21,side:'north',floor:'wood'},
    {id:'librairie',name:'Correspondances',x0:-17,x1:-9,side:'north',floor:'terrazzo'},
    {id:'boulangerie',name:'Mie de Nuit',x0:-31,x1:-23,side:'south',floor:'wood'},
    {id:'fleuriste',name:'Herbes Hautes',x0:-17,x1:-9,side:'south',floor:'terrazzo'}
  ];
  for(const spec of specs){
    shopBuildShell(builder,spec);
    shopAddWallGlow(builder,spec,wallGlow);
  }
  shopBuildCafe(builder,specs[0],colored);
  shopBuildBookstore(builder,specs[1],colored);
  shopBuildBakery(builder,specs[2],colored);
  shopBuildFlorist(builder,specs[3],colored,botanical);
  shopBuildVending(builder);
  builder.finish();
  shopGroup.traverse((object)=>{if(object.isMesh){object.castShadow=false;object.userData.noReflect=true;}});
  window.STATION.shops=shopRecords;
  return shopRecords;
}

window.STATION.buildShops=buildShops;
