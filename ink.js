/* watercolor background: one fragment shader, colors read from the CSS palette */
(function () {
  var cv = document.getElementById("ink");
  var gl = cv && cv.getContext("webgl", { antialias: false, alpha: false });
  if (!gl) { if (cv) cv.remove(); return; }

  var vs = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  var fs = [
    "precision mediump float;",
    "uniform vec2 R,M;uniform float T,N;uniform vec3 PA,P0,P1,P2,P3;",
    "float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);",
    " return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}",
    "float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}",
    /* one pigment layer: flat wash + darker pooled rim, multiply by day, glow by night */
    "vec3 wash(vec3 c,vec3 g,float v,float th){",
    " float m=smoothstep(th,th+.02,v);",
    " float rim=m*(1.-smoothstep(th,th+.07,v));",
    " float a=m*.5+rim*.4;",
    " return mix(c*mix(vec3(1.),g,a),c+g*a*.45,N);}",
    "void main(){",
    " vec2 uv=gl_FragCoord.xy/R.y;float t=T*.025;",
    " vec2 q=vec2(fbm(uv*1.5+t),fbm(uv*1.5-t+5.2));",
    " vec2 d=M-uv;float md=exp(-dot(d,d)*5.);",
    " vec2 w=uv*1.25+1.5*q+d*md*.5;",
    " vec3 c=PA;",
    " c=wash(c,P0,fbm(w+vec2(0.,t)),.55);",
    " c=wash(c,P1,fbm(w*1.1+vec2(3.1,-t)),.6);",
    " c=wash(c,P2,fbm(w*.9+vec2(-t,7.7)),.62);",
    " c=wash(c,P3,fbm(w*1.2+vec2(9.,t*.5)),.64);",
    " c*=1.-(n(gl_FragCoord.xy*.9)-.5)*.08;", /* granulation */
    " gl_FragColor=vec4(c,1.);}"
  ].join("\n");

  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  var pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return; }
  gl.useProgram(pr);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  var U = {};
  ["R", "M", "T", "N", "PA", "P0", "P1", "P2", "P3"].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });

  /* palette: tween from current to target on theme change */
  var keys = { PA: "--paper", P0: "--lilac", P1: "--pink", P2: "--mint", P3: "--butter" };
  var cur = null, from = null, to = null, tw = 1;
  function hex(v) {
    v = v.trim().replace("#", "");
    return [0, 2, 4].map(function (i) { return parseInt(v.substr(i, 2), 16) / 255; });
  }
  function read() {
    var cs = getComputedStyle(document.documentElement), o = {};
    for (var k in keys) o[k] = hex(cs.getPropertyValue(keys[k]));
    o.N = [document.documentElement.dataset.theme === "night" ? 1 : 0];
    return o;
  }
  function lerp(a, b, t) {
    var o = {};
    for (var k in a) o[k] = a[k].map(function (v, i) { return v + (b[k][i] - v) * t; });
    return o;
  }
  cur = read();
  document.addEventListener("themechange", function () {
    from = cur; to = read(); tw = 0;
    if (still) draw(performance.now());
  });

  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SCALE = 0.5; /* render at half res, CSS stretches it: softer + cheaper */
  var mouse = [-9, -9], target = [-9, -9];

  function size() {
    cv.width = Math.ceil(innerWidth * SCALE);
    cv.height = Math.ceil(innerHeight * SCALE);
    gl.viewport(0, 0, cv.width, cv.height);
    if (still) draw(performance.now());
  }
  addEventListener("resize", size);
  addEventListener("pointermove", function (e) {
    target = [e.clientX * SCALE / cv.height, (innerHeight - e.clientY) * SCALE / cv.height];
  }, { passive: true });

  var t0 = performance.now(), last = 0;
  function draw(now) {
    if (tw < 1) {
      tw = still ? 1 : Math.min(1, tw + 0.05);
      cur = lerp(from, to, 1 - Math.pow(1 - tw, 3));
    }
    mouse[0] += (target[0] - mouse[0]) * 0.04;
    mouse[1] += (target[1] - mouse[1]) * 0.04;
    gl.uniform2f(U.R, cv.width, cv.height);
    gl.uniform2f(U.M, mouse[0], mouse[1]);
    gl.uniform1f(U.T, (now - t0) / 1000 + 40);
    gl.uniform1f(U.N, cur.N[0]);
    for (var k in keys) gl.uniform3fv(U[k], cur[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || now - last < 33) return; /* ~30fps is plenty for paint */
    last = now;
    draw(now);
  }
  size();
  if (!still) requestAnimationFrame(loop);
})();
