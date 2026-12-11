import * as T from '../vendor/three.module.js'
import {buildScenery,explorerHeight,explorerSole,makeExplorer,makeFarmCow,makeMarker,roadWidth} from './scenery.js'
import {distance,makeNavigation} from './navigation.js'
import {withLandmarkLayouts,worldPoint} from './landmark-layouts.js'
import {createStory} from './story.js'

const $=id=>document.getElementById(id)
const loading=$('loading')
const walkSpeed=5, rideSpeed=22
function turnToward(current,target,seconds,speed){
  const turn=target-current
  return current+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-seconds*speed))
}
const landmarkSlug=name=>name.toLowerCase().replace(/[’']/g,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const postcardUrl=card=>`./asset/postcard/${landmarkSlug(card.landmark)}/${card.file}`
const postcardLandmark=landmark=>landmark.kind==='house'?'Mahathir’s Birthplace':landmark.name
const postcardIcons=new Map([
  ['3 Mangkuk 3 Rasa'],['Ah Cheng Ayam Goreng Berempah','Ayam Goreng Berempah'],['ACL Rojak'],['Asam Laksa'],
  ['Curry Laksa'],['Penang Prawn Mee','Prawn Mee'],['Ah Cheng Nasi Lemak Ayam Goreng Berempah','Nasi Lemak Ayam'],['Mini Popiah'],
  ['Pisang Goreng (Puri)','Pisang Goreng'],['Kaya Butter Toast'],['Gold & Black'],['Longan']
].map(([product,label=product],index)=>[product,{label,index}]))
const oldPoses={bowl:'Present the bowl',chopsticks:'Chopsticks up',logo:'Hold the logo'}
let db
async function database() {
  if(db) return db
  db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('pakat-mai-alor-setar',2)
    request.onupgradeneeded=()=>{
      const connection=request.result
      if(!connection.objectStoreNames.contains('photos')) connection.createObjectStore('photos',{keyPath:'id'})
      connection.createObjectStore('rounds',{autoIncrement:true})
    }
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
    request.onblocked=()=>reject(new Error('Passport database is busy'))
  })
  db.onversionchange=()=>{db.close();db=undefined}
  return db
}
async function readPassport() {
  const connection=await database()
  return new Promise((resolve,reject)=>{
    const transaction=connection.transaction(['photos','rounds'])
    const photos=transaction.objectStore('photos').getAll()
    const rounds=transaction.objectStore('rounds').getAllKeys()
    transaction.oncomplete=()=>resolve({photos:photos.result,rounds:rounds.result})
    transaction.onabort=()=>reject(transaction.error)
  })
}
async function readPastPassport(id) {
  const connection=await database()
  return new Promise((resolve,reject)=>{
    const request=connection.transaction('rounds').objectStore('rounds').get(id)
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
}
async function editPassport(round,write) {
  const connection=await database()
  return new Promise((resolve,reject)=>{
    const transaction=connection.transaction(['photos','rounds'],'readwrite')
    const photos=transaction.objectStore('photos'), rounds=transaction.objectStore('rounds')
    const count=rounds.count()
    let writeError
    transaction.oncomplete=resolve
    transaction.onabort=()=>reject(writeError||transaction.error||new Error('The current passport changed'))
    count.onsuccess=()=>{
      if(count.result!==round){transaction.abort();return}
      try{write(photos,rounds,transaction)}catch(error){writeError=error;transaction.abort()}
    }
  })
}
async function archivePassport(round,landmarks) {
  let id
  await editPassport(round,(photos,rounds,transaction)=>{
    const stored=photos.getAll()
    stored.onsuccess=()=>{
      const completed=stored.result.filter(photo=>photo.blob instanceof Blob&&landmarks.some(landmark=>landmark.id===photo.id))
      if(completed.length!==landmarks.length){transaction.abort();return}
      const added=rounds.add(completed)
      added.onsuccess=()=>{id=added.result}
      for(const photo of completed) photos.delete(photo.id)
    }
  })
  return id
}

function say(message,wait=3200) {
  const notice=$('notice')
  notice.textContent=message
  clearTimeout(say.timeout)
  if(message && wait) say.timeout=setTimeout(()=>{notice.textContent=''},wait)
}

function buildMinimap(map,onSelect) {
  const canvas=$('mini'), context=canvas.getContext('2d')
  const routeColor=getComputedStyle(canvas).getPropertyValue('--surface').trim()
  const backdrop=document.createElement('canvas')
  backdrop.width=canvas.width=620
  backdrop.height=canvas.height=500
  const bg=backdrop.getContext('2d')
  const [west,north,east,south]=map.bounds
  const scale=Math.min((canvas.width-22)/(east-west),(canvas.height-27)/(south-north))
  const project=([x,z])=>[canvas.width/2+(x-(west+east)/2)*scale,canvas.height/2+(z-(north+south)/2)*scale]
  function stroke(ctx,points,color,width){
    if(!points.length) return
    ctx.beginPath()
    ctx.moveTo(...project(points[0]))
    for(const point of points.slice(1)) ctx.lineTo(...project(point))
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.lineJoin=ctx.lineCap='round'
    ctx.stroke()
  }
  function fill(points,color){
    bg.beginPath()
    bg.moveTo(...project(points[0]))
    for(const point of points.slice(1)) bg.lineTo(...project(point))
    bg.fillStyle=color
    bg.fill()
  }
  bg.fillStyle='#e6e4bc'
  bg.fillRect(0,0,canvas.width,canvas.height)
  for(const points of map.greens) fill(points,'#bed5aa')
  for(const [, ,points] of map.buildings) fill(points,'#d1c295')
  for(const [a,b,kind,bridge] of map.roads)
    if(!bridge) stroke(bg,[map.nodes[a],map.nodes[b]],kind<4?'#fff7d9':'#f5eecf',Math.max(1,roadWidth[kind]*scale))
  for(const [width,points] of map.waters) stroke(bg,points,'#7fb9bd',Math.max(1.2,width*scale))
  for(const [a,b,kind,bridge] of map.roads)
    if(bridge) stroke(bg,[map.nodes[a],map.nodes[b]],'#fff1cb',Math.max(2,roadWidth[kind]*scale))
  const pins=map.landmarks.map((landmark,index)=>{
    const pin=document.createElement('button')
    pin.className='pin'
    pin.type='button'
    pin.setAttribute('aria-label',`Ride to ${landmark.name}`)
    pin.title=landmark.name
    const badge=document.createElement('span')
    badge.textContent=index+1
    pin.append(badge)
    // Stagger the two neighboring heritage stops while keeping both on the map.
    const [x,y]=project(landmark.spot)
    const offset=index===1?-13:index===2?15:0
    pin.style.left=`calc(${100*x/canvas.width}% + ${offset}px)`
    pin.style.top=100*y/canvas.height+'%'
    pin.onclick=()=>onSelect(landmark)
    $('pins').append(pin)
    return pin
  })
  function draw(player,heading,route){
    context.drawImage(backdrop,0,0)
    if(route.length) stroke(context,[player,...route],routeColor,4.5)
    context.save()
    context.translate(...project(player))
    context.rotate(Math.PI-heading)
    context.beginPath()
    context.moveTo(0,-15)
    context.lineTo(8,8)
    context.lineTo(0,5)
    context.lineTo(-8,8)
    context.closePath()
    context.fillStyle='#264e47'
    context.strokeStyle='#fff8e3'
    context.lineWidth=3.5
    context.stroke()
    context.fill()
    context.restore()
  }
  return {draw,pins}
}

async function main(){
  const response=await fetch('./data/alor-setar.json')
  if(!response.ok) throw new Error('Map data could not be loaded')
  const map=withLandmarkLayouts(await response.json())
  const {landmarks}=map
  const nav=makeNavigation(map)
  const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene()
  const sky=0xa7d5e3
  scene.background=new T.Color(sky)
  scene.fog=new T.Fog(sky,130,740)
  scene.add(new T.HemisphereLight(0xfff7e7,0xa2aa8c,1.65))
  scene.add(new T.AmbientLight(0xfffcf4,.30))
  const sun=new T.DirectionalLight(0xffe5c3,2.1)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-105,right:105,top:105,bottom:-105,far:420})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00025
  sun.shadow.normalBias=.15
  scene.add(sun,sun.target)
  buildScenery(scene,map,(x,z)=>nav.walkable([x,z],true))
  const {explorer,top,legs,arms,shadow}=makeExplorer(scene)
  const mount=makeFarmCow(scene)
  for(const lm of landmarks){
    const {marker}=makeMarker(scene)
    marker.position.set(lm.spot[0],nav.groundHeight(lm.spot),lm.spot[1])
  }
  const camera=new T.PerspectiveCamera(59,1,.07,1350)
  const tower=landmarks.find(lm=>lm.kind==='tower').site
  const player=worldPoint(tower,tower.doorX,tower.photo+12), region=1.45
  let eye=nav.groundHeight(player)+explorerHeight-.08
  let yaw=tower.angle+Math.PI, pitch=.035, guided, path=[], active, focus, nextStop, saving=false, cameraOpen=false
  let rideYaw=yaw, walkYaw=yaw, moveYaw, followWalk=false
  explorer.rotation.y=walkYaw
  let w=0,h=0,dirtyMap=true,lastHudState
  const shutter=$('shutter')
  const guide=$('guide')
  const openCamera=$('open-camera'), closeCamera=$('close-camera'), postcardChoice=$('postcard-choice')
  const preview=$('postcard-preview'), previewStatus=$('preview-status')
  const game=$('game'), passport=$('passport'), campaign=$('campaign'), quickGuide=$('quick-guide')
  const coach=$('coach'), cameraControls=$('camera-controls'), voucherDialog=$('voucher-dialog')
  const passportRound=$('passport-round'), restartDialog=$('restart-passport'), restartSubmit=$('restart-submit')
  const voucher=$('voucher'), nameField=$('voucher-name'), phone=$('voucher-phone')
  const voucherStatus=$('voucher-status'), removeSignup=$('voucher-remove')
  const paused=()=>passport.open||campaign.open||quickGuide.open||voucherDialog.open||restartDialog.open
  const photos=new Map()
  let archiveIds, viewedPhotos=photos, passportRevision=0
  const cardsById=new Map(postcards.map(card=>[card.id,card]))
  const landmarkCards=new Map(landmarks.map(landmark=>[
    landmark.id,postcards.filter(card=>card.landmark===postcardLandmark(landmark))
  ]))
  let pickerLandmark, readyCard, previewRevision=0
  let storyRevision=0, storyFile, storyUrl
  const rows=[]
  const coachSteps={
    map:['Pick a landmark','Select a numbered pin on the city map, or use Ride there beside the landmark name.'],
    ride:['Follow the route','The cow takes you to the gold marker. Select Dismount or move to stop.'],
    camera:['Open the camera','Select the highlighted camera button to choose your postcard.'],
    photo:['Earn a chop','Choose a postcard below the preview, then select Take Photo.'],
    passport:['See your collection','Select Passport at the top. Pick another map pin when you’re ready for the next stop.']
  }
  let coachedPhoto=false
  function syncCoach(){
    if(coach.hidden) return
    const step=cameraOpen?'photo':guided?'ride':coachedPhoto?'passport':active?'camera':'map'
    if(game.dataset.coach===step) return
    game.dataset.coach=step
    const [title,detail]=coachSteps[step]
    $('coach-title').textContent=title
    $('coach-detail').textContent=detail
    const parent=step==='photo'?cameraControls:game
    if(coach.parentElement!==parent) parent.prepend(coach)
  }
  function hideCoach(){
    coach.hidden=true
    delete game.dataset.coach
  }
  $('coach-start').onclick=()=>{
    quickGuide.close()
    coachedPhoto=false
    coach.hidden=false
    syncCoach()
    const target=cameraOpen?postcardChoice.querySelector('[aria-pressed=true]'):guide.hidden?openCamera:guide
    target?.focus({preventScroll:true})
  }
  $('coach-close').onclick=()=>{
    hideCoach()
    const target=cameraOpen?postcardChoice.querySelector('[aria-pressed=true]'):$('guide-toggle')
    target?.focus({preventScroll:true})
  }
  function updateCameraControls(){
    shutter.disabled=saving||!readyCard||!archiveIds
    closeCamera.disabled=saving
    for(const button of postcardChoice.children) button.disabled=saving
  }
  async function showPostcard(card){
    const revision=++previewRevision
    for(const button of postcardChoice.children) button.setAttribute('aria-pressed',String(button.dataset.card===card?.id))
    $('selected-postcard').textContent=card?.product||''
    readyCard=undefined
    preview.hidden=true
    previewStatus.textContent=card?'Loading postcard…':'No postcards available.'
    updateCameraControls()
    if(!card) return
    preview.alt=`${card.product} · ${card.landmark}`
    preview.src=postcardUrl(card)
    try{
      await preview.decode()
      if(revision!==previewRevision) return
      readyCard=card
      preview.hidden=false
      previewStatus.textContent=''
    }catch{
      if(revision!==previewRevision) return
      previewStatus.textContent='This postcard couldn’t load. Choose another or reopen the camera.'
    }
    updateCameraControls()
  }

  function showPicker(landmark){
    pickerLandmark=landmark.id
    const options=landmarkCards.get(landmark.id)
    const selected=options.find(card=>card.id===photos.get(landmark.id)?.card)||options[0]
    postcardChoice.replaceChildren(...options.map(card=>{
      const button=document.createElement('button')
      const icon=document.createElement('span')
      const {index,label}=postcardIcons.get(card.product)
      button.className='postcard-option'
      button.type='button'
      button.dataset.card=card.id
      button.setAttribute('aria-label',card.product)
      icon.className='menu-icon'
      icon.setAttribute('aria-hidden','true')
      icon.style.setProperty('--icon-x',`${(index%4)/3*100}%`)
      icon.style.setProperty('--icon-y',`${Math.floor(index/4)*50}%`)
      button.append(icon,label)
      button.onclick=()=>showPostcard(card)
      return button
    }))
    showPostcard(selected)
  }

  async function refreshStory(){
    const revision=++storyRevision
    const status=$('story-status')
    const download=$('download-story'), share=$('share-story'), retry=$('retry-story')
    download.hidden=share.hidden=retry.hidden=true
    storyFile=undefined
    if(storyUrl){URL.revokeObjectURL(storyUrl);storyUrl=undefined}
    download.removeAttribute('href')
    status.textContent=''
    if(viewedPhotos.size!==landmarks.length) return
    status.textContent='Preparing your Story…'
    try{
      const blob=await createStory(landmarks.map(landmark=>({
        name:postcardLandmark(landmark), blob:viewedPhotos.get(landmark.id).blob
      })))
      if(revision!==storyRevision) return
      storyUrl=URL.createObjectURL(blob)
      storyFile=new File([blob],download.download,{type:'image/png'})
      download.href=storyUrl
      download.hidden=false
      share.hidden=!(navigator.share&&navigator.canShare?.({files:[storyFile]}))
      status.textContent=''
    }catch(error){
      if(revision!==storyRevision) return
      console.warn('Could not create Instagram Story',error)
      status.textContent='Your Story couldn’t be created.'
      retry.hidden=false
    }
  }
  $('retry-story').onclick=refreshStory
  $('share-story').onclick=async()=>{
    if(!storyFile) return
    try{
      await navigator.share({files:[storyFile]})
    }catch(error){
      if(error.name!=='AbortError') $('story-status').textContent='Sharing is unavailable. Download the image to post it.'
    }
  }
  for(const [index,landmark] of landmarks.entries()){
    const row=document.createElement('li')
    row.className='photo'
    const figure=document.createElement('figure')
    const blank=document.createElement('div')
    blank.className='photo-blank'
    blank.textContent='To visit'
    blank.setAttribute('aria-hidden','true')
    const caption=document.createElement('figcaption')
    const chop=document.createElement('span')
    chop.className='chop'
    chop.textContent=index+1
    const title=document.createElement('span')
    const poseLabel=document.createElement('small')
    poseLabel.hidden=true
    title.append(postcardLandmark(landmark),poseLabel)
    caption.append(chop,title)
    figure.append(blank,caption)
    row.append(figure)
    $('photos').append(row)
    rows.push({row,blank,media:blank,chop,poseLabel,url:null})
  }

  const minimap=buildMinimap(map,select)
  const voucherKey=()=>archiveIds.length?`pakat-mai-prototype-voucher-signup-${archiveIds.length+1}`:'pakat-mai-prototype-voucher-signup'
  function loadVoucher(){
    voucher.reset()
    nameField.setCustomValidity('')
    phone.setCustomValidity('')
    removeSignup.hidden=true
    voucherStatus.textContent=''
    try {
      const saved=JSON.parse(localStorage.getItem(voucherKey())||'null')
      if(typeof saved?.name==='string' && typeof saved.phone==='string'){
        nameField.value=saved.name
        phone.value=saved.phone
        removeSignup.hidden=false
        voucherStatus.textContent='Test signup saved on this device.'
      }
    }catch{
      voucherStatus.textContent='This browser could not read your test signup.'
    }
  }
  nameField.oninput=()=>nameField.setCustomValidity('')
  phone.oninput=()=>phone.setCustomValidity('')
  voucher.onsubmit=event=>{
    event.preventDefault()
    if(photos.size!==landmarks.length) return
    const name=nameField.value.trim()
    if(!name){
      nameField.setCustomValidity('Enter a sample name.')
      nameField.reportValidity()
      return
    }
    const number=phone.value.replace(/[\s().-]/g,'').replace(/^(?:\+?60|0)(?=1)/,'+60')
    if(!/^\+601\d{8,9}$/.test(number)){
      phone.setCustomValidity('Enter a sample Malaysian mobile number, such as 012 000 0000.')
      phone.reportValidity()
      return
    }
    try {
      localStorage.setItem(voucherKey(),JSON.stringify({name,phone:number}))
      nameField.value=name
      phone.value=number
      removeSignup.hidden=false
      voucherStatus.textContent='Test signup saved on this device.'
    }catch{
      voucherStatus.textContent='This browser could not save the test signup.'
    }
  }
  removeSignup.onclick=()=>{
    try {
      localStorage.removeItem(voucherKey())
      nameField.value=''
      phone.value=''
      nameField.setCustomValidity('')
      phone.setCustomValidity('')
      removeSignup.hidden=true
      voucherStatus.textContent='Test signup cleared.'
      nameField.focus()
    }catch{
      voucherStatus.textContent='This browser could not clear the test signup.'
    }
  }
  function renderPassport(){
    const complete=viewedPhotos.size===landmarks.length
    $('passport-rewards').hidden=!complete
    $('voucher-toggle').hidden=viewedPhotos!==photos
    $('restart-toggle').hidden=viewedPhotos!==photos
    $('passport-status').textContent=complete
      ? 'Passport complete · 5 of 5 chops'
      : `${viewedPhotos.size} of ${landmarks.length} chops collected`
    for(const [index,landmark] of landmarks.entries()){
      const saved=viewedPhotos.get(landmark.id)
      const entry=rows[index]
      if(saved?.blob!==entry.blob){
        if(entry.url) URL.revokeObjectURL(entry.url)
        entry.url=saved?URL.createObjectURL(saved.blob):null
        entry.blob=saved?.blob
        let media=entry.blank, label
        if(saved){
          media=document.createElement('img')
          label=cardsById.get(saved.card)?.product||oldPoses[saved.pose]
          media.alt=label?`${label} · ${landmark.name}`:`Your photo of ${landmark.name}`
          media.src=entry.url
          const seal=document.createElement('img')
          seal.src='asset/logo.png'
          seal.alt='Ah Cheng Laksa chop earned'
          entry.chop.replaceChildren(seal)
        }else entry.chop.textContent=index+1
        entry.media.replaceWith(media)
        entry.media=media
        entry.row.classList.toggle('saved',!!saved)
        entry.poseLabel.textContent=label||''
        entry.poseLabel.hidden=!label
      }
    }
    refreshStory()
  }
  function updatePassport(){
    $('count').textContent=`${photos.size}/${landmarks.length}`
    for(const [index,landmark] of landmarks.entries()) minimap.pins[index].classList.toggle('done',photos.has(landmark.id))
    if(viewedPhotos===photos) renderPassport()
  }
  function addPastPassport(id){
    passportRound.add(new Option(`Passport ${id}`,id))
    passportRound.parentElement.hidden=false
  }
  function viewCurrentPassport(){
    passportRevision++
    passportRound.value=''
    if(viewedPhotos!==photos){viewedPhotos=photos;renderPassport()}
  }
  passportRound.onchange=async()=>{
    if(!passportRound.value){viewCurrentPassport();return}
    const revision=++passportRevision
    try {
      const records=await readPastPassport(Number(passportRound.value))
      if(revision!==passportRevision) return
      viewedPhotos=new Map(records.map(photo=>[photo.id,photo]))
      renderPassport()
    }catch{
      if(revision!==passportRevision) return
      viewCurrentPassport()
      $('passport-status').textContent='Couldn’t load that passport.'
    }
  }
  readPassport().then(({photos:records,rounds})=>{
    archiveIds=rounds
    for(const id of rounds) addPastPassport(id)
    loadVoucher()
    for(const photo of records){
      if(photo.blob instanceof Blob && landmarks.some(lm=>lm.id===photo.id) && !photos.has(photo.id)) photos.set(photo.id,photo)
    }
    updatePassport()
    updateCameraControls()
  }).catch(()=>say('Couldn’t load your passport. Try reloading this page.',5600))

  function select(landmark) {
    if(saving) return
    if(distance(player,landmark.spot)<=region){
      startCamera(landmark)
      syncHud()
      return
    }
    const next=nav.route(player,landmark)
    if(!next.length){
      say('Walk toward a street and tap the pin again.')
      return
    }
    cameraOpen=false
    followWalk=false
    if(!guided){rideYaw=yaw;pitch=.035}
    guided=landmark
    path=next
    dirtyMap=true
    syncHud()
  }
  function stopGuide(){
    if(guided) walkYaw=rideYaw
    guided=undefined
    path=[]
    dirtyMap=true
  }
  function startCamera(landmark){
    stopGuide()
    followWalk=false
    active=landmark
    pressed.clear()
    releaseStick()
    cameraOpen=true
    say('')
  }
  function syncHud(){
    const nearby=landmarks.find(lm=>distance(player,lm.spot)<=region)
    if(nearby!==active){
      active=nearby
      cameraOpen=false
      if(active&&!guided&&!paused()) startCamera(active)
    }
    syncCoach()
    const upcoming=!guided&&!cameraOpen&&nextStop!==active&&nextStop
    focus=guided || upcoming || active || landmarks.reduce((a,b)=>distance(player,a.spot)<distance(player,b.spot)?a:b)
    const done=active&&photos.has(active.id)
    const complete=photos.size===landmarks.length
    const state=[active?.id,focus.id,guided?.id,upcoming?.id,done,complete,saving,cameraOpen].join('/')
    if(state===lastHudState) return
    lastHudState=state
    $('mission-label').textContent=guided?'Cow ride':upcoming?'Next landmark':active?'Photo spot':'Nearby landmark'
    $('mission-name').textContent=postcardLandmark(focus)
    $('mission-detail').textContent=guided?'Move to dismount':upcoming?'':complete&&!cameraOpen?'All five chops collected'
      :active?(cameraOpen?'Choose a postcard.':done?'Chop earned · retake anytime':'Open the camera to choose a postcard'):'Find the gold marker by the entrance'
    guide.hidden=cameraOpen||!!active&&!guided&&!upcoming
    guide.textContent=guided?'Dismount':'Ride there'
    guide.setAttribute('aria-label',guided?'Dismount and cancel the ride':`Guide me to ${postcardLandmark(focus)}`)
    openCamera.hidden=!active||cameraOpen||!!guided
    openCamera.textContent=done?'Retake photo':'Open camera'
    $('camera-controls').hidden=!cameraOpen
    if(cameraOpen && pickerLandmark!==active.id){
      showPicker(active)
      postcardChoice.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
    }else if(!cameraOpen){
      pickerLandmark=undefined
      readyCard=undefined
      previewRevision++
    }
    updateCameraControls()
    $('game').classList.toggle('photo-mode',cameraOpen)
    $('game').classList.toggle('ride-mode',!!guided)
    for(const [i,lm] of landmarks.entries()){
      minimap.pins[i].setAttribute('aria-pressed',String(guided===lm))
    }
  }

  const pressed=new Set()
  const moves={KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]}
  const turns={KeyQ:1,KeyE:-1}
  window.addEventListener('keydown',event=>{
    if(cameraOpen && !paused() && event.code==='Escape'){
      closeCamera.click()
      return
    }
    if(cameraOpen) return
    if((!moves[event.code]&&!turns[event.code]) || paused() || event.altKey || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    pressed.add(event.code)
    if(guided){stopGuide();syncHud()}
  })
  window.addEventListener('keyup',event=>pressed.delete(event.code))
  const joystick=$('joystick')
  let pointer=null, stick=[0,0]
  function releaseStick(){
    pointer=null
    stick=[0,0]
    moveYaw=undefined
    $('stick').style.transform=''
  }
  function updateStick(event) {
    const box=joystick.getBoundingClientRect()
    const radius=box.width*.31
    const x=(event.clientX-box.left-box.width/2)/radius
    const z=(event.clientY-box.top-box.height/2)/radius
    const strength=Math.max(1,Math.hypot(x,z))
    stick=[x/strength,z/strength]
    $('stick').style.transform=`translate(${stick[0]*radius}px,${stick[1]*radius}px)`
    if(guided && Math.hypot(...stick)>.13){stopGuide();syncHud()}
  }
  joystick.onpointerdown=event=>{
    if (pointer!==null) return
    pointer=event.pointerId
    joystick.setPointerCapture(pointer)
    updateStick(event)
  }
  joystick.onpointermove=event=>{if(event.pointerId===pointer) updateStick(event)}
  for(const type of ['pointerup','pointercancel','lostpointercapture'])
    joystick.addEventListener(type,event=>{if(event.pointerId===pointer) releaseStick()})
  window.addEventListener('blur',()=>{pressed.clear();releaseStick()})
  const world=$('world')
  let lookPointer=null, lookX=0, lookY=0
  function turnView(amount){
    yaw+=amount
    if(moveYaw!==undefined) moveYaw+=amount
    followWalk=false
    dirtyMap=true
  }
  world.onpointerdown=event=>{
    if(cameraOpen||lookPointer!==null||event.button!==0) return
    lookPointer=event.pointerId
    lookX=event.clientX
    lookY=event.clientY
    world.setPointerCapture(lookPointer)
  }
  world.onpointermove=event=>{
    if(event.pointerId!==lookPointer) return
    turnView(-(event.clientX-lookX)*.006)
    pitch=Math.max(-1.15,Math.min(1.15,pitch-(event.clientY-lookY)*.006))
    lookX=event.clientX
    lookY=event.clientY
  }
  world.onlostpointercapture=()=>{lookPointer=null}
  guide.onclick=()=>{if(guided){stopGuide();syncHud()}else if(focus) select(focus)}
  openCamera.onclick=()=>{if(active) select(active)}
  closeCamera.onclick=()=>{if(!saving){cameraOpen=false;syncHud();openCamera.focus()}}
  for(const [button,dialog] of [[$('passport-toggle'),passport],[$('guide-toggle'),quickGuide],[$('campaign-toggle'),campaign],[$('voucher-toggle'),voucherDialog]]){
    button.onclick=()=>{
      pressed.clear()
      releaseStick()
      if(dialog===passport){hideCoach();viewCurrentPassport()}
      dialog.showModal()
    }
  }
  $('voucher-postcards').onclick=()=>{
    voucherDialog.close()
    viewCurrentPassport()
    if(!passport.open) passport.showModal()
  }
  const restartStatus=$('restart-status'), restartClose=restartDialog.querySelector('.close')
  $('restart-toggle').onclick=()=>{
    if(saving||passportRound.value||photos.size!==landmarks.length) return
    restartStatus.textContent=''
    restartDialog.showModal()
  }
  restartDialog.oncancel=event=>{if(restartSubmit.disabled) event.preventDefault()}
  $('restart-form').onsubmit=async event=>{
    event.preventDefault()
    if(saving||restartSubmit.disabled||passportRound.value||photos.size!==landmarks.length) return
    restartSubmit.disabled=restartClose.disabled=true
    try {
      const id=await archivePassport(archiveIds.length,landmarks)
      archiveIds.push(id)
      addPastPassport(id)
      photos.clear()
      nextStop=undefined
      loadVoucher()
      updatePassport()
      restartDialog.close()
      passport.close()
      syncHud()
      say('New passport started · 0 of 5 chops')
      const target=openCamera.hidden?guide:openCamera
      target.focus()
    }catch{
      restartStatus.textContent='Couldn’t start a new round. Reload and try again.'
    }finally{
      restartSubmit.disabled=restartClose.disabled=false
    }
  }
  const guideSeenKey='pakat-mai-guide-seen'

  shutter.onclick=async()=>{
    if(!cameraOpen||!active||!readyCard||!archiveIds||saving||distance(player,active.spot)>region) return
    const landmark=active
    const card=readyCard
    const round=archiveIds.length
    let completedNow=false
    saving=true
    syncHud()
    try{
      const response=await fetch(postcardUrl(card))
      if(!response.ok) throw new Error('Postcard artwork could not be loaded')
      const blob=await response.blob()
      if(!blob.size) throw new Error('Postcard artwork is empty')
      const photo={id:landmark.id,blob,card:card.id}
      await editPassport(round,photos=>photos.put(photo))
      $('flash').classList.add('on')
      requestAnimationFrame(()=>requestAnimationFrame(()=>$('flash').classList.remove('on')))
      const earned=!photos.has(landmark.id)
      photos.set(landmark.id,photo)
      updatePassport()
      completedNow=earned&&photos.size===landmarks.length
      if(earned && !coach.hidden) coachedPhoto=true
      cameraOpen=false
      const position=landmarks.indexOf(landmark)
      nextStop=[...landmarks.slice(position+1),...landmarks.slice(0,position)].find(lm=>!photos.has(lm.id))
      say(earned?(completedNow?'Passport complete · 5 of 5 chops':'Photo saved · Chop earned'):'Photo updated · Chop already earned')
    }catch(error){
      console.warn('Could not save landmark photo',error)
      say('Photo couldn’t be saved. Try taking it again.',5500)
    }finally{
      saving=false
      syncHud()
      if(completedNow && !paused()){
        hideCoach()
        say('')
        voucherDialog.showModal()
      }else if(!cameraOpen) (nextStop?guide:openCamera).focus()
    }
  }

  function advance(seconds) {
    const vector=stick.slice()
    for(const code of pressed){
      if(turns[code]){
        turnView(turns[code]*1.8*seconds)
      }else{
        vector[0]+=moves[code][0]
        vector[1]+=moves[code][1]
      }
    }
    const length=Math.hypot(...vector)
    if(length<=.13) moveYaw=undefined
    if(length>.13){
      if(guided) stopGuide()
      const stride=walkSpeed*seconds/Math.max(1,length)
      // Keep held movement steady while the third-person camera turns to follow it.
      const direction=moveYaw??=yaw
      const sin=Math.sin(direction), cos=Math.cos(direction)
      const x=player[0]-(vector[0]*cos+vector[1]*sin)*stride
      const z=player[1]+(vector[0]*sin-vector[1]*cos)*stride
      if(nav.canWalk(player,[x,z])) player.splice(0,2,x,z)
      else if(nav.canWalk(player,[x,player[1]])) player[0]=x
      else if(nav.canWalk(player,[player[0],z])) player[1]=z
      dirtyMap=true
    }else if(path.length){
      const old=player.slice()
      let remaining=rideSpeed*seconds
      while(path.length && remaining>0){
        const next=path[0],gap=distance(player,next)
        if(gap<=remaining){
          player.splice(0,2,...next)
          path.shift()
          remaining-=gap
        }else{
          player[0]+=(next[0]-player[0])*remaining/gap
          player[1]+=(next[1]-player[1])*remaining/gap
          break
        }
      }
      dirtyMap=true
      if(!path.length){
        yaw=guided.site.angle+Math.PI
        pitch=.035
        startCamera(guided)
      }else if(distance(old,player)>.005){
        const heading=Math.atan2(player[0]-old[0],player[1]-old[1])
        rideYaw=turnToward(rideYaw,heading,seconds,9)
        if(lookPointer===null){
          yaw=turnToward(yaw,heading,seconds,5)
          pitch*=Math.exp(-seconds*3)
        }
      }
    }
  }

  function cameraPose(seconds=0){
    const targetEye=nav.groundHeight(player)+explorerHeight-.08
    eye+=(targetEye-eye)*(1-Math.exp(-seconds*20))
    const x=Math.sin(yaw), z=Math.cos(yaw)
    const side=guided?.77:0
    const rearOf=d=>[player[0]-d*(x+z*side),player[1]-d*(z-x*side)]
    const distances=guided?[5.4,4.6,3.7,2.7,1.8,.9]:[4.8,3.8,2.8,1.8,.9]
    const trail=distances.find(d=>nav.canWalk(player,rearOf(d)))||0
    const rear=rearOf(trail)
    const close=trail<1.8
    const aim=(close?.65:3.5)*Math.cos(pitch)
    const lift=guided?.64:0
    camera.position.set(rear[0],Math.max(eye+lift+(close?1.65:.95),nav.groundHeight(rear)+.8),rear[1])
    camera.lookAt(player[0]+x*aim,eye+lift-.48+Math.sin(pitch)*3.35,player[1]+z*aim)
  }

  let previous=performance.now(), walkPhase=0, ridePhase=0
  syncHud()
  camera.aspect=$('world').clientWidth/Math.max(1,$('world').clientHeight)
  camera.fov=camera.aspect<.88?68:59
  camera.updateProjectionMatrix()
  cameraPose()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let shadowX=Infinity, shadowZ=Infinity
  let rendered=false
  function tick(now){
    const elapsed=(now-previous)/1000
    const seconds=Math.min(.28,elapsed)
    previous=now
    const width=$('world').clientWidth, height=$('world').clientHeight
    if(width!==w||height!==h){
      w=width
      h=height
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
      renderer.setSize(w,h,false)
      camera.aspect=w/Math.max(1,h)
      camera.fov=camera.aspect<.88?68:59
      camera.updateProjectionMatrix()
    }
    const old=player.slice()
    if(!paused()&&!cameraOpen) advance(seconds)
    syncHud()
    const riding=!!guided
    mount.cow.visible=riding
    const moved=distance(old,player)
    if(!riding && moved>.003 && !cameraOpen){
      walkYaw=Math.atan2(player[0]-old[0],player[1]-old[1])
      followWalk=lookPointer===null&&!pressed.has('KeyQ')&&!pressed.has('KeyE')
    }
    if(!riding && followWalk && !paused()){
      const nextYaw=turnToward(yaw,walkYaw,seconds,10)
      followWalk=Math.abs(nextYaw-yaw)>.0003
      if(followWalk){
        yaw=nextYaw
        dirtyMap=true
      }
    }
    walkPhase+=moved*5.5
    if(moved>.003) ridePhase+=seconds*7
    const moving=moved>.003&&!reduced
    const swing=moving&&!riding?Math.sin(walkPhase)*.52:0
    const trot=moving&&riding?Math.sin(ridePhase):0
    const rise=Math.abs(trot)*.035
    const ground=nav.groundHeight(player)
    if(riding){
      mount.cow.position.set(player[0],ground,player[1])
      mount.cow.rotation.y=rideYaw
      mount.body.position.y=rise
      mount.head.rotation.x=trot*.065
      mount.tail.rotation.z=trot*.21
      for(const [i,leg] of mount.legs.entries()) leg.rotation.x=trot*(i===0||i===3?.43:-.43)
    }
    shadow.visible=!riding
    explorer.position.set(player[0],ground+(riding?mount.seat+rise:0),player[1])
    explorer.rotation.y=riding?rideYaw:turnToward(explorer.rotation.y,walkYaw,seconds,15)
    top.position.y=-explorerSole+.11*Math.abs(swing)
    for(const [i,leg] of legs.entries()){
      const side=i===0?-1:1
      leg.position.x=side*(riding?1.05:.55)
      leg.rotation.set(riding?-.85:side*-swing,0,riding?side*.29:0)
      arms[i].rotation.x=riding?-.8:side*swing
    }
    cameraPose(seconds)
    if(Math.hypot(player[0]-shadowX,player[1]-shadowZ)>46){
      ;[shadowX,shadowZ]=player
      sun.target.position.set(shadowX,2,shadowZ)
      sun.position.set(shadowX-94,155,shadowZ+83)
      renderer.shadowMap.needsUpdate=true
    }
    renderer.render(scene,camera)
    if(dirtyMap){minimap.draw(player,yaw,path);dirtyMap=false}
    if(rendered && !loading.hidden){
      loading.hidden=true
      let guideSeen
      try{guideSeen=localStorage.getItem(guideSeenKey)}catch{}
      if(!guideSeen && !paused()){
        $('guide-toggle').click()
        try{localStorage.setItem(guideSeenKey,'1')}catch{}
      }
    }
    rendered=true
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

main().catch(error=>{
  console.error(error)
  loading.querySelector('p').textContent='The game couldn’t start. Open it from a static server in a WebGL-enabled browser.'
})
