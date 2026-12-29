const STATION={name:'Verrière', network:'Ondéa'};
const LINES={A:{color:0xff7a3d,css:'#ff7a3d',name:'A',termini:['Port-Céleste','Les Hauts-Vergers']},B:{color:0x1fb8a6,css:'#1fb8a6',name:'B',termini:['Observatoire','Quai des Brumes']}};
const LEVEL_Y=[0,-7,-14,-22];
const LEVEL_NAMES=['Rue','Mezzanine','Quai A','Quai B'];
const LAYOUT={
  levels:[
    {
      name:'Rue', y:0, slabThickness:0.6,
      slab:{x:[-60,70],z:[-50,50]},
      playable:{x:[-28,58],z:[-24,34]},
      holes:[
        {name:'trémie d’entrée',x:[33,39],z:[0,14]},
        {name:'verrière',x:[-14,12],z:[-4,4],glassRoof:'surélevé',playable:false}
      ]
    },
    {
      name:'Mezzanine', y:-7, slabThickness:0.6,
      slab:{x:[-34,46],z:[-16,16]}, ceilingY:-0.6,
      holes:[
        {name:'H1',x:[-22,1],z:[-5,5]},
        {name:'H2',x:[4,16],z:[-5,5]}
      ],
      walkway:{x:[1,4],z:[-5,5]},
      ticketGates:{x:22,freeSide:'x > 22',paidSide:'x < 22'}
    },
    {
      name:'Quai A', y:-14, slabThickness:0.6,
      island:{x:[-32,32],z:[-9.3,9.3]},
      hole:{x:[1,16],z:[-3.4,3.4]},
      wallsZ:[-13,13], ceilingY:-7.6,
      tracks:[
        {axis:'x',z:10.8,direction:1},
        {axis:'x',z:-10.8,direction:-1}
      ],
      railY:-15.1, railSlabBottom:-15.5,
      platformDoorsZ:[-9.1,9.1],
      endWallsX:[-32,32], tunnelPortalsX:[-32,32], tunnelsX:[-230,230]
    },
    {
      name:'Quai B', y:-22,
      island:{x:[-9.3,9.3],z:[-32,32]},
      wallsX:[-13,13], ceilingY:-15.6,
      ceilingOpening:{x:[1,13],z:[-3.4,3.4]},
      openingLiningY:[-15.6,-14.6],
      tracks:[
        {axis:'z',x:10.8,direction:1},
        {axis:'z',x:-10.8,direction:-1}
      ],
      railY:-23.1,
      platformDoorsX:[-9.1,9.1],
      tunnelsZ:[-230,230]
    }
  ],
  escalatorShaft:{
    x:[13,16],z:[-3.4,3.4],bottomY:-16.4,
    wallX:13,openingZ:[-3.4,3.4],openingY:[-16.4,-14.6]
  },
  escalators:[
    {
      id:'G0',fromLevel:0,toLevel:1,axis:'z',u:'x - 36',
      highZ:14,lowZ:-0.52,direction:-1,rise:7,
      slopeDeg:30,landingLength:1.2,horizontalLength:7/Math.tan(Math.PI/6)+2.4,width:5.6,
      corridors:{up:[-2.8,-1.2],down:[-1.2,0.4],fixedStairs:[0.4,2.8]}
    },
    {
      id:'G1',fromLevel:1,toLevel:2,axis:'x',u:'z',
      highX:-22,lowX:-7.48,direction:1,rise:7,
      slopeDeg:30,landingLength:1.2,horizontalLength:7/Math.tan(Math.PI/6)+2.4,width:5.6,
      corridors:{up:[-2.8,-1.2],down:[-1.2,0.4],fixedStairs:[0.4,2.8]}
    },
    {
      id:'G2',fromLevel:2,toLevel:3,axis:'x',u:'z',
      highX:16,lowX:-0.26,direction:-1,rise:8,
      slopeDeg:30,landingLength:1.2,horizontalLength:8/Math.tan(Math.PI/6)+2.4,width:5.6,
      corridors:{up:[-2.8,-1.2],down:[-1.2,0.4],fixedStairs:[0.4,2.8]}
    }
  ],
  train:{
    carCount:3,carLength:18,carCenters:[-18.2,0,18.2],width:2.8,
    floorOffset:0,height:2.7,
    doors:{countPerCarPerSide:4,offsets:[-6.75,-2.25,2.25,6.75],width:1.5,alignedWithPlatformDoors:true}
  }
};
const QUALITY_PRESETS={
  BASSE:{pixelRatio:0.75,lights:4,shadow:0,reflection:0,bloom:false,msaa:0,rain:1500},
  MOYENNE:{pixelRatio:1,lights:6,shadow:1024,reflection:0.35,bloom:true,msaa:2,rain:3500},
  HAUTE:{pixelRatio:1.25,lights:9,shadow:2048,reflection:0.5,bloom:true,msaa:4,rain:6000}
};
const Game={mode:'visite', quality:'HAUTE', time:0, paused:true, brightness:0.8, updaters:[], scene:null,camera:null,renderer:null};
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const lerp=(a,b,t)=>a+(b-a)*t;
const damp=(a,b,lambda,dt)=>lerp(a,b,1-Math.exp(-lambda*dt));
const smoothstep=(edge0,edge1,value)=>{
  const t=clamp((value-edge0)/(edge1-edge0),0,1);
  return t*t*(3-2*t);
};
const makeRng=(seed)=>{
  let state=seed>>>0;
  return ()=>{
    state=(state+0x6D2B79F5)|0;
    let value=state;
    value=Math.imul(value^(value>>>15),value|1);
    value^=value+Math.imul(value^(value>>>7),value|61);
    return ((value^(value>>>14))>>>0)/4294967296;
  };
};
const levelOf=(y)=>{
  if(y>-3.5) return 0;
  if(y>-10.5) return 1;
  if(y>-18) return 2;
  return 3;
};
const onUpdate=(fn)=>Game.updaters.push(fn); // fn(dt,t)
window.STATION={Game,LEVEL_Y,LAYOUT}; // accès pour les tests ; on y ajoutera d'autres objets.
