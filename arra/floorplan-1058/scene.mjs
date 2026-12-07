import * as T from 'three';
import { GLTFLoader } from './assets/vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from './assets/vendor/utils/BufferGeometryUtils.js';
import { materials, lamps, point } from './model/layout.mjs';

function surfaceTexture(source, layout) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source.image,0,0,768,768);
  ctx.strokeStyle = layout === 'planks' ? '#45363179' : '#81726263';
  ctx.lineWidth = layout === 'planks' ? 1.4 : 1.5;
  ctx.beginPath();
  if (layout === 'planks') {
    const lane = 96;
    for(let i=0;i<8;i++) {
      const edge=i*lane+0.5, seam=90+(i*213)%600;
      ctx.moveTo(edge,0); ctx.lineTo(edge,768);
      ctx.moveTo(edge,seam); ctx.lineTo(edge+lane,seam);
    }
  } else {
    for (const a of [0.5,384.5]) {
      ctx.moveTo(a,0); ctx.lineTo(a,768);
      ctx.moveTo(0,a); ctx.lineTo(768,a);
    }
  }
  ctx.stroke();
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

function addModel(world, model, textures) {
  const groups=new Map();
  const coordinates=new T.Vector3(), normal=new T.Vector3();
  model.updateMatrixWorld(true);
  model.traverse(node=>{
    if (!node.isMesh) return;
    const geometry=node.geometry.clone().applyMatrix4(node.matrixWorld);
    const mat=node.material;
    const [,,scale]=materials[mat.name];
    const texture=textures[mat.name];
    const vertices=geometry.attributes.position;
    if (texture) {
      const uvs=new Float32Array(2*vertices.count);
      const normals=geometry.attributes.normal;
      for(let i=0;i<vertices.count;i++) {
        coordinates.fromBufferAttribute(vertices,i);
        normal.fromBufferAttribute(normals,i);
        const {x,y,z}=coordinates;
        const floor=Math.abs(normal.y)>0.66;
        uvs[2*i]=(floor || Math.abs(normal.z)>0.6 ? x : z)/scale;
        uvs[2*i+1]=(floor ? z : y)/scale;
      }
      geometry.setAttribute('uv',new T.BufferAttribute(uvs,2));
      mat.map=texture;
      mat.color.lerp(new T.Color(0xffffff),0.68);
    }
    if (mat.transparent) {
      mat.depthWrite=false;
      world.add(new T.Mesh(geometry,mat));
      return;
    }
    // Ceiling fixtures and high wall sections stay outside the interior fill-light shadow pass.
    geometry.computeBoundingBox();
    const cast=geometry.boundingBox.min.y<2.1 && geometry.boundingBox.max.y>0.25;
    const key=mat.name+'/'+Number(cast);
    if (!groups.has(key)) groups.set(key,{geometry:[],mat,cast});
    groups.get(key).geometry.push(geometry);
  });
  for(const {geometry,mat,cast} of groups.values()) {
    const mesh=new T.Mesh(mergeGeometries(geometry),mat);
    mesh.castShadow=cast;
    mesh.receiveShadow=true;
    world.add(mesh);
    geometry.forEach(part=>part.dispose());
  }
}

function landscape(world) {
  const geometry=new T.BoxGeometry(1,1,1);
  const towerColors=['#a4a79e','#b3b0a6','#8d9d9a','#b1b6ad','#96a59e'];
  for(let i=0;i<27;i++) {
    const x=-33+(i*11.71)%74, z=-12-(i*7.67)%61;
    const h=5+(i*3.76)%20, w=1.4+(i*1.31)%4.1;
    const shell=new T.Mesh(geometry,new T.MeshStandardMaterial({color:towerColors[i%towerColors.length]}));
    shell.scale.set(w,h,2.6);
    shell.position.set(x,h/2-13,z);
    world.add(shell);
    const bands=new T.InstancedMesh(geometry,
      new T.MeshStandardMaterial({color:i%2 ? '#879591' : '#707f80'}),Math.floor(h/0.8));
    const dummy=new T.Object3D();
    dummy.scale.set(w*0.83,0.23,2.62);
    for(let j=0;j<bands.count;j++) {
      dummy.position.set(x,-12.6+j*0.8,z);
      dummy.updateMatrix();
      bands.setMatrixAt(j,dummy.matrix);
    }
    world.add(bands);
  }
  const ground=new T.Mesh(geometry,new T.MeshStandardMaterial({color:'#859783'}));
  ground.scale.set(210,1,210);
  ground.position.y=-13.5;
  world.add(ground);
}

