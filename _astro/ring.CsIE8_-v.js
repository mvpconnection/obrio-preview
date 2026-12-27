var e=Object.defineProperty,t=((t,n)=>{let r=Object.setPrototypeOf({},null);for(var i in t)e(r,i,{get:t[i],enumerable:!0});return e(r,Symbol.toStringTag,{value:`Module`}),Object.preventExtensions(r)})({BladeRing:()=>o}),n={blades:96,inner:.46,center:(e,t)=>[e/2,t/2],radius:(e,t)=>Math.min(e,t)*.45,tilt:[-.32,.36],width:.33,pitch:1.08,twist:-.6,sweep:.42,wave:.32,fold:[.5,1],reach:.13,light:[-.55,.62,.56],exposure:1.3,spin:0,matched:[],still:!1},r=`
precision highp float;
attribute vec2 aUv;
attribute float aIdx;
attribute float aSel;
uniform float uN, uTime, uIntro, uSpin, uInner, uWidth, uPitch, uTwist, uSweep, uWave, uReach;
uniform vec2 uRes, uCenter, uTilt;
uniform float uRadius;
varying vec3 vNormal;
varying vec2 vUv;
varying float vSel;
const float TAU = 6.28318530718;

vec3 blade(float u, float v, float a, float k) {
  // A matched blade is the same blade made longer: q runs past 1, so it keeps
  // exactly the curvature of its neighbours and slides out cleanly between them.
  float q = u * (1.0 + aSel * uReach / (1.0 - uInner));
  float r = mix(uInner * 0.9, mix(uInner, 1.0, q), k);
  float ang = a + uSweep * q * q * k;
  float ripple = sin(a * 3.0 - uTime * 0.55) * 0.5 + sin(a * 5.0 + uTime * 0.35) * 0.28;
  float pitch = uPitch + uTwist * q + uWave * ripple * (0.35 + q);
  pitch = mix(1.5, pitch, k);
  float w = uWidth * mix(0.52, 1.0, q);
  float t = max(0.0, (u - 0.88) / 0.12);
  w *= mix(1.0, sqrt(max(0.0, 1.0 - t * t)), min(1.0, aSel));
  vec3 er = vec3(cos(ang), sin(ang), 0.0);
  vec3 et = vec3(-er.y, er.x, 0.0);
  return er * r + (et * cos(pitch) + vec3(0.0, 0.0, 1.0) * sin(pitch)) * v * w;
}

vec3 turn(vec3 p) {
  float cx = cos(uTilt.x), sx = sin(uTilt.x), cy = cos(uTilt.y), sy = sin(uTilt.y);
  p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);
  return vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
}

void main() {
  float a = aIdx / uN * TAU + uSpin;
  float order = aIdx / uN;
  float k = clamp(uIntro * 1.9 - order * 0.9, 0.0, 1.0);
  k = 1.0 - pow(1.0 - k, 3.0);
  float u = aUv.x, v = aUv.y;
  vec3 p = blade(u, v, a, k);
  vec3 du = blade(u * 0.86 + 0.01, v, a, k) - blade(u * 0.86, v, a, k);
  vec3 dv = blade(u * 0.86, v + 0.01, a, k) - blade(u * 0.86, v, a, k);
  vNormal = turn(normalize(cross(du, dv)));
  p = turn(p);
  float s = 3.6 / (3.6 - p.z);
  vec2 px = uCenter + p.xy * uRadius * s * vec2(1.0, -1.0);
  vec2 clip = px / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, -p.z * 0.4, 1.0);
  vUv = aUv;
  vSel = aSel;
}`,i=`
precision highp float;
varying vec3 vNormal;
varying vec2 vUv;
varying float vSel;
uniform vec3 uLight;
uniform vec2 uFold;
uniform float uExposure;

vec3 ramp(float t) {
  vec3 c0 = vec3(0.035, 0.120, 0.090);
  vec3 c1 = vec3(0.045, 0.265, 0.198);
  vec3 c2 = vec3(0.071, 0.420, 0.314);
  vec3 c3 = vec3(0.270, 0.620, 0.400);
  vec3 c4 = vec3(0.773, 0.933, 0.541);
  vec3 c5 = vec3(0.945, 0.985, 0.860);
  vec3 c = mix(c0, c1, smoothstep(0.00, 0.22, t));
  c = mix(c, c2, smoothstep(0.18, 0.46, t));
  c = mix(c, c3, smoothstep(0.44, 0.70, t));
  c = mix(c, c4, smoothstep(0.66, 0.90, t));
  return mix(c, c5, smoothstep(0.90, 1.08, t));
}

void main() {
  vec3 n = normalize(vNormal);
  if (n.z < 0.0) n = -n;
  vec3 l = normalize(uLight);
  float d = dot(n, l);
  float wrap = d * 0.5 + 0.5;
  float v = vUv.y + 0.5;
  // Each pleat falls into shadow where the next one covers it.
  float fold = smoothstep(uFold.x, uFold.y, v);
  float tone = pow(wrap, 2.4) * mix(0.28, 1.0, fold);
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  tone += pow(max(dot(n, h), 0.0), 18.0) * 0.26 * fold;
  tone += smoothstep(0.90, 1.0, v) * 0.10 * wrap;
  tone *= mix(0.62, 1.05, smoothstep(0.0, 0.85, vUv.x));
  // Soft shoulder: highlights settle into lime instead of clipping to white.
  tone *= uExposure;
  tone = tone < 0.6 ? tone : 0.6 + (1.0 - exp(-(tone - 0.6) * 1.9)) * 0.42;
  vec3 c = ramp(tone);
  vec3 lit = mix(vec3(0.60, 0.80, 0.36), vec3(0.80, 0.96, 0.57), smoothstep(0.0, 0.9, vUv.x + v * 0.3));
  lit = mix(lit * 0.72, lit, smoothstep(0.0, 0.4, v));
  c = mix(c, lit, clamp(vSel * 2.4, 0.0, 1.0) * smoothstep(-0.05, 0.3, vUv.x));
  gl_FragColor = vec4(c, 1.0);
}`,a=e=>1-(1-e)**4,o=class{canvas;opts;ok;gl;ext;u={};selBuf;sel;selTarget;indexCount=0;w=0;h=0;raf=0;last=0;time=0;intro=0;introStart=-1;energy=0;spinNow;spinTarget;pointer=[0,0];pointerNow=[0,0];visible=!0;reduced=matchMedia(`(prefers-reduced-motion: reduce)`);constructor(e,t={}){this.canvas=e,this.opts={...n,...t},this.sel=new Float32Array(this.opts.blades),this.selTarget=new Float32Array(this.opts.blades),this.spinNow=this.spinTarget=this.opts.spin,this.ok=this.setup(),this.ok&&(new ResizeObserver(()=>this.resize()).observe(e),new IntersectionObserver(([e])=>{this.visible=e.isIntersecting,this.visible&&this.wake(1)}).observe(e),document.addEventListener(`visibilitychange`,()=>!document.hidden&&this.wake(.4)),this.canvas.addEventListener(`webglcontextlost`,e=>e.preventDefault()),this.canvas.addEventListener(`webglcontextrestored`,()=>{this.setup(),this.resize()}),this.resize())}start(){this.ok&&(this.opts.still||this.reduced.matches?(this.intro=1,this.match(this.opts.matched),this.sel.set(this.selTarget),this.wake(.01)):(this.introStart=performance.now(),this.wake(1),setTimeout(()=>this.match(this.opts.matched),1150)))}match(e,t=1){this.selTarget.fill(0);for(let n of e)this.selTarget[n]=t;this.wake(.5)}emphasize(e,t=.62){for(let n of this.opts.matched)this.selTarget[n]=n===e?1.25:t;this.wake(.5)}pointTo(e,t){let n=(t-(e/this.opts.blades*Math.PI*2+this.opts.sweep)-this.spinTarget)%(Math.PI*2);n>Math.PI&&(n-=Math.PI*2),n<-Math.PI&&(n+=Math.PI*2),this.spinTarget+=n,this.reduced.matches&&(this.spinNow=this.spinTarget),this.wake(.8)}look(e,t){this.reduced.matches||(this.pointer=[e,t],this.wake(.75))}follow(e){matchMedia(`(hover: hover)`).matches?e.addEventListener(`pointermove`,e=>{let{clientX:t,clientY:n}=e;this.look(t/innerWidth*2-1,n/innerHeight*2-1)},{passive:!0}):addEventListener(`scroll`,()=>{let{top:e,height:t}=this.canvas.getBoundingClientRect();this.look(0,Math.max(-1,Math.min(1,(e+t/2)/innerHeight-.5)))},{passive:!0})}wake(e=1){this.ok&&(this.energy=Math.max(this.energy,e),!this.raf&&this.visible&&!document.hidden&&(this.last=performance.now(),this.raf=requestAnimationFrame(this.tick)))}tilt(){let[e,t]=this.opts.tilt;return[e-this.pointerNow[1]*.09,t+this.pointerNow[0]*.12]}tick=e=>{this.raf=0;let t=Math.min(.05,(e-this.last)/1e3);if(this.last=e,this.introStart>=0){let t=Math.min(1,(e-this.introStart)/2300);this.intro=a(t)*.35+t*.65,this.energy=1,t===1&&(this.introStart=-1)}let n=1-Math.exp(-t*3.4),r=0;this.spinNow+=(this.spinTarget-this.spinNow)*n,r+=Math.abs(this.spinTarget-this.spinNow)*4;for(let e of[0,1]){let t=this.pointer[e]-this.pointerNow[e];this.pointerNow[e]+=t*n,r+=Math.abs(t)}let i=this.reduced.matches;for(let e=0;e<this.sel.length;e++){let n=this.selTarget[e]-this.sel[e];n!==0&&(this.sel[e]=i||Math.abs(n)<.002?this.selTarget[e]:this.sel[e]+n*(1-Math.exp(-t*5)),r+=Math.abs(n))}this.energy*=Math.exp(-t/3.2),i||(this.time+=t*Math.min(1,this.energy*1.6)),this.draw(),(this.energy>.02||r>.004)&&this.visible&&!document.hidden&&(this.raf=requestAnimationFrame(this.tick))};setup(){let e=this.canvas.getContext(`webgl`,{antialias:!0,alpha:!0,premultipliedAlpha:!0}),t=e?.getExtension(`ANGLE_instanced_arrays`);if(!e||!t)return!1;this.gl=e,this.ext=t;let n=e.createProgram();for(let[t,a]of[[e.VERTEX_SHADER,r],[e.FRAGMENT_SHADER,i]]){let r=e.createShader(t);if(e.shaderSource(r,a),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS))return console.error(e.getShaderInfoLog(r)),!1;e.attachShader(n,r)}e.linkProgram(n),e.useProgram(n);let a=[],o=[];for(let e=0;e<=4;e++)for(let t=0;t<=30;t++)a.push(1-(1-t/30)**1.7,e/4-.5);for(let e=0;e<4;e++)for(let t=0;t<30;t++){let n=e*31+t;o.push(n,n+1,n+30+1,n+1,n+30+2,n+30+1)}this.indexCount=o.length;let s=(r,i,a,o,s)=>{let c=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,c),e.bufferData(e.ARRAY_BUFFER,a,s);let l=e.getAttribLocation(n,r);return e.enableVertexAttribArray(l),e.vertexAttribPointer(l,i,e.FLOAT,!1,0,0),t.vertexAttribDivisorANGLE(l,o),c};s(`aUv`,2,new Float32Array(a),0,e.STATIC_DRAW),s(`aIdx`,1,Float32Array.from({length:this.opts.blades},(e,t)=>t),1,e.STATIC_DRAW),this.selBuf=s(`aSel`,1,this.sel,1,e.DYNAMIC_DRAW),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ELEMENT_ARRAY_BUFFER,new Uint16Array(o),e.STATIC_DRAW);let c=e.getProgramParameter(n,e.ACTIVE_UNIFORMS);for(let t=0;t<c;t++){let r=e.getActiveUniform(n,t).name;this.u[r]=e.getUniformLocation(n,r)}return e.enable(e.DEPTH_TEST),e.clearColor(0,0,0,0),!0}resize(){let{clientWidth:e,clientHeight:t}=this.canvas;if(!e||!t)return;let n=Math.min(2,devicePixelRatio||1);this.w=e,this.h=t,this.canvas.width=Math.round(e*n),this.canvas.height=Math.round(t*n),this.gl.viewport(0,0,this.canvas.width,this.canvas.height),this.draw()}draw(){let{gl:e,u:t,opts:n}=this;if(!this.w||this.intro===0&&this.introStart<0)return;e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT);let[r,i]=this.tilt();e.uniform1f(t.uN,n.blades),e.uniform1f(t.uTime,this.time),e.uniform1f(t.uIntro,this.intro),e.uniform1f(t.uSpin,this.spinNow-(1-this.intro)*.9),e.uniform1f(t.uInner,n.inner),e.uniform1f(t.uWidth,n.width),e.uniform1f(t.uPitch,n.pitch),e.uniform1f(t.uTwist,n.twist),e.uniform1f(t.uSweep,n.sweep),e.uniform1f(t.uWave,n.wave),e.uniform1f(t.uReach,n.reach),e.uniform2f(t.uFold,n.fold[0],n.fold[1]),e.uniform2f(t.uRes,this.w,this.h),e.uniform2f(t.uCenter,...n.center(this.w,this.h)),e.uniform2f(t.uTilt,r,i),e.uniform1f(t.uRadius,n.radius(this.w,this.h)),e.uniform3f(t.uLight,n.light[0]+this.pointerNow[0]*.35,n.light[1]-this.pointerNow[1]*.35,n.light[2]),e.uniform1f(t.uExposure,n.exposure),e.bindBuffer(e.ARRAY_BUFFER,this.selBuf),e.bufferSubData(e.ARRAY_BUFFER,0,this.sel),this.ext.drawElementsInstancedANGLE(e.TRIANGLES,this.indexCount,e.UNSIGNED_SHORT,0,n.blades)}};export{t as n,o as t};