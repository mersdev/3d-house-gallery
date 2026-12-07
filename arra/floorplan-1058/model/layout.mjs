// Coordinates follow the drawing pixels, with x increasing east and z south.
export const width = 9;
export const depth = 12.15;
export const ceiling = 2.75;
export const toX = x => (x - 214) * width / 666;
export const toZ = y => (y - 132) * depth / 896;
const xSpan = pixels => toX(214 + pixels);
const zSpan = pixels => toZ(132 + pixels);
export const point = ([x, y]) => [toX(x), toZ(y)];
const rect = (x1, y1, x2, y2) => [[x1,y1],[x2,y1],[x2,y2],[x1,y2]];
const footprintDrawing = [[214,132],[655,132],[655,198],[880,198],[880,744],
  [760,744],[760,908],[677,908],[677,1028],[214,1028]];
export const footprint = footprintDrawing.map(point);
const indoorsDrawing = [[214,198],[880,198],[880,744],[760,744],[760,790],
  [560,790],[560,856],[677,856],[677,1028],[345,1028],[345,935],[214,935]];
const room = (name, short, polygon, target, angle) =>
  ({ name, short, polygon: polygon.map(point), target: point(target), angle });
export const rooms = [
  room('Entrance', 'Entry', rect(214,790,345,935), [278,836], 0),
  room('Living room','Living',rect(214,198,447,493),[274,429],0),
  room('Dining room','Dining',rect(214,493,447,790),[310,740],-0.49),
  room('Kitchen','Kitchen',[[345,790],[560,790],[560,1028],[345,1028]], [460,860],-2.98),
  room('Master bedroom','Master', [[649,198],[880,198],[880,542],[650,542]], [705,415],-0.70),
  room('2nd bedroom','Bed 2',rect(450,198,649,464),[520,370],-0.50),
  room('3rd bedroom','Bed 3',rect(565,536,760,790),[645,615],-2.68),
  room('Flex room','Flex',rect(561,856,677,1028),[600,945],-2.58),
  room('Shared bathroom','Bath',rect(450,536,565,744),[515,605],2.72),
  room('Primary ensuite','En suite',rect(755,536,880,744),[795,565],-2.80),
  room('Balcony','Balcony',rect(214,132,655,198),[398,166],1.25),
  room('Utility yard','Yard',[[560,790],[760,790],[760,908],[677,908],[677,856],[560,856]], [600,815],-1.65),
  room('Hallway','Hall',rect(447,464,650,542),[560,499],1.55),
];
export const quickRooms=['Dining room','Master bedroom','2nd bedroom','Living room','Kitchen','3rd bedroom']
  .map(name=>rooms.find(room=>room.name===name));

