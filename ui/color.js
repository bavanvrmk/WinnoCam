// Linear-light math and OKLab conversions adapted from os6/nocamera.
const Color = (() => {
  const clamp = x => Math.max(0, Math.min(1, x))
  const linear = x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4
  const gamma = x => x <= .0031308 ? 12.92*clamp(x) : 1.055*clamp(x)**(1/2.4)-.055
  const rgb = hex => hex.slice(1).match(/../g).map(x => parseInt(x,16))
  const decode = hex => rgb(hex).map(v => linear(v/255))
  const hex = bytes => '#' + bytes.map(v => Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase()
  const encode = values => hex(values.map(x => 255*gamma(x)))
  const luma = ([r,g,b]) => .2126*r+.7152*g+.0722*b
  function lab([r,g,b]) {
    const l = Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b)
    const m = Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b)
    const s = Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
    return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]
  }
  function fromLab(L,a,b) {
    const l=(L+.3963377774*a+.2158037573*b)**3, m=(L-.1055613458*a-.0638541728*b)**3, s=(L-.0894841775*a-1.291485548*b)**3
    return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(clamp)
  }
  function ink(c) {
    const values=decode(c), [L,a,b]=lab(values), C=Math.hypot(a,b), y=luma(values)
    const dk=Math.min(.75,.09/C), lt=Math.min(.3,.03/C)
    const dark=fromLab(Math.max(.2,Math.min(.3,L-.5)),dk*a,dk*b), light=fromLab(.975,lt*a,lt*b)
    return encode((y+.05)**2 >= (luma(dark)+.05)*(luma(light)+.05) ? dark : light)
  }
  function format(c,index) {
    if (!index) return c
    if (index===1) return 'rgb '+rgb(c).join(' ')
    const [L,a,b]=lab(decode(c)), h=(Math.atan2(b,a)*180/Math.PI+360)%360
    return `oklch(${(100*L).toFixed(1)}% ${Math.hypot(a,b).toFixed(3)} ${h.toFixed(1)})`
  }
  function mean(list) {
    if (!list.length) throw Error('No fresh reading')
    return list[0].map((_,i) => list.reduce((s,v) => s+v[i],0)/list.length)
  }
  const xyz = ({x,y,lux}) => y>0 ? [x*lux/y,lux,(1-x-y)*lux/y] : null
  function scan(mode, samples, white, calibrate) {
    const frames = samples.map(mean)
    const first=frames[0], last=frames.at(-1), lit=mean([first,last]), dark=frames[1]
    const delta=lit.map((v,i)=>Math.max(0,v-dark[i]))
    let value=delta
    if (mode==='lux') {
      if (!white && !calibrate) throw Error('Set white first')
      value=frames.slice(2,5).map(v=>Math.max(0,v[0]-dark[0]))
    }
    // A camera can see the object in room light alone. Subtract only when
    // the screen contributes enough to overcome exposure compensation.
    if (mode==='camera' && luma(delta)<.16*luma(lit)) value=lit
    const axis=mode==='xyz'?1:0
    const drift=mode==='camera'
      ? Math.max(...first.map((v,i)=>Math.abs(v-last[i])))/Math.max(.06,...lit)
      : Math.abs(first[axis]-last[axis])/Math.max(.01,delta[axis])
    if (mode==='camera' ? Math.max(...lit)<.003 : delta[axis]<.6) throw Error('Nothing came back')
    if (drift>.3) throw Error('It moved')
    if (calibrate) {
      if (Math.min(...value)<(mode==='camera'?.025:.3) ||
          (mode==='camera' && Math.min(...value)<.4*Math.max(...value))) throw Error('Try white paper')
      return {white:value}
    }
    // Without a paper reference, xy gives hue but no reflectance scale.
    if (!white && mode==='xyz') white=[.95047,1,1.08883].map(n=>n*lit[1])
    const normalized=value.map((v,i)=>v/(white?.[i]??1))
    const top=Math.max(1,...normalized)
    let out=normalized.map(v=>v/top)
    if (mode==='xyz') {
      const [X,Y,Z]=[out[0]*.95047,out[1],out[2]*1.08883]
      out=[3.2406*X-1.5372*Y-.4986*Z,-.9689*X+1.8758*Y+.0415*Z,.0557*X-.204*Y+1.057*Z]
    }
    return {hex:encode(out),value}
  }
  return {clamp,linear,encode,decode,hex,rgb,ink,format,xyz,scan,mean}
})()
if (typeof module!=='undefined') module.exports=Color
