async function drawTornPortrait(photo) {
  const mask = new Image();
  mask.src = "assets/footer-mask.svg?v=tear1";
  await Promise.all([photo.decode(), mask.decode()]);
  const source = document.createElement("canvas");
  const w = source.width = photo.naturalWidth;
  const h = source.height = photo.naturalHeight;
  const ctx = source.getContext("2d");
  ctx.drawImage(photo, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0, w, h);

  const surface = document.createElement("canvas");
  surface.width = w;
  surface.height = h;
  surface.className = "footer-portrait";
  surface.setAttribute("aria-hidden", "true");
  const gl = surface.getContext("webgl", {antialias:false});
  if (!gl) throw Error("WebGL unavailable");
  const program = setupProgram(gl, `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D photo;
    uniform float clock;
    uniform float heightSeed;
    ${NOISE}
    ${PORTRAIT_DISTORTION}
    void main(){
      vec2 uv=vec2(vUv.x,1.-vUv.y);
      float y=uv.y;
      vec4 original=texture2D(photo,uv);
      // Follow the white shirt's actual edges before shifting the jacket.
      bool shirt=abs(uv.x-.46)<.16 && original.g>.42;
      if(y<.72 || shirt){
        float a=original.a*(1.-smoothstep(.83,.96,y));
        gl_FragColor=vec4(original.rgb*a,a);
        return;
      }
      vec2 field;
      float flow,fine;
      float t=clock*.22;
      float rough=portraitField(vec2((uv.x-.5)*.8,y),t,field,flow,fine);
      // Broad peaks and narrow strands drift together without flickering.
      float phase=heightSeed+t*.65;
      float peaks=noise(vec2(uv.x*13.,phase));
      float strands=noise(vec2(uv.x*64.,phase*1.4));
      float height=clamp(.72*(peaks-.5)+.46*(strands-.5)+.32*rough+.5,0.,1.);
      float edge=mix(.865,.72,height);
      float amount=smoothstep(edge,edge+.087,y);
      vec2 p=uv+portraitShift(rough)*amount;
      vec4 pixel=texture2D(photo,p);
      if(abs(p.x-.46)<.16 && pixel.g>.42) pixel=original;
      float l=dot(pixel.rgb,vec3(.3,.59,.11));
      float fire=shoulderLight(rough,l,t,y);
      float alpha=pixel.a*(1.-amount*erodeShoulder(rough,fire));
      alpha*=1.-smoothstep(.87,.955,y+.17*rough+.065*(height-.5));
      alpha*=1.-smoothstep(.94,.99,y);
      vec3 steel=mix(vec3(.035,.06,.11),vec3(.37,.51,.66),smoothstep(.14,.87,fire));
      steel=mix(steel,vec3(.72,.82,.91),smoothstep(.66,.95,fire));
      vec3 color=mix(pixel.rgb,steel,amount);
      gl_FragColor=vec4(color*alpha,alpha);
    }`);
  makeTexture(0, source, gl, gl.RGBA);
  gl.uniform1f(gl.getUniformLocation(program, "heightSeed"), Math.random()*100);
  const clock = gl.getUniformLocation(program, "clock");
  let visible = false, frame;
  function draw(now) {
    frame = null;
    if (!visible) return;
    gl.uniform1f(clock, paused ? 0 : now/1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!paused) frame = requestAnimationFrame(draw);
  }
  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(draw);
  }
  // Paint the first frame before waiting for visibility notifications.
  gl.uniform1f(clock, paused ? 0 : performance.now()/1000);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  photo.replaceWith(surface);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(surface);
  button.addEventListener("click", schedule);
  reduced.addEventListener("change", schedule);
}

const footerPortrait = find("img.footer-portrait");
drawTornPortrait(footerPortrait).catch(error => {
  console.warn("Using static footer cutout", error);
  footerPortrait.hidden = false;
});
