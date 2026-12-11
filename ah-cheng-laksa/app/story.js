export async function createStory(photos) {
  const canvas=document.createElement('canvas')
  canvas.width=1080
  canvas.height=1920
  const ctx=canvas.getContext('2d')
  const style=getComputedStyle(document.documentElement)
  const paper=style.getPropertyValue('--paper').trim()
  const charcoal=style.getPropertyValue('--muted').trim()
  const red=style.getPropertyValue('--accent').trim()
  const darkRed=style.getPropertyValue('--accent-dark').trim()
  ctx.fillStyle=paper
  ctx.fillRect(0,0,1080,1920)
  ctx.strokeStyle=red
  ctx.lineWidth=4
  ctx.strokeRect(39,47,1002,1826)
  ctx.lineWidth=2

  function text(value,x,y,font,color=charcoal) {
    ctx.font=font
    ctx.fillStyle=color
    ctx.textAlign='center'
    ctx.fillText(value,x,y)
  }

  const logo=new Image()
  logo.src='asset/logo.png'
  await logo.decode()
  ctx.save()
  ctx.beginPath()
  ctx.arc(540,263,63,0,2*Math.PI)
  ctx.clip()
  ctx.drawImage(logo,462,185,156,156)
  ctx.restore()

  text('Pakat Mai Alor Setar',540,410,'bold 79px Georgia',red)
  text('MY PHOTO PASSPORT',540,467,'bold 24px sans-serif',darkRed)
  ctx.beginPath()
  ctx.moveTo(174,461)
  ctx.lineTo(382,461)
  ctx.moveTo(698,461)
  ctx.lineTo(906,461)
  ctx.stroke()

  const placements=[
    [251,518,578],
    [99,948,427],[554,948,427],
    [99,1269,427],[554,1269,427]
  ]
  for(const [index,{blob,name}] of photos.entries()){
    const [x,y,width]=placements[index]
    const height=width*5/8
    const image=await createImageBitmap(blob)
    ctx.drawImage(image,x,y,width,height)
    image.close()
    text(name,x+width/2,y+height+38,'bold 25px sans-serif')
  }

  ctx.fillStyle=darkRed
  ctx.beginPath()
  ctx.roundRect(345,1618,390,60,30)
  ctx.fill()
  text('5 CHOPS COLLECTED',540,1657,'bold 25px sans-serif',paper)
  text('Ah Cheng Laksa  ·  Since 1960',540,1728,'22px sans-serif')
  return new Promise((resolve,reject)=>canvas.toBlob(
    blob=>blob?resolve(blob):reject(new Error('Story image could not be encoded')), 'image/png'))
}
