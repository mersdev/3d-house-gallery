const designs={
  tower:{angle:-.30,width:20,back:-10,front:10,floor:.30,height:5.2,doorWidth:4.2,doorHeight:3.6,photo:23},
  mosque:{angle:-.43,width:43,back:-14.5,front:14.5,floor:.30,height:10.4,doorWidth:4.2,doorHeight:4.6,photo:24},
  hall:{angle:-1.05,width:38,back:-12.5,front:12.8,floor:1.8,height:6.8,doorWidth:3.6,doorHeight:4.2,doorX:-7,porch:15.8,stairs:[-7,7],stepWidth:4.1,stepDepth:.79,stepCount:7,photo:26},
  market:{angle:Math.PI+.12,width:101,back:-15,front:15,floor:.30,height:18,doorWidth:11,doorHeight:5.4,photo:24},
  house:{angle:-.42,width:10.7,back:-9.5,front:8.1,floor:2.65,height:3.65,doorWidth:2.1,doorHeight:2.65,porch:11.4,stairs:[0],stepWidth:2.6,stepDepth:.57,stepCount:10,photo:18.7}
}

export function worldPoint(site,x,z) {
  return [site.center[0]+x*site.cos+z*site.sin,site.center[1]-x*site.sin+z*site.cos]
}

export function localPoint(site,[x,z]) {
  const dx=x-site.center[0], dz=z-site.center[1]
  return [dx*site.cos-dz*site.sin,dx*site.sin+dz*site.cos]
}

export function withLandmarkLayouts(map) {
  const landmarks=map.landmarks.map(landmark=>{
    const design=designs[landmark.kind]
    const site={...design,center:landmark.center,cos:Math.cos(design.angle),sin:Math.sin(design.angle),doorX:design.doorX||0}
    site.porch=site.porch||site.front
    site.body={x:0,z:(site.front+site.back)/2,w:site.width,d:site.front-site.back}
    site.steps=(site.stairs||[]).flatMap(x=>Array.from({length:site.stepCount},(_,step)=>({
      x,z:site.porch+(step+.5)*site.stepDepth,w:site.stepWidth,d:site.stepDepth,
      height:site.floor*(site.stepCount-step)/ (site.stepCount+1)
    })))
    site.exit=site.porch+(site.stepCount||0)*(site.stepDepth||0)+.55
    const pathStart=site.front+.5, pathEnd=site.photo+1.25
    site.apron={x:site.doorX,z:(pathStart+pathEnd)/2,w:Math.max(3.1,site.doorWidth*.78),d:pathEnd-pathStart,height:site.steps.length?.19:site.floor}
    site.rails=[]
    for(const x of site.stairs||[]) for(const side of [-1,1]){
      site.rails.push({x:x+side*site.stepWidth/2,z:site.porch+site.stepCount*site.stepDepth/2,w:.19,d:site.stepCount*site.stepDepth})
    }
    site.columns=landmark.kind==='hall'
      ? [-16.75,-13.4,-9.65,-4.35,0,4.35,9.65,13.4,16.75].map(x=>({x,z:site.porch-.33,w:.37,d:.37}))
      : []
    return {...landmark,site,spot:worldPoint(site,site.doorX,site.photo)}
  })
  return {...map,landmarks}
}