export async function createShowroom(view) {
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.7));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.13;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.domElement.setAttribute('aria-hidden','true');
  const world=new T.Scene();
  world.background=new T.Color('#abc5c6');
  world.fog=new T.FogExp2('#bacac8',0.025);
  const textureLoader=new T.TextureLoader();
  let loaded;
  try {
    loaded=await Promise.all([
      new GLTFLoader().loadAsync(new URL('./assets/type-c1.glb',import.meta.url).href),
      textureLoader.loadAsync(new URL('./assets/timber.jpg',import.meta.url).href),
      textureLoader.loadAsync(new URL('./assets/stone.jpg',import.meta.url).href),
    ]);
    const [model,timber,stone]=loaded;
    const planks=surfaceTexture(timber,'planks'), tiles=surfaceTexture(stone,'tiles');
    for(const texture of [timber,stone,planks,tiles]) {
      texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;
      texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
    }
    const textures=Object.fromEntries(Object.entries(materials).flatMap(([key,[,source]])=>
      source ? [[key, key==='oakfloor' ? planks : ['limestone','bathTile','exterior'].includes(key) ? tiles :
        source==='timber' ? timber : stone]] : []));
    addModel(world,model.scene,textures);
    landscape(world);
    world.add(new T.HemisphereLight('#fff3df','#aca491',1.55));
    const fill=new T.DirectionalLight('#fff0d9',1.45);
    fill.position.set(4.5,10,-1);
    fill.target.position.set(4.5,0,6);
    fill.castShadow=true;
    Object.assign(fill.shadow.camera,{left:-7,right:7,top:8,bottom:-8,near:0.4,far:23});
    fill.shadow.mapSize.set(1536,1536);
    fill.shadow.bias=-0.00045;
    fill.shadow.normalBias=0.026;
    fill.shadow.radius=3;
    world.add(fill,fill.target);
    const bounced=new T.DirectionalLight('#d8e8ea',0.85);
    bounced.position.set(1,2,11);
    world.add(bounced);
    for (const i of [1,4,5,8,10,14,15,16,17]) {
      const [x,z]=lamps[i];
      const light=new T.PointLight('#ffdcaa',5.8,3.15,2);
      light.position.set(x,2.52,z);
      world.add(light);
    }
    const [x,z]=point([515,730]);
    const display=new T.PointLight('#ffd3a0',6,2.15,2);
    display.position.set(x,1.51,z);
    world.add(display);
    renderer.shadowMap.needsUpdate=true;
    view.append(renderer.domElement);
  } catch(error) {
    renderer.dispose();
    throw error;
  }
  const camera=new T.PerspectiveCamera(67,1,0.045,120);
  camera.rotation.order='YXZ';
  function resize() {
    if (!view.clientWidth || !view.clientHeight) return;
    camera.aspect=view.clientWidth/view.clientHeight;
    camera.fov=camera.aspect<1 ? 77 : 67;
    camera.updateProjectionMatrix();
    renderer.setSize(view.clientWidth,view.clientHeight,false);
  }
  const sizeObserver=new ResizeObserver(() => {
    if (!view.clientWidth || !view.clientHeight) return;
    resize();
    renderer.render(world,camera);
  });
  sizeObserver.observe(view);
  return {
    renderer,camera,resize,
    render:()=>renderer.render(world,camera),
    dispose() {
      sizeObserver.disconnect();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
