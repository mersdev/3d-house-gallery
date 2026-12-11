// Run against a local static server with Playwright and a WebGL-capable Chromium.
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const project = path.resolve(__dirname, '..')
let map

const scratch = fs.mkdtempSync(path.join(project, '.verify-'))
const temp = path.join(scratch, 'tmp')
fs.mkdirSync(temp)
const url = process.env.GAME_URL || 'http://127.0.0.1:8765'
const snapshots = process.env.GAME_SCREENSHOTS && path.join(project, '.verification')
if (snapshots) fs.mkdirSync(snapshots, { recursive: true })

async function playerPoint(page) {
  return page.locator('#mini').evaluate((canvas, [west,north,east,south]) => {
    const { width, height } = canvas
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height)
    let x = 0, y = 0, pixels = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 38 && data[i + 1] === 78 && data[i + 2] === 71) {
        const p = i / 4
        x += p % width
        y += Math.floor(p / width)
        pixels++
      }
    }
    if (!pixels) throw new Error('Player heading marker missing from minimap')
    const scale = Math.min((width - 22) / (east - west), (height - 27) / (south - north))
    return [(x / pixels - width / 2) / scale + (west + east) / 2,
      (y / pixels - height / 2) / scale + (north + south) / 2]
  }, map.bounds)
}

async function photoRecords(page) {
  return page.evaluate(async () => {
    const photos = await new Promise((resolve, reject) => {
      const open = indexedDB.open('pakat-mai-alor-setar')
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        const request = db.transaction('photos').objectStore('photos').getAll()
        request.onsuccess = () => { db.close(); resolve(request.result) }
        request.onerror = () => reject(request.error)
      }
    })
    return Promise.all(photos.map(async ({id, blob, card}) => {
      const image = await createImageBitmap(blob)
      const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
      const record = {id, card, width:image.width, height:image.height, digest:Array.from(new Uint8Array(digest))}
      image.close()
      return record
    }))
  })
}

function assertPostcard(photo,card) {
  assert.equal(photo.card,card)
  assert.equal(photo.width,1600)
  assert.equal(photo.height,1000)
  const postcardRoot=path.join(project,'asset','postcard')
  const folder=fs.readdirSync(postcardRoot).find(name=>fs.existsSync(path.join(postcardRoot,name,`${card}.png`)))
  const file=path.join(postcardRoot,folder,`${card}.png`)
  assert.equal(Buffer.from(photo.digest).toString('hex'),createHash('sha256').update(fs.readFileSync(file)).digest('hex'))
}

