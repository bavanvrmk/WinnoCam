'use strict'
const $=s=>document.querySelector(s)
const bridge=message=>window.chrome.webview.postMessage(message)
const light=makeLight($('#light'))
const picks=[]
let chip=null, fmt=0, serial=0, selected=-1, overlay='', busy='', focused=true, toastTimer
const display=pick=>Color.format(pick.hex,fmt)
const number=n=>String(n).padStart(4,'0')
const meter=new Meter($('video'),{
  update:()=>{ if(busy==='scan' && !meter.run) busy=''; render() },
  message:toast,
  live:hex=>{ if(meter.stream) $('#status').textContent=hex+'　·　webcam on　·　click to stop' },
  approach:v=>light.near=v,
  begin:white=>{
    busy='scan'
    hideToast()
    render()
    $('h1').textContent=white?'Hold the paper still':'Hold still'
    $('#progress i').style.transform='scaleX(0)'
    $('#progress i').style.background='#888'
    light.near=1
  },
  step:(color,label)=>{
    $('#lamp').style.cssText='opacity:1;background:'+color+';transition:background .12s ease-in-out'
    $('h1').textContent=label
    light.paused=true
  },
  progress:f=>$('#progress i').style.transform='scaleX('+f+')',
  finish:(result,source)=>{
    if(result.white) {
      busy=''
      render()
      Sound.play('done')
      toast('White is set')
    } else reveal(result.hex,source,result.value)
  }
})
function hideToast() {
  clearTimeout(toastTimer)
  $('#toast').classList.remove('show')
}
function toast(text) {
  hideToast()
  $('#toast').textContent=text
  $('#toast').classList.toggle('high',!!overlay || !chip || !!meter.stream || meter.calibrating)
  $('#toast').classList.add('show')
  toastTimer=setTimeout(hideToast,2200)
}
function updateStatus() {
  const r=meter.current
  const sensor=r?`${r.lux.toFixed(1)} lux`+(r.y?`　x ${r.x.toFixed(3)}　y ${r.y.toFixed(3)}`:''):'no light sensor'
  $('#status').classList.toggle('active',!!meter.stream)
  if(!meter.stream) $('#status').textContent=sensor+'　·　'+(meter.opening?'starting webcam':'camera off')
  $('#status').title=meter.stream?'Stop webcam (V)':'How it works'
  if(overlay==='how') $('#source').textContent=meter.sensorMode?'Windows light sensor\n'+sensor:'No light sensor detected　·　Camera off'
}
function render() {
  const scanning=busy==='scan', pouring=busy==='pour'
  const camera=meter.mode==='camera'
  const physical=!!meter.mode && !meter.opening
  const white=meter.calibrating || meter.needsWhite
  const colored=!!chip && !busy && !white && !camera && !meter.opening
  document.body.classList.toggle('busy',!!busy)
  document.body.classList.toggle('colored',colored)
  document.body.classList.toggle('overlay',!!overlay)
  const bg=colored?chip.hex:'#FFFFFF'
  document.body.style.setProperty('--ink',colored && !overlay?Color.ink(bg):'#141414')
  document.body.style.setProperty('--page',bg)
  light.bg=bg
  light.spectral=!colored && !meter.mode && !busy && !meter.opening
  light.paused=!!overlay
  if(!scanning) $('#lamp').style.cssText=''
  meter.enabled=!overlay && focused && !pouring && !meter.opening && !['desktop','loading'].includes(busy)
  $('#preview').hidden=!camera || !!busy || !!overlay
  $('#progress').hidden=!scanning && !pouring
  $('#arrow').hidden=!!busy || colored || camera || meter.opening
  $('#prompt').style.opacity=1
  $('#result').hidden=!colored
  $('#hints').hidden=!!overlay && overlay!=='deck'
  for(const name of ['deck','how','photo','match']) $('#'+name).hidden=name!==overlay
  $('#back span').textContent=overlay || camera || meter.opening || meter.calibrating?'Back':'Quit'
  $('#format span').textContent=fmt?('Copy as '+['hex','rgb','oklch'][(fmt+1)%3]):'Copy as hex, rgb or oklch'
  $('#sound span').textContent=Sound.on?'Sound on':'Sound off'
  if(chip) {
    $('#value').textContent=display(chip)
    $('#value').classList.toggle('long',fmt!==0)
    $('#meta').textContent=number(chip.n)+' · '+chip.when
  }
  $('#actions').hidden=!!busy
  $('#camera span').textContent=camera || meter.opening?'Stop webcam':'Use webcam'
  $('#camera').classList.toggle('primary',!physical)
  $('#measure').classList.toggle('primary',physical)
  $('#measure').hidden=!physical
  $('#measure').textContent=white?'Set white':'Measure now'
  $('#measure').title='Space'
  $('#measure').style.order='-1'
  $('#screen').hidden=camera
  $('#open').hidden=camera
  let title,detail=''
  if(busy) title=pouring?'Got it':'Hold still'
  else if(meter.opening) title='Starting the webcam…'
  else if(white) {
    title=camera?'Fill the circle with white paper':'Hold white paper against the light sensor'
    detail=meter.needsWhite?'This sensor reads brightness. Calibrate it once with white paper.\nPress Space to flash red, green and blue.':'Press Space to set your white reference. Esc cancels.'
  } else if(camera) {
    title='Hold something up to the webcam'
    detail='Fill the center circle with one color and hold still.\nPress Space to scan now. The screen blinks once.'
  } else if(colored) title=''
  else if(physical) {
    title='Hold something against the top of the screen'
    detail='Press it flat by the light sensor where the screen glows.\n'+(meter.mode==='lux'?'The screen flashes red, green and blue.':'The screen blinks once, then shows its color.')
  }
  else {
    title='What color is it?'
    detail='Use the webcam to measure something in front of you,\nor pick a color from your screen or an image.'
  }
  $('h1').textContent=title
  $('#detail').textContent=detail
  updateStatus()
  if(overlay==='deck') drawDeck()
  if(overlay==='how') explain()
}
function reveal(hex,source,value) {
  hideToast()
  const fromScan=busy==='scan'
  busy='pour'
  closePage()
  light.target=hex
  light.start=performance.now()
  $('#progress i').style.transform='scaleX(1)'
  $('#progress i').style.background=hex
  $('#progress').hidden=!fromScan
  if(!fromScan) $('#prompt').style.opacity=0
  Sound.play('done')
  setTimeout(()=>{if(busy==='pour') $('#prompt').style.opacity=0},450)
  setTimeout(()=>{
    const date=new Date()
    const when=date.toLocaleDateString('en-US',{month:'short',day:'numeric'})+', '+date.toTimeString().slice(0,5)
    chip={hex,source,value,n:++serial,when}
    picks.push(chip)
    busy=''
    light.target=null
    meter.reset()
    render()
    copy(chip)
  },matchMedia('(prefers-reduced-motion:reduce)').matches?80:1250)
}
function copy(pick) {
  if(pick) bridge('copy:'+display(pick))
}
function drawDeck() {
  const cards=$('#cards')
  const capacity=Math.max(1,Math.min(7,Math.floor((innerWidth-50)/228)))
  const offset=Math.max(0,Math.min(selected-Math.floor(capacity/2),picks.length-capacity))
  cards.replaceChildren()
  picks.slice(offset,offset+capacity).forEach((p,i)=>{
    const index=i+offset
    const button=document.createElement('button')
    button.className='card'+(index===selected?' selected':'')
    button.innerHTML='<i></i><div><span></span><small></small></div>'
    button.querySelector('i').style.background=p.hex
    button.querySelector('span').textContent=display(p)
    button.querySelector('small').textContent=number(p.n)
    button.style.fontSize=[17,15,12][fmt]+'px'
    button.onclick=()=>{
      selected=index
      for(const card of cards.children) card.classList.toggle('selected',card===button)
    }
    button.ondblclick=()=>copy(p)
    cards.append(button)
  })
  $('#guide').classList.toggle('empty',!picks.length)
  $('#guide strong').textContent=picks.length?'Today: '+picks.length+' color'+(picks.length===1?'':'s'):'No colors yet. Press Esc to measure your first color.'
}
function explain() {
  const pick=picks.at(-1)
  const c=pick?.hex??'#DD3D4D'
  const captions=meter.sensorMode?
    ['The screen lights the object.', 'It reflects its own color.', 'The light sensor measures the reflection.']:
    ['The screen lights the object.', 'The webcam samples the center circle.', 'The app copies the color to your clipboard.']
  const articles=document.querySelectorAll('article')
  articles.forEach((a,i)=>a.querySelector('span').textContent=captions[i])
  const tile=articles[1].querySelector('div')
  tile.style.cssText='background:'+c+';box-shadow:0 14px 30px '+c+'47'
  articles[2].querySelector('div').textContent=Color.rgb(c).map((v,i)=>'RGB'[i]+'   '+String(v).padStart(3)).join('\n')
  $('#method').textContent=meter.sensorMode?
    (meter.sensorMode==='lux'?'Red, green and blue flashes measure brightness against white paper.':'A black blink measures room light so the app can subtract it.')+' Press W to calibrate with white paper. Press Space to scan. The camera stays off unless you choose it.':
    'The webcam turns on only when you choose it. Press W to calibrate with white paper. To keep the camera off, press E to match by eye, P for a screen pixel or I for an image.'
}
function closePage() {
  hideToast()
  if(overlay==='photo') $('#picture').width=0
  overlay=''
  meter.reset()
  render()
}
function page(name) {
  if(busy) return
  Sound.play('tick')
  if(overlay===name) return closePage()
  meter.abort()
  meter.stopCamera()
  closePage()
  overlay=name
  selected=picks.length-1
  render()
}
function back() {
  if(overlay) closePage()
  else if(busy==='scan' || meter.calibrating) {meter.abort(); busy='';render()}
  else if(meter.stream || meter.opening) {meter.stopCamera(); render()}
  else if(busy==='loading') {busy='';render()}
  else bridge('quit')
}
function camera() {
  if(meter.stream || meter.opening) {meter.stopCamera();render()}
  else {hideToast();meter.requestCamera()}
}
function desktop() {
  meter.abort()
  meter.stopCamera()
  busy='desktop'
  render()
  bridge('pick')
}
function openFile() {
  meter.stopCamera()
  render()
  $('#file').click()
}
async function photo(file) {
  if(!file || busy) return
  meter.abort()
  meter.stopCamera()
  busy='loading'
  render()
  try {
    if(!/^image\/(jpeg|png|webp|gif|bmp|avif)$/.test(file.type)) throw Error()
    const bitmap=await createImageBitmap(file)
    if(busy!=='loading') {bitmap.close();return}
    const canvas=$('#picture')
    canvas.width=bitmap.width
    canvas.height=bitmap.height
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.fillStyle='white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(bitmap,0,0)
    bitmap.close()
    busy=''
    if(overlay==='photo') overlay=''
    page('photo')
    samplePhoto()
  } catch {
    busy=''
    render()
    toast('Could not open this image. Try a PNG or JPEG.')
  }
}
function samplePhoto(event) {
  const canvas=$('#picture')
  const r=canvas.getBoundingClientRect()
  const x=event?Color.clamp((event.clientX-r.left)/r.width):.5
  const y=event?Color.clamp((event.clientY-r.top)/r.height):.5
  const pixel=canvas.getContext('2d').getImageData(Math.min(canvas.width-1,Math.floor(x*canvas.width)),Math.min(canvas.height-1,Math.floor(y*canvas.height)),1,1)
  const hex=Color.hex(Array.from(pixel.data.slice(0,3)))
  $('#photo output').textContent=hex
  $('#photo output').style.setProperty('--swatch',hex)
  return hex
}
$('#picture').onmousemove=samplePhoto
$('#picture').onclick=e=>reveal(samplePhoto(e),'image')
$('#file').onchange=e=>{photo(e.target.files[0]);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();photo(e.dataTransfer.files[0])}
document.onpaste=e=>photo(e.clipboardData.files[0])
const sliders=Array.from(document.querySelectorAll('#sliders input'))
function matchColor() {
  const [h,s,l]=sliders.map(el=>el.valueAsNumber)
  const a=(s/100)*Math.min(l,100-l)
  const channels=[0,8,4].map(n=>{
    const k=(n+h/30)%12
    return 2.55*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))
  })
  const hex=Color.hex(channels)
  const tracks=[
    'red, yellow, lime, cyan, blue, magenta, red',
    `hsl(${h} 0% ${l}%), hsl(${h} 100% ${l}%)`,
    `black, hsl(${h} ${s}% 50%), white`
  ]
  sliders.forEach((el,i)=>{
    el.style.background='linear-gradient(to right,'+tracks[i]+')'
    el.previousElementSibling.textContent=el.value+(i?'%':'°')
  })
  $('#match').style.background=hex
  $('#matchValue').textContent=hex
  return hex
}
for(const slider of sliders) slider.oninput=matchColor
const commands={
  back,camera,screen:desktop,open:openFile,measure:()=>meter.scan(),
  help:()=>page('how'),colors:()=>page('deck'),return:closePage,cancel:closePage,
  format:()=>{fmt=(fmt+1)%3;render();const p=overlay?picks[selected]:chip;if(p) copy(p);else toast(['Hex','RGB','OKLCH'][fmt]+' selected')},
  sound:()=>{Sound.on=!Sound.on;Sound.play('tick');render()},
  site:()=>bridge('home'),upstream:()=>bridge('about'),original:()=>bridge('about'),licenses:()=>bridge('licenses'),
  eye:()=>{page('match');matchColor();sliders[0].focus()},
  discard:closePage,useMatch:()=>reveal(matchColor(),'eye'),
  status:()=>meter.stream?camera():page('how'),value:()=>copy(chip)
}
for(const [id,fn] of Object.entries(commands)) $('#'+id).onclick=()=>{if(!busy) fn()}
window.onresize=()=>{if(overlay==='deck') drawDeck()}
document.onkeydown=e=>{
  if($('#notices').open) return
  const k=e.key.toLowerCase()
  if(e.altKey || e.repeat && !k.startsWith('arrow')) return
  if(k==='escape') return back()
  if(k==='q' || (e.ctrlKey && k==='w')) return bridge('quit')
  if(busy) return
  if(e.ctrlKey) {
    if(k==='c') {
      e.preventDefault()
      if(overlay==='match') copy({hex:matchColor()})
      else if(overlay!=='photo') copy(overlay?picks[selected]:chip)
    }
    return
  }
  if(k==='enter' && document.activeElement.matches('button:focus-visible') && !document.activeElement.matches('.card')) return
  if(k==='tab') return
  if(overlay==='match') {
    if(k==='enter') {e.preventDefault();commands.useMatch()}
    return
  }
  e.preventDefault()
  if(overlay==='photo') return
  if(['?','/','h'].includes(k)) return page('how')
  if(k==='d') return page('deck')
  if(k==='m') return commands.sound()
  if(overlay==='how') return
  if(k==='c') return commands.format()
  if(k==='f') return bridge('follow')
  if(k==='e') return commands.eye()
  if(overlay==='deck') {
    if(k==='enter') return copy(picks[selected])
    if(k==='arrowleft') selected--
    if(k==='arrowright') selected++
    if((k==='delete'||k==='backspace') && picks.length) {
      const [deleted]=picks.splice(selected,1)
      if(chip===deleted) chip=picks.at(-1)
      Sound.play('tick')
    }
    selected=Math.min(picks.length-1,Math.max(0,selected))
    drawDeck()
    return
  }
  if(k==='v') camera()
  if(k==='p') desktop()
  if(k==='i') openFile()
  if(k==='w' && meter.mode) {hideToast();meter.calibrating=!meter.calibrating;meter.reset();render()}
  if(k===' ') {
    if(meter.mode) meter.scan()
    else if(!meter.opening) desktop()
  }
}
function deactivate() {
  focused=false
  meter.enabled=false
  if(busy==='scan' || meter.stream || meter.opening) {
    meter.abort()
    meter.stopCamera()
    busy=''
    render()
  }
}
window.chrome.webview.addEventListener('message',({data:m})=>{
  switch(m.type) {
    case 'ready': meter.interval=m.interval; render(); break
    case 'licenses':
      $('#notices pre').textContent=m.text
      $('#notices').showModal()
      break
    case 'sensor': meter.sensor(m); updateStatus(); break
    case 'unavailable': meter.unavailable();break
    case 'authorized': meter.startCamera();break
    case 'blur': deactivate();break
    case 'focus': focused=true;meter.reset();meter.enabled=!busy && !overlay;break
    case 'copied': Sound.play('pop');toast('✓  Copied '+m.value); break
    case 'copyError': toast('Clipboard busy. Press Ctrl+C to try again.'); break
    case 'linkError': toast('Could not open the default browser.'); break
    case 'desktop':
      busy=''
      if(m.hex) reveal(m.hex,'desktop')
      else {render();if(m.failed) toast('Could not read the desktop. Try opening an image.')}
      break
  }
})
window.onpagehide=()=>meter.stopCamera()
render()
bridge('ready')
