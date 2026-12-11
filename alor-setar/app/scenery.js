import * as T from '../vendor/three.module.js'

const materials = new Map()
const geometries = {
  box: new T.BoxGeometry(),
  ball: new T.IcosahedronGeometry(1, 1),
  disk: new T.CylinderGeometry(1, 1, 1, 18),
  cone: new T.CylinderGeometry(.03, 1, 1, 10),
  roof: new T.CylinderGeometry(1, 1, 1, 3, 1, false, 0)
}

function mesh(parent, geometry, color, x, y, z, sx=1, sy=1, sz=1) {
  if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({color}))
  const item = new T.Mesh(geometry, materials.get(color))
  item.position.set(x,y,z)
  item.scale.set(sx,sy,sz)
  parent.add(item)
  return item
}
const box = (parent,color,x,y,z,w,h,d) => mesh(parent,geometries.box,color,x,y,z,w,h,d)
const ball = (parent,color,x,y,z,w,h,d) => mesh(parent,geometries.ball,color,x,y,z,w,h,d)
const disk = (parent,color,x,y,z,r,h) => mesh(parent,geometries.disk,color,x,y,z,r,h,r)
const cone = (parent,color,x,y,z,r,h) => mesh(parent,geometries.cone,color,x,y,z,r,h,r)
const line = (parent,color,[x,z],[u,v],width,y,depth=.12) => {
  const item = box(parent,color,(x+u)/2,y,(z+v)/2,width,depth,Math.hypot(u-x,v-z)+width*.48)
  item.rotation.y = Math.atan2(u-x,v-z)
  return item
}
function polygon(parent,points,color,y,height=0) {
  const outline = new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
  const geometry = height ? new T.ExtrudeGeometry(outline,{depth:height,bevelEnabled:false}) : new T.ShapeGeometry(outline)
  geometry.rotateX(-Math.PI/2)
  const item=mesh(parent,geometry,color,0,y,0)
  item.userData.mapPoint=points[0]
  return item
}
function gable(parent,color,x,y,z,width,height,depth) {
  const roof = mesh(parent,geometries.roof,color,x,y,z,width/1.732,depth,height/1.5)
  roof.rotation.x = -Math.PI/2
  return roof
}
function sign(parent,label,x,y,z,w,h,back=false) {
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=96
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#652638'
  ctx.fillRect(0,0,512,96)
  ctx.strokeStyle='#ffcf73'
  ctx.lineWidth=4
  ctx.strokeRect(7,7,498,82)
  ctx.font='bold 46px Georgia'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillStyle='#fff0ba'
  ctx.fillText(label,256,49,475)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  panel.position.set(x,y,z)
  panel.rotation.y=back?Math.PI:0
  parent.add(panel)
}

const cream=0xffe8b6, white=0xfff2d9, iron=0x253f54, gold=0xf2b74a, red=0xa74840
export const roadWidth = [13,11,9,7,6,4.3,6,5,7,6,3.2,2.8,3,3,4,3]
export const isFootway=kind=>kind===6||(kind>=10&&kind<=13)
export const landmarkHeights={tower:165.5,mosque:30,hall:21,market:22,house:12}
export const explorerHeight=1.70
export const explorerSole=.22

