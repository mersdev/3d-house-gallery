import { createShowroom } from './scene.mjs';
import { rooms, quickRooms, roomAt, footprint, walls, obstacles, walk, width, depth, toX, toZ } from './model/layout.mjs';

const get=id=>document.getElementById(id);
const view=get('view'), hud=get('hud'), panel=get('map-panel'), map=get('map');
const toggle=get('toggle-map'), marker=get('map-marker'), joystick=get('joystick');
const roomName=get('room-name'), lockButton=get('lock-look');
const entrance=rooms[0], pos={x:entrance.target[0],z:entrance.target[1]};
const keyMap={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down'};
const keys=new Set(), roomButtons=new Map(), quickButtons=new Map();
let current, engine, active=false;
let yaw=0,pitch=0,last=0,frame=0;
let lookPointer=null,stickPointer=null,stickX=0,stickY=0,drawn=[];

function updateLocation() {
  const room=roomAt(pos.x,pos.z);
  if(room!==current) {
    for(const buttons of [roomButtons,quickButtons]) {
      buttons.get(current)?.removeAttribute('aria-current');
      buttons.get(room)?.setAttribute('aria-current','true');
    }
    roomName.textContent=room?.name || 'Hallway';
    current=room;
  }
  marker.style.left=pos.x/width*100+'%';
  marker.style.top=pos.z/depth*100+'%';
  marker.style.transform='rotate('+(-yaw)+'rad)';
}
function mapOpen(open) {
  if(open) unlock();
  panel.classList.toggle('expanded',open);
  toggle.setAttribute('aria-expanded',String(open));
}
function goToRoom(room) {
  clearControls();
  unlock();
  mapOpen(false);
  [pos.x,pos.z]=room.target;
  yaw=room.angle;
  pitch=0;
  drawn=[];
  drawView();
  view.focus({preventScroll:true});
}
function clearControls() {
  keys.clear();
  lookPointer=null;
  stickPointer=null;
  stickX=stickY=0;
  joystick.firstElementChild.style.transform='';
}
function unlock() {
  if(document.pointerLockElement===view) document.exitPointerLock();
}
function update(time) {
  if(!active) return;
  const dt=Math.max(0,Math.min((time-last)/1000,0.16));
  last=time;
  if(!get('original-plan').open) {
    if(keys.has('ArrowLeft')) yaw+=dt*1.65;
    if(keys.has('ArrowRight')) yaw-=dt*1.65;
    const pressed=[...keys];
    const has=direction=>pressed.some(key=>keyMap[key]===direction);
    const localX=Number(has('right'))-Number(has('left'))+stickX;
    const localZ=Number(has('down'))-Number(has('up'))+stickY;
    const pace=1.72*dt/Math.max(1,Math.hypot(localX,localZ));
    const cos=Math.cos(yaw),sin=Math.sin(yaw);
    if(localX || localZ) walk(pos,(localX*cos+localZ*sin)*pace,(-localX*sin+localZ*cos)*pace);
  }
  drawView();
  frame=requestAnimationFrame(update);
}
function drawView() {
  const camera=engine.camera;
  const sight=[pos.x,pos.z,pitch,yaw];
  if(sight.every((value,i)=>value===drawn[i])) return;
  camera.position.set(pos.x,1.70,pos.z);
  camera.rotation.set(pitch,yaw,0);
  engine.render();
  updateLocation();
  drawn=sight;
}
toggle.addEventListener('click',()=>mapOpen(!panel.classList.contains('expanded')));
get('reset').addEventListener('click',()=>goToRoom(entrance));

async function start() {
  engine=await createShowroom(view);
  engine.renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    active=false;
    unlock();
    clearControls();
    cancelAnimationFrame(frame);
    engine.dispose();
    window.showPlanFallback();
  },{once:true});
  hud.hidden=false;
  get('loading').hidden=true;
  active=true;
  drawMap();
  engine.resize();
  goToRoom(entrance);
  last=performance.now();
  frame=requestAnimationFrame(update);
}

