import {isFootway,roadWidth} from './scenery.js'
import {localPoint} from './landmark-layouts.js'

export const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])

function projection(p,a,b) {
  const x=b[0]-a[0], z=b[1]-a[1]
  const amount=x||z?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z))):0
  return [a[0]+amount*x,a[1]+amount*z]
}

function contains([x,z],points) {
  let inside=false
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [ax,az]=points[i], [bx,bz]=points[j]
    if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside
  }
  return inside
}

export function makeNavigation(map) {
  const cells=new Map()
  const cell=([x,z])=>`${Math.floor(x/40)},${Math.floor(z/40)}`
  function insert(type,item,points,margin=0) {
    const xs=points.map(p=>p[0]), zs=points.map(p=>p[1])
    const x=Math.floor((Math.min(...xs)-margin)/40),z=Math.floor((Math.min(...zs)-margin)/40)
    for(let i=x;i<=Math.floor((Math.max(...xs)+margin)/40);i++){
      for(let j=z;j<=Math.floor((Math.max(...zs)+margin)/40);j++){
        const key=`${i},${j}`
        if(!cells.has(key)) cells.set(key,{road:[],water:[],building:[]})
        cells.get(key)[type].push(item)
      }
    }
  }
  for(const [height, ,points,open] of map.buildings) if(!open) insert('building',[points,height],points)
  const sites=map.landmarks.map(({site})=>({site,obstacles:[site.body,...site.rails,...site.columns]}))
  for(const [width,points] of map.waters){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i]
      insert('water',[a,b,width/2],[a,b],width/2)
    }
  }
  for(const [i,j,kind,bridge] of map.roads){
    const a=map.nodes[i],b=map.nodes[j]
    insert('road',[a,b,roadWidth[kind]/2,bridge,kind],[a,b],roadWidth[kind]/2+5)
  }

  const near=(p,segments,padding=0)=>segments.some(([a,b,r])=>distance(p,projection(p,a,b))<=r+padding)
  const inRect=([x,z],rect,padding)=>Math.abs(x-rect.x)<=rect.w/2+padding && Math.abs(z-rect.z)<=rect.d/2+padding
  function walkable(p,plant=false) {
    const [x,z]=p,[west,north,east,south]=map.bounds
    if(x<west || x>east || z<north || z>south) return false
    for(const {site,obstacles} of sites){
      if(Math.abs(x-site.center[0])>65 || Math.abs(z-site.center[1])>65) continue
      const local=localPoint(site,p)
      if(obstacles.some(part=>inRect(local,part,.22))) return false
      if(plant && Math.abs(local[0])<site.width/2+2 && local[1]>site.back-2 && local[1]<site.photo+3) return false
    }
    const area=cells.get(cell(p))
    if(!area) return true
    if(area.building.some(([points])=>contains(p,points))) return false
    if(plant) return !near(p,area.water,4) && !near(p,area.road,4)
    if(!near(p,area.water)) return true
    return near(p,area.road.filter(road=>road[3]),1.5)
  }

  function approach(p,a) {
    if(!walkable(p)) return false
    const steps=Math.max(1,Math.ceil(distance(p,a)/.38))
    let floor=groundHeight(p)
    for(let i=1;i<=steps;i++){
      const point=[p[0]+(a[0]-p[0])*i/steps,p[1]+(a[1]-p[1])*i/steps]
      if(!walkable(point)) return false
      const next=groundHeight(point)
      if(Math.abs(next-floor)>.43) return false
      floor=next
    }
    return true
  }

  const adjacency=map.nodes.map(()=>[])
  const roads=map.roads.filter(([i,j,kind])=>{
    const a=map.nodes[i],b=map.nodes[j]
    if(!walkable(a)||!approach(a,b)) return false
    const cost=distance(a,b)*(kind===10?1.55:1)
    adjacency[i].push([j,cost])
    adjacency[j].push([i,cost])
    return true
  })
  const visited=new Set()
  let main=[]
  for(const [start] of roads){
    if(visited.has(start)) continue
    const group=[start]
    visited.add(start)
    for(const node of group) for(const [next] of adjacency[node]){
      if(visited.has(next)) continue
      visited.add(next)
      group.push(next)
    }
    if(group.length>main.length) main=group
  }
  const connected=new Set(main)
  const network=roads.filter(([a])=>connected.has(a))
  function connection(start) {
    const candidates=network.map(([a,b])=>{
      const point=projection(start,map.nodes[a],map.nodes[b])
      return {a,b,point,gap:distance(start,point)}
    }).sort((a,b)=>a.gap-b.gap)
    return candidates.find(({point})=>approach(start,point))
  }
  const connections=new Map(map.landmarks.map(lm=>[lm.id,connection(lm.spot)]))
  function route(start,destination) {
    if(approach(start,destination.spot)) return [destination.spot]
    const entry=connection(start), arrival=connections.get(destination.id)
    if(!entry||!arrival) return []
    const best=new Map(), previous=new Map(), queue=[]
    const enqueue=(node,g)=>queue.push({node,g,f:g+distance(map.nodes[node],arrival.point)})
    for(const node of new Set([entry.a,entry.b])){
      const g=distance(entry.point,map.nodes[node])
      best.set(node,g)
      enqueue(node,g)
    }
    let end, cost=Infinity
    while(queue.length){
      queue.sort((a,b)=>b.f-a.f)
      const {node,g,f}=queue.pop()
      if(f>=cost) break
      if(g!==best.get(node)) continue
      if(node===arrival.a || node===arrival.b){
        end=node
        cost=f
      }
      for(const [neighbor,weight] of adjacency[node]){
        const next=g+weight
        if(next>=(best.get(neighbor)??Infinity)) continue
        best.set(neighbor,next)
        previous.set(neighbor,node)
        enqueue(neighbor,next)
      }
    }
    if(end===undefined) return []
    const path=[destination.spot,arrival.point]
    for(let node=end;node!==undefined;node=previous.get(node)) path.push(map.nodes[node])
    path.push(entry.point)
    return path.reverse()
  }
  function groundHeight(p) {
    for(const {site} of sites){
      if(Math.abs(p[0]-site.center[0])>65 || Math.abs(p[1]-site.center[1])>65) continue
      const local=localPoint(site,p)
      const [x,z]=local
      if(Math.abs(x)<=site.width/2+.12 && z>=site.back-.1 && z<=site.porch) return site.floor
      const step=site.steps.find(step=>inRect(local,step,.009))
      if(step) return step.height
      if(inRect(local,site.apron,0)) return site.apron.height
      if(site.floor<=.30 && Math.abs(x)<=site.width/2+1 && z>=site.back-.8 && z<=site.photo+1.4) return site.floor
    }
    let height=0
    for(const [a,b,width,bridge,kind] of cells.get(cell(p))?.road||[]){
      const offset=distance(p,projection(p,a,b))
      if(offset<=width) height=Math.max(height,bridge?.45:isFootway(kind)?.272:.26)
      else if(offset<=width+1.05) height=Math.max(height,bridge?.31:.15)
    }
    return height
  }
  return {walkable,route,canWalk:approach,groundHeight}
}
