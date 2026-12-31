// Aspect des zombies : géométries sculptées par le calcul et textures générées au chargement.
const zombieLookTile=.42;
const zombieLookPalette={
  marcheur:{skin:[.255,.225,.185],jacket:[.038,.055,.082],shirt:[.20,.185,.15],trim:[.022,.032,.05],pants:[.085,.068,.05],shoes:[.028,.026,.025],sole:[.012,.012,.012],hair:[.07,.055,.04]},
  rapide:{skin:[.265,.228,.195],jacket:[.105,.026,.022],shirt:[.085,.085,.088],trim:[.05,.014,.012],pants:[.075,.082,.092],shoes:[.022,.026,.034],sole:[.33,.32,.29],hair:[.02,.015,.012]},
  massif:{skin:[.235,.208,.165],jacket:[.038,.043,.05],shirt:[.11,.10,.09],trim:[.02,.022,.026],pants:[.055,.047,.038],shoes:[.022,.016,.011],sole:[.007,.006,.005],hair:[.03,.027,.022],vest:[.30,.31,.028],band:[.29,.30,.28],helmet:[.36,.13,.018]}
};

function zombieLookHash(x,y,z){
  const h=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;
  return h-Math.floor(h);
}

function zombieLookNoise(x,y,z){
  const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z);
  const fx=x-xi,fy=y-yi,fz=z-zi;
  const ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy),uz=fz*fz*(3-2*fz);
  const at=(i,j,k)=>zombieLookHash(xi+i,yi+j,zi+k);
  return lerp(lerp(lerp(at(0,0,0),at(1,0,0),ux),lerp(at(0,1,0),at(1,1,0),ux),uy),lerp(lerp(at(0,0,1),at(1,0,1),ux),lerp(at(0,1,1),at(1,1,1),ux),uy),uz);
}

const zombieLookGauss=(x,y,cx,cy,sx,sy)=>Math.exp(-(((x-cx)/sx)**2+((y-cy)/sy)**2));

function zombieLookCurve(table,t){
  if(t<=table[0][0])return table[0][1];
  for(let i=1;i<table.length;i++)if(t<=table[i][0])return lerp(table[i-1][1],table[i][1],(t-table[i-1][0])/(table[i][0]-table[i-1][0]));
  return table[table.length-1][1];
}

// ---------- assembleur ----------

function zombieLookBuilder(){
  return {position:[],normal:[],color:[],uv:[],kind:[],morph:[]};
}

