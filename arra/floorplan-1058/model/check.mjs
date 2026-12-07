import assert from 'node:assert/strict';
import { rooms, walk, canStand, obstacles, footprint, point, width, depth } from './layout.mjs';

assert.equal(Math.max(...footprint.map(p=>p[0])),9);
assert.equal(Math.max(...footprint.map(p=>p[1])),12.15);
const step=0.07;
const start=rooms[0].target;
const key=(x,z)=>x+','+z;
const queue=[[0,0]];
const visited=new Map([[key(0,0),null]]);
const location=(x,z)=>({x:start[0]+x*step,z:start[1]+z*step});
for(let i=0;i<queue.length;i++) {
  const [x,z]=queue[i];
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const next=[x+dx,z+dz], k=key(...next);
    if(visited.has(k)) continue;
    const p=location(x,z);
    walk(p,dx*step,dz*step);
    const target=location(...next);
    if(Math.hypot(p.x-target.x,p.z-target.z)>1e-6) continue;
    visited.set(k,[x,z]);
    queue.push(next);
  }
}
for(const room of rooms) {
  assert(canStand(...room.target),room.name+' has a blocked jump point');
  const target=room.target.map((value,i)=>Math.round((value-start[i])/step));
  let node=target;
  assert(visited.has(key(...node)),room.name+' cannot be reached from the entrance');
  const path=[];
  while(node) {
    path.push(location(...node));
    node=visited.get(key(...node));
  }
  const p={x:start[0],z:start[1]};
  for(const to of path.reverse()) {
    walk(p,to.x-p.x,to.z-p.z);
    assert(Math.hypot(p.x-to.x,p.z-to.z)<1e-6,room.name+' route was blocked');
  }
  walk(p,room.target[0]-p.x,room.target[1]-p.z);
  assert(Math.hypot(p.x-room.target[0],p.z-room.target[1])<1e-6);
  console.log(room.name+' reachable in '+((path.length-1)*step).toFixed(1)+' m of walking');
}
for(const tag of ['wall','glazing','railing','sofa','bed','dining table','wardrobe','shower glazing','kitchen cabinets']) {
  const parts=obstacles.filter(o=>o.tag===tag);
  assert(parts.length,tag+' needs a collider');
  for(const o of parts) assert(!canStand(o.x,o.z),tag+' must block movement');
}
// Sweep into a side wall and the balcony perimeter to catch tunneling.
for(const [from,delta,limit] of [[point([278,863]),[-2,0],p=>p.x>0.30],
  [point([399,160]),[0,-1.7],p=>p.z>0.20]]) {
  const p={x:from[0],z:from[1]};
  walk(p,...delta);
  assert(limit(p) && p.x<=width && p.z<=depth);
}