function landmark(parent,info,signs) {
  const {kind,site}=info
  const {width,back,front,porch,floor,height,doorX,doorWidth,doorHeight,apron,body}=site
  const model=new T.Group(), labels=new T.Group()
  model.position.set(info.center[0],0,info.center[1])
  labels.position.copy(model.position)
  model.rotation.y=labels.rotation.y=site.angle
  parent.add(model)
  signs.add(labels)

  const timber=0x77503a, green=0x417661, yellow=0xeebd60, glass=0x546c75
  const walls={tower:0xe1c3a1,mosque:0xffe7b6,hall:0xf5d492,market:0xf6eedc,house:0xdbba8e}
  const wall=walls[kind]
  const raised=site.steps.length>0
  const middle=(porch+back)/2
  box(model,raised?timber:0xc6aa85,0,floor-.16,middle,width+.28,.32,porch-back+.22)
  box(model,wall,body.x,floor+height/2,body.z,body.w,height,body.d)
  if(!raised) box(model,white,0,.13,middle,width+1.1,.25,porch-back+1.1)
  const lintel=floor+doorHeight
  box(model,kind==='house'||kind==='hall'?timber:glass,doorX,floor+doorHeight/2,front+.16,doorWidth,doorHeight,.19)
  box(model,iron,doorX,floor+doorHeight/2,front+.28,.065,doorHeight,.07)
  for(const side of [-1,1]){
    const x=doorX+side*(doorWidth/2+.11)
    box(model,kind==='house'?timber:cream,x,floor+doorHeight/2,front+.23,.22,doorHeight,.32)
    box(model,gold,doorX+side*.24,floor+1.16,front+.3,.075,.22,.08)
  }
  box(model,kind==='house'?timber:cream,doorX,lintel+.1,front+.24,doorWidth+.42,.26,.31)

  for(const step of site.steps){
    box(model,raised&&kind==='house'?timber:0xe8ca9d,step.x,step.height/2,step.z,step.w,step.height,step.d+.018)
    box(model,kind==='house'?0x926748:cream,step.x,step.height-.027,step.z+step.d/2-.04,step.w,.052,.095)
  }
  for(const rail of site.rails){
    const start=porch+.16, end=porch+site.stepCount*site.stepDepth-.13
    const gradient=(floor+1-.77)/(end-start)
    for(const [z,y] of [[start,floor+.40],[end,.45]]) box(model,timber,rail.x,y,z,.15,1,.15)
    box(model,timber,rail.x,(floor+1+.77)/2,(start+end)/2,.15,.14,Math.hypot(end-start,floor+.23)).rotation.x=Math.atan(gradient)
  }

  if(kind==='tower'){
    disk(model,0xcead81,0,.11,0,13,.22)
    disk(model,white,0,5.75,0,11.4,1.35)
    disk(model,0xd4b8a2,0,30.65,0,5.5,48.7)
    disk(model,white,0,43.45,0,3.8,74.1)
    for(let i=0;i<3;i++){
      const angle=i*2*Math.PI/3
      const pillar=box(model,cream,Math.cos(angle)*5,17.1,Math.sin(angle)*5,2.6,22,2.6)
      pillar.rotation.z=Math.cos(angle)*.18
      pillar.rotation.x=-Math.sin(angle)*.18
    }
    disk(model,red,0,80.5,0,13,5)
    disk(model,white,0,85.5,0,16,5)
    disk(model,iron,0,91.5,0,15.2,7)
    disk(model,cream,0,100,0,16.7,10)
    cone(model,0xde8860,0,108,0,16,6)
    disk(model,white,0,117,0,1.1,12)
    disk(model,red,0,141.5,0,.75,37)
    disk(model,white,0,162.25,0,.55,4.5)
    ball(model,gold,0,landmarkHeights.tower-1,0,1,1,1)
    box(model,red,0,4,front+.9,13,.28,2.5)
    box(model,red,0,4.18,front+2.12,6.8,.70,.14)
    for(const side of [-1,1]) for(let col=0;col<3;col++){
      const x=side*(3.4+col*2.3)
      box(model,cream,x,2.45,front+.21,1.78,2.7,.14)
      box(model,glass,x,2.5,front+.29,1.42,2.31,.09)
      box(model,white,x,2.52,front+.35,.09,2.31,.04)
    }
    sign(labels,'MENARA ALOR SETAR',0,4.18,front+2.20,6.45,.63)
  }else if(kind==='mosque'){
    box(model,white,0,10.98,0,45,1.35,31)
    for(const [cx,cz,r] of [[0,-3,10],[-15,-6,4],[15,-6,4],[-14,9,4],[14,9,4],[0,12,3.4]]){
      const base=r===10?14:12
      disk(model,white,cx,base,cz,r,4)
      ball(model,iron,cx,base+2,cz,r,r*.9,r)
      disk(model,gold,cx,base+r,cz,.3,2)
    }
    for(const cx of [-21,21]){
      disk(model,white,cx,11,9,1.9,20)
      disk(model,cream,cx,20,9,3,1)
      disk(model,white,cx,23,9,1.65,6)
      ball(model,iron,cx,27,9,2.1,2.1,2.1)
      cone(model,gold,cx,29.4,9,.85,2)
    }
    for(let i=-4;i<=4;i++){
      const x=i*4.2
      const radius=i===0?2.1:1.38
      const spring=4.4
      const arch=new T.TorusGeometry(radius,.13,6,20,Math.PI)
      mesh(model,arch,white,x,spring,front+.26)
      box(model,white,x-radius,2.35,front+.31,.18,4.1,.16)
      box(model,white,x+radius,2.35,front+.31,.18,4.1,.16)
      if(i!==0){
        box(model,iron,x,2.39,front+.22,radius*1.8,4.09,.13)
        ball(model,iron,x,spring,front+.23,radius*.91,radius*.91,.13)
        for(const dx of [-.55,0,.55]) box(model,0x71918c,x+dx,3.1,front+.31,.13,2.45,.05)
      }
    }
    sign(labels,'MASJID ZAHIR',0,7.08,front+.32,8.15,.98)
  }else if(kind==='hall'){
    for(const x of [-17,-10,-3,4,11,17]) for(const z of [back+1,front-1])
      box(model,0xb79871,x,floor/2,z,1.15,floor,1.15)
    box(model,green,0,9.2,1,40,.55,32)
    gable(model,0x5b554c,0,10.2,1,41,6.9,34)
    gable(model,0x796256,0,13.8,0,30,6.6,23)
    const medallion=disk(model,yellow,0,12.2,17.15,.8,.13)
    medallion.rotation.x=Math.PI/2
    for(const {x,z,w,d} of site.columns){
      box(model,yellow,x,5.45,z,w,7.25,d)
      box(model,green,x,8.42,z,.61,.32,.58)
      if(Math.abs(x-doorX)>2.9){
        box(model,green,x,4.9,front+.24,1.8,2.35,.14)
        for(const dx of [-.58,0,.58]) box(model,0x8ba183,x+dx,4.92,front+.36,.09,2.10,.07)
      }
    }
    sign(labels,'BALAI BESAR',doorX,6.47,front+.43,8.7,1)
  }else if(kind==='market'){
    for(const side of [-1,1]){
      const z=side*(front+.23)
      box(model,glass,0,11,z,97,6.65,.27)
      for(let i=-23;i<=23;i++){
        box(model,white,i*2.1,11,z+side*.13,.28,6.8,.18)
        if(i%5===0) box(model,0xe2c9a5,i*2.1,7.23,z+side*.15,4.25,.29,.23)
      }
      if(side<0) box(model,iron,0,2.9,z,11,5.2,.22)
      sign(labels,'PEKAN RABU',0,15.9,z+side*.2,27,2.55,side<0)
    }
    box(model,0xe2c498,0,5.98,front+2,23,.43,4.5)
    for(const x of [-10.25,10.25]) box(model,cream,x,3.03,front+2.85,.47,5.55,.47)
    sign(labels,'PEKAN RABU',0,5.72,front+4.27,5.15,.72)
    box(model,0x727f7e,0,18.7,0,105,.9,35)
    gable(model,0x66777a,0,18.6,0,59,4,36)
  }else{
    for(const x of [-4.7,0,4.7]) for(const z of [-8,-2,5,10])
      box(model,timber,x,floor/2,z,.36,floor,.36)
    gable(model,0x514337,0,7.45,-.15,13.6,5,22)
    gable(model,0x644832,0,6,8.62,13.4,2.5,6.1)
    for(let z=front+.24;z<porch;z+=.43) box(model,0x9a7250,0,floor+.012,z,10.48,.013,.035)
    for(const side of [-1,1]){
      for(let i=0;i<8;i++){
        const y=floor+.31+i*.37
        box(model,0x986a47,side*5.56,y,(back+front)/2,.07,.053,front-back)
      }
      for(const z of [-6,0,5]){
        box(model,timber,side*5.57,floor+1.77,z,.14,1.47,1.8)
        for(let i=0;i<6;i++) box(model,0xa78155,side*5.65,floor+1.12+i*.22,z,.12,.095,1.62)
      }
      box(model,timber,side*3.59,floor+1.4,front+.22,1.85,1.62,.19)
      for(let i=0;i<6;i++) box(model,0xa78155,side*3.59,floor+.77+i*.245,front+.34,1.67,.10,.11)
    }
    sign(labels,'RUMAH KELAHIRAN',0,5.88,front+.42,7.4,.72)
  }

  box(model,0xd5b791,apron.x,apron.height-.027,apron.z,apron.w,.062,apron.d)
  for(let z=site.exit+.45;z<site.photo+1;z+=.88) box(model,0xbda17d,apron.x,apron.height+.006,z,apron.w,.008,.022)
  for(const side of [-1,1]) box(model,cream,apron.x+side*(apron.w/2-.09),apron.height+.013,apron.z,.13,.025,apron.d)
}

