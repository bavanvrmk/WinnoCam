// Sensor timing is driven by fresh readings. A stale value cannot be used
// for multiple illumination phases, even if the UI is rendering at 120 Hz.
class Meter {
  mode=null
  sensorMode=null
  interval=32
  current=null
  room=null
  near=[]
  cooldown=0
  calibrating=false
  enabled=true
  cameraId=0
  stream=null
  opening=false
  run=null
  constructor(video,events) {
    this.video=video
    this.events=events
    this.sample=document.createElement('canvas')
    this.sample.width=this.sample.height=32
    this.ctx=this.sample.getContext('2d',{willReadFrequently:true})
  }
  get reference() {
    try { return JSON.parse(localStorage.getItem('white-'+this.mode)) }
    catch { return null }
  }
  get needsWhite() {return this.mode==='lux' && !this.reference}
  reset() {
    this.room=null
    this.near=[]
    this.cooldown=performance.now()+1100
    this.events.approach(0)
  }
  sensor(reading) {
    const mode=reading.x>0 && reading.y>0?'xyz':'lux'
    if(!this.sensorMode || (mode==='xyz' && this.sensorMode==='lux' && !this.run)) {
      this.sensorMode=mode
      if(!this.stream && !this.opening) {
        this.mode=mode
        this.reset()
        this.events.update()
      }
    }
    this.current=reading
    if(this.mode==='camera' || this.opening || reading.age>Math.max(800,2*this.interval)) return
    const v=this.mode==='xyz'?Color.xyz(reading) || (reading.lux===0?[0,0,0]:null):[reading.lux]
    if(!v) return
    if(this.run) this.collect(v,performance.now()-reading.age)
    else if(this.enabled && !this.needsWhite) this.watch(reading.lux)
  }
  watch(lux) {
    const now=performance.now()
    if(this.room==null) this.room=lux
    const diff=Math.abs(lux-this.room)
    const threshold=lux>this.room?Math.max(10,.8*this.room):Math.max(12,.55*this.room)
    this.events.approach(Color.clamp((diff/threshold-.15)/.85))
    if(diff<threshold || now<this.cooldown) {
      this.near=[]
      this.room+=.08*(lux-this.room)
      return
    }
    this.near.push({lux,now})
    this.near=this.near.filter(p=>now-p.now<800)
    const ys=this.near.map(p=>p.lux)
    if(ys.length>=3 && now-this.near[0].now>220 &&
      Math.max(...ys)-Math.min(...ys)<Math.max(3,lux*.15)) this.scan()
  }
  unavailable() {
    this.sensorMode=null
    this.current=null
    if(this.mode!=='camera') {
      this.abort()
      this.mode=null
      this.events.update()
    }
  }
  requestCamera() {
    this.opening=true
    this.calibrating=false
    this.events.update()
    this.openTimer=setTimeout(()=>this.cameraError('The webcam did not respond'),15000)
    bridge('camera')
  }
  async startCamera() {
    if(!this.opening) return
    const id=++this.cameraId
    try {
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{
        facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}
      }})
      if(id!==this.cameraId) { media.getTracks().forEach(t=>t.stop()); return }
      this.stream=media
      this.video.srcObject=media
      media.getVideoTracks()[0].onended=()=>this.cameraError('The webcam disconnected')
      await this.video.play()
      if(id!==this.cameraId) return
      clearTimeout(this.openTimer)
      this.mode='camera'
      this.opening=false
      this.reset()
      this.events.update()
      this.idleTimer=setTimeout(()=>{
        this.cameraError('Webcam turned off after one minute')
      },60000)
      this.cameraFrame(id)
    } catch(err) {
      if(id===this.cameraId) this.cameraError(err.name==='NotAllowedError'?
        'Allow desktop camera access in Windows Settings':'Webcam unavailable. Check its shutter or try another source.')
    }
  }
  cameraError(message) {
    this.abort()
    this.stopCamera()
    this.events.update()
    this.events.message(message)
  }
  stopCamera() {
    if(!this.stream && !this.opening) return
    ++this.cameraId
    clearTimeout(this.openTimer)
    clearTimeout(this.idleTimer)
    this.opening=false
    this.stream?.getTracks().forEach(t=>t.stop())
    this.stream=null
    this.video.srcObject=null
    this.ctx.clearRect(0,0,32,32)
    this.mode=this.sensorMode
    this.calibrating=false
    this.reset()
    bridge('stop')
  }
  cameraFrame(id) {
    const frame=()=>{
      if(id!==this.cameraId) return
      const {videoWidth:w,videoHeight:h}=this.video
      if(w && h) {
        // The preview is square and center-cropped. Sample inside its reticle.
        const span=Math.min(w,h)*.13
        this.ctx.drawImage(this.video,(w-span)/2,(h-span)/2,span,span,0,0,32,32)
        const data=this.ctx.getImageData(0,0,32,32).data
        const sums=[0,0,0]
        let sumSq=0
        for(let j=0;j<data.length;j+=4) for(let i=0;i<3;i++) {
          const v=data[j+i]/255
          sums[i]+=v/1024
          sumSq+=v*v/1024
        }
        const v=sums.map(Color.linear)
        if(this.run) this.collect(v,performance.now())
        else if(this.enabled) {
          const spread=Math.sqrt(Math.max(0,sumSq-sums.reduce((s,c)=>s+c*c,0)))
          this.events.live(Color.encode(v))
          const now=performance.now()
          if(now<this.cooldown || !this.room) this.room=sums
          const change=Math.max(...sums.map((x,i)=>Math.abs(x-this.room[i])))
          this.events.approach(Color.clamp(change*3))
          if(spread<.09 && change>.14 && Math.max(...sums)>.1) {
            this.near.push({sums,now})
            this.near=this.near.filter(p=>now-p.now<950)
            if(now-this.near[0].now>650 && this.near.every(p=>p.sums.every((v,i)=>Math.abs(v-sums[i])<.04))) this.scan()
          } else this.near=[]
        }
      }
      if(id===this.cameraId) this.video.requestVideoFrameCallback(frame)
    }
    this.video.requestVideoFrameCallback(frame)
  }
  collect(v,time) {
    const r=this.run
    if(r.step<0 || time<r.since+Math.min(240,r.duration*.5)) return
    r.samples[r.step].push({time,v})
  }
  scan() {
    if(!this.mode || this.run || !this.enabled || this.opening) return
    if(this.needsWhite) this.calibrating=true
    if(this.stream) clearTimeout(this.idleTimer)
    const lux=this.mode==='lux'
    const colors=lux?['#ffffff','#000000','#ff0000','#00ff00','#0000ff','#ffffff']:['#ffffff','#000000','#ffffff']
    const labels=lux?['Lighting it','Reading the room','Reading red','Reading green','Reading blue','Checking the light']:['Lighting it','Reading the room','Reading its color']
    const min=this.mode==='camera'?0:Math.min(3200,this.interval*2+180)
    const times=colors.map((_,i)=>Math.max(min,lux?650:i===0?550:450))
    const total=450+times.reduce((a,b)=>a+b,0)
    const r=this.run={step:-1,since:performance.now(),duration:450,samples:colors.map(()=>[])}
    const reference=this.reference
    this.events.begin(this.calibrating)
    Sound.play('lock')
    Sound.play('rise')
    let elapsed=0
    const tick=now=>{
      if(this.run!==r) return
      const age=now-r.since
      this.events.progress((elapsed+Math.min(r.duration,Math.max(0,age)))/total)
      if(age>=r.duration) {
        if(r.step>=0 && !r.samples[r.step].length) {
          if(age<r.duration+Math.max(700,min)) return requestAnimationFrame(tick)
          return this.fail('No fresh reading')
        }
        elapsed+=r.duration
        if(++r.step===times.length) {
          const frames=r.samples.map(list=>{
            const end=list.at(-1).time
            return list.filter(p=>end-p.time<=200).map(p=>p.v)
          })
          try {
            const result=Color.scan(this.mode,frames,reference,this.calibrating)
            if(result.white) localStorage.setItem('white-'+this.mode,JSON.stringify(result.white))
            const source=this.mode
            this.abort()
            this.stopCamera()
            this.events.finish(result,source)
          } catch(err) { this.fail(err.message) }
          return
        }
        r.since=now
        r.duration=times[r.step]
        this.events.step(colors[r.step],labels[r.step])
        if(r.step>0) Sound.play(r.step===1?'blink':'tick')
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }
  fail(message) {
    this.abort()
    this.stopCamera()
    Sound.play('fail')
    this.events.update()
    this.events.message(message+' · '+(message==='No fresh reading'?'Try another source':'Hold still in brighter light and try again'))
  }
  abort() {
    if(this.stream && this.run) this.stopCamera()
    this.run=null
    this.calibrating=false
    this.reset()
    Sound.stop()
  }
}
