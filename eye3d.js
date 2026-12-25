// The eye in 3D: a ball of dark glass behind two metal lids, drawn by the graphics chip. No library, no pictures.
// eye3d(canvas, {rings}) gives {draw(state), size(w, h, ratio), stop()} or null when the browser can't. Then the flat eye stays.
//   state: t seconds, x and y where it looks (-1 to 1), open 0 to 1, far = distance of the camera, cx and cy = where the eye sits, zoom, busy 0 or 1, tint [r, g, b]
(function (root) {
  'use strict';
  const FRAG = `#version 300 es
precision highp float;
uniform vec2 size,look,at; uniform float t,open,far,zoom,busy,rings; uniform vec3 tint; out vec4 o;
float hash(float n){return fract(sin(n*91.345)*47453.5453);}
float wave(float x,float seed){float i=floor(x),f=fract(x);return mix(hash(i+seed),hash(i+1.+seed),f*f*(3.-2.*f));}
mat3 turn(float yaw,float pitch){float a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch);return mat3(a,0,-b,0,1,0,b,0,a)*mat3(1,0,0,0,c,d,0,-d,c);}
// How far along the ray a ball is, and how close to its rim, for soft edges.
vec2 ball(vec3 p,vec3 d,float r){float b=dot(p,d),h=r*r-(dot(p,p)-b*b);return vec2(-b-sqrt(max(h,0.)),h);}
float line(float d,float w,float px){return 1.-smoothstep(w,w+px*1.5,abs(d));}
// A window of light, mirrored in the glass.
float window(vec3 r,vec3 c,vec2 s){vec3 u=normalize(cross(vec3(0,1,0),c)),v=cross(c,u);vec2 q=vec2(dot(r,u),dot(r,v))/max(dot(r,c),.01);vec2 e=smoothstep(s,s*.72,abs(q));return dot(r,c)>0.?e.x*e.y:0.;}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*size)/min(size.x,size.y)*zoom-at; float px=zoom/min(size.x,size.y)*far/1.7;
  mat3 cam=turn(look.x*-.16*rings,look.y*.10*rings-.06*rings); vec3 p=cam*vec3(0,0,far),d=cam*normalize(vec3(uv,-1.7)); vec3 col=vec3(0); float a=0.,hit=1e5;
  // The floor of light points under it.
  if(rings>0.&&d.y<-.01){float k=(-1.75-p.y)/d.y;vec3 q=p+d*k;vec2 g=q.xz/.42,c=fract(g)-.5;float w=length(fwidth(g));float dot_=1.-smoothstep(.045,.045+w,length(c));col+=tint*dot_*.55*exp(-length(q.xz)*.2)*smoothstep(.55,.1,w);}
  // The lids: a slightly bigger ball with an almond cut out of it.
  vec2 L=ball(p,d,1.08); float rim=smoothstep(0.,px*3.,L.y);
  if(L.y>0.){
    vec3 h=p+d*L.x,n=h/1.08; float w=1.-pow(abs(h.x)/1.02,2.2),up=.66*open*w,lo=-.52*open*w,in_=min(up-h.y,h.y-lo); if(w<=0.)in_=-1.; hit=L.x; a=rim;
    vec3 key=normalize(vec3(-.5,.9,.7)); vec3 r=reflect(d,n);
    float seam=line(abs(h.y)-.80,.004,px)+line(abs(h.x)-.86,.004,px)*step(abs(h.y),.80);
    vec3 lid=vec3(.030,.036,.046)*(.35+1.5*max(dot(n,key),0.))+vec3(.55,.68,.8)*pow(max(dot(r,key),0.),26.)*.42+tint*pow(1.-max(dot(n,-d),0.),3.2)*.5; lid*=1.-.6*min(seam,1.);
    lid+=tint*(exp(-abs(in_)*(rings>0.?46.:20.))*.95+exp(-abs(in_)*11.)*.20)*(rings>0.?1.:1.5)*(.75+.25*sin(t*2.));
    vec2 B=ball(p,d,1.); vec3 eye=lid;
    if(B.y>0.){
      vec3 s=p+d*B.x,m=s; mat3 g=turn(look.x*.52,-look.y*.36); vec3 q=transpose(g)*m,e=transpose(g)*refract(d,m,.74); // light bends on its way in, so the iris has depth
      float k=(.70-q.z)/min(e.z,-.05); vec2 i=(q+e*k).xy; float R=length(i),A=atan(i.y,i.x),pup=.205+.02*sin(t*1.9)+busy*.03*sin(t*9.); float P=px*1.3;
      vec3 white=vec3(.040,.050,.064)*(.35+1.3*max(dot(m,key),0.));
      float fib=wave(A*19.+wave(R*9.,3.)*2.,1.)*.6+wave(A*47.,7.)*.4; float y=clamp((R-pup)/(.60-pup),0.,1.);
      vec3 iris=tint*(.10+.95*pow(fib,1.7)*(1.-y*.55))*(.55+.6*exp(-pow((y-.18)*4.,2.)));
      float sp=t*(.25+busy*2.2); if(rings>0.){iris+=tint*line(R-.47,.010,P)*step(.32,fract(A*.95493+sp*.5))*.9; iris+=tint*line(R-.525,.006,P)*step(.5,fract(A*7.6394-sp))*.6;} else iris=tint*(.42+.25*y)+tint*line(R-.52,.035,P)*step(.25,fract(A*.31831+sp*.5))*.8; // small: fewer details iris+=vec3(1)*line(R-pup-.012,.006,P)*.75; iris*=smoothstep(.62,.55,R);
      vec3 inside=mix(vec3(0),iris,smoothstep(pup-P,pup+P,R)); inside+=tint*exp(-R*R*160.)*(.55+.3*sin(t*1.9));
      eye=mix(inside,white,smoothstep(.585,.625,R)); eye*=mix(.25,1.,smoothstep(0.,.22,in_));
      vec3 f=reflect(d,m); eye+=vec3(.85,.94,1.)*(window(f,normalize(vec3(-.62,.62,.62)),vec2(.20,.30))*.62+window(f,normalize(vec3(.75,-.5,.55)),vec2(.10,.10))*.16); eye+=tint*pow(1.-max(dot(m,-d),0.),3.)*.35;
    }
    col=mix(col,mix(lid,eye,smoothstep(-px,px,in_)),rim);
  }
  // Two rings around it. The far half goes behind the ball.
  if(rings>0.){for(int j=0;j<2;j++){float J=float(j);vec3 n=normalize(vec3(.16-.3*J,1.,.30+.16*J));float k=-dot(p,n)/dot(d,n);if(k<0.)continue;vec3 q=p+d*k;float R=length(q),P=max(fwidth(R),.002);if(R>2.6)continue;vec3 u=normalize(cross(n,vec3(0,0,1))),v=cross(n,u);float A=atan(dot(q,v),dot(q,u))+t*(.10-.17*J),r0=1.52+.42*J;
    float tick=step(.9,fract(A*11.4592))*line(R-r0-.045,.035,P),l=line(R-r0,.004,P)*.6+tick*.4+line(R-r0,.012,P)*smoothstep(.985,1.,cos(A-J*2.))*2.; float front=k<hit?1.:1.-rim; vec3 c=tint*l*front*mix(.35,1.,smoothstep(-1.6,1.6,q.z)); col+=c;}}
  col*=open*.35+.65; float A=rings>0.?1.:clamp(max(max(col.r,col.g),col.b)*2.6,0.,1.)*a; o=vec4(min(col,1.)*(rings>0.?1.:1.),A); if(rings<.5)o.rgb*=step(.001,A);
}`;
  function eye3d(cv, { rings = false } = {}) {
    const g = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); if (!g) return null;
    const p = g.createProgram(); for (const [k, src] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2*4-1,gl_VertexID/2*4-1);gl_Position=vec4(p,0,1);}'], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(k); g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s); }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { if (!g.isContextLost()) console.warn('eye: ' + g.getAttachedShaders(p).map(s => g.getShaderInfoLog(s)).join('')); return null; }
    g.useProgram(p); g.bindVertexArray(g.createVertexArray()); const at = {}, u = n => at[n] ??= g.getUniformLocation(p, n);
    return {
      size(w, h) { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } g.viewport(0, 0, w, h); },
      draw(s) { g.uniform2f(u('size'), cv.width, cv.height); g.uniform2f(u('look'), s.x || 0, s.y || 0); g.uniform2f(u('at'), s.cx || 0, s.cy || 0); g.uniform1f(u('t'), s.t || 0); g.uniform1f(u('open'), s.open ?? 1); g.uniform1f(u('far'), s.far || 4.2); g.uniform1f(u('zoom'), s.zoom || 1); g.uniform1f(u('busy'), s.busy || 0); g.uniform1f(u('rings'), rings ? 1 : 0); g.uniform3fv(u('tint'), s.tint || [.52, .84, 1]); g.drawArrays(g.TRIANGLES, 0, 3); },
      stop() { g.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
  }
  // Where it looks and when it blinks. Eased, so it moves like something with weight.
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches, mind = { x: 0, y: 0, tx: 0, ty: 0, until: 0, blink: 2.5, px: 0, py: 0 };
  const seen = e => { mind.px = e.clientX; mind.py = e.clientY; mind.until = performance.now() + 2400; };
  addEventListener('pointermove', seen, { passive: true }); addEventListener('pointerdown', seen, { passive: true });
  function think(now, box, busy) {
    const t = now / 1000; if (still()) return { t: 1, x: 0, y: 0, open: 1 };
    if (now < mind.until && !busy) { const x = mind.px - box.left - box.width / 2, y = mind.py - box.top - box.height / 2, d = Math.hypot(x, y) || 1, k = Math.min(1, d / Math.max(120, box.width * .4)); mind.tx = x / d * k; mind.ty = -y / d * k; }
    else { const s = Math.floor(t / 1.7), h = n => { const v = Math.sin(n * 127.1) * 43758.5; return (v - Math.floor(v)) * 2 - 1; }; mind.tx = busy ? Math.sin(t * 5) * .9 : s % 3 ? h(s) * .75 : 0; mind.ty = busy ? 0 : s % 3 ? h(s + 9) * .45 : 0; }
    mind.x += (mind.tx - mind.x) * .14; mind.y += (mind.ty - mind.y) * .14; if (t > mind.blink + .26) mind.blink = t + 2.6 + (Math.sin(t * 7) + 1) * 2;
    const b = Math.max(0, (t - mind.blink) / .26); return { t, x: mind.x, y: mind.y, open: b > 0 && b < 1 ? Math.abs(b * 2 - 1) : 1 };
  }
  // The small eyes in the page, all drawn from one hidden canvas. eyeMark() is what goes in the page.
  const eyeMark = () => `<span class="eye3">${root.EYE}</span>`; let small = null, tried = false;
  function eyesInDepth({ busy = () => false, pause = () => false } = {}) {
    let last = 0, was = false; const cv = document.createElement('canvas');
    const frame = now => {
      requestAnimationFrame(frame); if (now - last < 32 || document.hidden || pause() || still() && was && !document.querySelector('.eye3:not(.on)')) return; last = now;
      const l = [...document.querySelectorAll('.eye3')].filter(e => e.offsetWidth); if (!l.length) return; if (!tried) { tried = true; small = eye3d(cv); small?.size(132, 132); } if (!small) return;
      small.draw({ ...think(now, l.at(-1).getBoundingClientRect(), busy()), busy: busy() ? 1 : 0, far: 4, zoom: .96 }); was = true;
      for (const e of l) { let c = e.querySelector('canvas'); if (!c) { c = document.createElement('canvas'); c.width = c.height = 132; e.append(c); e.classList.add('on'); } const k = c.getContext('2d'); k.clearRect(0, 0, 132, 132); k.drawImage(cv, 0, 0); }
    };
    requestAnimationFrame(frame);
  }
  // The opening screen. It opens the eye in box, and leave() flies the camera through the pupil. place() says where the eye sits.
  function eyeGate(box, place) {
    const cv = document.createElement('canvas'); cv.className = 'gate-eye'; cv.setAttribute('aria-hidden', 'true'); box.prepend(cv); const eye = eye3d(cv, { rings: true }); if (!eye) { cv.remove(); return null; }
    let sharp = Math.min(devicePixelRatio || 1, 2), slow = 0, begin = 0, going = 0, gone = null, prev = 0, on = true, dead = false; const fit = () => { const w = innerWidth, h = innerHeight; sharp = Math.min(sharp, Math.sqrt(1.6e6 / (w * h))); eye.size(w * sharp, h * sharp); };
    fit(); addEventListener('resize', fit); const ease = k => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3), end = () => { if (dead) return; dead = true; on = false; removeEventListener('resize', fit); eye.stop(); cv.remove(); gone?.(); };
    const frame = now => {
      if (!on) return; begin ||= now; if (prev && now - prev > 30) { if (++slow > 8 && sharp > .5) { sharp *= .8; slow = 0; fit(); } } else slow = Math.max(0, slow - 1); prev = now;
      const m = think(now, cv.getBoundingClientRect(), false), at = place(), wake = still() ? 1 : ease((now - begin - 250) / 1300); let k = 0; if (going) { k = Math.min(1, (now - going) / 800); if (k >= 1) return end(); }
      const q = k * k; eye.draw({ ...m, x: m.x * (1 - k), y: m.y * (1 - k), open: Math.min(m.open, wake) * (1 + q * .6), far: 7.4 - 2.2 * wake - q * 4.55, zoom: at.zoom, cx: at.x * (1 - ease(k * 1.3)), cy: at.y * (1 - ease(k * 1.3)) }); cv.style.opacity = k > .55 ? (1 - k) / .45 : 1;
      if (still() && !going) { on = false; return; } requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return { leave(host, then) { gone = then; if (still()) return end(); host.append(cv); going = performance.now(); on = true; requestAnimationFrame(frame); setTimeout(end, 1600); }, end };
  }
  Object.assign(root, { eye3d, eyeMark, eyesInDepth, eyeGate });
})(globalThis);
