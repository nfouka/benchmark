Game.levels=[new THREE.Group(),new THREE.Group(),new THREE.Group(),new THREE.Group()];
for(let i=0;i<Game.levels.length;i++)Game.levels[i].name=LEVEL_NAMES[i];
Game.world=new THREE.Group();
Game.world.name='Tunnels';
const builderTileSize=48;
const builderUVScratch={u:0,v:0};

function builderMaterial(mat){
  const material=typeof mat==='string'?MAT[mat]:mat;
  if(!material)throw new Error(`Matériau inconnu : ${mat}`);
  return material;
}

function builderCastShadow(material){
  return material!==MAT.glass&&material!==MAT.glassDark&&material.userData.baseEmissive===undefined;
}

function builderProjectUV(x,y,z,nx,ny,nz,uvRot){
  const ax=Math.abs(nx);
  const ay=Math.abs(ny);
  const az=Math.abs(nz);
  let u;
  let v;
  if(ax>=ay&&ax>=az){u=z;v=y;}
  else if(ay>=ax&&ay>=az){u=x;v=z;}
  else{u=x;v=y;}
  if(uvRot===90||uvRot===-90||uvRot===270){const temp=u;u=-v;v=temp;}
  builderUVScratch.u=u;
  builderUVScratch.v=v;
}

class LevelBuilder{
  constructor(name,parentGroup){
    this.name=name;
    this.group=parentGroup||new THREE.Group();
    this.group.name=name;
    this.batches=new Map();
  }

  _storeGeometry(material,geometry,opts={}){
    let g=geometry.index?geometry.toNonIndexed():geometry;
    if(!g.attributes.position)throw new Error('Géométrie sans positions');
    if(!g.attributes.normal)g.computeVertexNormals();
    if(opts.worldUV||!g.attributes.uv){
      const count=g.attributes.position.count;
      const uv=new Float32Array(count*2);
      if(opts.worldUV){
        const positions=g.attributes.position;
        const normals=g.attributes.normal;
        for(let i=0;i<count;i++){
          builderProjectUV(positions.getX(i),positions.getY(i),positions.getZ(i),normals.getX(i),normals.getY(i),normals.getZ(i),opts.uvRot||0);
          uv[i*2]=builderUVScratch.u;
          uv[i*2+1]=builderUVScratch.v;
        }
      }
      g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    }
    for(const name of Object.keys(g.attributes)){
      if(name!=='position'&&name!=='normal'&&name!=='uv')g.deleteAttribute(name);
    }
    g.morphAttributes={};
    if(opts.tag)g.userData.tag=opts.tag;
    g.clearGroups();
    g.computeBoundingBox();
    const box=g.boundingBox;
    const center=box.getCenter(new THREE.Vector3());
    const tile=`${Math.floor(center.x/builderTileSize)},${Math.floor(center.z/builderTileSize)}`;
    let tileMap=this.batches.get(material);
    if(!tileMap){tileMap=new Map();this.batches.set(material,tileMap);}
    let list=tileMap.get(tile);
    if(!list){list=[];tileMap.set(tile,list);}
    list.push(g);
    if(opts.solid)addSolid(box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z,{tag:opts.tag});
    return g;
  }

  _addGeometry(material,geometry,matrix4,opts={}){
    const g=geometry.index?geometry.toNonIndexed():geometry.clone();
    if(matrix4)g.applyMatrix4(matrix4);
    return this._storeGeometry(material,g,opts);
  }

