export async function createStory(photos) {
  const canvas=document.createElement('canvas')
  canvas.width=1080
  canvas.height=1920
  const ctx=canvas.getContext('2d')
  const paper='#fff4db', gold='#ffc65c'
  const gradient=ctx.createLinearGradient(0,0,1080,1920)
  gradient.addColorStop(0,'#38101c')
  gradient.addColorStop(.48,'#732638')
  gradient.addColorStop(1,'#421423')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,1080,1920)
  ctx.strokeStyle='#d99d5b'
  ctx.lineWidth=2
  ctx.strokeRect(39,47,1002,1826)
  ctx.strokeStyle='#c589594d'
  ctx.strokeRect(50,58,980,1804)

  function text(value,x,y,font,color=paper) {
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

  text('Pakat Mai Alor Setar',540,410,'bold 79px Georgia')
  text('MY PHOTO PASSPORT',540,467,'bold 24px sans-serif',gold)
  ctx.strokeStyle='#ffc65c88'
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
    ctx.fillStyle=paper
    ctx.fillRect(x-5,y-5,width+10,height+10)
    ctx.drawImage(image,x,y,width,height)
    image.close()
    text(name,x+width/2,y+height+38,'bold 25px sans-serif')
  }

  ctx.fillStyle=gold
  ctx.beginPath()
  ctx.roundRect(345,1618,390,60,30)
  ctx.fill()
  text('5 CHOPS COLLECTED',540,1657,'bold 25px sans-serif','#38101c')
  text('Ah Cheng Laksa  ·  Since 1960',540,1728,'22px sans-serif')
  return new Promise((resolve,reject)=>canvas.toBlob(
    blob=>blob?resolve(blob):reject(new Error('Story image could not be encoded')), 'image/png'))
}