const mergedMaterial=new T.MeshLambertMaterial({vertexColors:true})

function mergeStatic(group) {
  group.updateMatrixWorld(true)
  const parts=[]
  let length=0
  group.traverse(item=>{
    if (!item.isMesh) return
    const geometry=item.geometry.index?item.geometry.toNonIndexed():item.geometry
    parts.push([item,geometry])
    length+=geometry.attributes.position.count
  })
  const positions=new Float32Array(length*3), normals=new Float32Array(length*3), colors=new Float32Array(length*3)
  const vector=new T.Vector3(), normalMatrix=new T.Matrix3()
  let index=0
  for(const [item,geometry] of parts){
    const {position,normal}=geometry.attributes
    normalMatrix.getNormalMatrix(item.matrixWorld)
    for(let i=0;i<position.count;i++){
      vector.fromBufferAttribute(position,i).applyMatrix4(item.matrixWorld).toArray(positions,index)
      vector.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix).toArray(normals,index)
      item.material.color.toArray(colors,index)
      index+=3
    }
    if (geometry!==item.geometry) geometry.dispose()
  }
  const result=new T.BufferGeometry()
  result.setAttribute('position',new T.BufferAttribute(positions,3))
  result.setAttribute('normal',new T.BufferAttribute(normals,3))
  result.setAttribute('color',new T.BufferAttribute(colors,3))
  return new T.Mesh(result,mergedMaterial)
}