async function play(touch) {
  const label = touch ? 'portrait' : 'desktop'
  const context = await chromium.launchPersistentContext(path.join(scratch,label), {
    executablePath: process.env.CHROME_PATH || undefined,
    viewport: touch ? {width:393,height:852} : {width:1365,height:820},
    isMobile:touch,
    hasTouch:touch,
    downloadsPath:path.join(scratch,'downloads'),
    env:{...process.env,TMPDIR:temp,TMP:temp,TEMP:temp},
    args:['--disable-crash-reporter','--enable-unsafe-swiftshader']
  })
  try {
    const page = context.pages()[0]
    const errors = []
    page.on('pageerror', error => errors.push(error))
    const activate = locator => touch ? locator.tap() : locator.click()
    const pins = page.locator('.pin')
    const shutter = page.getByRole('button', {name:'Take Photo',exact:true})
    const postcardChoice = page.getByRole('group', {name:'Choose a postcard'})
    const selectedCard = () => postcardChoice.locator('[aria-pressed=true]').getAttribute('data-card')
    const choose = card => activate(postcardChoice.locator(`[data-card="${card}"]`))
    const preview = page.locator('#postcard-preview')
    const position = await page.context().newCDPSession(page)
    await page.goto(url)
    await page.locator('#loading').waitFor({state:'hidden',timeout:20000})
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#mini')
      return canvas.getContext('2d').getImageData(310,250,1,1).data[3] === 255
    })
    await page.waitForFunction(() => document.querySelector('.masthead .brand-seal').naturalWidth === 768)
    assert.equal(await pins.count(), 5)
    assert.equal(await shutter.isVisible(), false)
    assert.equal(await page.locator('#count').textContent(), '0/5')
    await page.locator('#quick-guide[open]').waitFor()
    await activate(page.getByRole('button',{name:'About the campaign'}))
    await page.waitForFunction(() => document.querySelector('#campaign-poster').naturalWidth > 0)
    await activate(page.getByRole('button',{name:'Close campaign panel'}))
    await activate(page.getByRole('button',{name:'Try the controls'}))
    assert.equal(await page.locator('#game').getAttribute('data-coach'),'map')
    assert.equal(await page.locator('#passport-rewards').getAttribute('hidden'),'')
    if (snapshots) await page.screenshot({path:path.join(snapshots,`${label}.png`)})
    const mapBox = await page.locator('.map').boundingBox()
    const walk = async (key,dx,dy,until)=>{
      if(touch){
        const joy=await page.locator('#joystick').boundingBox()
        assert.ok(joy && joy.x > mapBox.x + mapBox.width)
        const point={x:joy.x+joy.width/2+dx,y:joy.y+joy.height/2+dy}
        await position.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
        try {await until()} finally {await position.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
      }else{
        await page.keyboard.down(key)
        try {await until()} finally {await page.keyboard.up(key)}
      }
    }
    assert.equal(await page.locator('#keys').isVisible(),!touch)
    assert.equal(await page.locator('#character-toggle').count(),0)
    await walk('KeyW',0,-40,()=>shutter.waitFor({timeout:12000}))
    await activate(page.getByRole('button',{name:'Close camera'}))
    await page.getByRole('button',{name:'Open camera',exact:true}).waitFor()
    assert.equal(await shutter.isVisible(),false)
    await activate(pins.nth(4))
    assert.equal(await pins.nth(4).getAttribute('aria-pressed'), 'true')
    await page.locator('#game.ride-mode').waitFor()
    assert.ok(await page.getByRole('button',{name:'Dismount and cancel the ride'}).isVisible())
    if(snapshots) await page.screenshot({path:path.join(snapshots,`${label}-ride.png`)})
    const before = await playerPoint(page)
    await walk('ArrowRight',26,0,()=>page.waitForTimeout(650))
    const after = await playerPoint(page)
    assert.ok(Math.hypot(after[0] - before[0],after[1] - before[1]) > .65, 'Manual controls moved the player')
    assert.equal(await pins.nth(4).getAttribute('aria-pressed'), 'false')
    assert.equal(await page.locator('#game.ride-mode').count(),0)
    assert.equal(await shutter.isVisible(), false)

    let bridgeSightings = 0
    const bridges = map.roads.filter(([, ,kind,bridge]) => bridge && kind < 9)
      .map(([a,b]) => [map.nodes[a],map.nodes[b]])
      .filter(([a,b]) => Math.hypot(a[0]-b[0],a[1]-b[1]) > 8)
      .map(([a,b]) => [(a[0]+b[0])/2,(a[1]+b[1])/2])
    const chosen=new Map()
    for (const [index,landmark] of map.landmarks.entries()) {
      const name=landmark.kind==='house'?'Mahathir’s Birthplace':landmark.name
      if(index===0) await activate(pins.nth(index))
      else await activate(page.getByRole('button',{name:`Guide me to ${name}`,exact:true}))
      if (index === 4) {
        let previous=await playerPoint(page)
        const deadline = Date.now() + 90000
        while (Date.now() < deadline && (await pins.nth(index).getAttribute('aria-pressed')) === 'true') {
          const point=await playerPoint(page)
          const [x,z]=previous
          const dx=point[0]-x, dz=point[1]-z
          const length=dx*dx+dz*dz
          if(bridges.some(([a,b])=>{
            const part=length?Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/length)):0
            return Math.hypot(x+part*dx-a,z+part*dz-b)<12
          })) bridgeSightings++
          previous=point
          await page.waitForTimeout(100)
        }
      }
      await page.waitForFunction(name => document.querySelector('#mission-name').textContent === name &&
        !document.querySelector('#camera-controls').hidden,name,{timeout:90000})
      assert.equal(await pins.nth(index).getAttribute('aria-pressed'),'false')
      assert.equal(await page.locator('#game.ride-mode').count(),0)
      await shutter.waitFor({timeout:25000})
      const options=await postcardChoice.getByRole('button').evaluateAll(nodes=>nodes.map(node=>node.dataset.card))
      assert.equal(options.length,['tower','market'].includes(landmark.kind)?7:5)
      assert.equal(await postcardChoice.locator('select').count(),0)
      const painted=await postcardChoice.locator('.menu-icon').evaluateAll(async nodes=>{
        const styles=nodes.map(node=>getComputedStyle(node))
        const image=new Image()
        image.src=styles[0].backgroundImage.slice(5,-2)
        await image.decode()
        return new Set(styles.map(style=>style.backgroundPosition)).size
      })
      assert.equal(painted,options.length)
      const first=options[1]
      await choose(first)
      chosen.set(landmark.id,first)
      await preview.waitFor()
      assert.ok((await preview.getAttribute('src')).endsWith('/'+first+'.png'))
      if (snapshots) await page.screenshot({path:path.join(snapshots,`${label}-camera-${index}.png`)})
      if (index === 0) {
        await activate(page.getByRole('button',{name:'Close camera'}))
        await shutter.waitFor({state:'hidden'})
        await activate(page.getByRole('button',{name:'Open camera'}))
        await shutter.waitFor()
        await choose(first)
        await page.evaluate(() => {
          const put = IDBObjectStore.prototype.put
          IDBObjectStore.prototype.put = () => { throw new Error('Injected local save failure') }
          window.restorePhotoSaving = () => { IDBObjectStore.prototype.put = put }
        })
        await activate(shutter)
        await page.locator('#notice').getByText('Try taking it again.',{exact:false}).waitFor()
        assert.equal(await page.locator('#count').textContent(),'0/5')
        assert.ok(await shutter.isVisible(), 'Camera stays open after a failed save')
        assert.equal(await selectedCard(),first)
        await page.evaluate(() => window.restorePhotoSaving())
      }
      const expected = Number((await page.locator('#count').textContent())[0]) + 1
      await activate(shutter)
      await page.waitForFunction(count => document.querySelector('#count').textContent === count,`${expected}/5`)
      await shutter.waitFor({state:'hidden'})
      if (index === 0) {
        const [initial] = await photoRecords(page)
        assertPostcard(initial,first)
        await activate(page.getByRole('button',{name:'Retake photo'}))
        assert.equal(await selectedCard(),first)
        await choose(options[2])
        chosen.set(landmark.id,options[2])
        await activate(shutter)
        await page.locator('#notice').getByText('Chop already earned',{exact:false}).waitFor()
        await shutter.waitFor({state:'hidden'})
        assert.equal(await page.locator('#count').textContent(),'1/5')
        const [retake] = await photoRecords(page)
        assertPostcard(retake,options[2])
        assert.notDeepEqual(retake.digest,initial.digest)
      }
      assert.deepEqual(await page.locator('.map').boundingBox(),mapBox)
      if(index<4){
        const next=map.landmarks[index+1]
        assert.equal(await page.locator('#mission-label').textContent(),'Next landmark')
        assert.equal(await page.locator('#mission-name').textContent(),next.kind==='house'?'Mahathir’s Birthplace':next.name)
      }
      console.log(`${label} · ${map.landmarks[index].name}`)
    }
    assert.ok(bridgeSightings > 0, 'Guided walk crossed a mapped bridge')
    const sharePostcard=page.getByRole('button',{name:'Share Postcard'})
    await page.locator('#voucher-dialog[open]').waitFor()
    await page.locator('#voucher-name').fill('Aina Test')
    await page.locator('#voucher-phone').fill('012 000 0000')
    await activate(page.locator('#voucher').getByRole('button',{name:'Claim Voucher'}))
    assert.equal(await page.locator('#voucher-status').textContent(),'Test claim saved on this device.')
    await activate(page.getByRole('button',{name:'Close voucher signup'}))
    await page.locator('#passport[open]').waitFor()
    await page.locator('#share-postcard:not([disabled])').waitFor()
    assert.deepEqual(await page.locator('#passport-rewards button').allTextContents(),['Claim Voucher','Share Postcard'])
    if(!touch){
      await page.evaluate(()=>Object.defineProperties(navigator,{
        canShare:{value:()=>true,configurable:true},
        share:{value:async()=>{throw new DOMException('Share menu closed','AbortError')},configurable:true}
      }))
      const download=page.waitForEvent('download')
      await sharePostcard.click()
      const result=await download
      assert.equal(result.suggestedFilename(),'pakat-mai-alor-setar-postcard.png')
      const png=fs.readFileSync(await result.path())
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1080,1920])
      if(snapshots) await result.saveAs(path.join(snapshots,'shared-postcard.png'))
    }
    await page.reload()
    await page.waitForFunction(() => document.querySelector('#count').textContent === '5/5')
    assert.equal(await shutter.isVisible(),false)
    assert.equal(await page.locator('#quick-guide').isVisible(),false)
    await activate(page.locator('#passport-toggle'))
    await page.locator('#passport-status').getByText('Passport complete',{exact:false}).waitFor()
    assert.equal(await page.locator('#photos figure > img').count(),5)
    assert.equal(await page.locator('#photos .chop img[src="asset/logo.png"]').count(),5)
    const gallery=await page.locator('#photos').evaluate(row=>{
      const rows=new Map()
      for(const card of row.children){
        const top=card.getBoundingClientRect().top
        rows.set(top,(rows.get(top)||0)+1)
      }
      return {rows:[...rows.values()],overflow:row.scrollWidth-row.clientWidth}
    })
    assert.deepEqual(gallery.rows,touch?[2,2,1]:[3,2],'The postcards wrap at the expected widths')
    assert.ok(gallery.overflow<=1,'All postcards are reachable without horizontal scrolling')
    const records = await photoRecords(page)
    assert.equal(records.length,5)
    for (const photo of records) {
      assertPostcard(photo,chosen.get(photo.id))
    }
    if (snapshots) await page.screenshot({path:path.join(snapshots,`${label}-passport.png`)})
    await page.evaluate(()=>{
      localStorage.clear()
      return new Promise((resolve,reject)=>{
        const request=indexedDB.deleteDatabase('pakat-mai-alor-setar')
        request.onsuccess=resolve
        request.onerror=()=>reject(request.error)
      })
    })
    await page.reload()
    await page.locator('#quick-guide[open]').waitFor()
    assert.equal(await page.locator('#count').textContent(),'0/5')
    assert.equal((await photoRecords(page)).length,0)
    assert.equal(errors.length,0,errors.map(String).join('\n'))
    console.log(`${label} · cow ride, postcards, share, reload and site data reset`)
  } finally {
    await context.close()
  }
}