  _polygon(positions,normals,uvs,vertices,expected,uvRot){
    if(vertices.length<3)return;
    const a=vertices[0];
    const b=vertices[1];
    const c=vertices[2];
    const e1x=b[0]-a[0];
    const e1y=b[1]-a[1];
    const e1z=b[2]-a[2];
    const e2x=c[0]-a[0];
    const e2y=c[1]-a[1];
    const e2z=c[2]-a[2];
    let nx=e1y*e2z-e1z*e2y;
    let ny=e1z*e2x-e1x*e2z;
    let nz=e1x*e2y-e1y*e2x;
    const length=Math.sqrt(nx*nx+ny*ny+nz*nz);
    if(length<1e-10)return;
    nx/=length;
    ny/=length;
    nz/=length;
    let ordered=vertices;
    if(nx*expected[0]+ny*expected[1]+nz*expected[2]<0){
      ordered=[...vertices].reverse();
      nx=-nx;
      ny=-ny;
      nz=-nz;
    }
    for(let i=1;i<ordered.length-1;i++){
      const triangle=[ordered[0],ordered[i],ordered[i+1]];
      for(let j=0;j<3;j++){
        const vertex=triangle[j];
        positions.push(vertex[0],vertex[1],vertex[2]);
        normals.push(nx,ny,nz);
        builderProjectUV(vertex[0],vertex[1],vertex[2],nx,ny,nz,uvRot);
        uvs.push(builderUVScratch.u,builderUVScratch.v);
      }
    }
  }

  _quad(material,vertices,normal,uvRot=0){
    const positions=[];
    const normals=[];
    const uvs=[];
    this._polygon(positions,normals,uvs,vertices,normal,uvRot);
    if(!positions.length)return null;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    return this._storeGeometry(material,geometry,{worldUV:false});
  }