function addStructureTiles(scene,structures) {
  const tiles=new Map()
  for(const item of [...structures.children]){
    const [x,z]=item.userData.mapPoint||[item.position.x,item.position.z]
    const key=`${Math.floor(x/135)},${Math.floor(z/135)}`
    if(!tiles.has(key)) tiles.set(key,new T.Group())
    tiles.get(key).add(item)
  }
  for(const tile of tiles.values()){
    const structure=mergeStatic(tile)
    structure.castShadow=structure.receiveShadow=true
    scene.add(structure)
  }
}

function pavedPaths(map) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#af9174'
  ctx.fillRect(0,0,128,128)
  const colors=['#d9bf9c','#d2b693','#d3b995','#ddc6a6','#cbb08e']
  for(let row=0;row<8;row++) for(let col=-1;col<4;col++){
    ctx.fillStyle=colors[(row*7+col*3+20)%colors.length]
    ctx.fillRect(col*32+(row%2)*16+1,row*16+1,30,14)
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=4
  const vertices=[],uv=[],normals=[]
  function strip([x,z],[u,v],width,offset,y){
    const len=Math.hypot(u-x,v-z)
    if(len<.4) return
    const dx=(v-z)/len,dz=(x-u)/len
    const end=width/2+offset, start=-width/2+offset
    const a=[x+dx*start,y,z+dz*start],b=[x+dx*end,y,z+dz*end]
    const c=[u+dx*end,y,v+dz*end],d=[u+dx*start,y,v+dz*start]
    vertices.push(...a,...c,...b,...a,...d,...c)
    const w=width/3.6,h=len/3.6
    uv.push(0,0,w,h,w,0,0,0,0,h,w,h)
    for(let i=0;i<6;i++) normals.push(0,1,0)
  }
  for(const [a,b,kind,bridge] of map.roads){
    if(bridge) continue
    const width=roadWidth[kind],p=map.nodes[a],q=map.nodes[b]
    if(isFootway(kind)) strip(p,q,width*.98,0,.272)
    else if(kind<5) for(const side of [-1,1]) strip(p,q,.85,side*(width/2+.53),.151)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  const paving=new T.Mesh(geometry,new T.MeshLambertMaterial({map:texture}))
  paving.receiveShadow=true
  return paving
}

function storefronts(parent,points,height,tint){
  const edges=points.slice(1).map((p,i)=>[points[i],p,Math.hypot(p[0]-points[i][0],p[1]-points[i][1])])
    .sort((a,b)=>b[2]-a[2]).slice(0,2)
  const trim=[0xf3d8a6,0xe9ceaa,0xffebca,0xffddad][tint%4]
  const awnings=[0x914b43,0x4e7c6e,0xbb8447,0x627f86][tint%4]
  for(const [a,b,length] of edges){
    const bays=Math.min(10,Math.floor(length/3.8))
    if(!bays) continue
    const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length
    const rotation=Math.atan2(-dz,dx)
    const band=box(parent,trim,(a[0]+b[0])/2,height-.35,(a[1]+b[1])/2,length,.32,.22)
    band.rotation.y=rotation
    for(let i=1;i<=bays;i++){
      const x=a[0]+(b[0]-a[0])*i/(bays+1), z=a[1]+(b[1]-a[1])*i/(bays+1)
      box(parent,trim,x,1.62,z,2.55,2.9,.36).rotation.y=rotation
      box(parent,0x495858,x,1.52,z,1.98,2.66,.44).rotation.y=rotation
      box(parent,awnings,x,3.4,z,2.85,.21,1.65).rotation.y=rotation
      if(i%2) box(parent,trim,x,1.5,z,.09,2.4,.52).rotation.y=rotation
      for(let floor=4.9;floor<height-.9;floor+=3.1){
        box(parent,trim,x,floor,z,1.9,1.75,.22).rotation.y=rotation
        box(parent,0x597980,x,floor+.03,z,1.47,1.33,.29).rotation.y=rotation
        box(parent,trim,x,floor-.68,z,2.05,.15,.52).rotation.y=rotation
        if(height<15) box(parent,trim,x,floor,z,.08,1.36,.32).rotation.y=rotation
      }
    }
  }
}

function promenade(parent){
  for(const [x,z,angle] of [[133,-432,.52],[157,-427,.53],[147,-452,.52],[180,-452,0],[191,-475,0],[-61,16,.42],[7,-18,.45],[151,302,.1],[177,301,.1],[-347,792,.4]]){
    const street=new T.Group()
    street.position.set(x,0,z)
    street.rotation.y=angle
    parent.add(street)
    for(const side of [-1,1]){
      box(street,0x5e5548,side*1.05,.42,0,.2,.84,.52)
      box(street,0x5e5548,side*1.05,.89,-.19,.14,1.05,.16)
    }
    box(street,0x9e583a,0,.88,0,2.6,.17,.78)
    box(street,0xaf6b45,0,1.39,-.25,2.6,.32,.16)
    disk(street,0xc47552,2.25,.47,.11,.62,.94)
    ball(street,0x729357,2.25,1.13,.11,.69,.54,.65)
    disk(street,0x485957,-2.75,2.7,0,.12,5.4)
    box(street,0x485957,-2.43,5.3,0,.75,.14,.14)
    box(street,cream,-2.11,5.15,0,.38,.28,.33)
  }
}

export function buildScenery(scene,map,openGround) {
  const staticWorld = new T.Group()
  const structures = new T.Group()
  const signs = new T.Group()
  box(staticWorld,0xc8d49c,-90,-.35,145,2280,.6,2450)
  const garden=0x9cbe81
  for(const points of map.greens) polygon(staticWorld,points,garden,.015)
  for(const [x,z,y] of [[-45,-748,121],[280,-670,136],[-460,-580,120],[490,-315,148],[-270,930,145]]){
    ball(staticWorld,0xfffaf0,x,y,z,36,6,13)
    ball(staticWorld,0xfffaf0,x-13,y+5,z,19,9,11)
    ball(staticWorld,0xfffaf0,x+9,y+6,z,20,10,12)
  }
  for(const [a,b,kind,bridge] of map.roads){
    const path=isFootway(kind)
    const width=roadWidth[kind]
    const p=map.nodes[a],q=map.nodes[b]
    if(Math.hypot(q[0]-p[0],q[1]-p[1])<.15) continue
    line(staticWorld,bridge?0xd7bb8d:0xe8d9b3,p,q,width+2.1,bridge?.25:.08)
    line(staticWorld,bridge?0xb29a7b:path?0xdcd0a7:0xa7a29a,p,q,width,bridge?.39:.20)
    if(bridge){
      const len=Math.hypot(q[0]-p[0],q[1]-p[1])
      const dx=(q[1]-p[1])/len*(width/2+.3),dz=(p[0]-q[0])/len*(width/2+.3)
      for(const side of [-1,1]) {
        line(staticWorld,cream,[p[0]+dx*side,p[1]+dz*side],[q[0]+dx*side,q[1]+dz*side],.42,1.25,.45)
      }
    } else if (kind<3) {
      const length=Math.hypot(q[0]-p[0],q[1]-p[1])
      for(let i=6;i+2<length;i+=15){
        const locate=d=>[p[0]+(q[0]-p[0])*d/length,p[1]+(q[1]-p[1])*d/length]
        line(staticWorld,0xe4dbbd,locate(i),locate(i+2),.19,.30)
      }
    }
  }
  for(const [width,points] of map.waters){
    for(let i=1;i<points.length;i++){
      line(staticWorld,0x91b888,points[i-1],points[i],width+3,.16)
      line(staticWorld,width>25?0x68b9c4:0x72bfc1,points[i-1],points[i],width,.245)
    }
  }
  const walls=[0xe3b78e,0xe4caa1,0xf2d8b5,0xdab79e,0xc2c7a3,0xe0cbab,0xf0d6c7,0xcdbbab]
  const roofs=[0xb47358,0x8d6662,0xb08377,0xb46a53,0x7b8b7e,0xc2885d,0xa46e5f,0x8c877c]
  for(const [height,tint,points,open] of map.buildings){
    if(open){
      polygon(structures,points,0xa84536,height,.65)
      for(const [x,z] of points.slice(1)) box(structures,cream,x,height/2,z,1,height,1)
      continue
    }
    polygon(structures,points,walls[tint],.04,height)
    polygon(structures,points,roofs[tint],height+.05)
    if(height>=7) storefronts(structures,points,height,tint)
  }
  for(const info of map.landmarks){
    if(info.kind!=='house') polygon(staticWorld,info.footprint,0xdcc69d,.28)
    landmark(structures,info,signs)
  }
  promenade(structures)
  let seed=24526
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  for(let i=0;i<1550;i++){
    const x=-860+random()*1580,z=-745+random()*1740
    if(!openGround(x,z)) continue
    if(Math.hypot(x-160,z+400)<26 || map.landmarks.some(l=>Math.hypot(x-l.center[0],z-l.center[1])<48 ||
        Math.hypot(x-(l.center[0]+l.spot[0])/2,z-(l.center[1]+l.spot[1])/2)<54)) continue
    const size=2+random()*3.6
    disk(staticWorld,0xabb780,x,.015,z,size*.76,.04)
    disk(structures,0x83674b,x,size*.68,z,size*.13,size*1.36)
    ball(structures,i%3===0?0x659958:0x78a963,x,size*1.57,z,size*.78,size*.9,size*.67)
    ball(structures,i%3===0?0x84b875:0x9cbb61,x+size*.38,size*1.65,z-size*.25,size*.62,size*.63,size*.61)
  }
  for(const [x,z] of [[125,-464],[111,-450],[192,-453],[206,-460],[138,-518],[194,-523],[8,66],[-75,3],[-389,782]]){
    const trunk=disk(structures,0x9a7252,x,5,z,.44,10)
    trunk.rotation.z=.12
    for(let j=0;j<6;j++){
      const angle=j*Math.PI/3
      const leaf=ball(structures,j%2?0x62a167:0x7bab59,x+2*Math.sin(angle),10,z+2*Math.cos(angle),.8,.5,3.6)
      leaf.rotation.y=angle
      leaf.rotation.x=.18
    }
  }
  const ground=mergeStatic(staticWorld)
  ground.receiveShadow=true
  scene.add(ground,pavedPaths(map),signs)
  addStructureTiles(scene,structures)
}

const contactShadowGeometry=new T.CircleGeometry(1,12).rotateX(-Math.PI/2)
const contactShadowMaterial=new T.MeshBasicMaterial({color:0x4d4031,transparent:true,opacity:.24,depthWrite:false})

function contactShadow(parent,width,depth) {
  const shadow=new T.Mesh(contactShadowGeometry,contactShadowMaterial)
  shadow.position.y=.055
  shadow.scale.set(width,1,depth)
  parent.add(shadow)
  return shadow
}

export function makeExplorer(scene) {
  const explorer=new T.Group()
  const top=new T.Group()
  const legs=[]
  const arms=[]
  explorer.add(top)
  const shadow=contactShadow(explorer,1.55,1.03)
  top.position.y=-explorerSole
  // The neutral head reaches 5.54 model units before the hat.
  explorer.scale.setScalar(explorerHeight/(5.54-explorerSole))
  for(const side of [-1,1]){
    const leg=new T.Group()
    leg.position.set(side*.55,1.92,0)
    box(leg,0x394a4a,0,-.67,0,.72,1.42,.85)
    box(leg,0x552e2f,0,-1.47,.18,.86,.46,1.21)
    top.add(leg)
    legs.push(leg)
  }
  box(top,0xad4140,0,2.87,0,2.05,2,1.3)
  box(top,0x6a2939,0,2.85,-.86,1.48,1.65,.7)
  box(top,0xffb44e,0,3.28,-1.23,1.25,.63,.12)
  box(top,0xffd77c,0,2.57,-1.25,.46,.42,.1)
  for(const s of [-1,1]){
    const arm=new T.Group()
    arm.position.set(s*1.29,3.54,0)
    box(arm,0xc25448,0,-.52,0,.58,1.12,.72)
    ball(arm,0xc5865c,s*.03,-1.22,.12,.34,.52,.4)
    top.add(arm)
    arms.push(arm)
  }
  ball(top,0xd9986a,0,4.5,0,1.03,1.04,.91)
  ball(top,0x4f333b,0,4.66,-.23,1.07,.83,.89)
  disk(top,gold,0,5.08,0,1.43,.17)
  disk(top,0xf5b24b,0,5.38,0,1.0,.55)
  disk(top,0x9a4941,0,5.2,0,1.045,.17)
  for(const s of [-1,1]) ball(top,0x382322,s*.36,4.54,.82,.10,.12,.12)
  const smile=new T.QuadraticBezierCurve3(new T.Vector3(-.28,4.22,.88),new T.Vector3(0,3.96,.95),new T.Vector3(.28,4.22,.88))
  mesh(top,new T.TubeGeometry(smile,8,.038,5,false),0x64352e,0,0,0)
  scene.add(explorer)
  return {explorer,top,legs,arms,shadow}
}

export function makeFarmCow(scene) {
  const cow=new T.Group(), body=new T.Group(), head=new T.Group(), tail=new T.Group()
  const hide=0xb77b53, patch=0x875336, sock=0xffe6c4, hoof=0x45372c, leather=0x684332
  cow.add(body)
  contactShadow(cow,.84,1.57)
  ball(body,hide,0,.98,-.13,.49,.47,1.05)
  ball(body,patch,0,1.05,-.68,.47,.39,.49)
  ball(body,hide,0,1.18,.54,.40,.49,.43).rotation.x=-.35
  ball(body,sock,0,.80,.74,.28,.34,.32)
  box(body,red,0,1.36,-.17,.91,.07,.83)
  box(body,leather,0,1.44,-.17,.68,.10,.60)
  for(const side of [-1,1]){
    box(body,red,side*.405,1.13,-.17,.09,.45,.83)
    box(body,gold,side*.457,.96,-.17,.018,.058,.81)
    box(body,leather,side*.39,1.06,.02,.06,.59,.075).rotation.z=side*.24
  }

  head.position.set(0,1.31,.91)
  body.add(head)
  ball(head,hide,0,.03,.25,.33,.37,.39)
  ball(head,sock,0,-.10,.53,.29,.18,.27)
  box(head,leather,0,-.055,.51,.58,.078,.28)
  for(const side of [-1,1]){
    ball(head,hide,side*.39,.11,.14,.24,.087,.115).rotation.z=side*.22
    ball(head,patch,side*.40,.115,.16,.139,.048,.10).rotation.z=side*.22
    ball(head,hoof,side*.272,.098,.422,.054,.059,.052)
    ball(head,hoof,side*.101,-.092,.759,.043,.026,.023)
    const horn=new T.QuadraticBezierCurve3(new T.Vector3(side*.20,.27,.16),new T.Vector3(side*.48,.34,.10),new T.Vector3(side*.50,.57,.12))
    mesh(head,new T.TubeGeometry(horn,9,.057,6,false),sock,0,0,0)
    const rein=new T.QuadraticBezierCurve3(new T.Vector3(side*.28,1.24,1.40),new T.Vector3(side*.42,1.49,.88),new T.Vector3(side*.4,1.76,.29))
    mesh(body,new T.TubeGeometry(rein,8,.017,5,false),leather,0,0,0)
  }

  tail.position.set(0,1.24,-.97)
  body.add(tail)
  box(tail,patch,0,-.25,-.09,.085,.56,.085).rotation.x=.31
  ball(tail,hoof,0,-.53,-.17,.075,.18,.07)
  const legs=[-.28,.28].flatMap(x=>[-.72,.52].map(z=>{
    const leg=new T.Group()
    leg.position.set(x,.81,z)
    ball(leg,hide,0,-.17,0,.145,.27,.155)
    box(leg,sock,0,-.55,.015,.126,.49,.131)
    box(leg,hoof,0,-.76,.043,.155,.11,.219)
    cow.add(leg)
    return leg
  }))
  cow.visible=false
  scene.add(cow)
  return {cow,body,head,tail,legs,seat:.91}
}

const markerGold=new T.MeshBasicMaterial({color:0xf7bc45})
const markerWhite=new T.MeshBasicMaterial({color:0xffeeaa})

export function makeMarker(scene) {
  const marker=new T.Group()
  const ring=mesh(marker,new T.TorusGeometry(1.18,.055,7,40),gold,0,.035,0)
  ring.rotation.x=-Math.PI/2
  const beacon=mesh(marker,new T.OctahedronGeometry(1),gold,0,1.18,0,.39,.49,.39)
  const core=mesh(marker,new T.OctahedronGeometry(1),white,0,1.18,0,.19,.33,.19)
  ring.material=beacon.material=markerGold
  core.material=markerWhite
  scene.add(marker)
  return {marker,beacon,core}
}
