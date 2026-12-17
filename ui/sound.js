// Short synthesized cues, with the same frequencies and envelopes as nocamera.
const Sound=(()=>{
  let ctx, rise
  const tau=2*Math.PI
  function mallet(t,f,d) {
    if(t<0) return 0
    const p=tau*f*t
    return Math.min(1,t/.003)*(Math.sin(p)*Math.exp(-t/d)+.32*Math.sin(p*3.93)*Math.exp(-t/(d*.35))+.08*Math.sin(p*9.2)*Math.exp(-t/(d*.12)))
  }
  const notes=[1046.5,1318.5,1568,2093]
  const sounds={
    tick:[.08,t=>.09*mallet(t,2637,.02)],
    lock:[.5,t=>.2*(mallet(t,1318.5,.12)+.8*mallet(t-.06,1975.5,.14))],
    blink:[.3,t=>.4*Math.sin(tau*(170*t-300*t*t))*Math.exp(-t/.06)*Math.min(1,t/.004)],
    pop:[.12,t=>.17*Math.sin(tau*(600*t+8000*t*t))*Math.exp(-t/.03)*Math.min(1,t/.002)],
    fail:[.6,t=>.16*(mallet(t,880,.15)+mallet(t-.12,698.5,.2))],
    done:[1.6,t=>notes.reduce((s,f,i)=>s+.17*mallet(t-i*.07,f,.45),0)],
    rise:[2,t=>{
      const k=tau*220*(1.9/Math.LN2)*(2**(t/1.9)-1)
      return .035*Math.min(1,t/.35,Math.max(0,(1.95-t)/.15))*(1+.12*Math.sin(tau*5*t))*(Math.sin(k)+.5*Math.sin(1.5*k)+.35*Math.sin(2*k))
    }]
  }
  const cache={}
  return {
    on:true,
    stop(){rise?.stop(); rise=null},
    play(key) {
      if(!this.on || !window.AudioContext) return
      ctx??=new AudioContext()
      if(ctx.state==='suspended') ctx.resume()
      if(!cache[key]) {
        const [duration,fn]=sounds[key]
        const buffer=ctx.createBuffer(1,Math.round(duration*48000),48000)
        const samples=buffer.getChannelData(0)
        for(let i=0;i<samples.length;i++) samples[i]=.7*fn(i/48000)
        cache[key]=buffer
      }
      const node=ctx.createBufferSource()
      node.buffer=cache[key]
      node.connect(ctx.destination)
      node.start()
      if(key==='rise') rise=node
    }
  }
})()