;(async()=>{
  try {
    const {makeNavigation} = await import('../app/navigation.js')
    const {withLandmarkLayouts,localPoint,worldPoint} = await import('../app/landmark-layouts.js')
    map=withLandmarkLayouts(require('../data/alor-setar.json'))
    const {makeExplorer,landmarkHeights} = await import('../app/scenery.js')
    const {Scene,Box3} = await import('../vendor/three.module.js')
    const {explorer,top}=makeExplorer(new Scene())
    explorer.updateMatrixWorld(true)
    const head=top.children.find(item=>item.isMesh&&item.position.y===4.5)
    assert.ok(Math.abs(new Box3().setFromObject(head).max.y-new Box3().setFromObject(top).min.y-1.7)<1e-6)
    assert.equal(landmarkHeights.tower,165.5)
    const nav = makeNavigation(map)
    for(const source of map.landmarks){
      const {site,spot}=source
      const [photoX,photoZ]=localPoint(site,spot)
      assert.ok(Math.abs(photoX-site.doorX)<1e-6 && photoZ>site.exit)
      const outside=worldPoint(site,site.doorX,site.front+.55)
      const inside=worldPoint(site,site.doorX,site.front-4)
      assert.ok(nav.canWalk(spot,outside),`${source.name} exterior approach`)
      assert.ok(!nav.walkable(inside)&&!nav.canWalk(outside,inside),`${source.name} is exterior-only`)
      assert.equal(nav.canWalk(spot,worldPoint(site,site.width/2,site.front-1)),false,`${source.name} wall`)
      for(const target of map.landmarks){
        if(source===target) continue
        const route=nav.route(spot,target)
        assert.deepEqual(route.at(-1),target.spot)
        assert.ok(route.every((point,i)=>nav.canWalk(route[i-1]||spot,point)),
          `Blocked route from ${source.name} to ${target.name}`)
      }
    }
    console.log('Map · five exterior-only buildings and all 20 guided routes')
    await play(false)
    await play(true)
  } finally {
    fs.rmSync(scratch,{recursive:true,force:true})
  }
})().catch(error => {console.error(error);process.exitCode=1})
