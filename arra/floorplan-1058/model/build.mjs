import { mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { materials, pieces } from './layout.mjs';

const round = n => Number(n.toFixed(6));
const tuple = numbers => '('+numbers.map(round).join(',')+')';
function script(topDown) {
  return ['units("m")', ...pieces.flatMap((piece,i) => {
    if (topDown && piece.hidden) return [];
    const {material, x, z, w, d, r, base, h, polygon, bevel, oval, turn, tilt} = piece;
    const [color,,,options={}] = materials[material];
    const rgb = color.match(/[0-9a-f]{2}/g).map(channel=>parseInt(channel,16)/255);
    const attributes = Object.entries(options).map(([key,value]) =>
      ', '+key+'='+(Array.isArray(value) ? tuple(value) : value)).join('');
    const geometry = oval
      ? 'sphere(1) | scale'+tuple(oval)+' | rot'+tuple([0,tilt,turn])+' | move'+tuple([x,-z,h])
      : polygon
      ? 'extrude2d(['+polygon.map(([px,pz])=>tuple([px,-pz])).join(',')+'],'+round(base)+','+round(base+h)+')'
      : r
        ? 'cyl('+round(r)+','+round(h)+', segs=32, at='+tuple([x,-z,base+h/2])+')'
        : 'box('+tuple([w,d,h]).slice(1,-1)+', at='+tuple([x,-z,base+h/2])+')';
    return 'p'+i+' = '+geometry+
      (bevel ? ' | bevel(vertical, '+bevel+', segs=3)' : '')+
      ' | mat("'+material+'", color='+tuple(rgb)+attributes+')';
  })].join('\n');
}
function evaluate(result,source,reportName,topDown = false) {
  const args = ['eval','--strict','--scene','--json',
    ...(topDown ? ['--view','top','--size','1024','--render',result] : ['--out',result]), '-'];
  const run = spawnSync(process.env.FORMA || 'forma',args,{input:source,encoding:'utf8',maxBuffer:32*1024*1024});
  if (run.error || run.status !== 0) throw Error(run.error || run.stderr || run.stdout.slice(0,3500));
  const report = JSON.parse(run.stdout);
  const parts = Object.values(report.parts);
  if (!report.ok || parts.length===0 ||
      parts.some(p=>!p.watertight || p.non_manifold_edges || p.non_manifold_verts)) {
    throw Error('Forma did not validate every solid in '+result);
  }
  mkdirSync('.qa',{recursive:true});
  writeFileSync('.qa/'+reportName+'-validation.json',JSON.stringify(report));
  console.log(result+' passed Forma strict validation with '+parts.length+' watertight solids.');
}
evaluate('assets/type-c1.glb',script(false),'glb');
evaluate('model/type-c1-top.png',script(true),'top',true);