export function contains(polygon, x, z) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, az] = polygon[i], [bx, bz] = polygon[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
export const roomAt = (x, z) => rooms.find(room => contains(room.polygon, x, z));

export const materials = {
  plaster: ['#e8e0d1'], ceiling: ['#f4eee2'], trim: ['#ebe4d8'],
  limestone: ['#dcd2bd', 'stone', 1.6], bathTile: ['#c3b9a6', 'stone', 1.15],
  exterior: ['#b9b09e', 'stone', 1.3], oakfloor: ['#ae8d65', 'timber', 1.8],
  oak: ['#a3815d', 'timber', 1.25], walnut: ['#6c5140', 'timber', 1.05],
  fluting: ['#9b7957', 'timber', 0.8], lacquer: ['#c3bdad'], quartz: ['#e8dfcf', 'stone', 1.4],
  iron: ['#353a35'], glass: ['#c6e3e4', null, 0, { alpha: 0.17, roughness: 0.13 }],
  mirror: ['#a5b2b0', null, 0, { metallic: 0.7, roughness: 0.18 }],
  brass: ['#8d7654', null, 0, { metallic: 0.6, roughness: 0.34 }], steel: ['#858683', null, 0, { metallic: 0.52 }],
  black: ['#272b29'], screen: ['#2b3939'], porcelain: ['#f6f2e9'],
  ivory: ['#e8dcc9'], linen: ['#d6c4ac'], sand: ['#bfa480'], olive: ['#74765b'],
  clay: ['#a16c54'], moss: ['#4d6049'], forest: ['#344e3a'], rug: ['#bcb0a1'], groutline: ['#b3a891'],
  glow: ['#ffe5b7', null, 0, { emissive: [1,0.71,0.36], emissive_strength: 1.25 }],
  art: ['#e4d7c2'], ink: ['#5b664f'], sky: ['#9db9b9'],
};

export const pieces = [];
export const obstacles = [];
const span = (x1,y1,x2,y2) => ({
  x: (toX(x1)+toX(x2))/2, z: (toZ(y1)+toZ(y2))/2,
  w: xSpan(x2-x1), d: zSpan(y2-y1),
});
function box(material,x1,y1,x2,y2,base,h,{ tag, bevel, hidden = false } = {}) {
  const size=span(x1,y1,x2,y2);
  pieces.push({material,...size,base,h,bevel,hidden});
  if (tag) obstacles.push({tag,...size});
}
function disk(material,x,y,r,base,h,tag) {
  pieces.push({material,x:toX(x),z:toZ(y),r:xSpan(r),base,h});
  if (tag) obstacles.push({tag,x:toX(x),z:toZ(y),r:xSpan(r)});
}
function oval(material,x,y,h,rx,rz,ry,turn=0,tilt=0) {
  pieces.push({material,x:toX(x),z:toZ(y),oval:[xSpan(rx),zSpan(rz),ry],h,turn,tilt});
}
function floor(material, polygon, base, h, hidden = false) {
  pieces.push({material, polygon:polygon.map(point),base,h,hidden});
}
floor('exterior',footprintDrawing,-0.15,0.145);
floor('ceiling',indoorsDrawing,ceiling,0.1,true);
floor('limestone',[[225,204],[652,204],[652,542],[566,542],[566,744],[559,744],[559,855],
  [560,855],[560,1022],[350,1022],[350,929],[225,929]],-0.012,0.012);
for (const [material, bounds] of [
  ['oakfloor',[454,204,648,460]],['oakfloor',[652,204,875,541]],['oakfloor',[566,542,757,788]],
  ['oakfloor',[563,861,673,1022]],['bathTile',[450,541,564,738]],['bathTile',[754,541,874,739]],
]) floor(material,rect(...bounds),-0.01,0.012);

// Each architectural run generates the same extents for visible solids and movement.
function railBox(axis, fixed, start, end, thick, mat, base, h, tag, hidden) {
  const bounds = axis === 'h'
    ? [start,fixed-thick/2,end,fixed+thick/2]
    : [fixed-thick/2,start,fixed+thick/2,end];
  box(mat,...bounds,base,h,{tag,hidden});
}
export const walls = [];
function wall(axis, fixed, start, end, openings = [], thick = 11) {
  walls.push({axis, fixed, start, end, openings, thick});
  const part = (from,to,mat,y,h,tag,t = thick,hidden = false) => {
    if (to > from && h > 0) railBox(axis,fixed,from,to,t,mat,y,h,tag,hidden);
  };
  const solid = (from,to) => {
    part(from,to,'plaster',0,ceiling,'wall');
    part(from,to,'trim',0.012,0.085,undefined,thick+1.6);
  };
  let mark = start;
  for (const [from,to,type,sill=0,top=2.14] of openings) {
    solid(mark,from);
    part(from,to,'plaster',top,ceiling-top,undefined,thick,true);
    if (type === 'window' || type === 'slider') {
      part(from,to,'plaster',0,sill,'wall');
      part(from,to,'glass',sill+0.025,top-sill-0.05,'glazing',2);
      part(from,to,'iron',sill,0.048,undefined,5);
      part(from,to,'iron',top-0.048,0.048,undefined,5);
      const panes = Math.ceil((to-from)/56);
      for (let i=0;i<=panes;i++) {
        const edge = from+1.6+(to-from-3.2)*i/panes;
        part(edge-1.6,edge+1.6,'iron',sill,top-sill,undefined,5);
      }
    } else {
      const finish = type === 'entry' ? 'walnut' : type === 'opening' ? 'iron' : 'oak';
      part(from,from+2.2,finish,0,top, 'frame',thick+0.6);
      part(to-2.2,to,finish,0,top, 'frame',thick+0.6);
      part(from,to,finish,top-0.038,0.038,undefined,thick+0.6,true);
      if (type === 'entry') {
        part(from+1.5,to-1.5,'walnut',0.016,top-0.054,'entry door',5);
        part(to-11,to-4,'brass',1.02,0.035,undefined,9);
      }
    }
    mark = to;
  }
  solid(mark,end);
}
wall('v',219.5,132,1028);
wall('h',203.5,225,875,[
  [227,298,'slider',0.04,2.51],[298,374,'opening',0,2.51],[374,446,'slider',0.04,2.51],
  [467,560,'window',0.69,2.38],[695,835,'window',0.55,2.38],
]);
wall('v',874.5,198,744);
wall('h',738.5,754,880,[[783,824,'window',1.65,2.23]]);
wall('v',754.5,738,791);
wall('v',671.5,856,1028,[[909,952,'window',0.86,2.24]]);
wall('h',1022.5,345,677);
wall('h',935,219,350,[[227,312,'entry']]);
wall('v',350.5,867,1028);
wall('v',451.5,198,464);
wall('h',458.5,447,655,[[469,528,'door']]);
wall('v',649.5,198,537,[[470,535,'door']]);
wall('v',451.5,536,744);
wall('h',541.5,446,566,[[500,553,'door']]);
wall('h',738.5,446,567);
wall('v',565.5,536,791);
wall('h',541.5,560,755,[[579,638,'door']]);
wall('v',754.5,537,744);
wall('h',541.5,755,875,[[768,819,'door']]);
wall('h',785.5,560,760);
wall('v',565.5,790,1028,[[790,846,'opening'],[875,927,'door']]);
wall('h',861.5,561,677);
function guard(axis,fixed,from,to) {
  railBox(axis,fixed,from,to,4,'glass',0.11,0.98,'railing');
  railBox(axis,fixed,from,to,6,'iron',1.08,0.055);
  railBox(axis,fixed,from,to,5,'iron',0.095,0.045);
  const count = Math.ceil((to-from)/55);
  for (let i=0;i<=count;i++) {
    const at = from+2+(to-from-4)*i/count;
    railBox(axis,fixed,at-2,at+2,6,'iron',0.07,1.04);
  }
}
guard('h',135,221,653);
guard('v',650.5,132,203);
guard('v',754.5,791,906);
guard('h',902.5,673,758);

// Open timber door leaves follow the plan's swings.
for (const [x1,y1,x2,y2] of [[468,394,470,457],[650,527,712,530],[550,543,553,600],
  [577,542,580,604],[767,542,770,595],[562,795,621,798],[510,873,565,876]]) {
  box('oak',x1,y1,x2,y2,0.012,2.075,{tag:'open door'});
  const vertical = y2-y1 > x2-x1;
  const x = vertical ? (x1+x2)/2 : x1+8;
  const z = vertical ? y2-9 : (y1+y2)/2;
  box('brass',x-3,z-3,x+3,z+3,1.01,0.036,{bevel:0.011});
}

// Living room
box('rug',263,221,410,440,0.002,0.014,{bevel:0.006});
box('linen',381,233,435,425,0.08,0.28,{tag:'sofa',bevel:0.045});
box('linen',328,235,430,287,0.08,0.27,{tag:'chaise',bevel:0.045});
box('ivory',328,237,420,282,0.34,0.125,{bevel:0.05});
for (const y of [287,332,377]) box('ivory',382,y,423,y+43,0.34,0.13,{bevel:0.05});
box('ivory',421,231,438,425,0.30,0.48,{bevel:0.063});
box('linen',381,417,436,431,0.27,0.39,{bevel:0.063});
for (const [y,color] of [[254,'olive'],[278,'linen'],[374,'sand'],[398,'clay']])
  oval(color,417,y,0.61,4.8,10,0.14,9,13);
box('quartz',298,313,350,391,0.31,0.065,{tag:'coffee table',bevel:0.09});
box('walnut',307,328,341,377,0.02,0.285,{bevel:0.075});
box('clay',312,340,336,353,0.377,0.026,{bevel:0.012});
disk('oak',322,365,7,0.377,0.022);
disk('porcelain',322,365,3,0.399,0.115);
box('walnut',225,262,247,399,0.0,0.43,{tag:'media console',bevel:0.016});
box('oak',225,247,229,421,0.45,1.62);
for (let y=249;y<421;y+=3.4) box('fluting',229,y,230.65,y+1.9,0.49,1.55,{bevel:0.007});
box('black',230,278,235,378,0.81,0.78,{bevel:0.015});
box('screen',235,280,235.7,376,0.828,0.744);
box('glow',226,265,230,397,0.43,0.017);
for (const x of [230,432]) {
  for (let i=0;i<5;i++)
    box(i%2 ? 'ivory' : 'linen',x+i*2.2,208+(i%2)*2,x+i*2.2+2.8,216,0.025,2.61,{bevel:0.014});
}

function plant(x,y,r,scale=1) {
  disk('sand',x,y,r,0,0.31*scale,'planter');
  disk('walnut',x,y,r*0.86,0.31*scale,0.017);
  for (const [dx,dy,h,color,angle] of [[0,0,0.98,'moss',150],[-0.5,0.22,0.73,'forest',75],
    [0.62,0.2,0.83,'olive',10],[0.45,-0.45,0.65,'moss',-43],[-0.35,-0.56,0.86,'forest',-141]]) {
    const stemX=x+dx*r, stemZ=y+dy*r;
    disk('olive',stemX,stemZ,0.35,0.31*scale,(h-0.27)*scale);
    for(let i=0;i<3;i++) {
      const turn=angle+i*125, radians=turn*Math.PI/180;
      const v=(0.36+i*0.065)*r;
      oval(color,stemX+Math.cos(radians)*v,stemZ-Math.sin(radians)*v,
        (h-i*0.105)*scale,r*0.72,r*0.30,0.017,turn,22-i*10);
    }
  }
}
plant(248,415,10,0.84);
plant(608,161,11,0.83);
plant(255,154,9,0.65);
disk('oak',554,160,13,0.55,0.054,'balcony table');
disk('iron',554,160,1.7,0.02,0.53);
disk('iron',554,160,7,0.01,0.033);

// Dining table and showroom display wall
disk('quartz',363,640,34,0.735,0.06,'dining table');
disk('oak',363,640,11,0.02,0.72);
for (const [x,y] of [[323,601],[402,601],[323,680],[402,680]]) {
  box('linen',x-15,y-15,x+15,y+15,0.40,0.12,{tag:'dining chair',bevel:0.1});
  const back = y < 640 ? y-17 : y+12;
  box('ivory',x-14,back,x+14,back+6,0.44,0.38,{bevel:0.03});
  for (const u of [-11,10]) for (const v of [-11,10])
    box('walnut',x+u,y+v,x+u+2.2,y+v+2.2,0.01,0.40);
  const px = 363 + (x-363)*0.37, pz = 640 + (y-640)*0.37;
  disk('sand',px,pz,7.4,0.795,0.009);
  disk('porcelain',px,pz,5.8,0.805,0.016);
  disk('ivory',px,pz,3.6,0.821,0.015);
}
disk('clay',363,640,5,0.795,0.15);
for (const [x,z,h,turn] of [[360,636,1.016,80],[365,643,1.03,55],[369,637,1.046,-20],
  [358,644,1.08,150],[361,638,1.14,100],[368,644,1.11,-40]]) {
  disk('olive',x,z,0.36,0.906,h-0.90);
  oval(h>1.1 ? 'olive' : 'moss',x,z,h,4.8,1.8,0.011,turn,36);
}
disk('brass',363,640,2,2.70,0.05);
disk('iron',363,640,0.65,2.00,0.70);
disk('sand',363,640,18,1.945,0.045);
disk('glow',363,640,12,1.929,0.025);
disk('oak',363,640,15.5,1.99,0.028);
box('walnut',345,743,560,788,0.01,0.75,{tag:'display console',bevel:0.01});
box('quartz',344,742,560,789,0.76,0.055);
for (let x=350;x<508;x+=31) box('oak',x,785,x+29,789,0.10,0.63);
function shelves(x1,y1,x2,y2,openSide) {
  const depth = y2-y1, wide = x2-x1;
  box('walnut',x1,y1,x1+2,y2,0.8,1.8);
  box('walnut',x2-2,y1,x2,y2,0.8,1.8);
  const back = openSide < 0 ? y2-2 : y1;
  box('oak',x1+2,back,x2-2,back+2,0.8,1.8);
  for (let i=0;i<4;i++) {
    const y = 0.81+0.45*i;
    box('oak',x1,y1,x2,y2,y,0.038);
    box('glow',x1+3,y1+depth*0.46,x2-3,y1+depth*0.54,y+0.414,0.022);
    const x = x1+wide*(i%2 ? 0.67 : 0.27), z=y1+depth*0.50;
    disk(i%2 ? 'clay' : 'porcelain',x,z,4,y+0.039,0.15);
    for (let j=0;j<3;j++) {
      const left=x1+wide*(i%2 ? 0.18 : 0.57)+j*2.7;
      box(['sand','olive','ivory'][j],left,z-3,left+2.25,z+3,y+0.04,0.10+j*0.023);
    }
  }
  box('oak',x1,y1,x2,y2,2.58,0.04);
}
shelves(508,744,559,785,-1);
box('oak',226,548,230,608,1.18,0.72);
box('art',230,552,231,604,1.22,0.64);
for (const [y,h,r,c] of [[570,1.41,8,'clay'],[581,1.54,10,'olive'],[591,1.34,7,'sand']])
  box(c,231,y-r,231.5,y+r,h,0.12+r*0.006,{bevel:0});
box('walnut',441,286,446,361,1.05,0.85);
box('art',440.2,289,441,358,1.087,0.777);
for (const [z,h,span,color] of [[312,1.38,11,'sand'],[325,1.49,15,'linen'],[341,1.34,10,'olive']])
  oval(color,440,z,h,0.34,span,0.20,-2,0);
box('walnut',441,598,446,671,1.15,0.78);
box('art',440.2,601,441,668,1.18,0.72);
for (const [z,h,span,color] of [[620,1.47,11,'sand'],[638,1.58,15,'linen'],[655,1.41,10,'clay']])
  oval(color,440,z,h,0.34,span,0.19,-2,0);

function bed(x,y,w,d,theme) {
  box('walnut',x+2,y+1,x+w,y+d-1,0.01,0.28,{tag:'bed',bevel:0.045});
  box('ivory',x,y,x+w,y+d,0.26,0.24,{bevel:0.095});
  box('porcelain',x+1,y+1,x+w-1,y+d-1,0.465,0.105,{bevel:0.05});
  box(theme,x+1,y+0.5,x+w*0.64,y+d-0.5,0.556,0.057,{bevel:0.025});
  box('linen',x+2,y+0.4,x+w*0.13,y+d-0.4,0.565,0.054,{bevel:0.025});
  for (const v of [y+d*0.07,y+d*0.53]) {
    box('porcelain',x+w-26,v,x+w-4,v+d*0.36,0.55,0.125,{bevel:0.054});
    box('linen',x+w-36,v+d*0.04,x+w-19,v+d*0.30,0.60,0.105,{bevel:0.049});
  }
  box('oak',x+w-1,y-4,x+w+1,y+d+4,0.43,0.49);
  for(let v=y-3;v<y+d+2;v+=3.6)
    box('fluting',x+w-2.4,v,x+w-0.9,v+2.15,0.71,0.50,{bevel:0.006});
  box('glow',x+w-1.9,y-3,x+w+0.5,y+d+3,1.21,0.014);
}
function nightstand(x1,y1,x2,y2) {
  box('oak',x1,y1,x2,y2,0.02,0.53,{tag:'nightstand',bevel:0.018});
  box('walnut',x1,y1,x2,y2,0.27,0.019);
  const x=(x1+x2)/2, y=(y1+y2)/2;
  disk('brass',x,y,4,0.55,0.027);
  disk('brass',x,y,0.8,0.56,0.20);
  disk('linen',x,y,5.6,0.75,0.14);
  disk('glow',x,y,3.2,0.745,0.012);
}
box('rug',708,246,866,408,0.003,0.013,{bevel:0.005});
bed(730,261,139,130,'sand');
nightstand(835,214,869,260);
nightstand(835,392,869,435);
box('walnut',825,439,869,536,0.01,0.15,{tag:'wardrobe'});
box('walnut',866,439,869,536,0.15,2.48);
box('iron',825,439,828,442,0.15,2.49);
box('iron',825,533,828,536,0.15,2.49);
for (const [h,t] of [[0.5,0.04],[1.99,0.055],[2.60,0.06]]) {
  box('oak',825,439,869,536,h,t);
  box('glow',828,442,831,533,h-0.01,0.012);
}
box('brass',840,444,843,531,1.84,0.028);
for(let i=0;i<7;i++) {
  const y=447+10*i;
  box(['ivory','sand','linen','clay'][i%4],836,y,856,y+6,1.25-i%3*0.12,0.54,{bevel:0.016});
}
bed(505,247,138,108,'sand');
nightstand(610,214,642,247);
bed(610,632,139,108,'olive');
nightstand(716,741,749,774);
for (const [x,y,w,d] of [[545,409,99,43],[650,548,97,43]]) {
  box('lacquer',x,y,x+w,y+d,0.012,2.47,{tag:'wardrobe'});
  const front = x<600 ? y : y+d-1;
  for (let i=0;i<3;i++) {
    const a=x+i*w/3;
    box('oak',a+0.5,front-0.6,a+w/3-0.5,front+1.1,0.08,2.34);
    box('brass',a+w/3-4.3,front-1.1,a+w/3-2.7,front+1.7,0.97,0.16);
  }
}

// Kitchen joinery and appliances. Cabinet footprints follow both legs of the L.
for (const [x1,y1,x2,y2] of [[356,923,399,1017],[398,972,558,1017]]) {
  box('lacquer',x1,y1,x2,y2,0.05,0.83,{tag:'kitchen cabinets'});
  box('quartz',x1-1,y1-1,x2,y2,0.88,0.055,{bevel:0.012});
}
box('lacquer',356,928,381,1016,1.53,0.96);
box('lacquer',381,994,559,1016,1.53,0.96);
box('quartz',355.9,927,360,1017,0.937,0.59);
box('quartz',356,1012,559,1016,0.937,0.60);
box('glow',377,928,380,1008,1.511,0.017);
box('glow',380,995,558,997,1.511,0.017);
for (const x of [419,450,481,512,543]) {
  box('groutline',x,971.5,x+0.7,972.5,0.12,0.70);
  box('brass',x-8,971,x-2,972.5,0.79,0.022);
  box('groutline',x,993.5,x+0.7,994.5,1.55,0.89);
}
box('iron',358,871,406,922,0.02,1.99,{tag:'refrigerator',bevel:0.025});
box('steel',403,873,407,920,0.82,1.14,{bevel:0.012});
box('steel',403,873,407,920,0.10,0.70,{bevel:0.012});
box('black',407,879,408.8,883,1.04,0.47);
box('black',418,979,477,1009,0.937,0.022,{bevel:0.016});
for (const x of [433,459]) {
  disk('steel',x,993,8.5,0.959,0.003);
  disk('black',x,993,7.95,0.962,0.004);
}
box('steel',505,978,546,1007,0.937,0.023,{bevel:0.021});
box('screen',507,981,544,1004,0.96,0.008,{bevel:0.029});
box('steel',529,1007,532,1011,0.94,0.20,{bevel:0.011});
box('steel',529,998,532,1011,1.12,0.026,{bevel:0.009});
box('walnut',465,995,488,1007,0.936,0.035,{bevel:0.02});
disk('porcelain',411,1001,4,0.938,0.125);

// Flex room, utility and bath fittings.
box('oak',599,980,670,1016,0.64,0.085,{tag:'desk',bevel:0.02});
box('iron',601,982,606,1014,0.01,0.65);
box('oak',641,982,669,1015,0.01,0.65);
box('screen',624,1005,649,1007,0.75,0.235,{bevel:0.012});
box('linen',617,955,646,977,0.39,0.13,{tag:'desk chair',bevel:0.08});
box('olive',617,953,646,958,0.52,0.33,{bevel:0.017});
disk('iron',632,968,2.5,0.02,0.42);
box('lacquer',632,864,670,896,0.01,2.23,{tag:'flex storage'});
box('oak',633,896,669,898,0.07,2.10);
box('porcelain',700,794,748,835,0.025,0.83,{tag:'washing machine',bevel:0.034});
box('steel',707,829,742,835.7,0.238,0.39,{bevel:0.04});
box('screen',712,834,737,836,0.275,0.28,{bevel:0.012});
box('black',731,831,742,836,0.71,0.067);
box('steel',732,841,747,869,0.72,0.06,{tag:'utility sink'});
box('iron',734,846,746,864,0.78,0.008);
box('lacquer',735,841,747,869,0.02,0.70);
const stock = [[454,457,489,471,553,584,487,506,480,516], [871,840,871,860,553,584,830,847,813,841]];
for (const [wallX,bx1,bx2,panX,y1,y2,cx1,cx2,glassX1,glassX2] of stock) {
  const left = wallX < 600;
  const dir = left ? 1 : -1;
  const tileX1 = left ? 456.4 : 867.9, tileX2 = tileX1+1.25;
  box('bathTile',tileX1,547,tileX2,733,0.075,2.30);
  for (let y=552;y<733;y+=23)
    box('groutline',tileX1-0.11,y,tileX2+0.11,y+0.45,0.075,2.29);
  for (let h=0.25;h<2.35;h+=0.31)
    box('groutline',tileX1-0.14,548,tileX2+0.14,730,h,0.004);
  box('oak',bx1,y1,bx2,y2,0.18,0.62,{tag:'vanity',bevel:0.014});
  box('porcelain',bx1,y1,bx2+0.6,y2,0.80,0.075,{bevel:0.025});
  box('ivory',bx1+4,y1+4,bx2-4,y2-4,0.876,0.014,{bevel:0.016});
  const faucet = left ? bx1+5 : bx2-5;
  box('steel',faucet-1,y1+13,faucet+1,y1+16,0.878,0.138,{bevel:0.007});
  box('mirror',faucet-1,y1-2,faucet+1,y2+2,1.06,0.86);
  box('glow',faucet-0.8,y1-3,faucet+0.8,y2+3,1.92,0.026);
  box('porcelain',panX-6,614,panX+6,648,0.02,0.82,{tag:'toilet',bevel:0.028});
  box('porcelain',cx1-10,619,cx2+0.4,645,0.02,0.45,{tag:'toilet',bevel:0.09});
  box('ivory',cx1-8,622,cx2-1,642,0.451,0.021,{bevel:0.008});
  const fullA = left ? 456 : 805, fullB = left ? 517 : 870;
  box('bathTile',left ? 458 : 761,673,left ? 559 : 868,732,0.004,0.03);
  box('iron',fullA,669,fullB,672,0.012,0.040);
  box('glass',fullA,669.5,fullB,671.5,0.051,2.02,{tag:'shower glazing'});
  box('iron',fullA,669,fullB,672,2.071,0.035);
  for(const x of [glassX1,glassX2]) box('steel',x-1,667,x+1,673,0.98,0.085);
  const shower = wallX + 8*dir, head = wallX+23*dir;
  box('brass',shower-1,698,shower+1,700,0.94,1.14);
  box('brass',Math.min(shower,head),698,Math.max(shower,head),700,2.07,0.023);
  disk('iron',head,699,6.7,2.046,0.031);
  disk('steel',left ? 508 : 806,714,3.2,0.035,0.009);
}

export const lamps = [
  [285,835],[408,845],[485,935],[365,640],[342,513],[334,314],[286,237],[397,225],
  [525,301],[529,412],[557,496],[731,444],[794,301],[636,670],[487,600],[820,605],
  [623,955],[674,823],[252,596],
].map(point);
for (const [x,z] of lamps) {
  pieces.push({material:'ceiling',x,z,r:0.075,base:2.71,h:0.043,hidden:true});
  pieces.push({material:'glow',x,z,r:0.052,base:2.706,h:0.005,hidden:true});
}

export const radius = 0.175;
export function canStand(x, z, clearance = radius) {
  if (!contains(footprint,x,z)) return false;
  for (const o of obstacles) {
    const dx=Math.abs(x-o.x), dz=Math.abs(z-o.z);
    if (o.r) {
      if (dx*dx+dz*dz < (clearance+o.r)**2) return false;
    } else {
      const nearX=Math.max(0,dx-o.w/2), nearZ=Math.max(0,dz-o.d/2);
      if (nearX*nearX+nearZ*nearZ < clearance*clearance) return false;
    }
  }
  return true;
}
export function walk(position, dx, dz) {
  // Substeps keep the same collision behavior for short and long frames.
  const steps = Math.max(1,Math.ceil(Math.hypot(dx,dz)/(radius/2)));
  for (let i=0;i<steps;i++) {
    if (canStand(position.x+dx/steps,position.z)) position.x+=dx/steps;
    if (canStand(position.x,position.z+dz/steps)) position.z+=dz/steps;
  }
}
