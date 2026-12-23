const canvas = find("canvas");
const fallback = find(".stage img");
fallback.src = profile.image;
fallback.style.height = profile.height * 100 + "%";
fallback.style.top = profile.y * 100 + "%";
fallback.style.left = "calc(50% + " + profile.x * 100 + "svh)";
const gl = canvas.getContext("webgl", {antialias:false, alpha:false});
const button = find(".motion");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let paused = reduced.matches;
function unavailable(error) {
  console.warn("Using static portrait", error);
  canvas.hidden = button.hidden = find(".distortion").hidden = find("#study").hidden = true;
  find('a[href="#study"]').hidden = true;
  fallback.hidden = false;
}
async function start() {
const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const NOISE = `float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i),                 hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float turbulence(vec2 p){
  return noise(p)*.48+noise(p*2.13)*.26+noise(p*4.27)*.15+
         noise(p*8.64)*.075+noise(p*17.2)*.035;
}
`;
const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uImage;
uniform sampler2D uDepth;
uniform sampler2D uWake;
uniform sampler2D uName;
uniform float uNameShift;
uniform vec2 uMouse;
uniform vec3 uCursor;
uniform float uTime, uAspect, uTextureAspect, uIntensity;
uniform vec3 uFrame;
${NOISE}
vec2 portraitAt(vec2 p,float torso){
  // Follow the photographed shirt out to the crop, then continue its
  // outer pixels along the shoulder slope until they blend into shadow.
  float extension=max(abs(p.x-.5)-.48,0.);
  p.y-=torso*extension*(.21+.44*extension+.025*sin(extension*18.+p.x*3.));
  p.x=mix(p.x,clamp(p.x,.02,.98),torso);
  float depth=texture2D(uDepth,p).r;
  p-=uMouse*(depth-.38)*vec2(.038,.018);
  p.x=mix(p.x,clamp(p.x,.01,.99),torso);
  depth=texture2D(uDepth,p).r;
  float a=smoothstep(.07,.165,depth)*smoothstep(0.,.018,min(p.x,1.-p.x)+torso)*smoothstep(.0,.025,p.y);
  vec3 photo=texture2D(uImage,p).rgb;
  float l=dot(photo,vec3(.3,.59,.11));
  return vec2(l,a);
}
void main(){
  float t=uTime*.22;
  vec2 screen=vec2(vUv.x-.5,1.-vUv.y);
  vec2 q=screen*vec2(uAspect,1.);
  vec2 pointerOffset=q-uCursor.xy;
  float wake=texture2D(uWake,vec2(vUv.x,screen.y)).a;
  float shear=0.;
  if(wake>.001){
    float streak=noise(q*vec2(135.,21.)+vec2(0.,uTime*1.7))-.5;
    float eddy=noise(q*vec2(38.,29.)-uTime*.85)-.5;
    shear=wake*(streak+.65*eddy);
    vec2 shift=vec2(.026*eddy*wake,.075*shear);
    q+=shift;
    screen+=shift/vec2(uAspect,1.);
  }
  // Two banks of light behind the silhouette, pushed outward on phones.
  vec2 sky=screen-uMouse*.012;
  float narrow=1.-smoothstep(.5,1.35,uAspect);
  float spread=mix(.207,.435,narrow);
  vec2 left=(sky-vec2(-spread,.625))*vec2(2.45,1.86);
  vec2 right=(sky-vec2(spread,.714))*vec2(2.18,2.03);
  float light=.84*exp(-2.55*dot(left,left))+.91*exp(-2.6*dot(right,right));
  // Soft, staggered columns suggest distant buildings through haze.
  float column=sky.x*uAspect;
  float grid=column*10.;
  float blocks=noise(vec2(floor(grid)+smoothstep(.64,1.,fract(grid)),3.7));
  float towers=noise(vec2(column*26.,11.2));
  float horizon=.81-.17*blocks-.046*towers;
  float shadow=smoothstep(horizon-.09,horizon+.09,sky.y);
  float shafts=noise(vec2(column*48.,sky.y*3.));
  light*=1.-shadow*(.29+.21*towers)+.075*(shafts-.5)*smoothstep(.35,.69,sky.y);
  vec3 bg=vec3(.016+light+.21*shear);
  // Composite the lettering beneath the portrait, including its torn edges.
  vec2 nameUV=screen+vec2(.5,-uNameShift);
  float letters=texture2D(uName,nameUV).r;
  // Let the skyline's light carry through the type.
  float nameBand=exp(-35.*pow(abs(nameUV.y-.5),2.));
  vec3 silverType=mix(vec3(.77,.76,.75),bg,.22);
  bg=mix(bg*(.96-.34*nameBand),silverType,letters);
  // Work in units of photo height so that phone and desktop use the same crop.
  vec2 size=vec2(uTextureAspect,1.)*uFrame.z;
  float fit=min(1.,uAspect*1.18);
  vec2 centered=q-vec2(0.,.5);
  vec2 uv=(centered/fit+vec2(0.,.5)-uFrame.xy-uMouse*.012)/size+vec2(.5,0.);
  float y=uv.y;
  float band=smoothstep(.23,.47,y)*(1.-smoothstep(.625,.725,y));
  vec2 field=q*vec2(17.,7.)+vec2(t*.45,-t);
  float flow=turbulence(field);
  float fine=turbulence(q*vec2(150.,39.)+vec2(flow*5.,-t*2.));
  float rough=flow-.5+(fine-.5)*.85;
  float uAmount=uIntensity;
  // A small break in the distortion lets one eye show through.
  vec2 focus=(uv-vec2(.335,.427))/vec2(.18,.098);
  float glimpse=(1.-smoothstep(.36,1.28,length(focus)+rough*.6))
                *(1.-smoothstep(.92,1.,uAmount));
  float k=uAmount*band*mix(1.,.015,glimpse);
  // Carry the same broken streaks into the hair and along the collar.
  float across=abs(uv.x-.5);
  // Preserve the natural sweep of the hair, breaking up only the outer locks.
  float locks=smoothstep(.18,.39,abs(uv.x-.46)+.095*rough+.04*sin(uv.x*24.));
  float hair=(1.-smoothstep(.19,.36,y))*locks;
  float crown=1.-smoothstep(.12,.235,y);
  float strands=max(crown*locks,hair)*uAmount;
  float neck=smoothstep(.60,.72,y)*(1.-smoothstep(.84,.96,y))
             *smoothstep(.04,.23,across);
  // Use the cheek's displacement and erosion across both shoulders.
  float shirt=smoothstep(.71,.85,y)*smoothstep(.225,.405,across+.05*rough);
  float shoulder=shirt*uAmount;
  neck*=1.-smoothstep(.24,.34,across);
  float chin=(1.-smoothstep(.12,.31,across))*smoothstep(.59,.69,y)
             *(1.-smoothstep(.736,.81,y));
  float lower=smoothstep(.75,.81,y);
  float fringe=uAmount*(hair*.20+neck*.055+chin*.38+lower*.055*neck);
  vec2 p=uv+vec2(rough*.05,rough*.48)*(k+fringe+shoulder);
  p+=vec2(.028,.155)*rough*strands*smoothstep(-.04,.085,y);
  float torso=smoothstep(.64,.74,y);
  vec2 pixel=portraitAt(p,torso);
  float l=pixel.x, a=pixel.y;
  // A moving shadow crosses the face between two broken ribbons of light.
  float side=abs(uv.x-.54+.16*rough+.09*sin(2.*t+y*7.));
  float rim=smoothstep(.025,.38,side);
  float fire=(rim*.62+rough*.75+l*.46+.14*sin(t+y*10.));
  float reveal=smoothstep(.72,1.12,fire+rough*.45);
  a*=1.-k*reveal;
  float shoulderFire=.62+rough*.75+l*.46+.14*sin(t+y*10.);
  a*=1.-shoulder*smoothstep(.72,1.12,shoulderFire+rough*.45);
  // Cut narrow moving gaps through the hair.
  float gaps=1.-smoothstep(.415,.515,fine+.28*(flow-.5));
  a*=1.-smoothstep(.0,.85,strands)*gaps;
  float red=smoothstep(.14,.87,fire)*smoothstep(.27,.49,y+rough*.23);
  vec3 ink=vec3(.024,.016,.019)+vec3(1.,.23,.21)*red+
           vec3(.05,.39,.38)*smoothstep(.83,1.13,fire)*red;
  ink+=l*.06;
  float shade=smoothstep(.68,.97,y);
  float tone=max(.0,l*1.18-.16);
  vec3 silver=vec3(tone)*mix(vec3(1.),vec3(.94,.75,.72),uAmount);
  float blend=uAmount*(1.-.46*glimpse);
  vec3 face=mix(silver,ink,blend*(1.-smoothstep(.67,.81,y)));
  face*=1.-.82*shade;
  face+=vec3(.22,.024,.015)*uAmount*torso*l*(1.-shade);
  float streak=smoothstep(-.09,.38,rough+.10*sin(field.x*1.8+t));
  float ember=uAmount*(.68*hair+.74*neck+.82*chin)*streak;
  float trails=smoothstep(-.19,.29,rough+.13*sin(field.x*2.4-t));
  float throat=(1.-smoothstep(.10,.27,across))*(1.-smoothstep(.84,.93,y));
  ember+=uAmount*lower*(.31*neck+.46*throat)*trails;
  face+=vec3(1.,.13,.10)*ember;
  face=mix(face,vec3(.024,.016,.019)+vec3(1.,.23,.21)*smoothstep(.14,.87,shoulderFire),shoulder);
  a*=1.-fringe*smoothstep(.12,.41,rough);
  // Let the light fall off below the collar rather than cutting off the photo.
  vec3 color=mix(bg,face,a);
  // Let individual vertical streaks recede at different heights.
  vec2 offset=pointerOffset;
  float strand=noise(vec2(q.x*96.+flow,t*.65))-.5;
  float width=abs(offset.x+.023*rough);
  float height=abs(offset.y+.105*strand+.045*rough);
  float clear=uCursor.z*uAmount*(1.-smoothstep(.018,.092,width))
             *(1.-smoothstep(.025,.139,height+.09*rough));
  if(clear>.001){
    vec2 original=portraitAt(uv,torso);
    float toneUnder=max(0.,original.x*1.12-.19)*(1.-.82*shade);
    vec3 under=toneUnder*mix(vec3(.54,.31,.30),vec3(.97,.42,.36),red);
    color=mix(color,mix(bg,under,original.y),clear);
  }
  color=mix(color,vec3(.015),smoothstep(.81,1.03,q.y)*.96);
  // Reseed each screen pixel independently, without shifting the pattern.
  float seed=mod(floor(uTime*24.),4096.);
  vec3 grainKey=fract(vec3(gl_FragCoord.xy,seed)*vec3(.1031,.1030,.0973));
  grainKey+=dot(grainKey,grainKey.yzx+33.33);
  float grain=fract((grainKey.x+grainKey.y)*grainKey.z);
  color+=(grain-.5)*(.082+.10*light+.11*k*a);
  gl_FragColor=vec4(color,1.);
}`;
function setupProgram(gl,fragment){
function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(s));
  return s;
}

const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragment));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);

// fullscreen quad
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
const aPos = gl.getAttribLocation(prog, 'aPos');
gl.enableVertexAttribArray(aPos);
gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

return prog;
}
const prog=setupProgram(gl,FRAG);
const U = {};
for(const name of ["Image","Depth","Time","Mouse","Cursor","Aspect","TextureAspect","Intensity","Frame","NameShift"])
  U[name]=gl.getUniformLocation(prog,"u"+name);
function makeTexture(unit, source, context=gl) {
  const gl=context;
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
  return t;
}

// Separate mask channels let the distortion follow each lower edge.
function createMark(){
  const svg=find(".mark svg");
  const surface=document.createElement("canvas");
  surface.width=264;
  surface.height=341;
  surface.setAttribute("aria-hidden","true");
  const ctx=surface.getContext("webgl",{antialias:false});
  if(!ctx) return;
  const program=setupProgram(ctx,`
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D shapes;
    uniform vec3 silver, accent;
    uniform float clock;
    ${NOISE}
    void main(){
      vec2 uv=vec2(vUv.x,1.-vUv.y);
      float t=clock*.22;
      vec2 q=uv*vec2(.42,.54);
      float flow=turbulence(q*vec2(17.,7.)+vec2(t*.45,-t));
      float fine=turbulence(q*vec2(150.,39.)+vec2(flow*5.,-t*2.));
      float rough=flow-.5+(fine-.5)*.85;
      // Each blob ends at a different height in the shared SVG viewBox.
      vec2 band=smoothstep(vec2(.605,.482),vec2(.79,.64),uv.y+rough*vec2(.135,.096));
      vec2 shift=vec2(.054,.44)*rough;
      vec2 coverage=vec2(texture2D(shapes,uv+shift*band.x*1.38).r,
                         texture2D(shapes,uv+shift*band.y).g);
      coverage.x*=1.-smoothstep(.95,1.,uv.y);
      float fire=.61+rough*.88+.12*sin(t+uv.y*10.);
      coverage*=1.-band*smoothstep(.65,1.06,fire+rough*.55);
      float alpha=min(1.,coverage.x+coverage.y);
      vec3 ink=vec3(.024,.016,.019)+accent*smoothstep(.14,.87,fire);
      vec3 rgb=mix(silver,ink,dot(coverage,band)/max(.001,coverage.x+coverage.y));
      gl_FragColor=vec4(rgb*alpha,alpha);
    }`);
  const mask=document.createElement("canvas");
  mask.width=528;
  mask.height=682;
  const pen=mask.getContext("2d");
  pen.scale(2,2);
  const blobs=[find("#ld-left"),find("#ld-right")];
  blobs.forEach((blob,i)=>{
    pen.fillStyle=i ? "#0f0" : "#f00";
    blob.querySelectorAll("path").forEach(path=>pen.fill(new Path2D(path.getAttribute("d"))));
  });
  makeTexture(0,mask,ctx);
  const silver=getComputedStyle(svg).color.match(/\d+/g).slice(0,3).map(n=>Number(n)/255);
  ctx.uniform3fv(ctx.getUniformLocation(program,"silver"),silver);
  const accents=new Map([
    ["red",[1,.23,.21]],
    ["graphite",[.54,.53,.52]],
    ["burgundy",[.63,.18,.23]]
  ]);
  const preview=new URLSearchParams(location.search).get("logo");
  ctx.uniform3fv(ctx.getUniformLocation(program,"accent"),
    accents.get(preview) ?? accents.get(profile.logoAccent) ?? accents.get("red"));
  const clock=ctx.getUniformLocation(program,"clock");
  svg.after(surface);
  return time=>{
    ctx.uniform1f(clock,time);
    ctx.drawArrays(ctx.TRIANGLE_STRIP,0,4);
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const headingFont=getComputedStyle(find("h1"));
const nameFont=size=>headingFont.fontWeight+" "+size+"px "+headingFont.fontFamily;
const [photo,depth]=await Promise.all([
  loadImage(profile.image),loadImage(profile.depth),
  document.fonts.load(nameFont(100),profile.name.toUpperCase()).catch(console.warn)
]);
makeTexture(0,photo);
makeTexture(1,depth);
gl.uniform1i(U.Image,0);
gl.uniform1i(U.Depth,1);
gl.uniform1f(U.TextureAspect,photo.width/photo.height);
gl.uniform3f(U.Frame,profile.x,profile.y,profile.height);
let time=0,last=0,frame=0,visible=true,x=0,y=0,tx=0,ty=0;
let cursorX=0,cursorY=0,power=0,lastMove=-Infinity,tapped=false;
const hero=find(".hero");
// Paint a low-resolution mask of the actual path. Its alpha decays each frame.
const wake=document.createElement("canvas").getContext("2d");
const wakeTexture=gl.createTexture();
gl.activeTexture(gl.TEXTURE2);
gl.bindTexture(gl.TEXTURE_2D,wakeTexture);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.uniform1i(gl.getUniformLocation(prog,"uWake"),2);
let wakeUntil=0;
function updateWake(now,dt){
  if(!wakeUntil) return;
  const mask=wake.canvas;
  if(paused || now>=wakeUntil){
    wake.clearRect(0,0,mask.width,mask.height);
    wakeUntil=0;
  }else{
    wake.globalCompositeOperation="destination-out";
    wake.globalAlpha=1-Math.exp(-4.5*dt);
    wake.fillRect(0,0,mask.width,mask.height);
    wake.globalAlpha=1;
    wake.globalCompositeOperation="source-over";
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask);
}
// Scatter narrow, tapered cuts along the pointer path.
let origin=null;
function trace(){
  const x=wake.canvas.width*.5+cursorX*wake.canvas.height;
  const y=cursorY*wake.canvas.height;
  if(!origin){origin={x,y};return}
  const dx=x-origin.x,dy=y-origin.y;
  const distance=Math.hypot(dx,dy);
  if(distance<1) return;
  const count=Math.ceil(distance/1.4);
  for(let i=0;i<count;i++){
    const t=(i+Math.random())/count;
    const cx=origin.x+dx*t+(Math.random()-.5)*11;
    const cy=origin.y+dy*t+(Math.random()-.5)*8;
    const length=7+Math.random()*22;
    const width=1+Math.random()*2.6;
    const tilt=length*.14;
    wake.beginPath();
    wake.moveTo(cx+tilt,cy-length);
    wake.lineTo(cx+width,cy-2);
    wake.lineTo(cx-tilt,cy+length*.65);
    wake.lineTo(cx-width,cy+2);
    wake.closePath();
    wake.fill();
  }
  wakeUntil=performance.now()+950;
  origin={x,y};
}
let drawMark;
try { drawMark=createMark(); } catch(error) { console.warn("Using static SVG",error); }
function draw(now){
  frame=0;
  const dt=Math.min((now-last)/1000,.06);
  last=now;
  if(!paused){
    time+=dt;
    const active=tapped ? now-lastMove<850 : Number.isFinite(lastMove);
    if(tapped && !active) resetPointer();
    const ease=1-Math.exp(-5*dt);
    x+=(tx+.14*Math.sin(time*.7)-x)*ease;
    y+=(ty+.08*Math.cos(time*.5)-y)*ease;
    power+=((active?1:0)-power)*(1-Math.exp(-7*dt));
  }
  updateWake(now,dt);
  gl.uniform3f(U.Cursor,cursorX,cursorY,power);
  gl.uniform2f(U.Mouse,x,y);
  gl.uniform1f(U.Time,time);
  const drift=paused ? 0 : Math.min(40, Math.max(0, scrollY * .055));
  canvas.style.transform="translateY("+drift+"px)";
  const progress=Math.min(1,Math.max(0,scrollY/canvas.clientHeight));
  // Leave room above the role caption on phones.
  const rate=canvas.clientWidth<=760 ? .12 : .23;
  gl.uniform1f(U.NameShift,paused ? 0 : rate*progress);
  gl.uniform1f(U.Intensity,profile.distortion);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  drawMark?.(time);
  fallback.hidden=true;
  if(!paused && visible) schedule();
}
function schedule(){
  if(!frame) frame=requestAnimationFrame(draw);
}
// Rasterize once per resize. The DOM heading doubles as a static fallback.
const lettering=document.createElement("canvas").getContext("2d");
const nameTexture=makeTexture(3,lettering.canvas);
gl.uniform1i(gl.getUniformLocation(prog,"uName"),3);
function drawName(){
  const w=lettering.canvas.width=canvas.width;
  const h=lettering.canvas.height=canvas.height;
  const [first,...rest]=profile.name.trim().toUpperCase().split(/\s+/);
  const last=rest.join(" ");
  // Match the portrait's responsive crop, tucking the inner letters behind each cheek.
  const fit=Math.min(1,w/h*1.18);
  const halfFace=h*fit*profile.height*(photo.width/photo.height)*.415;
  const wordWidth=Math.min(.345*w,(.465*w-halfFace)/.95);
  const inset=last ? halfFace-.085*wordWidth : 0;
  const size=Math.min(.275*h,.46*wordWidth);
  lettering.font=nameFont(size);
  lettering.letterSpacing=(size*.09)+"px";
  lettering.fillStyle="white";
  const words=[first,last].filter(Boolean);
  const metrics=words.map(word=>lettering.measureText(word));
  const widths=metrics.map(m=>m.actualBoundingBoxLeft+m.actualBoundingBoxRight);

  const center=w/2+h*fit*profile.x;
  const baseline=(h+metrics[0].actualBoundingBoxAscent-metrics[0].actualBoundingBoxDescent)/2;
  words.forEach((word,i)=>{
    const scale=wordWidth/widths[i];
    const left=last ? (i===0 ? center-inset-wordWidth : center+inset) : center-wordWidth/2;
    lettering.save();
    lettering.translate(left,baseline);
    lettering.scale(scale,1);
    lettering.fillText(word,metrics[i].actualBoundingBoxLeft,0);
    lettering.restore();
  });
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D,nameTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,lettering.canvas);
  gl.activeTexture(gl.TEXTURE2);
}
function resize(){
  const scale=Math.min(devicePixelRatio,2,2000/Math.max(canvas.clientWidth,canvas.clientHeight));
  canvas.width=canvas.clientWidth*scale;
  canvas.height=canvas.clientHeight*scale;
  drawName();
  wake.canvas.height=256;
  wake.canvas.width=Math.max(1,Math.round(256*canvas.width/canvas.height));
  origin=null;
  wakeUntil=-1;
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.uniform1f(U.Aspect,canvas.width/canvas.height);
  schedule();
}
function setPaused(value){
  paused=value;
  if(paused){
    power=0;
    resetPointer();
  }
  button.classList.toggle("paused",paused);
  button.textContent=paused?"Play animation":"Pause animation";
  schedule();
}
button.onclick=()=>setPaused(!paused);
reduced.onchange=e=>setPaused(e.matches);
slider.addEventListener("input",schedule);
function resetPointer(){
  origin=null;
  tx=ty=0;
  tapped=false;
  lastMove=-Infinity;
}
function interact(e){
  if(paused || e.target.closest("a,button,.distortion,header.open")) return resetPointer();
  const rect=canvas.getBoundingClientRect();
  tx=(e.clientX-rect.left)/rect.width*2-1;
  ty=(e.clientY-rect.top)/rect.height*2-1;
  tapped=e.pointerType==="touch";
  const nextX=(e.clientX-rect.left-rect.width/2)/rect.height;
  const nextY=(e.clientY-rect.top)/rect.height;
  // Fast sweeps stay subtle. A brief hover brings the photo into focus.
  power*=Math.exp(-6*Math.hypot(nextX-cursorX,nextY-cursorY));
  cursorX=nextX;
  cursorY=nextY;
  if(e.pointerType==="mouse" && e.type==="pointermove") trace();
  lastMove=performance.now();
}
hero.onpointermove=hero.onpointerdown=interact;
hero.onpointerleave=e=>{if(e.pointerType!=="touch") resetPointer()};
hero.onpointercancel=resetPointer;
window.addEventListener("blur",resetPointer);
window.addEventListener("scroll",resetPointer,{passive:true});
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible) schedule();
}).observe(canvas);
new ResizeObserver(resize).observe(canvas);
setPaused(paused);
resize();
}
if(gl) start().catch(unavailable);
else unavailable("WebGL unavailable");
