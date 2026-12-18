/* watercolor background.
   two passes: a small dye texture that the pointer paints into and a curl
   field carries around (ping-pong), then a full-screen pass that lays
   paper + slow pigment washes + the dye with darker pooled edges.
   clicks drop a bloom and send a ripple. palette comes from the CSS vars. */
(function () {
  var cv = document.getElementById("ink");
  var gl = cv && cv.getContext("webgl", { antialias: false, alpha: false });
  if (!gl) { if (cv) cv.remove(); return; }
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var HEAD = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 v;\n";
  var NOISE =
    "float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}" +
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);" +
    "return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}" +
    "float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}";

  var VS = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";

  /* dye step: advect by curl(psi) + pointer drag/swirl, bleed, fade, splat */
  var STEP = HEAD +
    "uniform sampler2D S;uniform vec2 R,P,V;uniform float T,E;uniform vec3 C;uniform vec4 B;" +
    "float psi(vec2 p){return .012*sin(p.x*5.+T*.21)*cos(p.y*4.-T*.17)+.007*sin(p.x*9.-p.y*7.+T*.33);}" +
    "void main(){" +
    " float asp=R.x/R.y;vec2 e=vec2(.002,0.);" +
    " vec2 vel=vec2(psi(v+e.yx)-psi(v-e.yx),psi(v-e)-psi(v+e))/(2.*e.x);" +
    " vec2 d=(v-P)*vec2(asp,1.);float g=exp(-dot(d,d)/.0035);" +
    " vel+=V*g*.8+vec2(-d.y,d.x)*g*E*2.;" +
    " vec2 s=v-vel*.033,px=1./R;" +
    " vec4 c=texture2D(S,s)*.6+(texture2D(S,s+vec2(px.x,0.))+texture2D(S,s-vec2(px.x,0.))" +
    "  +texture2D(S,s+vec2(0.,px.y))+texture2D(S,s-vec2(0.,px.y)))*.1;" +
    " c=max(c*.991-vec4(.9/255.),0.);" +
    " float k=g*E*.3;" +
    " vec2 db=(v-B.xy)*vec2(asp,1.);k+=exp(-dot(db,db)/.005)*B.z;" +
    " c+=vec4(C*k,k);" +
    " gl_FragColor=clamp(c,0.,1.);}";

  /* show: paper, washes, dye, ripples, granulation */
  var SHOW = HEAD + NOISE +
    "uniform sampler2D S;uniform vec2 R,M;uniform float T,N;uniform vec3 PA,P0,P1,P2,P3;uniform vec4 K[4];" +
    "vec3 lay(vec3 c,vec3 g,float m,float rim){float a=m*.5+rim*.42;return mix(c*mix(vec3(1.),g,a),c+g*a*.5,N);}" +
    "vec3 wash(vec3 c,vec3 g,float x,float th){float m=smoothstep(th,th+.02,x);" +
    " return lay(c,g,m,m*(1.-smoothstep(th,th+.07,x)));}" +
    "void main(){" +
    " float asp=R.x/R.y;vec2 tv=v;float caus=0.;" +
    " for(int i=0;i<4;i++){vec4 k=K[i];if(k.z<0.||k.z>2.4)continue;" +
    "  vec2 d=(tv-k.xy)*vec2(asp,1.);float r=length(d),w=k.z*.6;" +
    "  float env=exp(-k.z*1.5)*smoothstep(.14,0.,abs(r-w));float rp=sin((r-w)*38.)*env;" +
    "  tv-=d/max(r,1e-3)*rp*.012;caus+=abs(rp);}" +
    " vec2 uv=tv*vec2(asp,1.);float t=T*.025;" +
    " vec2 q=vec2(fbm(uv*1.5+t),fbm(uv*1.5-t+5.2));" +
    " vec2 d=M-uv;float md=exp(-dot(d,d)*5.);" +
    " vec2 w=uv*1.25+1.5*q+d*md*.5;" +
    " vec3 c=PA;" +
    " c=wash(c,P0,fbm(w+vec2(0.,t)),.55);" +
    " c=wash(c,P1,fbm(w*1.1+vec2(3.1,-t)),.6);" +
    " c=wash(c,P2,fbm(w*.9+vec2(-t,7.7)),.62);" +
    " c=wash(c,P3,fbm(w*1.2+vec2(9.,t*.5)),.64);" +
    " vec4 y=texture2D(S,tv);float a=y.a;" +
    " if(a>.004){vec3 pg=y.rgb/a;" +
    "  vec2 o=vec2(.005,0.);" +
    "  float gx=texture2D(S,tv+o).a-texture2D(S,tv-o).a,gy=texture2D(S,tv+o.yx).a-texture2D(S,tv-o.yx).a;" +
    "  float m=smoothstep(.02,.3,a)*(.75+.5*n(uv*40.));" +
    "  c=lay(c,pg,min(m,1.),clamp(length(vec2(gx,gy))*5.,0.,1.)*m);}" +
    " c+=caus*mix(.05,.08,N);" +
    " c*=1.-(n(gl_FragCoord.xy*.9)-.5)*.08;" +
    " gl_FragColor=vec4(c,1.);}";

  function compile(fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var o = gl.createShader(s[0]);
      gl.shaderSource(o, s[1]);
      gl.compileShader(o);
      gl.attachShader(p, o);
    });
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    var u = {};
    p.u = function (k) { return k in u ? u[k] : (u[k] = gl.getUniformLocation(p, k)); };
    return p;
  }
  var step = compile(STEP), show = compile(SHOW);
  if (!step || !show) { cv.remove(); return; }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  /* ---------- dye textures (ping-pong) ---------- */
  var dye = [], sw = 0, sh = 0;
  function target(w, h) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { t: t, f: f };
  }

  /* ---------- palette from CSS ---------- */
  var KEYS = { PA: "--paper", P0: "--lilac", P1: "--pink", P2: "--mint", P3: "--butter" };
  var pal;
  function hex(s) {
    s = s.trim().replace("#", "");
    return [0, 2, 4].map(function (i) { return parseInt(s.substr(i, 2), 16) / 255; });
  }
  function readPal() {
    var cs = getComputedStyle(document.documentElement);
    pal = {};
    for (var k in KEYS) pal[k] = hex(cs.getPropertyValue(KEYS[k]));
    pal.N = document.documentElement.dataset.theme === "night" ? 1 : 0;
  }
  readPal();
  document.addEventListener("themechange", function () { readPal(); if (still) frame(performance.now()); });

  /* ---------- size ---------- */
  var SCALE = 0.5, SIM = 0.25;
  function size() {
    cv.width = Math.ceil(innerWidth * SCALE);
    cv.height = Math.ceil(innerHeight * SCALE);
    sw = Math.ceil(innerWidth * SIM);
    sh = Math.ceil(innerHeight * SIM);
    dye.forEach(function (d) { gl.deleteTexture(d.t); gl.deleteFramebuffer(d.f); });
    dye = [target(sw, sh), target(sw, sh)];
    if (still) frame(performance.now());
  }

  /* ---------- pointer, blooms, ripples ---------- */
  var ptr = { x: -1, y: -1, vx: 0, vy: 0, e: 0, t: 0, seen: 0 };
  var bloom = null, ripples = [], hue = 0;
  function uvOf(e) { return [e.clientX / innerWidth, 1 - e.clientY / innerHeight]; }
  function color(i) { var c = [pal.P0, pal.P1, pal.P2, pal.P3]; return c[((i % 4) + 4) % 4]; }

  if (!still) {
    addEventListener("pointermove", function (e) {
      var p = uvOf(e), now = performance.now(), dt = Math.max(8, now - ptr.t) / 1000;
      if (ptr.t && now - ptr.t < 120) {
        ptr.vx = ptr.vx * 0.5 + ((p[0] - ptr.x) / dt) * 0.5;
        ptr.vy = ptr.vy * 0.5 + ((p[1] - ptr.y) / dt) * 0.5;
      }
      ptr.x = p[0]; ptr.y = p[1]; ptr.t = now; ptr.seen = now;
      var sp = Math.hypot(ptr.vx * innerWidth / innerHeight, ptr.vy);
      ptr.e = Math.min(1, Math.max(ptr.e, sp * 0.6));
    }, { passive: true });

    addEventListener("pointerdown", function (e) {
      if (e.target.closest && e.target.closest("a,button,input,.dialog,[data-no-ink]")) return;
      var p = uvOf(e);
      bloom = [p[0], p[1], 0.9, ++hue];
      ripples.push({ x: p[0], y: p[1], t0: performance.now() });
      if (ripples.length > 4) ripples.shift();
    });
  }

  /* when nobody touches it for a while, a ghost brush wanders */
  function ghost(now) {
    if (now - ptr.seen < 4000) return;
    var s = now / 1000, x = 0.5 + 0.38 * Math.sin(s * 0.23) * Math.cos(s * 0.11), y = 0.5 + 0.34 * Math.sin(s * 0.17 + 1.3);
    if (ptr.x >= 0) { ptr.vx = (x - ptr.x) * 30; ptr.vy = (y - ptr.y) * 30; }
    ptr.x = x; ptr.y = y; ptr.e = Math.max(ptr.e, 0.35);
  }

  /* ---------- frame ---------- */
  var t0 = performance.now(), last = 0, mouse = [-9, -9];
  function frame(now) {
    var T = (now - t0) / 1000 + 40;
    if (!still) ghost(now);

    /* step */
    gl.useProgram(step);
    frame.i = (frame.i || 0) ^ 1;
    var src = dye[frame.i], dst = dye[1 - frame.i];
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
    gl.viewport(0, 0, sw, sh);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.t);
    gl.uniform1i(step.u("S"), 0);
    gl.uniform2f(step.u("R"), sw, sh);
    gl.uniform1f(step.u("T"), T);
    var vmax = 3, vl = Math.hypot(ptr.vx, ptr.vy), vs = vl > vmax ? vmax / vl : 1;
    gl.uniform2f(step.u("P"), ptr.x, ptr.y);
    gl.uniform2f(step.u("V"), ptr.vx * vs, ptr.vy * vs);
    gl.uniform1f(step.u("E"), still ? 0 : ptr.e);
    var ci = Math.floor(now / 1400), cf = (now % 1400) / 1400, a = color(ci), b = color(ci + 1);
    gl.uniform3f(step.u("C"), a[0] + (b[0] - a[0]) * cf, a[1] + (b[1] - a[1]) * cf, a[2] + (b[2] - a[2]) * cf);
    if (bloom) {
      var bc = color(bloom[3]);
      gl.uniform3f(step.u("C"), bc[0], bc[1], bc[2]);
      gl.uniform4f(step.u("B"), bloom[0], bloom[1], bloom[2], 0);
      bloom = null;
    } else gl.uniform4f(step.u("B"), -9, -9, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ptr.e *= 0.92; ptr.vx *= 0.9; ptr.vy *= 0.9;

    /* show */
    gl.useProgram(show);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.bindTexture(gl.TEXTURE_2D, dst.t);
    gl.uniform1i(show.u("S"), 0);
    gl.uniform2f(show.u("R"), cv.width, cv.height);
    gl.uniform1f(show.u("T"), T);
    gl.uniform1f(show.u("N"), pal.N);
    for (var k in KEYS) gl.uniform3fv(show.u(k), pal[k]);
    var asp = innerWidth / innerHeight;
    if (ptr.x >= 0) { mouse[0] += (ptr.x * asp - mouse[0]) * 0.05; mouse[1] += (ptr.y - mouse[1]) * 0.05; }
    gl.uniform2f(show.u("M"), mouse[0], mouse[1]);
    var K = new Float32Array(16);
    for (var i = 0; i < 4; i++) {
      var r = ripples[i];
      K[i * 4 + 2] = -1;
      if (r) { K[i * 4] = r.x; K[i * 4 + 1] = r.y; K[i * 4 + 2] = (now - r.t0) / 1000; }
    }
    gl.uniform4fv(show.u("K[0]"), K);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || now - last < 30) return; /* ~33 fps */
    last = now;
    frame(now);
  }
  addEventListener("resize", size);
  size();
  if (still) frame(performance.now());
  else requestAnimationFrame(loop);
})();