// options : color (tableau ou fonction), tile, cloth, morph(x,y,z), uv fixe, out (point intérieur), flip
function zombieLookAdd(builder,points,index,options){
  const count=points.length/3;
  const normals=new Float32Array(count*3);
  const faceNormals=[];
  let cx=0,cy=0,cz=0;
  for(let i=0;i<count;i++){cx+=points[i*3];cy+=points[i*3+1];cz+=points[i*3+2];}
  cx/=count;cy/=count;cz/=count;
  let outward=0;
  for(let f=0;f<index.length;f+=3){
    const a=index[f]*3,b=index[f+1]*3,c=index[f+2]*3;
    const ux=points[b]-points[a],uy=points[b+1]-points[a+1],uz=points[b+2]-points[a+2];
    const vx=points[c]-points[a],vy=points[c+1]-points[a+1],vz=points[c+2]-points[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    faceNormals.push(nx,ny,nz);
    outward+=nx*(points[a]-cx)+ny*(points[a+1]-cy)+nz*(points[a+2]-cz);
  }
  const sign=(outward<0?-1:1)*(options.flip?-1:1);
  for(let f=0;f<index.length;f+=3)for(let k=0;k<3;k++){
    const v=index[f+k]*3;
    normals[v]+=faceNormals[f]*sign;normals[v+1]+=faceNormals[f+1]*sign;normals[v+2]+=faceNormals[f+2]*sign;
  }
  const tile=options.tile??0;
  const tileX=tile%2,tileY=Math.floor(tile/2);
  const corner=[0,0,0];
  for(let f=0;f<index.length;f+=3){
    const nx=Math.abs(faceNormals[f]),ny=Math.abs(faceNormals[f+1]),nz=Math.abs(faceNormals[f+2]);
    if(nx+ny+nz<1e-12)continue;
    corner[0]=index[f];corner[1]=index[f+(sign>0?1:2)];corner[2]=index[f+(sign>0?2:1)];
    const axisU=nx>ny&&nx>nz?2:0;
    const axisV=ny>nx&&ny>nz?2:1;
    let minU=Infinity,minV=Infinity;
    for(const v of corner){minU=Math.min(minU,points[v*3+axisU]);minV=Math.min(minV,points[v*3+axisV]);}
    const baseU=Math.floor(minU/zombieLookTile),baseV=Math.floor(minV/zombieLookTile);
    for(const v of corner){
      const x=points[v*3],y=points[v*3+1],z=points[v*3+2];
      builder.position.push(x,y,z);
      const length=Math.hypot(normals[v*3],normals[v*3+1],normals[v*3+2])||1;
      builder.normal.push(normals[v*3]/length,normals[v*3+1]/length,normals[v*3+2]/length);
      const color=typeof options.color==='function'?options.color(x,y,z,v):options.color;
      builder.color.push(color[0],color[1],color[2]);
      let s,t;
      if(options.uv){s=options.uv[0];t=options.uv[1];}
      else{
        s=clamp(points[v*3+axisU]/zombieLookTile-baseU,0,1.16);
        t=clamp(points[v*3+axisV]/zombieLookTile-baseV,0,1.16);
      }
      builder.uv.push((tileX*512+64+s*384)/1024,1-(tileY*512+64+t*384)/1024);
      builder.kind.push((typeof options.cloth==='function'?options.cloth(x,y,z):options.cloth)?1:0);
      if(options.morph){const m=options.morph(x,y,z);builder.morph.push(m[0],m[1],m[2]);}
      else builder.morph.push(0,0,0);
    }
  }
}

function zombieLookFinish(builder){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(builder.position,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(builder.normal,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(builder.color,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(builder.uv,2));
  geometry.setAttribute('aKind',new THREE.Float32BufferAttribute(builder.kind,1));
  geometry.setAttribute('aMorph',new THREE.Float32BufferAttribute(builder.morph,3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

// Nappe nu×nv ; closed recoud la dernière colonne sur la première.
function zombieLookGrid(builder,nu,nv,closed,point,options){
  const columns=closed?nu:nu+1;
  const points=[],index=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<columns;i++){
    const p=point(i/nu,j/nv,i,j);
    points.push(p[0],p[1],p[2]);
  }
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
    const a=j*columns+i,b=j*columns+(i+1)%columns,c=a+columns,d=b+columns;
    index.push(a,b,d,a,d,c);
  }
  zombieLookAdd(builder,points,index,options);
}

// Tube vertical à partir d'anneaux [y,rx,rz,cz] ; θ=0 devant.
function zombieLookTube(builder,rings,segments,options,shape){
  zombieLookGrid(builder,segments,rings.length-1,true,(u,v,i,j)=>{
    const ring=rings[j];
    const theta=u*Math.PI*2;
    const k=shape?shape(theta,ring[0],j):1;
    return [(ring[4]||0)+Math.sin(theta)*ring[1]*k,ring[0],(ring[3]||0)-Math.cos(theta)*ring[2]*k];
  },options);
}

function zombieLookBlob(builder,x,y,z,rx,ry,rz,options,segments=8,rows=6){
  zombieLookGrid(builder,segments,rows,true,(u,v)=>{
    const theta=u*Math.PI*2,phi=Math.PI*(v-.5);
    return [x+Math.sin(theta)*Math.cos(phi)*rx,y+Math.sin(phi)*ry,z-Math.cos(theta)*Math.cos(phi)*rz];
  },options);
}

// Chemin de tronçons [x,y,z,rayon] (doigts, sangles).
function zombieLookPath(builder,path,sides,options){
  zombieLookGrid(builder,sides,path.length-1,true,(u,v,i,j)=>{
    const p=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)];
    let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const d=Math.hypot(dx,dy,dz)||1;
    dx/=d;dy/=d;dz/=d;
    // base perpendiculaire à la direction du tronçon
    let sx=-dy,sy=dx,sz=0;
    let s=Math.hypot(sx,sy);
    if(s<.2){sx=0;sy=-dz;sz=dy;s=Math.hypot(sy,sz);}
    sx/=s;sy/=s;sz/=s;
    const tx=dy*sz-dz*sy,ty=dz*sx-dx*sz,tz=dx*sy-dy*sx;
    const angle=u*Math.PI*2,c=Math.cos(angle)*p[3],n=Math.sin(angle)*p[3];
    return [p[0]+sx*c+tx*n,p[1]+sy*c+ty*n,p[2]+sz*c+tz*n];
  },options);
}

function zombieLookTint(color,factor){
  return [color[0]*factor,color[1]*factor,color[2]*factor];
}

// salissures douces communes à tous les tissus
function zombieLookCloth(color,amount=.45){
  return (x,y,z)=>{
    const n=zombieLookNoise(x*13,y*11,z*13),m=zombieLookNoise(x*37+9,y*31,z*37);
    const k=1-amount*Math.max(0,n-.45)*1.4-amount*.35*Math.max(0,m-.55);
    const mud=Math.max(0,n-.62)*1.3*amount;
    return [color[0]*k*(1-mud)+.05*mud,color[1]*k*(1-mud)+.037*mud,color[2]*k*(1-mud)+.024*mud];
  };
}

// Carrure propre à l'aspect : rayon de l'épaule, du cou, et hauteur où les trapèzes rejoignent le col.
function zombieLookBuild(type){
  const spec=zombieTypes[type];
  const armR={marcheur:.057,rapide:.045,massif:.076}[type];
  const neckR={marcheur:.05,rapide:.041,massif:.062}[type];
  const shoulder=spec.shoulderY??spec.torsoL*.83;
  return {armR,neckR,shoulder,yTop:Math.max(spec.headPivotOffset+.022,shoulder+armR+.018)};
}

// ---------- tête ----------

const zombieLookHeadW=[[.04,.02],[.06,.041],[.08,.054],[.096,.058],[.115,.063],[.138,.072],[.16,.069],[.18,.073],[.205,.077],[.228,.072],[.248,.052],[.261,.002]];
const zombieLookHeadF=[[.04,.072],[.055,.087],[.072,.085],[.096,.086],[.115,.084],[.14,.082],[.16,.083],[.178,.089],[.2,.088],[.228,.076],[.248,.052],[.261,.004]];
const zombieLookHeadB=[[.04,.005],[.065,.03],[.09,.06],[.115,.079],[.15,.095],[.18,.098],[.21,.09],[.235,.072],[.25,.048],[.261,.002]];

// Surface du crâne et du visage ; variant=1 : mâchoire plus large, joues plus creuses, nez dévié.
function zombieLookSkull(theta,y,variant){
  const s=Math.sin(theta),c=Math.cos(theta);
  const n=c>0?.86:.95;
  let x=Math.sign(s)*Math.pow(Math.abs(s),n)*zombieLookCurve(zombieLookHeadW,y);
  let z=-Math.sign(c)*Math.pow(Math.abs(c),n)*zombieLookCurve(c>0?zombieLookHeadF:zombieLookHeadB,y);
  if(c>0){
    const front=smoothstep(0,.35,c);
    const ax=Math.abs(x);
    const socket=zombieLookGauss(ax,y,.029,.157,.0165,.0125);
    z+=front*.024*socket*socket*(3-2*socket);
    z-=front*.009*zombieLookGauss(ax,y,.028,.1785,.026,.0065);
    z-=front*.004*zombieLookGauss(x,y,0,.174,.009,.01);
    // nez : arête cassée puis pointe rongée
    const along=clamp((.168-y)/.045,0,1);
    const under=smoothstep(.108,.121,y)*(1-smoothstep(.166,.178,y));
    const off=.0022*Math.sin(along*5)*(variant?-1.6:1);
    z-=front*under*(.006+.02*along)*Math.exp(-(((x-off)/(.0065+.0055*along))**2));
    z+=front*.005*zombieLookGauss(x,y,off+.003,.148,.008,.005);
    z+=front*.006*zombieLookGauss(x,y,.009,.121,.0045,.004)+front*.004*zombieLookGauss(x,y,-.008,.119,.0045,.004);
    // pommettes et joues creuses
    z-=front*.008*zombieLookGauss(ax,y,.046,.136,.015,.01);
    x+=Math.sign(x)*.004*zombieLookGauss(ax,y,.06,.137,.02,.012);
    const hollow=zombieLookGauss(ax,y,.043,.108,.018,.02)*(variant?1.6:1);
    z+=front*.012*hollow;
    x*=1-.09*hollow;
    z-=front*.0045*zombieLookGauss(x,y,0,.1,.024,.007);
    z+=front*.0025*zombieLookGauss(x,y,0,.109,.004,.008);
    // rides du front
    z+=front*.0016*Math.sin(y*520+x*40)*zombieLookGauss(x,y,0,.202,.045,.016);
  }
  x*=1-.07*zombieLookGauss(z,y,-.02,.18,.04,.022);
  if(variant){
    x*=1+.09*zombieLookGauss(y,0,.085,0,.035,1)-.03*zombieLookGauss(y,0,.21,0,.03,1);
    if(c>0)z-=.003*zombieLookGauss(Math.abs(x),y,.03,.178,.02,.007);
  }
  const bump=(zombieLookNoise(x*90+3,y*90,z*90)-.5)*.0028;
  return [x*(1+bump*8),y,z*(1+bump*6)];
}

function zombieLookSkin(palette,scalp){
  const skin=palette.skin;
  return (x,y,z)=>{
    let r=skin[0],g=skin[1],b=skin[2];
    const blotch=zombieLookNoise(x*34,y*34,z*34),patch=zombieLookNoise(x*17+5,y*17,z*17);
    const dead=smoothstep(.48,.86,blotch);
    r*=1-.2*dead;g*=1-.23*dead;b*=1-.11*dead;
    const rot=smoothstep(.72,.9,patch)*.55;
    r=lerp(r,.11,rot*.6);g=lerp(g,.055,rot*.6);b=lerp(b,.035,rot*.6);
    if(z<0){
      const ax=Math.abs(x);
      const ring=zombieLookGauss(ax,y,.029,.153,.019,.016);
      r*=1-.36*ring;g*=1-.48*ring;b*=1-.4*ring;
      const deep=zombieLookGauss(ax,y,.029,.158,.012,.008);
      r*=1-.3*deep;g*=1-.34*deep;b*=1-.34*deep;
      const nose=zombieLookGauss(ax,y,.008,.117,.0045,.0035);
      const hollow=zombieLookGauss(ax,y,.042,.106,.015,.017);
      const lips=zombieLookGauss(x,y,0,.096,.03,.0055)+zombieLookGauss(x,y,0,.089,.026,.005);
      const dark=1-.8*nose-.22*hollow;
      r*=dark;g*=dark;b*=dark;
      r=lerp(r,.085,clamp(lips,0,1)*.8);g=lerp(g,.045,clamp(lips,0,1)*.8);b=lerp(b,.045,clamp(lips,0,1)*.8);
    }
    if(scalp){
      const hair=smoothstep(.2,.235,y+Math.max(0,z)*.55)*(.35+.5*zombieLookNoise(x*70,y*70,z*70));
      r=lerp(r,palette.hair[0],hair);g=lerp(g,palette.hair[1],hair);b=lerp(b,palette.hair[2],hair);
    }
    return [r,g,b];
  };
}

function zombieLookMorph(x,y,z){
  const theta=Math.atan2(x,-z);
  const a=zombieLookSkull(theta,y,0),b=zombieLookSkull(theta,y,1);
  return [b[0]-a[0],0,b[2]-a[2]];
}

const zombieLookWarp=(u)=>{
  const t=u*2-1;
  return Math.PI*Math.sign(t)*Math.pow(Math.abs(t),1.6);
};

// Arcade dentaire : dents irrégulières en retrait des lèvres.
function zombieLookTeeth(builder,y,direction,seed,offset){
  const shift=(p)=>[p[0]-offset[0],p[1]-offset[1],p[2]-offset[2]];
  const gum=[.07,.022,.02];
  zombieLookPath(builder,[-1,-.5,0,.5,1].map((a)=>[...shift([Math.sin(a)*.033,y+direction*-.001,-.0705+(1-Math.cos(a))*.045]),.0042]),4,{color:gum,tile:3});
  for(let i=0;i<10;i++){
    const roll=zombieLookHash(i,seed,1);
    if(roll<.12)continue;
    const a=-.92+i*.204+(zombieLookHash(i,seed,2)-.5)*.05;
    const cx=Math.sin(a)*.033,cz=-.0735+(1-Math.cos(a))*.046;
    const length=.0065+.0055*zombieLookHash(i,seed,3)*(i===3||i===6?1.5:1);
    const lean=(zombieLookHash(i,seed,4)-.5)*.003;
    const shade=.55+.5*zombieLookHash(i,seed,5);
    zombieLookPath(builder,[
      [...shift([cx,y,cz]),.0031],
      [...shift([cx+lean*.5,y+direction*length*.6,cz-.0004]),.0027],
      [...shift([cx+lean,y+direction*length,cz]),roll<.3?.0022:.001]
    ],4,{color:[.23*shade,.17*shade,.075*shade],uv:[.2,.2],tile:3});
  }
}

function zombieLookHead(builder,type){
  const palette=zombieLookPalette[type];
  const skin=zombieLookSkin(palette,type==='marcheur');
  const bottom=(theta)=>Math.abs(theta)<1.35?.096:lerp(.096,.075,smoothstep(1.35,2.2,Math.abs(theta)));
  const height=(theta,v)=>{
    const low=bottom(theta);
    // rangées serrées entre la bouche et les sourcils
    return lerp(low,.261,zombieLookCurve([[0,0],[.5,.47],[.72,.66],[1,1]],v));
  };
  zombieLookGrid(builder,32,22,true,(u,v)=>{
    const theta=zombieLookWarp(u);
    return zombieLookSkull(theta,height(theta,v),0);
  },{color:skin,morph:zombieLookMorph});
  // voûte du palais et dessous du crâne
  zombieLookGrid(builder,16,2,true,(u,v)=>{
    const theta=zombieLookWarp(u),low=bottom(theta),p=zombieLookSkull(theta,low,0),k=1-v*.97;
    return [p[0]*k,lerp(low,.108,v),p[2]*k-.012*(1-k)];
  },{color:(x,y,z)=>z<-.02?[.03,.008,.008]:zombieLookTint(palette.skin,.45),tile:3,flip:true});
  zombieLookTeeth(builder,.0975,-1,3,[0,0,0]);
  for(const side of [-1,1]){
    const ex=side*.0285,ey=.157;
    const surface=zombieLookSkull(side*.385,ey,0)[2];
    const ez=surface+.0058;
    const radius=.0118;
    // œil voilé : iris pâle, pupille brouillée
    zombieLookGrid(builder,8,5,true,(u,v)=>{
      const theta=u*Math.PI*2,a=Math.PI*Math.pow(v,1.5);
      return [ex+Math.sin(a)*Math.cos(theta)*radius,ey+Math.sin(a)*Math.sin(theta)*radius,ez-Math.cos(a)*radius];
    },{color:(x,y,z)=>{
      const d=Math.hypot(x-ex-side*.0006,y-ey)/radius;
      if(z>ez)return [.12,.05,.04];
      if(d<.19)return [.11,.11,.095];
      if(d<.5)return [.4,.43,.36];
      return [.36,.29,.2].map((c,i)=>c*(1-(i?.45:.1)*smoothstep(.6,1,d)));
    },uv:[.7,.2],tile:3});
    // paupières lourdes
    for(const [from,to] of [[.4,1.45],[-1.45,-.55]])zombieLookGrid(builder,6,2,false,(u,v)=>{
      const azimuth=(u-.5)*2.7,elevation=lerp(from,to,v)-side*(u-.5)*.12,r=radius*1.12;
      return [ex+Math.sin(azimuth)*Math.cos(elevation)*r,ey+Math.sin(elevation)*r,ez-Math.cos(azimuth)*Math.cos(elevation)*r];
    },{color:(x,y)=>zombieLookTint(palette.skin,Math.abs(y-ey)<.0065?.42:.68),out:true});
    // oreille
    const ear=side*(zombieLookCurve(zombieLookHeadW,.148)-.002);
    zombieLookGrid(builder,6,4,true,(u,v)=>{
      const theta=u*Math.PI*2,phi=Math.PI*(v-.5);
      const cy=Math.sin(phi),cz=Math.cos(phi)*Math.cos(theta),cx=Math.cos(phi)*Math.sin(theta);
      const concha=cx*side>0?Math.max(0,cx*side-.55)*.014:0;
      return [ear+cx*.008-side*concha+side*.004*Math.max(0,cz),.148+cy*.025+cz*.005,.014+cz*.016];
    },{color:(x,y,z)=>zombieLookTint(palette.skin,Math.hypot(y-.146,z-.012)<.008?.4:.8)});
  }
  // cou : tendons et pomme d'Adam ; sa base suit la carrure et non l'échelle du visage
  const neck=zombieLookBuild(type).neckR/zombieTypes[type].headScale;
  zombieLookTube(builder,[[-.07,neck*1.14,neck*1.1,.012],[-.02,neck*1.04,neck,.012],[.02,neck*.96,neck*.94,.014],[.055,lerp(neck*.95,.046,.5),lerp(neck*.95,.047,.5),.018],[.09,.048,.05,.022],[.12,.04,.045,.028]],12,{color:skin},(theta,y)=>{
    const t=Math.atan2(Math.sin(theta),Math.cos(theta));
    const tendon=.45+1.5*clamp((y+.06)/.15,0,1);
    return 1+.09*Math.exp(-(((Math.abs(t)-tendon)/.25)**2))+.07*Math.exp(-((t/.25)**2)-((y-.005)/.02)**2);
  });
  if(type==='marcheur')zombieLookHair(builder,palette);
  else if(type==='rapide')zombieLookHood(builder,palette);
  else zombieLookHelmet(builder,palette);
}

function zombieLookHair(builder,palette){
  for(let n=0;n<85;n++){
    const theta=(zombieLookHash(n,1,7)*2-1)*Math.PI;
    const front=Math.abs(theta)<1.2;
    if(zombieLookHash(n,2,7)<.1||(front&&zombieLookHash(n,3,7)<.82))continue;
    const low=front?.235:Math.abs(theta)<2?.17:.14;
    const y=lerp(low,.256,zombieLookHash(n,4,7));
    const length=.02+.045*zombieLookHash(n,5,7)*(front?.5:1);
    const path=[];
    for(let i=0;i<3;i++){
      const t=i/2;
      const p=zombieLookSkull(theta+(front?Math.sign(theta||1)*t*.35:0)+(zombieLookHash(n,6,i)-.5)*.14,y-length*t*(front?.2:.9),0);
      const lift=1.025+.03*t*zombieLookHash(n,8,7);
      path.push([p[0]*lift,p[1]+.002,p[2]*lift,.00125*(1-t*.8)]);
    }
    zombieLookPath(builder,path,3,{color:zombieLookTint(palette.hair,.7+.9*zombieLookHash(n,9,7)),tile:3});
  }
}

function zombieLookHood(builder,palette){
  const opening=(y)=>y<.2?1.22:lerp(1.22,0,smoothstep(.2,.247,y));
  const hood=(scale)=>(u,v)=>{
    const y=lerp(.025,.275,v);
    const a=opening(y),theta=a+u*(Math.PI*2-2*a);
    const s=Math.sin(theta),c=Math.cos(theta);
    const dome=y>.2?Math.sqrt(Math.max(0,1-((y-.2)/.0752)**2)):1;
    const low=smoothstep(.1,.03,y);
    const w=(zombieLookCurve(zombieLookHeadW,Math.min(.225,Math.max(.14,y)))+.016+low*.012)*scale*dome;
    const d=c>0?zombieLookCurve(zombieLookHeadF,Math.min(.215,Math.max(.14,y)))+.01:zombieLookCurve(zombieLookHeadB,Math.min(.2,Math.max(.12,y)))+.022+low*.008;
    const room=1+.1*smoothstep(.2,.245,y);
    const fold=1+.05*Math.sin(theta*7+y*60)*(c<.2?1:.4)+(zombieLookNoise(u*14,v*11,2)-.5)*.08;
    return [s*w*fold*room,y+(y>.25?0:.004*Math.sin(theta*3)),-c*d*scale*dome*fold*room];
  };
  const cloth=zombieLookCloth(palette.jacket,.7);
  zombieLookGrid(builder,18,9,false,hood(1),{color:cloth,tile:1,cloth:true,out:true});
  zombieLookGrid(builder,18,9,false,hood(.95),{color:zombieLookTint(palette.trim,.5),tile:1,cloth:true,flip:true});
  // ourlet
  for(const side of [0,1])zombieLookPath(builder,[0,.15,.3,.45,.6,.75,.88,1].map((v)=>[...hood(.985)(side,v),.0045]),4,{color:palette.trim,tile:1,cloth:true});
}

function zombieLookHelmet(builder,palette){
  const shell=(y,theta,extra)=>{
    const s=Math.sin(theta),c=Math.cos(theta);
    const top=clamp((y-.2)/.082,0,1);
    const k=Math.sqrt(Math.max(.01,1-top*top));
    const dent=1-.09*zombieLookGauss(theta,y,.8,.245,.5,.022);
    return [s*(.086+extra)*k*dent,y,-c*((c>0?.096:.106)+extra)*k*dent+.006];
  };
  const paint=(x,y,z)=>{
    const n=zombieLookNoise(x*45,y*60,z*45),scratch=zombieLookNoise(x*240,y*40,z*240);
    const k=(1-.6*smoothstep(.55,.85,n))*(scratch>.72?.55:1);
    return [palette.helmet[0]*k+.015*(1-k),palette.helmet[1]*k+.012*(1-k),palette.helmet[2]*k+.01*(1-k)];
  };
  zombieLookGrid(builder,22,7,true,(u,v)=>shell(lerp(.2,.282,Math.sin(v*Math.PI/2)),u*Math.PI*2,0),{color:paint,tile:3});
  zombieLookGrid(builder,22,2,true,(u,v)=>{
    const theta=u*Math.PI*2,p=shell(.2,theta,v===.5?.011:0),front=Math.max(0,Math.cos(theta));
    return [p[0],.2-.006*v-(v===.5?.004*front:0),p[2]-(v===.5?.008*front:0)];
  },{color:paint,tile:3,flip:false});
  zombieLookPath(builder,[-1.5,-1,-.5,0,.5,1,1.5].map((a)=>[0,.206+.079*Math.cos(a*.98),.006+.1*Math.sin(a),.006]),5,{color:paint,tile:3});
  zombieLookPath(builder,[[-.08,.2,.002,.0035],[-.077,.14,-.012,.0035],[-.062,.09,-.036,.0035],[-.035,.058,-.058,.0035]],4,{color:[.015,.013,.01],tile:1});
  zombieLookPath(builder,[[.08,.2,.002,.0035],[.079,.14,.002,.0035],[.074,.09,.008,.003],[.066,.05,.01,.002]],4,{color:[.015,.013,.01],tile:1});
}

function zombieLookJaw(builder,type){
  const palette=zombieLookPalette[type];
  const pivot=[0,.1,-.08];
  const skin=zombieLookSkin(palette,false);
  const local=(p)=>[p[0]-pivot[0],p[1]-pivot[1],p[2]-pivot[2]];
  const restore=(fn)=>(x,y,z)=>fn(x+pivot[0],y+pivot[1],z+pivot[2]);
  const outer=(theta,v)=>{
    const t=Math.abs(theta)/1.75;
    const low=lerp(.047,.092,t*t),high=lerp(.0915,.114,smoothstep(.6,1,t));
    const y=lerp(low,high,v);
    const p=zombieLookSkull(theta,y,0);
    const inset=1-.04*smoothstep(.55,1,t);
    p[0]*=inset*(v===0?.9:1);
    p[2]*=inset*(v===0?.92:1);
    return p;
  };
  zombieLookGrid(builder,20,6,false,(u,v)=>local(outer((u*2-1)*1.75,v)),{color:restore(skin),morph:restore(zombieLookMorph),out:true});
  // dessous du menton et plancher de la bouche
  zombieLookGrid(builder,16,2,false,(u,v)=>{
    const theta=(u*2-1)*1.75,p=outer(theta,0),k=1-v*.9;
    return local([p[0]*k,lerp(p[1],.072,v),p[2]*k-.006*(1-k)]);
  },{color:zombieLookTint(palette.skin,.55),flip:false});
  zombieLookGrid(builder,16,2,false,(u,v)=>{
    const theta=(u*2-1)*1.75,p=outer(theta,1),k=1-v*.93;
    return local([p[0]*k*(v?.96:1),lerp(p[1],.072,v),p[2]*k-.014*(1-k)]);
  },{color:[.028,.007,.007],tile:3,flip:true});
  zombieLookTeeth(builder,.0825,1,11,pivot);
  zombieLookPath(builder,[[...local([0,.078,-.02]),.011],[...local([0,.082,-.045]),.012],[...local([.002,.081,-.062]),.007]],6,{color:[.085,.028,.03],tile:3});
}

// ---------- corps ----------

function zombieLookTorso(builder,type,spec){
  const palette=zombieLookPalette[type];
  const {armR,neckR,shoulder,yTop}=zombieLookBuild(type);
  const wide=spec.torsoWidth;
  const belly=spec.belly;
  const reach=.22*spec.width;
  const slope=shoulder+armR*.97;
  // [y, demi-largeur, avant, arrière]
  const rows=[
    [-.05,.128*wide*belly,.088*wide*belly,.09*wide],[.04,.124*wide*belly,.092*wide*belly,.086*wide],
    [shoulder*.32,.122*wide*belly,.092*wide*belly,.084*wide],[shoulder*.55,.14*wide*belly,.1*wide*belly,.092*wide],
    [shoulder*.73,.163*wide*(1+(belly-1)*.6),.11*wide,.108*wide],
    [shoulder-armR*1.5,Math.min(reach-armR*.45,.194*wide),.108*wide,.114*wide],
    [shoulder-armR*.5,reach-armR*.3,.1*wide,.112*wide],
    [shoulder+armR*.25,reach,.088*wide,.104*wide],
    [shoulder+armR*.72,reach*.98,.074*wide,.092*wide],
    [slope,reach*.84,.066*wide,.086*wide],
    [lerp(slope,yTop,.55),Math.max(neckR+.04,reach*.56),neckR+.016,neckR+.038],
    [yTop,neckR+.016,neckR+.008,neckR+.016],
    [yTop+.004,neckR*.9,neckR*.85,neckR*.95]
  ];
  const at=(y,k)=>zombieLookCurve(rows.map((r)=>[r[0],r[k]]),y);
  const ys=[-.05,-.015,.04,shoulder*.2,shoulder*.32,shoulder*.44,shoulder*.55,shoulder*.64].concat(
    rows.slice(4).map((r)=>r[0]));
  // anneaux intermédiaires sur l'arrondi de l'épaule
  ys.push(shoulder-armR,shoulder-armR*.1,shoulder+armR*.5,lerp(slope,yTop,.25),lerp(slope,yTop,.8));
  ys.sort((a,b)=>a-b);
  const surface=(theta,y,extra)=>{
    const s=Math.sin(theta),c=Math.cos(theta);
    const fold=(zombieLookNoise(theta*3.1,y*34,5)-.5)*.014*(1-smoothstep(shoulder*.6,shoulder,y))+.0035*Math.sin(y*150+s*5)*Math.abs(s)*(1-smoothstep(0,shoulder*.7,y));
    const w=at(y,1)+fold+extra,d=at(y,c>0?2:3)+fold+extra;
    const n=.82;
    return [Math.sign(s)*Math.pow(Math.abs(s),n)*w,y,-Math.sign(c)*Math.pow(Math.abs(c),n)*d];
  };
  const open=(y)=>y<shoulder*.45?.008:lerp(.008,.042*wide,smoothstep(shoulder*.45,yTop,y));
  const jacket=zombieLookCloth(palette.jacket);
  const shirt=zombieLookCloth(palette.shirt,.8);
  zombieLookGrid(builder,22,ys.length-1,true,(u,v,i,j)=>surface(u*Math.PI*2,ys[j],0),{
    color:(x,y,z)=>z<0&&Math.abs(x)<open(y)*.9?shirt(x,y,z):jacket(x,y,z),tile:1,cloth:true});
  // bords du blouson, fermeture et boutons
  const edge=(side,y,out)=>{
    const half=open(y);
    const w=at(y,1),theta=side*Math.asin(clamp(Math.pow(half/w,1/.82),0,1));
    return surface(theta,y,out);
  };
  const lapelYs=[0,.2,.4,.55,.65,.74,.82,.9,1].map((k)=>k*shoulder).concat([slope,lerp(slope,yTop,.55),yTop]);
  for(const side of [-1,1])zombieLookPath(builder,lapelYs.map((y)=>[...edge(side,y,.003),y>shoulder*.5&&y<shoulder*.95?.011:.0055]),3,{color:palette.trim,tile:1,cloth:true});
  if(type!=='massif'){
    for(let i=1;i<6;i++){
      const y=shoulder*(.1+i*.14),p=surface(0,y,.001);
      zombieLookBlob(builder,0,y,p[2],.0065,.0065,.004,{color:[.12,.11,.08],tile:3},6,3);
    }
  }else zombieLookVest(builder,palette,surface,shoulder,armR);
  // col fermé qui enveloppe la base du cou
  const collar=(radius,low,high)=>(u,v)=>{
    const theta=u*Math.PI*2,c=Math.cos(theta);
    const r=radius-v*.004;
    const notch=c>.9?(c-.9)*.14:0;
    return [Math.sin(theta)*r*1.04,lerp(low,high-notch-.008*Math.max(0,c),v),-c*r+.008];
  };
  zombieLookGrid(builder,18,2,true,collar(neckR+.017,yTop-.022,yTop+.022),{color:zombieLookCloth(type==='massif'?palette.trim:palette.jacket,.3),tile:1,cloth:true});
  zombieLookGrid(builder,18,2,true,collar(neckR+.011,yTop-.022,yTop+.02),{color:zombieLookTint(palette.trim,.55),tile:1,cloth:true,flip:true});
}

function zombieLookVest(builder,palette,surface,shoulder,armR){
  const gap=.34;
  const high=shoulder+armR*.3;
  const vest=zombieLookCloth(palette.vest,.95);
  const band=zombieLookCloth(palette.band,.8);
  const sheet=(y0,y1,rows,extra,color)=>zombieLookGrid(builder,18,rows,false,(u,v)=>surface(gap+u*(Math.PI*2-2*gap),lerp(y0,y1,v),extra),{color,tile:1,cloth:true,out:true});
  sheet(shoulder*.16,high,9,.009,vest);
  for(const k of [.34,.56])sheet(shoulder*k,shoulder*k+.035,1,.013,band);
}

function zombieLookPelvis(builder,type,spec){
  const palette=zombieLookPalette[type];
  const w=spec.width*(type==='massif'?1.08:1),sy=spec.height/1.75;
  const rings=[[-.1,.04,.035],[-.085,.1,.075],[-.04,.148,.105],[.01,.14,.1],[.05,.128,.09],[.095,.12,.085],[.1,.06,.045]].map((r)=>[r[0]*sy,r[1]*w,r[2]*w]);
  zombieLookTube(builder,rings,16,{color:zombieLookCloth(palette.pants),tile:2,cloth:true},(theta,y)=>1+(zombieLookNoise(theta*3,y*50,1)-.5)*.07);
  zombieLookTube(builder,[[.035*sy,.133*w,.095*w],[.05*sy,.138*w,.1*w],[.066*sy,.13*w,.093*w]],12,{color:[.02,.015,.01],tile:3});
  zombieLookBlob(builder,0,.05*sy,-.1*w,.022,.015,.006,{color:[.16,.14,.1],tile:3},6,3);
}

// Membre habillé : boule à chaque articulation (aucun jour quand elle plie), plis et couture.
function zombieLookLimb(builder,length,r1,r2,options,seed,skin,smooth){
  const rings=[];
  for(const a of [1.5708,1.2,.8,.4])rings.push([Math.sin(a)*r1,Math.cos(a)*r1]);
  for(let i=0;i<=8;i++){
    const t=i/8;
    rings.push([-length*t,lerp(r1,r2,t)*(1+(smooth?0:skin?.1:.06)*Math.sin(Math.PI*Math.min(1,t*1.6)))]);
  }
  for(const a of [.75,1.45])rings.push([-length-Math.sin(a)*r2,Math.cos(a)*r2]);
  zombieLookGrid(builder,smooth?12:10,rings.length-1,true,(u,v,i,j)=>{
    const [y,r]=rings[j];
    const theta=u*Math.PI*2,t=clamp(-y/length,0,1);
    let k=1;
    if(!skin){
      const joint=Math.max(0,1-(smooth?1-t:Math.min(t,1-t))*3.5);
      k+=joint*.11*Math.sin(y*190+theta*2+seed)+(zombieLookNoise(theta*2.3+seed,y*28,seed)-.5)*.14*(smooth?smoothstep(.1,.5,t):t>0&&t<1?1:.3);
      if(!smooth&&(i===4||i===10))k+=.035;
      if(smooth&&i===10)k+=.035;
    }else k+=(zombieLookNoise(theta*2,y*30,seed)-.5)*.09;
    return [Math.sin(theta)*r*k,y,-Math.cos(theta)*r*k];
  },options);
}

function zombieLookCuff(builder,y,radius,color){
  zombieLookTube(builder,[[y+.022,radius*1.02,radius*1.02],[y+.016,radius*1.16,radius*1.16],[y-.004,radius*1.17,radius*1.17],[y-.008,radius*.9,radius*.9]],10,{color,tile:1,cloth:true});
}

function zombieLookHand(builder,type,spec,side){
  const palette=zombieLookPalette[type];
  const s=spec.limbWidth,wrist=-spec.foreL;
  const skin=zombieLookSkin(palette,false);
  const tone=(x,y,z)=>{
    const c=skin(x*1.3+.4,y,z+.3),tip=smoothstep(wrist-.1*s,wrist-.16*s,y);
    return [c[0]*(1-.5*tip),c[1]*(1-.55*tip),c[2]*(1-.45*tip)];
  };
  zombieLookTube(builder,[[wrist+.012,.028*s,.022*s],[wrist-.015*s,.03*s,.019*s],[wrist-.045*s,.04*s,.018*s],[wrist-.072*s,.042*s,.014*s],[wrist-.082*s,.034*s,.008*s]],12,{color:tone});
  const lengths=[.062,.074,.078,.066];
  for(let f=0;f<4;f++){
    // f=0 auriculaire (côté extérieur)
    const x=side*(.03-f*.02)*s;
    const L=lengths[f]*s*(1+(zombieLookHash(f,side,type.length)-.5)*.2);
    const y=wrist-.072*s,spread=(x/(.03*s))*.007*s;
    const curl=(.6+.8*zombieLookHash(f,side*3,2))*s;
    const path=[[x,y,0,.0098*s],[x+spread*.5,y-L*.45,.008*curl,.0096*s],[x+spread*.8,y-L*.72,.02*curl,.0078*s],[x+spread,y-L*.9,.038*curl,.0068*s],[x+spread,y-L,.05*curl,.0035*s]];
    zombieLookPath(builder,path,4,{color:tone});
    const nail=[[x+spread,y-L*.84,.03*curl-.0058*s,.0035*s],[x+spread,y-L*.95,.043*curl-.0052*s,.0042*s],[x+spread,y-L*1.08,.054*curl-.002*s,.0012*s]];
    zombieLookPath(builder,nail,4,{color:[.075,.055,.033],tile:3});
  }
  const tx=-side*.03*s,ty=wrist-.028*s;
  zombieLookPath(builder,[[tx*.7,ty,0,.016*s],[tx-side*.014*s,ty-.028*s,.008*s,.012*s],[tx-side*.022*s,ty-.052*s,.022*s,.0095*s],[tx-side*.022*s,ty-.068*s,.034*s,.004*s]],6,{color:tone});
}

function zombieLookShoe(builder,type,spec){
  const palette=zombieLookPalette[type];
  const fs=spec.height/1.75,fw=spec.width;
  const profile=[[.062,.015,-.06],[.052,.046,-.028],[.025,.056,-.008],[-.02,.058,-.012],[-.07,.064,-.045],[-.13,.068,-.058],[-.175,.056,-.062],[-.2,.02,-.074]];
  const section=(j,theta,low,high,grow)=>{
    const [z,w]=profile[j];
    const s=Math.sin(theta),c=Math.cos(theta);
    return [Math.sign(s)*Math.pow(Math.abs(s),.7)*(w+grow)*fw,(low+high)/2+Math.sign(c)*Math.pow(Math.abs(c),.7)*(high-low)/2,z*fs];
  };
  const leather=zombieLookCloth(palette.shoes,.9);
  zombieLookGrid(builder,10,profile.length-1,true,(u,v,i,j)=>section(j,u*Math.PI*2,-.088*fs,profile[j][2]*fs+.012*fs,0),{color:leather,tile:3});
  zombieLookGrid(builder,10,profile.length-1,true,(u,v,i,j)=>section(j,u*Math.PI*2,-.1*fs,-.08*fs,.004),{color:palette.sole,tile:3});
  for(let i=0;i<2;i++){
    const z=(-.035-i*.024)*fs,y=(-.001-i*.016)*fs;
    zombieLookPath(builder,[[-.026*fw,y-.006,z,.0032],[0,y+.004,z-.006,.0032],[.026*fw,y-.006,z,.0032]],4,{color:palette.sole,tile:1});
  }
  zombieLookTube(builder,[[-.05*fs,.04*spec.limbWidth,.045*spec.limbWidth,.004],[-.012*fs,.046*spec.limbWidth,.05*spec.limbWidth,0],[.012*fs,.043*spec.limbWidth,.046*spec.limbWidth,0]],10,{color:leather,tile:3});
}

function zombieLookGeometry(nom,type){
  const spec=zombieTypes[type];
  const palette=zombieLookPalette[type];
  const builder=zombieLookBuilder();
  const side=nom.endsWith('G')?-1:1;
  const lw=spec.limbWidth;
  if(nom==='bassin')zombieLookPelvis(builder,type,spec);
  else if(nom==='torse')zombieLookTorso(builder,type,spec);
  else if(nom==='tête'||nom==='tete')zombieLookHead(builder,type);
  else if(nom==='mâchoire')zombieLookJaw(builder,type);
  else if(nom.startsWith('bras')){
    const torn=type==='marcheur'&&side<0;
    const cloth=zombieLookCloth(palette.jacket),skin=zombieLookSkin(palette,false);
    const bare=(x,y,z)=>y<-spec.upperL*.62+.035*(zombieLookNoise(x*90,y*40,z*90)-.5)*2;
    zombieLookLimb(builder,spec.upperL,zombieLookBuild(type).armR,.046*lw,{color:torn?((x,y,z)=>bare(x,y,z)?skin(x,y,z):cloth(x,y,z)):cloth,tile:1,cloth:torn?((x,y,z)=>!bare(x,y,z)):true},side+4,false,true);
  }else if(nom.startsWith('avant-bras')){
    const bare=type==='massif'||(type==='marcheur'&&side<0);
    if(bare){
      zombieLookLimb(builder,spec.foreL,.045*lw,.03*lw,{color:zombieLookSkin(palette,false)},side+7,true);
      if(type==='massif')zombieLookCuff(builder,-.035,.045*lw,palette.trim);
    }else{
      zombieLookLimb(builder,spec.foreL,.047*lw,.035*lw,{color:zombieLookCloth(palette.jacket),tile:1,cloth:true},side+7);
      zombieLookCuff(builder,-spec.foreL+.008,.035*lw,palette.trim);
    }
    zombieLookHand(builder,type,spec,side);
  }else if(nom.startsWith('cuisses')){
    zombieLookLimb(builder,spec.thighL,.084*lw,.058*lw,{color:zombieLookCloth(palette.pants),tile:2,cloth:true},side+11);
  }else if(nom.startsWith('mollets')){
    const torn=type==='marcheur'&&side<0;
    const cloth=zombieLookCloth(palette.pants,.7),skin=zombieLookSkin(palette,false);
    zombieLookLimb(builder,spec.calfL,.058*lw,.042*lw,{color:torn?((x,y,z)=>z<0&&zombieLookGauss(y,x,-spec.calfL*.3,0,.06,.045)+.5*zombieLookNoise(x*80,y*60,z*80)>.75?skin(x,y,z):cloth(x,y,z)):cloth,tile:2,cloth:!torn},side+13);
    zombieLookCuff(builder,-spec.calfL+.03,.046*lw,zombieLookTint(palette.pants,.7));
  }else if(nom.startsWith('pieds'))zombieLookShoe(builder,type,spec);
  else throw new Error(`Partie zombie inconnue : ${nom}`);
  return zombieLookFinish(builder);
}

// ---------- textures : atlas de quatre tuiles périodiques (peau, tissu, toile, cuir et divers) ----------

// valeurs du réseau calculées une fois : le chargement reste court
const zombieLookLattices=new Map();

function zombieLookPeriodic(x,y,period,seed){
  const key=period*1000+seed;
  let lattice=zombieLookLattices.get(key);
  if(!lattice){
    lattice=new Float32Array(period*period);
    for(let j=0;j<period;j++)for(let i=0;i<period;i++)lattice[j*period+i]=zombieLookHash(i,j,seed);
    zombieLookLattices.set(key,lattice);
  }
  const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi;
  const ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
  const at=(i,j)=>lattice[((j%period+period)%period)*period+(i%period+period)%period];
  return lerp(lerp(at(xi,yi),at(xi+1,yi),ux),lerp(at(xi,yi+1),at(xi+1,yi+1),ux),uy);
}

function zombieLookTextures(){
  const size=384,pad=64;
  const canvases=[0,1,2].map(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1024;
    return canvas;
  });
  const [colorAtlas,normalAtlas,roughAtlas]=canvases.map((c)=>c.getContext('2d'));
  const tile=document.createElement('canvas');
  tile.width=tile.height=size;
  const draw=tile.getContext('2d',{willReadFrequently:true});
  const color=draw.createImageData(size,size),normal=draw.createImageData(size,size),rough=draw.createImageData(size,size);
  const height=new Float32Array(size*size),gloss=new Float32Array(size*size);
  const random=makeRng(4127);
  const place=(context,image,index)=>{
    draw.putImageData(image,0,0);
    const ox=(index%2)*512,oy=Math.floor(index/2)*512;
    context.save();
    context.beginPath();
    context.rect(ox,oy,512,512);
    context.clip();
    for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)context.drawImage(tile,ox+pad+i*size,oy+pad+j*size);
    context.restore();
  };
  // traits répétés aux bords pour rester périodiques
  const wrap=(fn)=>{
    for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){
      draw.save();
      draw.translate(i*size,j*size);
      fn();
      draw.restore();
    }
  };
  for(let index=0;index<4;index++){
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const k=y*size+x;
      const low=zombieLookPeriodic(x/48,y/48,8,index),mid=zombieLookPeriodic(x/12,y/12,32,index+9),fine=zombieLookPeriodic(x/3,y/3,128,index+17);
      let r=236,g=236,b=236,h=0,q=.95;
      if(index===0){
        const bruise=smoothstep(.55,.85,low),spot=smoothstep(.72,.86,mid);
        r=240-20*bruise-20*spot+(fine-.5)*20;
        g=238-32*bruise-30*spot+(fine-.5)*19;
        b=232-19*bruise-36*spot+(fine-.5)*18;
        h=fine*.35+mid*.5+low*.3;
        q=.66-.18*smoothstep(.6,.9,low)+(fine-.5)*.2;
      }else if(index===3){
        const v=232+(fine-.5)*40+(mid-.5)*22;
        r=g=b=v;
        h=fine*.5+mid*.4;
        q=.55+(mid-.5)*.2;
      }else{
        const weave=index===1?Math.sin(x*2.1)*Math.sin(y*2.1):Math.sin((x+y*2)*1.05);
        const stain=smoothstep(.58,.8,low*.7+mid*.3);
        const v=232+weave*14+(fine-.5)*30;
        r=v-58*stain;g=v-68*stain;b=v-82*stain;
        h=weave*.12+fine*.15+Math.sin((zombieLookPeriodic(x/64,y/32,12,41)*9))*.5+low*.3;
        q=.95-.2*stain;
      }
      color.data[k*4]=r;color.data[k*4+1]=g;color.data[k*4+2]=b;color.data[k*4+3]=255;
      height[k]=h;
      gloss[k]=q;
    }
    draw.putImageData(color,0,0);
    if(index===0){
      // veines ramifiées et plaies sèches
      draw.lineCap='round';
      for(let v=0;v<18;v++){
        let x=random()*size,y=random()*size,angle=random()*6.28;
        const points=[[x,y]];
        for(let i=0;i<14;i++){
          angle+=(random()-.5)*1.2;
          x+=Math.cos(angle)*9;y+=Math.sin(angle)*9;
          points.push([x,y]);
        }
        wrap(()=>{
          for(let i=1;i<points.length;i++){
            draw.strokeStyle='rgba(78,70,112,.24)';
            draw.lineWidth=2.6*(1-i/points.length)+.5;
            draw.beginPath();
            draw.moveTo(...points[i-1]);
            draw.lineTo(...points[i]);
            draw.stroke();
          }
        });
      }
      for(let v=0;v<4;v++){
        const x=random()*size,y=random()*size,radius=5+random()*7,turn=random()*3.14;
        const edge=Array.from({length:12},()=>.55+random()*.7);
        const blob=(scale,fill)=>{
          draw.fillStyle=fill;
          draw.beginPath();
          edge.forEach((k,i)=>{
            const a=i/edge.length*6.283;
            const px=Math.cos(a)*radius*k*scale,py=Math.sin(a)*radius*k*scale*.45;
            draw.lineTo(x+px*Math.cos(turn)-py*Math.sin(turn),y+px*Math.sin(turn)+py*Math.cos(turn));
          });
          draw.fill();
        };
        wrap(()=>{
          blob(1.7,'rgba(120,72,84,.28)');
          blob(1,'rgba(96,44,34,.6)');
          blob(.55,'rgba(48,20,16,.7)');
        });
      }
      const painted=draw.getImageData(0,0,size,size);
      color.data.set(painted.data);
      for(let k=0;k<size*size;k++){
        const dark=clamp((150-color.data[k*4+1])/120,0,1);
        height[k]-=dark*.9;
        gloss[k]=lerp(gloss[k],.42,dark);
      }
    }
    const strength=index===0?2.2:2.6;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const k=y*size+x;
      const dx=(height[y*size+(x+1)%size]-height[y*size+(x+size-1)%size])*strength;
      const dy=(height[((y+1)%size)*size+x]-height[((y+size-1)%size)*size+x])*strength;
      const length=Math.hypot(dx,dy,1);
      normal.data[k*4]=128-127*dx/length;normal.data[k*4+1]=128+127*dy/length;normal.data[k*4+2]=128+127/length;normal.data[k*4+3]=255;
      rough.data[k*4]=rough.data[k*4+1]=rough.data[k*4+2]=clamp(gloss[k],0,1)*255;rough.data[k*4+3]=255;
    }
    place(colorAtlas,color,index);
    place(normalAtlas,normal,index);
    place(roughAtlas,rough,index);
  }
  // pastilles : émail et globe oculaire (dans la tuile « divers »)
  for(const [s,t,tint,q] of [[.2,.2,'#e8e4da',.45],[.7,.2,'#ececec',.34]]){
    const x=512+pad+s*size,y=512+pad+t*size;
    colorAtlas.fillStyle=tint;
    colorAtlas.fillRect(x-14,y-14,28,28);
    normalAtlas.fillStyle='rgb(128,128,255)';
    normalAtlas.fillRect(x-14,y-14,28,28);
    const v=Math.round(q*255);
    roughAtlas.fillStyle=`rgb(${v},${v},${v})`;
    roughAtlas.fillRect(x-14,y-14,28,28);
  }
  zombieLookLattices.clear();
  const textures=canvases.map((canvas)=>{
    const texture=new THREE.CanvasTexture(canvas);
    texture.anisotropy=4;
    return texture;
  });
  textures[0].colorSpace=THREE.SRGBColorSpace;
  return {map:textures[0],normalMap:textures[1],roughnessMap:textures[2]};
}

