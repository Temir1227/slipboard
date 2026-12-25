// The eye in 3D: a ball of dark glass behind two metal lids, drawn by the graphics chip. No library, no pictures.
// eye3d(canvas, {rings}) gives {draw(state), size(w, h, ratio), stop()} or null when the browser can't. Then the flat eye stays.
//   state: t seconds, x and y where it looks (-1 to 1), open 0 to 1, far = distance of the camera, cx and cy = where the eye sits, zoom, turn = [yaw, pitch] of the camera, wave = seconds since a tap, through = 0 to 1 opens the pupil into a hole that shows what is behind the canvas, tint [r, g, b]
(function (root) {
  'use strict';
  const FRAG = `#version 300 es
precision highp float;
uniform vec2 size,look,at,orbit; uniform float t,open,far,zoom,wave,rings,through; uniform vec3 tint,point; uniform vec4 quiet; uniform float crowd; out vec4 o;
float hash(float n){return fract(sin(n*91.345)*47453.5453);}
float grain(float x,float seed){float i=floor(x),f=fract(x);return mix(hash(i+seed),hash(i+1.+seed),f*f*(3.-2.*f));}
mat3 turn(float yaw,float pitch){float a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch);return mat3(a,0,-b,0,1,0,b,0,a)*mat3(1,0,0,0,c,d,0,-d,c);}
// How far along the ray a ball is, and how close to its rim, for soft edges.
vec2 ball(vec3 p,vec3 d,float r){float b=dot(p,d),h=r*r-(dot(p,p)-b*b);return vec2(-b-sqrt(max(h,0.)),h);}
// Thin threads side by side. They fade to their average before they get finer than a dot, so nothing shimmers.
float thread(float x,float seed){float f=clamp(1.4-fwidth(x)*1.6,0.,1.);return mix(.33,pow(1.-abs(2.*grain(x,seed)-1.),2.2),f);}
float line(float d,float w,float px){return 1.-smoothstep(w,w+px*1.5,abs(d));}
// A long studio lamp, mirrored in the glass. Its ends are soft.
float strip(vec3 r,vec3 c,vec2 s){vec3 u=normalize(cross(vec3(0,1,0),c)),v=cross(c,u);vec2 q=vec2(dot(r,u),dot(r,v))/max(dot(r,c),.01);float w=max(fwidth(q.y),.001);return dot(r,c)>0.?smoothstep(s.x,s.x*.35,abs(q.x))*(1.-smoothstep(s.y-w,s.y+w,abs(q.y))):0.;}
// Quiet eyes on the inside of a big dark ball around everything. Each has its own size, its own blink, and looks at you, or at your finger.
vec2 eyes(vec3 p,vec3 d,mat3 cam,float r,float n,float seed,float dim){
  float b=dot(p,d),h=r*r-dot(p,p)+b*b; vec3 q=p+d*(sqrt(max(h,0.))-b); float s=6.2831853/n,P=length(fwidth(q))/r*.75;
  vec2 g=vec2(atan(q.x,-q.z)/s,asin(clamp(q.y/r,-1.,1.))/s*1.25); float row=floor(g.y); g.x+=.5*mod(row,2.); vec2 id=vec2(mod(floor(g.x),n),row); float a=hash(id.x*1.7+id.y*31.3+seed),z=hash(id.x*5.1+id.y*17.9+seed+3.); if(a<.16)return vec2(0);
  float half_=mix(.20,.36,z*z); vec2 mid=(vec2(a,hash(a*77.+seed))-.5)*vec2(.22,.26),v=(fract(g)-.5-mid)*vec2(1.,.8)/half_; P/=s*half_; if(abs(v.x)>1.15||abs(v.y)>.8)return vec2(0);
  vec2 c=(floor(g)+.5+mid-vec2(.5*mod(row,2.),0))*vec2(s,s/1.25); vec3 C=vec3(sin(c.x)*cos(c.y),sin(c.y),-cos(c.x)*cos(c.y))*r,k=transpose(cam)*(C-p); vec2 e=k.xy*1.7/max(-k.z,.1),to=point.xy-e; // where this eye is on the screen
  float up_=smoothstep(0.,.5,crowd-length(e)*.42-a*.35),w=1.-v.x*v.x,bl=fract(t*(.07+.05*z)+a*9.); up_*=1.-.96*(smoothstep(.0,.012,bl)-smoothstep(.016,.034,bl));
  float U=.50*w*up_,L=-.40*w*up_,in_=min(U-v.y,v.y-L)/sqrt(1.+v.x*v.x*up_); if(w<=0.)in_=-1.; float R=length(v-to/(length(to)+.35)*vec2(.30,.13)*point.z),li=.022,fine=min(1.,.05/P);
  float ink=line(in_,li,P)*.9+smoothstep(-P,P,in_)*(.05+line(R-.27,li,P)*.75+line(R-.19,.012,P)*.35+(1.-smoothstep(.085-P,.085+P,R))*1.1);
  return vec2(smoothstep(-.10,-.02,in_),1.)*vec2(1,ink*dim*mix(.55,1.,z)*fine*smoothstep(0.,.25,up_+.02)*smoothstep(-.62,-.02,c.y)*smoothstep(1.25,.8,c.y)*min(1.,crowd*2.));
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*size)/min(size.x,size.y)*zoom-at; float px=zoom/min(size.x,size.y)*far/1.7;
  mat3 cam=turn(orbit.x,orbit.y); vec3 p=cam*vec3(0,0,far),d=cam*normalize(vec3(uv,-1.7)); vec3 col=vec3(0); float a=0.,hit=1e5,hole=0.;
  // The floor of light points under it.
  if(rings>0.&&d.y<-.01){float k=(-1.75-p.y)/d.y;vec3 q=p+d*k;vec2 g=q.xz/.42,c=fract(g)-.5;float w=length(fwidth(g));float dot_=1.-smoothstep(.045,.045+w,length(c));col+=tint*dot_*(.42+1.6*exp(-pow((length(q.xz)-wave*4.2)*1.6,2.)))*exp(-length(q.xz)*.2)*smoothstep(.55,.1,w);}
  // Behind it, the many.
  if(rings>0.&&crowd>0.){vec2 one=eyes(p,d,cam,8.,26.,2.,.30); float m=one.y+eyes(p,d,cam,15.,38.,11.,.15).y*(1.-one.x); // a near eye covers a far one
    vec2 e=max(abs(uv+at-quiet.xy)-quiet.zw,0.); m*=mix(.10,1.,smoothstep(0.,.22,length(e))); m*=smoothstep(1.12,1.75,length(uv)*far/1.7); col+=mix(tint,vec3(.62,.84,1.),.35)*m;}
  // The lids: a slightly bigger ball with an almond cut out of it.
  vec2 L=ball(p,d,1.08); float rim=smoothstep(0.,px*3.,L.y);
  if(L.y>0.){
    vec3 h=p+d*L.x,n=h/1.08; float w=1.-pow(abs(h.x)/1.02,2.2),up=.66*open*w,lo=-.52*open*w,in_=min(up-h.y,h.y-lo); if(w<=0.||h.z<0.)in_=-1.; hit=L.x; a=rim;
    vec3 key=normalize(vec3(-.5,.9,.7)); vec3 r=reflect(d,n);
    float la=asin(clamp(n.y,-1.,1.))*7.6394,lo_=atan(n.x,n.z)*5.7296,P1=max(fwidth(la),.001),P2=min(max(fwidth(lo_),.001),.5);
    float mesh=max(1.-smoothstep(0.,1.3*P1,abs(fract(la+.5)-.5)),(1.-smoothstep(0.,1.3*P2,abs(fract(lo_+.5)-.5)))*step(abs(n.y),.95));
    vec3 lid=vec3(.028,.031,.036)*(.35+1.6*max(dot(n,key),0.))+vec3(.7,.76,.82)*pow(max(dot(r,key),0.),22.)*.20+tint*pow(1.-max(dot(n,-d),0.),4.)*.32; float P3=P1*4.,P4=min(P2*4.,2.),fine=max(1.-smoothstep(0.,1.2*P3,abs(fract(la*4.+.5)-.5)),(1.-smoothstep(0.,1.2*P4,abs(fract(lo_*4.+.5)-.5)))*step(abs(n.y),.8))*smoothstep(.34,.10,max(P3,P4)); lid+=tint*fine*.028; lid+=tint*mesh*(.13+.5*exp(-pow((acos(clamp(n.z,-1.,1.))-wave*2.6)*4.,2.)));
    lid+=mix(tint,vec3(1),.35)*exp(-abs(in_)*90.)*.95+tint*exp(-abs(in_)*12.)*.07;
    vec2 B=ball(p,d,1.); vec3 eye=lid;
    if(B.y>0.){
      vec3 s=p+d*B.x,m=s; mat3 g=turn(look.x*.52,-look.y*.36); vec3 q=transpose(g)*m,e=transpose(g)*refract(d,m,.74); // light bends on its way in, so the iris has depth
      float k=(.70-q.z)/min(e.z,-.05); vec2 i=(q+e*k).xy; float R=length(i),A=atan(i.y,i.x),pup=.205+.012*sin(t*1.9)-.075*exp(-wave*2.2)*step(.001,wave); pup=mix(pup,.57,through); float P=max(fwidth(R),.0006);
      vec3 white=vec3(.040,.050,.064)*(.35+1.3*max(dot(m,key),0.));
      float y=clamp((R-pup)/max(.60-pup,.02),0.,1.),W=(grain(R*8.,3.)-.5)*.055+(grain(R*23.,9.)-.5)*.010; float K=A+3.14159265,B1=K+W; // threads that wander a little as they run outwards
      float fib=thread(B1*28.,1.)*.45+thread(B1*61.+R*3.,7.)*.35+thread((K-W*.7)*117.,5.)*.30; float collar=exp(-pow((y-.24-.05*grain(K*9.,2.))*11.,2.)),pit=smoothstep(.62,.9,grain(K*12.,4.)*grain(R*22.+K*2.,6.)*1.7);
      vec3 iris=tint*(.04+1.05*fib*(.55+.45*grain(K*7.,8.))*(1.-y*.62)+.20*collar*(.4+fib))*(1.-pit*.32); iris*=1.-.55*smoothstep(.12,0.,y);
      float sp=t*.12; vec3 ice=vec3(.52,.84,1.); iris+=ice*line(R-.475,.007,P)*step(.36,fract(A*.95493+sp))*.95; iris+=tint*line(R-.535,.012,P)*step(.86,fract(A*11.4592))*.8; iris+=tint*line(R-.555,.002,P)*.6; iris+=ice*line(R-.40,.004,P)*step(.84,fract(A*.159155-sp*1.7))*.9; // a dial, not a glow
      iris+=vec3(1)*line(R-pup-.010,.0045,P)*.85; iris*=smoothstep(.62,.565,R);
      vec3 inside=mix(vec3(0),iris,smoothstep(pup-P,pup+P,R)); hole=(1.-smoothstep(pup-P,pup+P,R))*smoothstep(0.,.3,through)*smoothstep(-px,px,in_)*rim; inside+=tint*exp(-R*R*160.)*(.22+.08*sin(t*1.9));
      eye=mix(inside,white,smoothstep(.585,.625,R)); eye*=mix(.25,1.,smoothstep(0.,.22,in_));
      vec3 f=reflect(d,m); eye+=vec3(.85,.94,1.)*(strip(f,normalize(vec3(-.42,.70,.58)),vec2(.62,.055))*.55+strip(f,normalize(vec3(-.43,.62,.66)),vec2(.40,.012))*.30+strip(f,normalize(vec3(.62,-.62,.5)),vec2(.34,.018))*.16)*(1.-through); eye+=tint*pow(1.-max(dot(m,-d),0.),3.)*.35;
    }
    col=mix(col,mix(lid,eye,smoothstep(-px,px,in_)),rim);
  }
  // Two rings around it. The far half goes behind the ball.
  if(rings>0.){for(int j=0;j<2;j++){float J=float(j);vec3 n=J<.5?vec3(0,1,0):normalize(vec3(-.32,1.,.22));float k=-dot(p,n)/dot(d,n);if(k<0.)continue;vec3 q=p+d*k;float R=length(q),P=max(fwidth(R),.002);if(R>2.6)continue;vec3 u=normalize(cross(n,vec3(0,0,1))),v=cross(n,u);float A=atan(dot(q,v),dot(q,u))+t*(.02-.06*J),r0=J<.5?1.72:1.38;
    float tick=step(.94,fract(A*11.4592))*line(R-r0-.03,.022,P)*(1.-J),l=line(R-r0,.002,P)*.55+tick*.45; float front=(k<hit?1.:1.-rim)*(1.-through); vec3 c=tint*l*front*mix(.35,1.,smoothstep(-1.6,1.6,q.z)); col+=c;}}
  col*=open*.35+.65; col+=(hash(dot(gl_FragCoord.xy,vec2(.1273,.3171))+fract(t))-.5)/255.; float solid=rings>0.?1.:rim*min(1.,a); o=vec4(clamp(col,0.,1.),solid)*vec4(vec3(1.-hole),1.-hole); // the grain hides the steps in the dark shades
}`;
  function eye3d(cv, { rings = false } = {}) {
    const g = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); if (!g) return null;
    const p = g.createProgram(); for (const [k, src] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2*4-1,gl_VertexID/2*4-1);gl_Position=vec4(p,0,1);}'], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(k); g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s); }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { if (!g.isContextLost()) console.warn('eye: ' + g.getAttachedShaders(p).map(s => g.getShaderInfoLog(s)).join('')); return null; }
    g.useProgram(p); g.bindVertexArray(g.createVertexArray()); const at = {}, u = n => at[n] ??= g.getUniformLocation(p, n);
    return {
      size(w, h) { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } g.viewport(0, 0, w, h); },
      draw(s) { g.uniform2f(u('size'), cv.width, cv.height); g.uniform2f(u('look'), s.x || 0, s.y || 0); g.uniform2f(u('at'), s.cx || 0, s.cy || 0); g.uniform1f(u('t'), s.t || 0); g.uniform1f(u('open'), s.open ?? 1); g.uniform1f(u('far'), s.far || 4.2); g.uniform1f(u('zoom'), s.zoom || 1); g.uniform2fv(u('orbit'), s.turn || [0, 0]); g.uniform1f(u('wave'), s.wave ?? 99); g.uniform1f(u('crowd'), s.crowd || 0); g.uniform3fv(u('point'), s.point || [0, 0, 0]); g.uniform4fv(u('quiet'), s.quiet || [9, 9, 0, 0]); g.uniform1f(u('through'), s.through || 0); g.uniform1f(u('rings'), rings ? 1 : 0); g.uniform3fv(u('tint'), s.tint || [.70, .80, .90]); g.drawArrays(g.TRIANGLES, 0, 3); },
      stop() { g.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
  }
  // Where it looks and when it blinks. Eased, so it moves like something with weight.
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches, mind = { x: 0, y: 0, tx: 0, ty: 0, until: 0, blink: 2.5, px: 0, py: 0 };
  const seen = e => { mind.px = e.clientX; mind.py = e.clientY; mind.until = performance.now() + 2400; };
  addEventListener('pointermove', seen, { passive: true }); addEventListener('pointerdown', seen, { passive: true });
  let beat = 0, pull = k => 1 - Math.pow(1 - k, beat); // the same speed at 30, 60 and 120 pictures a second
  function think(now, box) {
    beat = Math.min(4, Math.max(.2, (now - (mind.at || now - 16.7)) / 16.7)); mind.at = now;
    const t = now / 1000; if (still()) return { t: 1, x: 0, y: 0, open: 1 };
    if (now < mind.until) { const x = mind.px - box.left - box.width / 2, y = mind.py - box.top - box.height / 2, d = Math.hypot(x, y) || 1, k = Math.min(1, d / Math.max(120, box.width * .4)); mind.tx = x / d * k; mind.ty = -y / d * k; }
    else { const s = Math.floor(t / 1.7), h = n => { const v = Math.sin(n * 127.1) * 43758.5; return (v - Math.floor(v)) * 2 - 1; }; mind.tx = s % 3 ? h(s) * .75 : 0; mind.ty = s % 3 ? h(s + 9) * .45 : 0; }
    mind.x += (mind.tx - mind.x) * pull(.14); mind.y += (mind.ty - mind.y) * pull(.14); if (t > mind.blink + .26) mind.blink = t + 2.6 + (Math.sin(t * 7) + 1) * 2;
    const b = Math.max(0, (t - mind.blink) / .26); return { t, x: mind.x, y: mind.y, open: b > 0 && b < 1 ? Math.abs(b * 2 - 1) : 1 };
  }
  // The opening screen. It opens the eye in box, and leave() flies the camera through the pupil, which opens onto the page behind it. place() says where the eye sits, and quiet = [left, top, right, bottom] in its answer keeps the many eyes behind it dim there. from: true starts inside the pupil and flies back out.
  //   Drag turns the camera, a tap on the eye sends a wave out. follow(spot, t) is called on each frame: spot([x, y, z])
  //   says where a point is on the screen, counted in ball sizes. look(point) makes the eye look there, look(null) lets it go.
  const HOME = [-.1, -.33];
  function eyeGate(box, place, { follow, from } = {}) {
    const cv = document.createElement('canvas'); cv.className = 'gate-eye'; cv.setAttribute('aria-hidden', 'true'); box.prepend(cv); const eye = eye3d(cv, { rings: true }); if (!eye) { cv.remove(); return null; }
    const pace = { k: 1, n: 0, sum: 0, was: 0, prev: 1, done: false };
    let begin = 0, going = 0, coming = from && !still() ? -1 : 0, many = 0, eager = 0, gone = null, prev = 0, on = true, dead = false, target = null, hit = -99, grab = null, left = 0; const turn = coming ? [0, 0] : [...HOME], spin = [0, 0];
    const fit = () => { const w = innerWidth, h = innerHeight, sharp = Math.min(Math.max(2, Math.min(3, devicePixelRatio || 1)), Math.sqrt(3.6e6 / (w * h))) * pace.k; eye.size(w * sharp, h * sharp); }
    // Too slow? Draw fewer dots. But a phone in low power mode shows 30 pictures a second whatever we draw, so when fewer dots are no faster, all of them come back.
    const feel = dt => { if (pace.done) return; pace.n++; pace.sum += Math.min(dt, 900); if (pace.n < 2 || pace.n < 12 && pace.sum < 600) return; const mean = pace.sum / pace.n; pace.n = pace.sum = 0; if (pace.was && mean > pace.was * .9) { pace.k = pace.prev; pace.done = true; fit(); } else if (mean > 24 && pace.k > .25) { pace.was = mean; pace.prev = pace.k; pace.k = Math.max(.25, pace.k * Math.max(mean > 150 ? .25 : .5, Math.min(.75, Math.sqrt(17 / mean)))); fit(); } else pace.was = 0; }, rest = () => { prev = 0; }, again = () => { if (still() && !going) paint(performance.now()); };
    const ease = k => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3), end = () => { if (dead) return; dead = true; on = false; removeEventListener('resize', fit); document.removeEventListener('visibilitychange', rest); eye.stop(); cv.remove(); gone?.(); };
    // The same camera as in the drawing, the other way round: from a point in space to a place on the screen.
    const spot = ([x, y, z], far, at) => { const [a, b, c, d] = [Math.cos(turn[0]), Math.sin(turn[0]), Math.cos(turn[1]), Math.sin(turn[1])], X = a * x - b * z, Z = b * x + a * z, Y = c * y + d * Z, W = -d * y + c * Z, k = 1.7 / (far - W), m = Math.min(innerWidth, innerHeight) / at.zoom; return { x: innerWidth / 2 + (X * k + at.x) * m, y: innerHeight / 2 - (Y * k + at.y) * m, near: W, size: m * k }; };
    const paint = now => {
      begin ||= now; if (coming < 0) coming = now; let out = coming ? 1 - (now - coming) / 1150 : 0; if (coming && out <= 0) { coming = out = 0; from = true; many = now; } if (!coming && !many) many = begin + 500; const wake = still() || from ? 1 : ease((now - begin - 250) / 1300), k = going ? Math.min(1, (now - going) / 1050) : out, q = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2, at = place(), near = .72 + (6.68 - 2.2 * wake) * Math.pow(.11, q), far = near, m = think(now, { left: spot([0, 0, 0], far, at).x, top: spot([0, 0, 0], far, at).y, width: 0, height: 0 });
      if (!grab) { for (const i of [0, 1]) { turn[i] += spin[i] * beat; spin[i] *= Math.pow(.94, beat); turn[i] += ((going || coming ? 0 : HOME[i] + (still() ? 0 : Math.sin(now / (i ? 3700 : 2900)) * (i ? .025 : .06))) - turn[i]) * pull(going || coming ? .12 : Math.abs(spin[i]) < .002 && now - left > 2600 ? .03 : 0); } }
      let x = m.x, y = m.y; if (target) { const p = target, l = Math.hypot(...p); mind.x += (p[0] / l - mind.x) * pull(.1); mind.y += (p[1] / l * 1.5 - mind.y) * pull(.1); x = mind.x; y = mind.y; }
      const w = innerWidth, h = innerHeight, u = at.zoom / Math.min(w, h), Q = at.quiet; eager += ((now < mind.until && !target ? 1 : 0) - eager) * pull(.08);
      eye.draw({ crowd: still() ? 2 : Math.max(0, Math.min(2, (now - many) / 1100)) * Math.max(0, 1 - k * 2.4), point: [(mind.px - w / 2) * u - at.x, (h / 2 - mind.py) * u - at.y, eager], quiet: Q && [((Q[0] + Q[2]) / 2 - w / 2) * u, (h / 2 - (Q[1] + Q[3]) / 2) * u, (Q[2] - Q[0]) / 2 * u, (Q[3] - Q[1]) / 2 * u], t: m.t, x: x * (1 - q), y: y * (1 - q), open: k ? Math.max(m.open * wake, Math.min(1, k * 5)) * (1 + q * .5) : Math.min(m.open, wake), through: Math.max(0, (q - .12) / .88), turn, wave: (now - hit) / 1000, far, zoom: at.zoom, cx: at.x * (1 - q), cy: at.y * (1 - q) }); cv.style.opacity = k > .86 ? (1 - k) / .14 : 1;
      if (!k) follow?.(p => spot(p, far, at), now / 1000); return k;
    };
    const frame = now => { if (!on) return; if (prev && !going && !coming && now - begin > 400) feel(now - prev); prev = now; if (paint(now) >= 1 && going) return end(); if (still() && !going) { on = false; return; } requestAnimationFrame(frame); };
    // Drag to turn. A short press on the ball itself is a tap.
    cv.addEventListener('pointerdown', e => { if (going || coming) return; grab = { x: e.clientX, y: e.clientY, far: 0 }; spin[0] = spin[1] = 0; cv.setPointerCapture(e.pointerId); cv.classList.add('held'); });
    cv.addEventListener('pointermove', e => { if (!grab) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.x = e.clientX; grab.y = e.clientY; grab.far += Math.abs(dx) + Math.abs(dy); spin[0] = -dx * .006; spin[1] = -dy * .005; turn[0] += spin[0]; turn[1] = Math.max(-1.1, Math.min(.12, turn[1] + spin[1])); spin[1] = 0; again(); });
    const drop = e => { if (!grab) return; const tap = grab.far < 8; grab = null; left = performance.now(); cv.classList.remove('held'); if (!tap || e.type !== 'pointerup') return; spin[0] = 0; const c = spot([0, 0, 0], 5.2, place()); if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < c.size * 1.15) api.wave(); };
    cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
    const api = { wave() { hit = performance.now(); mind.blink = hit / 1000; again(); }, look(p) { target = p; again(); }, leave(host, then) { gone = then; if (still()) return end(); host.append(cv); cv.style.pointerEvents = 'none'; { const now = performance.now(); going = coming ? now - Math.max(0, 1 - (now - Math.max(coming, 0)) / 1150) * 1050 : now; coming = 0; } on = true; requestAnimationFrame(frame); setTimeout(end, 2000); }, end };
    fit(); addEventListener('resize', fit); document.addEventListener('visibilitychange', rest); requestAnimationFrame(frame); return api;
  }
  Object.assign(root, { eye3d, eyeGate });
})(globalThis);