function look(dx,dy) {
  yaw-=dx*0.0032;
  pitch=Math.max(-1.25, Math.min(1.25,pitch-dy*0.0032));
}
function lockState() {
  const locked=document.pointerLockElement===view;
  lockButton.textContent=locked ? 'Release mouse' : 'Mouse look';
  get('look-help').textContent=locked ? 'Move mouse · Esc to release' : 'Drag to look';
  lockButton.setAttribute('aria-pressed',String(locked));
  if (locked) lookPointer=null;
}
lockButton.hidden=!view.requestPointerLock;
lockButton.addEventListener('click',async()=>{
  if(document.pointerLockElement===view) {
    unlock();
    return;
  }
  if(panel.classList.contains('expanded')) mapOpen(false);
  try { await view.requestPointerLock(); }
  catch { lockState(); }
  view.focus({preventScroll:true});
});
document.addEventListener('pointerlockchange',lockState);
document.addEventListener('pointerlockerror',lockState);
document.addEventListener('mousemove',event=>{
  if(active && document.pointerLockElement===view) look(event.movementX,event.movementY);
});
view.addEventListener('pointerdown',event=>{
  if(!active || event.button!==0 || lookPointer || document.pointerLockElement===view) return;
  lookPointer={id:event.pointerId,x:event.clientX,y:event.clientY};
  view.setPointerCapture(event.pointerId);
});
view.addEventListener('pointermove',event=>{
  if(lookPointer?.id!==event.pointerId) return;
  look(event.clientX-lookPointer.x,event.clientY-lookPointer.y);
  lookPointer.x=event.clientX; lookPointer.y=event.clientY;
});
for(const type of ['pointerup','pointercancel','lostpointercapture']) {
  view.addEventListener(type,event=>{if(lookPointer?.id===event.pointerId) lookPointer=null;});
  joystick.addEventListener(type,event=>{
    if(stickPointer!==event.pointerId) return;
    stickPointer=null;
    stickX=stickY=0;
    joystick.firstElementChild.style.transform='';
  });
}
function updateStick(event) {
  const rect=joystick.getBoundingClientRect(), limit=rect.width*0.31;
  const x=event.clientX-rect.left-rect.width/2, y=event.clientY-rect.top-rect.height/2;
  const length=Math.max(limit,Math.hypot(x,y));
  stickX=x/length; stickY=y/length;
  if(Math.hypot(stickX,stickY)<0.09) stickX=stickY=0;
  joystick.firstElementChild.style.transform='translate('+(stickX*limit)+'px,'+(stickY*limit)+'px)';
}
joystick.addEventListener('pointerdown',event=>{
  if(stickPointer!==null) return;
  event.preventDefault();
  stickPointer=event.pointerId;
  joystick.setPointerCapture(event.pointerId);
  updateStick(event);
});
joystick.addEventListener('pointermove',event=>{if(stickPointer===event.pointerId) updateStick(event);});
window.addEventListener('keydown',event=>{
  if(!active || get('original-plan').open || event.ctrlKey || event.metaKey || event.altKey) return;
  if(event.code==='Escape' && panel.classList.contains('expanded')) {
    mapOpen(false);
    toggle.focus();
  }
  if(keyMap[event.code] || ['ArrowLeft','ArrowRight'].includes(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  }
});
window.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',clearControls);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) { clearControls(); unlock(); }
});
get('original-plan').addEventListener('close',clearControls);

function roomButton(room,text) {
  const button=document.createElement('button');
  button.type='button';
  button.textContent=text;
  button.title=room.name;
  button.addEventListener('click',()=>goToRoom(room));
  return button;
}
for(const room of rooms) {
  if(room.name==='Hallway') continue;
  const button=roomButton(room,room.short);
  button.setAttribute('aria-label','Go to '+room.name);
  const [x,z]=room.polygon.reduce(([sumX,sumZ],[x,z])=>
    [sumX+x/room.polygon.length,sumZ+z/room.polygon.length],[0,0]);
  button.style.left=x/width*100+'%';
  button.style.top=z/depth*100+'%';
  roomButtons.set(room,button);
  map.append(button);
}
for(const room of quickRooms) {
  const button=roomButton(room,room.name);
  quickButtons.set(room,button);
  get('quick-rooms').append(button);
}

function drawMap() {
  const canvas=get('map-drawing'), ctx=canvas.getContext('2d');
  canvas.width=520; canvas.height=Math.round(520*depth/width);
  const scale=canvas.width/width;
  ctx.scale(scale,scale);
  function polygon(points,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    for(const [x,z] of points) ctx.lineTo(x,z);
    ctx.closePath();
    ctx.fill();
  }
  polygon(footprint,'#b3a993');
  for(const room of rooms) polygon(room.polygon, ['Balcony','Yard'].includes(room.short) ? '#a5a98e' : '#d7cab0');
  ctx.fillStyle='#92816a';
  for(const o of obstacles) {
    if(['wall','frame','entry door','glazing','railing','open door'].includes(o.tag)) continue;
    if(o.r) {
      ctx.beginPath(); ctx.arc(o.x,o.z,o.r,0,Math.PI*2); ctx.fill();
    } else ctx.fillRect(o.x-o.w/2,o.z-o.d/2,o.w,o.d);
  }
  for(const run of walls) {
    const H=run.axis==='h', along=H ? toX : toZ;
    const fixed=(H ? toZ : toX)(run.fixed);
    const cross=H ? toZ : toX;
    const thickness=cross(run.fixed+run.thick/2)-cross(run.fixed-run.thick/2);
    function line(start,end,color,thick) {
      ctx.strokeStyle=color; ctx.lineWidth=thick;
      ctx.beginPath();
      ctx.moveTo(H ? along(start) : fixed,H ? fixed : along(start));
      ctx.lineTo(H ? along(end) : fixed,H ? fixed : along(end));
      ctx.stroke();
    }
    let offset=run.start;
    for(const [start,end,type] of run.openings) {
      line(offset,start,'#4e5343',thickness);
      if(['window','slider','entry'].includes(type)) line(start,end,type==='entry' ? '#705844' : '#617e78',0.055);
      offset=end;
    }
    line(offset,run.end,'#4e5343',thickness);
  }
  for(const o of obstacles) {
    if(o.tag!=='railing') continue;
    ctx.fillStyle='#617e78';
    ctx.fillRect(o.x-o.w/2,o.z-o.d/2,o.w,o.d);
  }
}

await start();