  box(mat,x0,y0,z0,x1,y1,z1,opts={}){
    const material=builderMaterial(mat);
    const min=[Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1)];
    const max=[Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1)];
    const bevel=Math.max(0,Math.min(opts.bevel||0,(max[0]-min[0])*.49,(max[1]-min[1])*.49,(max[2]-min[2])*.49));
    let faceMask=63;
    if(opts.faces){
      faceMask=0;
      const expression=/([+-])([xyz])/g;
      let match;
      while((match=expression.exec(opts.faces))){
        const axis=match[2];
        const sign=match[1];
        const bit=axis==='x'?(sign==='+'?1:2):axis==='y'?(sign==='+'?4:8):(sign==='+'?16:32);
        faceMask|=bit;
      }
    }
    const bit=(axis,sign)=>axis===0?(sign>0?1:2):axis===1?(sign>0?4:8):(sign>0?16:32);
    const positions=[];
    const normals=[];
    const uvs=[];
    const uvRot=opts.uvRot||0;
    const inset=bevel;
    const mainFace=(axis,sign)=>{
      const maskBit=bit(axis,sign);
      if(!(faceMask&maskBit))return;
      const expected=[0,0,0];
      expected[axis]=sign;
      let vertices;
      if(axis===0){
        const x=sign>0?max[0]:min[0];
        const a=min[1]+inset;
        const b=max[1]-inset;
        const c=min[2]+inset;
        const d=max[2]-inset;
        vertices=sign>0?[[x,a,c],[x,b,c],[x,b,d],[x,a,d]]:[[x,a,c],[x,a,d],[x,b,d],[x,b,c]];
      }else if(axis===1){
        const y=sign>0?max[1]:min[1];
        const a=min[0]+inset;
        const b=max[0]-inset;
        const c=min[2]+inset;
        const d=max[2]-inset;
        vertices=sign>0?[[a,y,c],[a,y,d],[b,y,d],[b,y,c]]:[[a,y,c],[b,y,c],[b,y,d],[a,y,d]];
      }else{
        const z=sign>0?max[2]:min[2];
        const a=min[0]+inset;
        const b=max[0]-inset;
        const c=min[1]+inset;
        const d=max[1]-inset;
        vertices=sign>0?[[a,c,z],[b,c,z],[b,d,z],[a,d,z]]:[[a,c,z],[a,d,z],[b,d,z],[b,c,z]];
      }
      this._polygon(positions,normals,uvs,vertices,expected,uvRot);
    };
    mainFace(0,1);
    mainFace(0,-1);
    mainFace(1,1);
    mainFace(1,-1);
    mainFace(2,1);
    mainFace(2,-1);
    if(bevel>0){
      for(let a=0;a<3;a++){
        for(let b=a+1;b<3;b++){
          const remaining=3-a-b;
          for(const sa of [-1,1]){
            for(const sb of [-1,1]){
              if(!(faceMask&(bit(a,sa)|bit(b,sb))))continue;
              const pointA=(value)=>{
                const point=[0,0,0];
                point[a]=sa>0?max[a]:min[a];
                point[b]=sb>0?max[b]-bevel:min[b]+bevel;
                point[remaining]=value;
                return point;
              };
              const pointB=(value)=>{
                const point=[0,0,0];
                point[a]=sa>0?max[a]-bevel:min[a]+bevel;
                point[b]=sb>0?max[b]:min[b];
                point[remaining]=value;
                return point;
              };
              const low=min[remaining]+bevel;
              const high=max[remaining]-bevel;
              const expected=[0,0,0];
              expected[a]=sa;
              expected[b]=sb;
              this._polygon(positions,normals,uvs,[pointA(low),pointA(high),pointB(high),pointB(low)],expected,uvRot);
            }
          }
        }
      }
      for(const sx of [-1,1]){
        for(const sy of [-1,1]){
          for(const sz of [-1,1]){
            if(!(faceMask&(bit(0,sx)|bit(1,sy)|bit(2,sz))))continue;
            const signs=[sx,sy,sz];
            const vertices=[];
            for(let axis=0;axis<3;axis++){
              const point=[0,0,0];
              for(let j=0;j<3;j++)point[j]=j===axis?(signs[j]>0?max[j]:min[j]):(signs[j]>0?max[j]-bevel:min[j]+bevel);
              vertices.push(point);
            }
            this._polygon(positions,normals,uvs,vertices,signs,uvRot);
          }
        }
      }
    }
    if(opts.solid)addSolid(min[0],min[1],min[2],max[0],max[1],max[2],{tag:opts.tag});
    if(!positions.length)return null;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    return this._storeGeometry(material,geometry,{worldUV:false,tag:opts.tag});
  }

  floor(mat,x0,x1,z0,z1,yTop,yBottom,holes=[],opts={}){
    const topMaterial=builderMaterial(mat);
    const bottomMaterial=opts.matBottom?builderMaterial(opts.matBottom):topMaterial;
    const sideMaterial=opts.matSide?builderMaterial(opts.matSide):topMaterial;
    const xa=Math.min(x0,x1);
    const xb=Math.max(x0,x1);
    const za=Math.min(z0,z1);
    const zb=Math.max(z0,z1);
    const top=Math.max(yTop,yBottom);
    const bottom=Math.min(yTop,yBottom);
    const xs=[xa,xb];
    const zs=[za,zb];
    const holeList=[];
    const addCoordinate=(array,value,min,max)=>{
      if(value>min&&value<max&&!array.includes(value))array.push(value);
    };
    for(const hole of holes){
      const hx0=Math.min(hole.x[0],hole.x[1]);
      const hx1=Math.max(hole.x[0],hole.x[1]);
      const hz0=Math.min(hole.z[0],hole.z[1]);
      const hz1=Math.max(hole.z[0],hole.z[1]);
      if(hx1<=xa||hx0>=xb||hz1<=za||hz0>=zb)continue;
      holeList.push({x0:hx0,x1:hx1,z0:hz0,z1:hz1});
      addCoordinate(xs,hx0,xa,xb);
      addCoordinate(xs,hx1,xa,xb);
      addCoordinate(zs,hz0,za,zb);
      addCoordinate(zs,hz1,za,zb);
    }
    xs.sort((a,b)=>a-b);
    zs.sort((a,b)=>a-b);
    const nx=xs.length-1;
    const nz=zs.length-1;
    const free=new Array(nx*nz).fill(false);
    for(let j=0;j<nz;j++){
      for(let i=0;i<nx;i++){
        const x=(xs[i]+xs[i+1])*.5;
        const z=(zs[j]+zs[j+1])*.5;
        let inside=false;
        for(const hole of holeList){
          if(x>hole.x0&&x<hole.x1&&z>hole.z0&&z<hole.z1){inside=true;break;}
        }
        free[j*nx+i]=!inside;
      }
    }
    if(opts.solid!==false){
      const visited=new Array(free.length).fill(false);
      for(let j=0;j<nz;j++){
        for(let i=0;i<nx;i++){
          const index=j*nx+i;
          if(!free[index]||visited[index])continue;
          let width=1;
          while(i+width<nx&&free[index+width]&&!visited[index+width])width++;
          let height=1;
          let canExpand=true;
          while(j+height<nz&&canExpand){
            for(let k=0;k<width;k++){
              const next=(j+height)*nx+i+k;
              if(!free[next]||visited[next]){canExpand=false;break;}
            }
            if(canExpand)height++;
          }
          for(let dj=0;dj<height;dj++)for(let di=0;di<width;di++)visited[(j+dj)*nx+i+di]=true;
          addSolid(xs[i],bottom,zs[j],xs[i+width],top,zs[j+height],{tag:opts.tag});
        }
      }
    }
    const uvRot=opts.uvRot||0;
    for(let j=0;j<nz;j++){
      for(let i=0;i<nx;i++){
        const index=j*nx+i;
        if(!free[index])continue;
        const xA=xs[i];
        const xB=xs[i+1];
        const zA=zs[j];
        const zB=zs[j+1];
        this._quad(topMaterial,[[xA,top,zA],[xA,top,zB],[xB,top,zB],[xB,top,zA]],[0,1,0],uvRot);
        this._quad(bottomMaterial,[[xA,bottom,zA],[xB,bottom,zA],[xB,bottom,zB],[xA,bottom,zB]],[0,-1,0],uvRot);
        if(i===0||!free[index-1])this._quad(sideMaterial,[[xA,bottom,zA],[xA,bottom,zB],[xA,top,zB],[xA,top,zA]],[-1,0,0],uvRot);
        if(i===nx-1||!free[index+1])this._quad(sideMaterial,[[xB,bottom,zA],[xB,top,zA],[xB,top,zB],[xB,bottom,zB]], [1,0,0],uvRot);
        if(j===0||!free[index-nx])this._quad(sideMaterial,[[xA,bottom,zA],[xB,bottom,zA],[xB,top,zA],[xA,top,zA]], [0,0,-1],uvRot);
        if(j===nz-1||!free[index+nx])this._quad(sideMaterial,[[xA,bottom,zB],[xA,top,zB],[xB,top,zB],[xB,bottom,zB]], [0,0,1],uvRot);
      }
    }
    return this;
  }

  cyl(mat,x,y0,z,r,h,opts={}){
    const material=builderMaterial(mat);
    const geometry=new THREE.CylinderGeometry(opts.rTop??r,r,h,opts.segments??24,1,false);
    const rotation=new THREE.Matrix4();
    const axis=opts.axis||'y';
    if(axis==='x')rotation.makeRotationZ(-Math.PI/2);
    else if(axis==='z')rotation.makeRotationX(Math.PI/2);
    const matrix=new THREE.Matrix4().makeTranslation(x,y0,z);
    matrix.multiply(rotation);
    matrix.multiply(new THREE.Matrix4().makeTranslation(0,h/2,0));
    return this.add(material,geometry,matrix,{worldUV:true,solid:opts.solid,tag:opts.tag});
  }

  tube(mat,points,r,opts={}){
    const material=builderMaterial(mat);
    const vectors=points.map((point)=>Array.isArray(point)?new THREE.Vector3(point[0],point[1],point[2]):new THREE.Vector3(point.x,point.y,point.z));
    const curve=new THREE.CatmullRomCurve3(vectors);
    const geometry=new THREE.TubeGeometry(curve,opts.segments??Math.max(8,vectors.length*8),r,opts.radialSegments??8,false);
    const result=this.add(material,geometry,null,{worldUV:true});
    if(opts.solid){
      for(let i=0;i<vectors.length-1;i++){
        const a=vectors[i];
        const b=vectors[i+1];
        addSolid(Math.min(a.x,b.x)-r,Math.min(a.y,b.y)-r,Math.min(a.z,b.z)-r,Math.max(a.x,b.x)+r,Math.max(a.y,b.y)+r,Math.max(a.z,b.z)+r,{tag:opts.tag});
      }
    }
    return result;
  }

  extrude(mat,points2D,axis,a,b,opts={}){
    const material=builderMaterial(mat);
    const shape=new THREE.Shape();
    const first=points2D[0];
    shape.moveTo(Array.isArray(first)?first[0]:first.x,Array.isArray(first)?first[1]:first.y);
    for(let i=1;i<points2D.length;i++){
      const point=points2D[i];
      shape.lineTo(Array.isArray(point)?point[0]:point.x,Array.isArray(point)?point[1]:point.y);
    }
    shape.closePath();
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:Math.abs(b-a),bevelEnabled:false,steps:1});
    const matrix=new THREE.Matrix4();
    const start=Math.min(a,b);
    if(axis==='x'){matrix.makeRotationY(Math.PI/2);matrix.setPosition(start,0,0);}
    else if(axis==='y'){matrix.makeRotationX(-Math.PI/2);matrix.setPosition(0,start,0);}
    else matrix.makeTranslation(0,0,start);
    return this.add(material,geometry,matrix,{worldUV:true,solid:opts.solid,tag:opts.tag});
  }

  add(mat,geometry,matrix4,opts={}){
    return this._addGeometry(builderMaterial(mat),geometry,matrix4,opts);
  }

  instances(geometry,mat,matrices,opts={}){
    const material=builderMaterial(mat);
    const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);
    for(let i=0;i<matrices.length;i++)mesh.setMatrixAt(i,matrices[i]);
    if(opts.colors){
      for(let i=0;i<matrices.length;i++){
        const color=opts.colors[i];
        mesh.setColorAt(i,color&&color.isColor?color:new THREE.Color(color));
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.castShadow=opts.castShadow??builderCastShadow(material);
    mesh.receiveShadow=material.userData.receiveShadow!==false;
    mesh.matrixAutoUpdate=false;
    mesh.updateMatrix();
    this.group.add(mesh);
    return mesh;
  }

  finish(){
    for(const [material,tileMap] of this.batches){
      for(const [tile,geometries] of tileMap){
        if(!geometries.length)continue;
        const merged=THREE.BufferGeometryUtils.mergeGeometries(geometries,false);
        if(!merged){
          for(const geometry of geometries){
            const mesh=new THREE.Mesh(geometry,material);
            mesh.receiveShadow=material.userData.receiveShadow!==false;
            mesh.castShadow=builderCastShadow(material);
            mesh.matrixAutoUpdate=false;
            mesh.updateMatrix();
            this.group.add(mesh);
          }
          continue;
        }
        const mesh=new THREE.Mesh(merged,material);
        mesh.name=`${this.name}-${tile}`;
        mesh.receiveShadow=material.userData.receiveShadow!==false;
        mesh.castShadow=builderCastShadow(material);
        mesh.matrixAutoUpdate=false;
        mesh.updateMatrix();
        this.group.add(mesh);
        for(const geometry of geometries)geometry.dispose();
      }
    }
    this.batches.clear();
    return this.group;
  }
}

window.STATION.LevelBuilder=LevelBuilder;
window.STATION.builder={LevelBuilder};
