// Port of the Metal light and color pour to a linear-light WebGL fragment shader.
function makeLight(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const light={bg:'#FFFFFF',target:null,start:0,near:0,paused:false,spectral:true}
  let program, uniforms={}, last=-100, previous='', prox=0
  if(gl) {
    const shader=(type,src)=>{
      const s=gl.createShader(type)
      gl.shaderSource(s,'#version 300 es\n'+src)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
      return s
    }
    program=gl.createProgram()
    gl.attachShader(program,shader(gl.VERTEX_SHADER,`
      void main() {
        vec2 p = vec2(gl_VertexID==1 ? 3. : -1.,gl_VertexID==2 ? 3. : -1.);
        gl_Position = vec4(p,0.,1.);
      }`))
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
      precision highp float;
      uniform vec2 size;
      uniform vec3 bg, pour;
      uniform float t, q, prox, white, spectral, scale;
      out vec4 result;
      float band(float r) {return exp(-r*r)+.18*exp(-r/2.2);}
      void main(){
        vec2 d=vec2(gl_FragCoord.x-size.x*.5,size.y-gl_FragCoord.y)/scale;
        float pulse=sin(t*6.283185/4.2);
        float halo=mix(70.+7.*pulse,92.+10.*pulse,white);
        float h=length(vec2(d.x/2.6,d.y));
        float g=mix(.5,1.4,white)*band(h/halo);
        g+=prox*3.6*band(h/(halo+prox*230.))*smoothstep(.9,1.9,h/halo);
        vec3 col=bg;
        if(q>=0.) {
          float th=atan(d.y,d.x);
          float rr=length(vec2(size.x*.5,size.y))/scale*1.12*(q*.97+.03);
          rr*=1.+.025*sin(5.*th+1.7*t)+.015*sin(9.*th-2.3*t);
          float edge=length(d)-rr;
          col=mix(bg,pour,clamp(.5-edge/1.5,0.,1.));
          g=(1.-q)*3.*band(h/160.)+2.6*pow(1.-q,1.5)*exp(-edge*edge/256.);
        }
        float a=clamp(g*3.,0.,1.);
        col=mix(col,(1.+g)*vec3(1.,.985,.95),a);
        // SDR clips the white lamp on a white background. Give the camera-off
        // start screen a soft spectrum at the edge of that clipped highlight.
        if(spectral>.5 && q<0.) {
          vec2 uv=d/vec2(410.,161.)/(1.+.045*pulse);
          float r=length(uv);
          vec3 tint=mix(vec3(.44,.75,1.),vec3(.84,.53,1.),smoothstep(-1.,-.25,uv.x));
          tint=mix(tint,vec3(1.,.49,.47),smoothstep(-.38,.22,uv.x));
          tint=mix(tint,vec3(1.,.81,.39),smoothstep(.1,.95,uv.x));
          float glow=exp(-pow(abs(r-.77)*2.25,2.))*.61+.18*exp(-r*r*.7);
          col=mix(vec3(1.),tint,glow*smoothstep(.18,.8,r));
        }
        vec3 rgb=mix(12.92*col,1.055*pow(max(col,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),col));
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
        result=vec4(rgb+noise/255.,1.);
      }`))
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    for(const key of ['size','bg','pour','t','q','prox','white','spectral','scale']) uniforms[key]=gl.getUniformLocation(program,key)
  }
  function draw(now) {
    requestAnimationFrame(draw)
    if(light.paused || document.hidden) return
    const {bg,target,start,near,spectral}=light
    const key=[innerWidth,innerHeight,bg,target,spectral,near].join()
    if(!target && key===previous && (reduced || (now-last<30 && Math.abs(near-prox)<.01))) return
    previous=key
    prox+=(near-prox)*(1-Math.exp(-(now-last)/150))
    last=now
    const f=Color.clamp((now-start)/1250), q=target ? (reduced ? 1 : f*f*(3-2*f)) : -1
    if(!gl || gl.isContextLost()) {
      canvas.style.background=spectral?'radial-gradient(ellipse 480px 220px at top,#fff 10%,#ffe3da88 55%,transparent),white':bg
      canvas.style.opacity=gl?.isContextLost()?0:1
      document.body.style.background=target||bg
      return
    }
    // The field is soft. Bound GPU work independently of DPI and keep text native.
    const ratio=Math.min(devicePixelRatio,1600/innerWidth,1080/innerHeight)
    const width=Math.round(innerWidth*ratio), height=Math.round(innerHeight*ratio)
    if(canvas.width!==width || canvas.height!==height) {
      canvas.width=width; canvas.height=height; gl.viewport(0,0,width,height)
    }
    gl.uniform2f(uniforms.size,width,height)
    gl.uniform3fv(uniforms.bg,Color.decode(bg))
    gl.uniform3fv(uniforms.pour,Color.decode(target||bg))
    gl.uniform1f(uniforms.t,reduced?0:now/1000)
    gl.uniform1f(uniforms.q,q)
    gl.uniform1f(uniforms.prox,prox)
    gl.uniform1f(uniforms.white,+(bg==='#FFFFFF'))
    gl.uniform1f(uniforms.spectral,+spectral)
    gl.uniform1f(uniforms.scale,ratio*Math.min(1.35,innerWidth/1150,innerHeight/820))
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  requestAnimationFrame(draw)
  return light
}