// Un seul matériau : teinte des vêtements et variante du visage propres à chaque instance.
function zombieLookMaterial(){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,...zombieLookTextures()});
  material.normalScale.set(.7,.7);
  material.onBeforeCompile=(shader)=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float aKind;\nattribute vec3 aMorph;\nattribute vec4 iLook;')
      .replace('#include <color_vertex>','#include <color_vertex>\nvColor.rgb*=mix(vec3(1.0),iLook.rgb,aKind);')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=aMorph*iLook.w;');
  };
  material.customProgramCacheKey=()=>'zombie-look';
  material.userData.noReflect=true;
  return material;
}

// Variations stables tirées d'un numéro d'apparition.
function zombieLookRoll(z,serial){
  const a=zombieLookHash(serial,1,1),b=zombieLookHash(serial,2,1),c=zombieLookHash(serial,3,1);
  const shade=.62+.75*a;
  if(!z.look){z.look=new Float32Array(4);z.skin=new Float32Array(3);}
  z.look[0]=shade*(1+(b-.5)*.5);
  z.look[1]=shade;
  z.look[2]=shade*(1-(b-.5)*.5);
  z.look[3]=clamp(c*1.5-.25,0,1);
  const warm=zombieLookHash(serial,4,1)-.5,light=.82+.3*zombieLookHash(serial,5,1);
  z.skin[0]=light*(1+warm*.16);
  z.skin[1]=light;
  z.skin[2]=light*(1-warm*.2);
}
