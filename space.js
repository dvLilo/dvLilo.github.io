// Render the textures once. Scrolling moves the layers at different depths.
function setupSpace(canvas){
  const ctx = canvas.getContext('2d');
  const twinkles = canvas.parentElement.querySelector('.twinkles');
  const visible = new IntersectionObserver(([entry])=>{
    twinkles.hidden = !entry.isIntersecting;
  });
  visible.observe(canvas);
  let seed = 704;
  function random(){
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed/4294967296;
  }
  function layer(width,height){
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    return surface.getContext('2d');
  }

  const grid = Float32Array.from({length:65536},()=>random()*2-1);
  function noise(x,y){
    const i=Math.floor(x), j=Math.floor(y);
    const a=(j&255)*256, b=((j+1)&255)*256;
    const l=i&255, r=(i+1)&255;
    let u=x-i, v=y-j;
    u*=u*(3-2*u);
    v*=v*(3-2*v);
    return (1-v)*(grid[a+l]*(1-u)+grid[a+r]*u)+v*(grid[b+l]*(1-u)+grid[b+r]*u);
  }

  // Dust lanes break up the band of distant stars across the chapter boundary.
  function galaxy(){
    const w=960, h=480, sky=layer(w,h);
    const pixels=sky.createImageData(w,h);
    for(let y=0;y<h;y++){
      for(let x=0;x<w;x++){
        const u=x/w, v=y/h;
        let density=0;
        for(let f=1;f<=64;f*=2) density+=noise(x*f/90,y*f/90)/Math.sqrt(f);
        const d=u+.32*v-.49+.044*density;
        const band=Math.exp(-d*d*63);
        const dust=Math.exp(-d*d*1250)*.8;
        const glow=band*(1-dust)*Math.max(.02,1+density*.7+random()*.26);
        const warmth=Math.exp(-d*d*250);
        const i=(y*w+x)*4;
        pixels.data[i]=glow*(23+45*warmth);
        pixels.data[i+1]=glow*(33+24*warmth);
        pixels.data[i+2]=glow*(61-10*warmth);
        // Fade the dust at its texture boundary so overlapping layers blend.
        pixels.data[i+3]=255*Math.min(1, u*10, (1-u)*10);
      }
    }
    sky.putImageData(pixels,0,0);
    return sky.canvas;
  }

  function starLayer(w,h,near){
    const sky=layer(w,h);
    const count=Math.round(w*h*(near ? .00095 : .01));
    for(let i=0;i<count;i++){
      const v=random();
      const u=random()<.45 ? .37-.24*v+(random()+random()-1)*.27 : random();
      const x=u*w, y=v*h;
      const brightness=random()**4;
      // Animate a small subset of actual near stars without repainting the sky.
      if(near && brightness>.84 && u>0 && u<1){
        const star=document.createElement('i');
        star.style.left=u*100+'%';
        star.style.top=v*100+'%';
        star.style.animationDuration=(2.4+3.6*random())+'s';
        star.style.animationDelay=(-6*random())+'s';
        twinkles.append(star);
        continue;
      }
      const radius=near ? .6+brightness*1.25 : .24+brightness*.68;
      const tint=random();
      const color=tint<.15?'255,215,175':tint<.47?'169,206,255':'245,248,255';
      sky.globalAlpha=(near ? .55 : .28)+brightness*.45;
      if(near && brightness>.67){
        const halo=sky.createRadialGradient(x,y,0,x,y,radius*8);
        halo.addColorStop(0,'rgba('+color+',.85)');
        halo.addColorStop(.23,'rgba('+color+',.15)');
        halo.addColorStop(1,'rgba('+color+',0)');
        sky.fillStyle=halo;
        sky.fillRect(x-radius*8,y-radius*8,radius*16,radius*16);
      }
      sky.fillStyle='rgb('+color+')';
      sky.beginPath();
      sky.arc(x,y,radius,0,Math.PI*2);
      sky.fill();
    }
    return sky.canvas;
  }

  // Build a rough height field, carve impact bowls, then light its normals.
  function asteroid(size){
    const rock=layer(size,size);
    const heights=new Float32Array(size*size);
    const offset=random()*150;
    for(let y=0;y<size;y++){
      for(let x=0;x<size;x++){
        const u=2*x/size-1, v=2*y/size-1;
        const shape=.65-u*u-v*v*1.34+.27*noise(u*2+offset,v*2)+.09*noise(u*5,v*5);
        if(shape<=0) continue;
        let z=Math.sqrt(shape);
        for(let f=6;f<size;f*=2) z+=noise(u*f+offset,v*f)*.55/f;
        heights[y*size+x]=Math.max(.001,z);
      }
    }
    for(let n=0;n<120;n++){
      const cx=random()*size, cy=random()*size, r=size*(.007+.095*random()**5);
      for(let y=Math.floor(cy-r);y<cy+r;y++){
        for(let x=Math.floor(cx-r);x<cx+r;x++){
          const i=y*size+x;
          if(!heights[i]) continue;
          const d=Math.hypot(x-cx,y-cy)/r;
          if(d<1) heights[i]+=r/size*(.16*Math.exp(-100*(d-.8)**2)-.72*Math.max(0,.6-d*d));
        }
      }
    }
    const pixels=rock.createImageData(size,size);
    for(let i=size;i<heights.length-size;i++){
      if(!heights[i]) continue;
      const nx=(heights[i-1]-heights[i+1])*size/4;
      const ny=(heights[i-size]-heights[i+size])*size/4;
      const light=Math.max(0,(-.87*nx-.47*ny+.12)/Math.hypot(nx,ny,1));
      const shade=light*(140+random()*83)*Math.min(1,Math.max(0,1.7-2*(i%size)/size));
      pixels.data.set([9+shade,12+shade*.95,20+shade*.91,255],4*i);
    }
    rock.putImageData(pixels,0,0);
    return rock.canvas;
  }

  let previous, textures;
  function prepare(){
    if(textures) return;
    const aspect=Math.min(4,Math.max(.8,innerWidth*(innerWidth<=innerHeight ? 2.69 : 2.16)/innerHeight));
    const height=Math.round(1440/Math.sqrt(aspect));
    const width=Math.round(height*aspect);
    textures=[galaxy(),starLayer(width,height,false),starLayer(width,height,true),asteroid(448),asteroid(144)];
  }
  // Prepare offscreen so the first scroll into the galaxy only composites layers.
  if(window.requestIdleCallback) window.requestIdleCallback(prepare);
  else setTimeout(prepare,500);
  return progress=>{
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio,1.5,2560/w);
    const width=Math.round(w*ratio), height=Math.round(h*ratio);
    if(canvas.width!==width || canvas.height!==height){
      canvas.width=width;
      canvas.height=height;
    }else if(previous===progress) return;
    previous=progress;
    prepare();
    const [cloud,far,near,large,small]=textures;
    const travel=progress-.45;
    const opening=w-innerWidth*.6;
    twinkles.style.transform='translateX('+w*(travel*.11-.04)+'px)';
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    ctx.drawImage(cloud,opening*(travel*.21-.09),0,opening*1.2,h);
    // A fainter dust lane leads out of the chapter.
    ctx.save();
    ctx.globalAlpha=.38;
    ctx.translate(w*(1.25+travel*.13),h);
    ctx.rotate(Math.PI);
    ctx.drawImage(cloud,0,0,w*.88,h);
    ctx.restore();
    ctx.drawImage(far,w*(travel*.23-.1),0,w*1.23,h);
    ctx.drawImage(near,w*(travel*.11-.04),0,w*1.1,h);
    ctx.globalCompositeOperation='source-over';
    const unit=Math.min(h,w*.42);
    function drawRock(surface,x,y,r,angle){
      ctx.save();
      ctx.translate(opening*x,h*y);
      ctx.rotate(angle);
      ctx.drawImage(surface,-unit*r,-unit*r,unit*r*2,unit*r*2);
      ctx.restore();
    }
    drawRock(small,.32-travel*.06,.23+travel*.05,.052,.42+travel*.25);
    drawRock(large,.48-travel*.14,.55+travel*.13,.189,-.28+travel*.52);
  };
}
