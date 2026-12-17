const test=require('node:test')
const assert=require('node:assert/strict')
const color=require('../ui/color.js')

test('byte conversions and the original three clipboard formats',()=>{
  for(let i=0;i<256;i++) {
    const hex=color.hex([i,255-i,i])
    assert.equal(color.encode(color.decode(hex)),hex)
  }
  assert.equal(color.format('#D42E3F',0),'#D42E3F')
  assert.equal(color.format('#D42E3F',1),'rgb 212 46 63')
  assert.equal(color.format('#FF0000',2),'oklch(62.8% 0.258 29.2)')
  assert.ok(color.decode(color.ink('#FFFFFF'))[0]<.03)
  assert.ok(color.decode(color.ink('#000000'))[0]>.8)
})

test('CIE xyY to XYZ and paper-calibrated room subtraction',()=>{
  const ref=color.xyz({x:.3127,y:.329,lux:200})
  const dark=[3,5,7]
  const paper=ref.map((v,i)=>v+dark[i])
  const frames=[[paper,paper],[dark],[paper]]
  const {white}=color.scan('xyz',frames,null,true)
  assert.equal(color.scan('xyz',frames,white,false).hex,'#FFFFFF')
  const red=[.4124,.2126,.0193].map((v,i)=>200*v+dark[i])
  const result=color.rgb(color.scan('xyz',[[red],[dark],[red]],white,false).hex)
  assert.equal(result[0],255)
  assert.ok(result[1]<=1 && result[2]<=1)
})

test('brightness-only sensor uses its own red, green and blue white levels',()=>{
  const frames=values=>values.map(v=>[[v],[v]])
  const paper=frames([110,10,30,80,20,110])
  assert.throws(()=>color.scan('lux',paper,null,false),/white/)
  const {white}=color.scan('lux',paper,null,true)
  assert.deepEqual(white,[20,70,10])
  assert.equal(color.scan('lux',frames([80,10,10,80,10,80]),white,false).hex,'#00FF00')
})

test('camera uses the illuminated sample when ambient light dominates',()=>{
  const sample=color.decode('#1251AA')
  assert.equal(color.scan('camera',[[sample],[sample],[sample]],null,false).hex,'#1251AA')
  const lit=[.6,.2,.2],dark=[.1,.2,.2]
  assert.equal(color.scan('camera',[[lit],[dark],[lit]],null,false).hex,'#BC0000')
})

test('weak reflections, drift and missing readings produce no color',()=>{
  const scan=(a,b,c)=>color.scan('xyz',[[a],[b],[c]],[100,100,100],false)
  const room=[1,1,1], white=[100,100,100]
  assert.throws(()=>scan(room,room,room),/Nothing/)
  assert.throws(()=>scan(white,room,[50,50,50]),/moved/)
  assert.throws(()=>color.scan('xyz',[[white],[],[white]],white,false),/fresh/)
})
