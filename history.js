const $ = selector => document.querySelector(selector);
const atlas = $('#atlas'), story = $('#story'), cover = $('#cover');
const chapters = [...story.children];
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const number = i => String(i+1).padStart(2,'0');

const pins = chapters.map((section,i) => {
  const pin = document.createElement('span');
  pin.className = 'pin';
  const label = document.createElement('small');
  label.textContent = number(i);
  pin.append(label,section.dataset.title);
  atlas.append(pin);
  return pin;
});

// Lay out the chapter stops and the paper plane on the same spiral.
function drawMap(){
  if (cover.hidden) return;
  const w = atlas.clientWidth, h = atlas.clientHeight;
  const portrait = w < h*1.35;
  const turns = portrait ? 2.45 : 3.45;
  function point(t){
    const angle = 2*Math.PI*(turns*t-.42);
    const r = .32+.68*t;
    return [w*(.5+.49*r*Math.cos(angle)),h*(.5+.49*r*Math.sin(angle))];
  }
  const path = $('#route');
  path.setAttribute('d', Array.from({length:501},(_,i)=>(i?'L':'M')+point(i/500).join(' ')).join(''));
  pins.forEach((pin,i)=>{
    const [x,y] = point((portrait ? [.11,.29,.43,.65,.8,.93] : [.08,.208,.31,.72,.82,.96])[i]);
    const margin = pin.offsetWidth/2;
    pin.style.left = Math.min(w-margin,Math.max(margin,x))+'px';
    pin.style.top = y+'px';
  });
  const plane = $('#plane');
  const [x,y] = point(1), [a,b] = point(.998);
  plane.style.left=x+'px';
  plane.style.top=y+'px';
  plane.style.rotate=Math.atan2(y-b,x-a)+'rad';
}

function openStory(){
  cover.hidden = $('#home').hidden = true;
  $('#guide').hidden = story.hidden = $('.track').hidden = $('#map').hidden = false;
  resetThread();
  story.focus({preventScroll:true});
  story.scrollLeft = 0;
  update();
}
function showMap(){
  stopGlide();
  $('#guide').hidden = story.hidden = $('.track').hidden = $('#map').hidden = true;
  cover.hidden = $('#home').hidden = false;
  headerLinks.forEach(link=>link.classList.remove('light'));
  drawMap();
  $('#go').focus({preventScroll:true});
}
$('#go').onclick = openStory;
$('#map').onclick = showMap;

const headerLinks = [$('.brand'), $('#map')];
const layers = [...story.querySelectorAll('figure:not(.photo),aside')];

// The tip tracks pointer height. Each point follows its neighbor with a
// short delay, so a change of direction travels down the thread.
function setupThread(){
  const path = $('#guide path'), tip = $('#guide circle');
  const points = Array(13).fill(.78);
  let target = .78, frame, last;

  function draw(now){
    frame = null;
    if (story.hidden) return;
    const w = story.clientWidth*.8, h = story.clientHeight;
    const dt = Math.min((now-last)/1000 || 1/60, .05);
    last = now;
    const step = 1-Math.exp(-dt*9);
    let moving = false;
    for(let i=0;i<points.length;i++){
      // A little tension toward mid-screen keeps the tail from going flat.
      const goal = i ? .5 + (points[i-1]-.5)*.94 : target;
      const delta = goal-points[i];
      points[i] += delta*(i ? step : 1-Math.exp(-dt*2.85));
      if(Math.abs(delta)*h > .1) moving = true;
    }
    const gap = w/(points.length-1);
    let d = 'M'+w+' '+points[0]*h;
    for(let i=1;i<points.length-1;i++){
      const x = w-gap*i;
      d += ' Q'+x+' '+points[i]*h+' '+(x-gap/2)+' '+(points[i]+points[i+1])*h/2;
    }
    path.setAttribute('d',d+' L0 '+points.at(-1)*h);
    tip.setAttribute('cx',w);
    tip.setAttribute('cy',points[0]*h);
    if(moving) frame = requestAnimationFrame(draw);
  }

  function schedule(){
    if(!frame) frame = requestAnimationFrame(draw);
  }
  function reset(){
    target = .78;
    for(let i=0;i<points.length;i++) points[i] = .5 + (target-.5)*.94**i;
    schedule();
  }
  window.addEventListener('pointermove', event=>{
    if(story.hidden || !motion.matches) return;
    target = Math.max(.035,Math.min(.965,event.clientY/innerHeight));
    schedule();
  },{passive:true});
  motion.addEventListener('change',reset);
  window.addEventListener('resize',schedule);
  return reset;
}
const resetThread = setupThread();
const drawSpace = setupSpace($('#cosmos'));
const drawInk = createInk($('#spread'), true);

// Sample the same ink field on a coarse grid. Each tile grows in place
// until it meets its neighbors, with no gaps behind the leading edge.
function setupTiles(surface){
  const ctx = surface.getContext('2d');
  const color = getComputedStyle($('.markup')).backgroundColor;
  let arrival, size, cols, rows;
  return progress=>{
    if(progress<=0){
      if(arrival) ctx.clearRect(0,0,surface.width,surface.height);
      return;
    }
    const width=surface.clientWidth, height=surface.clientHeight;
    if(!arrival || width!==surface.width || height!==surface.height){
      surface.width=width;
      surface.height=height;
      size=Math.max(14,Math.round(Math.min(width,height)/26));
      cols=Math.ceil(width/size);
      rows=Math.ceil(height/size);
      arrival=inkArrival(cols,rows,true);
    }
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle=color;
    for(let i=0;i<arrival.length;i++){
      const col=i%cols, row=Math.floor(i/cols);
      const distance=(cols-1-col)/cols;
      // Stagger the first few columns before the chapter seam enters view.
      const start=Math.min((arrival[i]-.13)*.47+distance*.21,distance*1.4);
      const side=Math.round(size*Math.min(1,(progress-start)/.09));
      if(side<=0) continue;
      const inset=Math.floor((size-side)/2);
      ctx.fillRect(width-(cols-col)*size+inset,row*size+inset,side,side);
    }
  };
}
const drawTiles = setupTiles($('#tiles'));
// Keep each pointer on the same path when scrolling back through the seam.
function setupSwarm(canvas){
  const ctx=canvas.getContext('2d');
  const coral=getComputedStyle($('.click')).backgroundColor;
  const lavender=getComputedStyle($('.markup')).backgroundColor;
  const ink='#171715', paper='#fffdf6';
  const arrow=new Path2D('M0 0 L.78 .39 L.65 .105 L1.08 .105 L1.08 -.105 L.65 -.105 L.78 -.39 Z');
  let seed=749;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const pointerCount=160;
  const pointers=Array.from({length:pointerCount},(_,i)=>({
    y:(i+random())/pointerCount, phase:random()*Math.PI*2,
    reach:random()**1.8, size:random()**2,
    color:[ink,paper,coral,lavender][Math.floor(random()*4)]
  })).sort((a,b)=>a.size-b.size);
  let previous;
  return (left,viewport)=>{
    if(left>viewport*1.85 || left<-.07*viewport) return;
    const t=motion.matches ? Math.max(0,Math.min(1,(1.35-left/viewport)/1.35)) : .4;
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*ratio) || canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);
      canvas.height=Math.round(h*ratio);
    }else if(previous===t) return;
    previous=t;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    const seam=w-.06*viewport;
    const scale=Math.min(42,Math.max(21,viewport*.031),h*.06);
    // The grab points lead the sheet in staggered pulls. Use the same
    // coordinates for the stretched edge and the tips of the three arrows.
    const base=y=>seam-viewport*(.055+.042*Math.sin(y*9+t*8)+.018*Math.sin(y*17-t*6));
    const grips=[.2,.48,.79].map((row,i)=>{
      const phase=t*13-i*2.1;
      const y=Math.round(h*(row+.032*Math.sin(phase)));
      const pull=viewport*Math.sin(t*Math.PI)*(.23+.105*Math.cos(phase));
      return {x:base(y/h)-pull,y,pull};
    });
    const edge=y=>{
      let x=base(y/h);
      for(const grip of grips){
        const distance=Math.abs(y-grip.y)/(.135*h);
        x-=grip.pull*Math.max(0,1-distance)**2;
      }
      return x;
    };
    // Cover the straight section boundary on both sides of the wave.
    ctx.fillStyle=lavender;
    ctx.fillRect(seam-4,0,w-seam+4,h);
    ctx.fillStyle=coral;
    ctx.beginPath();
    ctx.moveTo(w,0);
    for(let y=0;y<=h;y++) ctx.lineTo(edge(y),y);
    ctx.lineTo(w,h);
    ctx.fill();

    const advance=.12+.49*Math.sin(t*Math.PI);
    ctx.lineJoin='round';
    for(const p of pointers){
      const y=.016+.968*p.y+.043*Math.sin(p.phase+t*8);
      const x=seam+viewport*(-.008-p.reach*advance+.025*Math.sin(p.phase+t*10));
      const size=scale*(.15+.85*p.size);
      let opacity=1;
      for(const grip of grips){
        const distance=Math.hypot(x-grip.x,y*h-grip.y)/scale;
        opacity=Math.min(opacity,(distance-1.25)/.85);
      }
      if(opacity<=0) continue;
      ctx.save();
      ctx.globalAlpha=opacity;
      ctx.translate(x,y*h);
      ctx.rotate(.41+.43*Math.sin(p.phase+t*5));
      ctx.scale(size,size);
      ctx.fillStyle=p.color;
      ctx.strokeStyle=p.color===ink ? paper : ink;
      ctx.lineWidth=Math.max(.065,1/size);
      ctx.fill(arrow);
      ctx.stroke(arrow);
      ctx.restore();
    }
    for(const {x,y} of grips){
      ctx.save();
      ctx.translate(x,y);
      const handle=scale*.32;
      ctx.fillStyle=paper;
      ctx.strokeStyle=ink;
      ctx.lineWidth=scale*.06;
      ctx.fillRect(-handle/2,-handle/2,handle,handle);
      ctx.strokeRect(-handle/2,-handle/2,handle,handle);
      ctx.rotate(.62);
      ctx.scale(scale,scale);
      ctx.fillStyle=ink;
      ctx.strokeStyle=paper;
      ctx.lineWidth=.07;
      ctx.fill(arrow);
      ctx.stroke(arrow);
      ctx.restore();
    }
  };
}
const drawSwarm=setupSwarm($('#swarm'));

// Work in local canvas coordinates so the collaborators follow the live layout.
function setupWorkspace(){
  const section = $('.now'), board = $('.artboard'), workspace = $('.workspace');
  const lines = [...board.querySelectorAll('h2 span')];
  const link = board.querySelector('a');
  const cursors = [
    ['Limay','#1473eb'], ['HTML','#d34621'], ['CSS','#873bd5'],
    ['PHP','#4554c3'], ['JavaScript','#007b62'], ['AI','#c52875']
  ].map(([name,tint])=>{
    const cursor = document.createElement('span');
    cursor.style.setProperty('--tint',tint);
    cursor.append(Object.assign(document.createElement('b'),{textContent:name}));
    $('.collaborators').append(cursor);
    return cursor;
  });
  let previous;
  function draw(){
    const rect = section.getBoundingClientRect();
    const w=workspace.clientWidth, h=workspace.clientHeight;
    const atEnd=story.scrollWidth-story.clientWidth-story.scrollLeft<1;
    const progress = motion.matches && !atEnd ? Math.min(1,Math.max(0,(.15*w-rect.left)/(rect.width-.85*w))) : 1;
    $('#guide').style.opacity = Math.min(1,Math.max(0,rect.left/w));
    if(rect.left>w || previous===progress) return;
    previous=progress;
    function stage(start,end){
      const t=Math.min(1,Math.max(0,(progress-start)/(end-start)));
      return t*t*(3-2*t);
    }
    const frame=stage(.02,.19), layout=stage(.19,.32), photo=stage(.31,.53);
    const finish=stage(.82,.94), settle=stage(.91,1);
    const values={
      frame,outline:Math.min(1,frame*8)*(1-.5*settle),sheet:stage(.14,.26),
      layout,photo:photo*100+'%',gray:1-stage(.49,.69),
      guides:layout*(1-settle),wire:layout*(1-stage(.38,.49)),
      placeholder:layout*(1-stage(.65,.76)),copy:stage(.69,.8),
      accent:stage(.73,.86)*100+'%',finish
    };
    for(const [key,value] of Object.entries(values)) board.style.setProperty('--'+key,value);
    const typing=stage(.41,.72)*lines.length;
    lines.forEach((line,i)=>line.style.setProperty('--trim',100*(1-Math.min(1,Math.max(0,typing-i)))+'%'));
    link.inert=finish<.5;
    $('.bounds span').textContent=Math.round(board.offsetWidth*frame)+' × '+Math.round(board.offsetHeight*frame);
    const phases=['Draw frame','Set layout','Place photo','Set type','Add copy','Link contact','Ready'];
    $('.build-status span').textContent=phases[[.19,.31,.45,.69,.82,.96,2].findIndex(end=>progress<end)];
    $('.build-status b').textContent=Math.round(progress*100)+'%';

    const origin=workspace.getBoundingClientRect();
    function point(element,x,y){
      const box=element.getBoundingClientRect();
      return [box.left-origin.left+x*box.width,box.top-origin.top+y*box.height];
    }
    const lineIndex=Math.min(lines.length-1,Math.floor(typing));
    const targets=[
      point(board,frame,frame),
      point(lines[lineIndex],typing-lineIndex,.65),
      point($('.photo'),1,photo),
      point($('.bio'),stage(.62,.8),.55),
      point(link,.95,.95),
      point($('.photo'),stage(.24,.47),.1)
    ];
    const rests=[[.83,.86],[.04,.22],[.82,.17],[.09,.82],[.76,.71],[.48,.065]];
    const active=[[0,.19],[.4,.72],[.3,.53],[.62,.8],[.8,.93],[.24,.47]];
    cursors.forEach((cursor,i)=>{
      const [start,end]=active[i];
      const weight=stage(start-.16,start)*(1-stage(end,end+.14));
      const [x,y]=rests[i], [tx,ty]=targets[i];
      const drift=(1-settle)*Math.sin(progress*10+i*2);
      const px=(x+.055*drift)*w*(1-weight)+tx*weight;
      const py=(y+.065*drift)*h*(1-weight)+ty*weight;
      cursor.style.translate=Math.min(w-cursor.firstChild.offsetWidth-22,Math.max(6,px))+'px '+Math.min(h-52,Math.max(6,py))+'px';
      cursor.style.opacity=i===0 ? 1 : stage(.02*i,.02*i+.1);
    });
  }
  window.addEventListener('resize',()=>{previous=undefined;});
  return draw;
}
const drawWorkspace=setupWorkspace();

function update(){
  if(story.hidden) return;
  drawWorkspace();
  const left = story.scrollLeft, max = story.scrollWidth-story.clientWidth;
  const markup = $('.markup').getBoundingClientRect();
  drawSwarm($('.click').getBoundingClientRect().left,story.clientWidth);
  if(motion.matches && markup.left>=0){
    const progress=1-markup.left/story.clientWidth;
    drawTiles(.10 + .90*progress);
  }
  const dark = $('.logic').getBoundingClientRect();
  const space = $('#cosmos').getBoundingClientRect();
  if(space.left < story.clientWidth && space.right > 0){
    const progress = (story.clientWidth-space.left)/(story.clientWidth+space.width);
    drawSpace(motion.matches ? progress : .5);
  }
  const progress = 1-dark.left/story.clientWidth;
  if(motion.matches && progress<1) drawInk(progress);
  const inkWidth = motion.matches ? Math.max(0,progress)*$('#spread').clientWidth/1.65 : 0;

  for(const link of headerLinks){
    const box = link.getBoundingClientRect();
    const center = box.left + box.width/2;
    link.classList.toggle('light',center>=dark.left-inkWidth && center<space.right);
  }
  $('#guide path').style.strokeDashoffset = motion.matches ? -left%8 : 0;
  $('#guide span').hidden = left>40;
  for(const layer of layers){
    const distance = layer.parentElement.offsetLeft + layer.offsetLeft + layer.offsetWidth/2 - left - story.clientWidth/2;
    const shift = Math.min(1,Math.max(-1,distance/story.clientWidth));
    layer.style.translate = motion.matches ? (-shift*3)+'vw '+(shift*4)+'vh' : 'none';
  }
  $('.track i').style.transform = 'scaleX('+left/max+')';
}

// Accumulate wheel input into a single moving target. Keep a fractional
// position because some browsers round scrollLeft to whole CSS pixels.
let frame, position, target, lastTime;
function stopGlide(){
  cancelAnimationFrame(frame);
  frame = null;
}
function glide(now){
  const dt = Math.min(50, now-lastTime);
  lastTime = now;
  position += (target-position)*(1-Math.exp(-dt/115));
  if(Math.abs(target-position)<.5){
    story.scrollLeft = target;
    frame = null;
    return;
  }
  story.scrollLeft = position;
  frame = requestAnimationFrame(glide);
}
function travel(delta){
  if(!frame || (target-position)*delta < 0){
    position = target = story.scrollLeft;
    lastTime = performance.now();
  }
  target = Math.max(0,Math.min(story.scrollWidth-story.clientWidth,target+delta));
  if(!motion.matches) story.scrollLeft = target;
  else if(!frame) frame = requestAnimationFrame(glide);
}
function step(dir){
  if(dir>0 && story.scrollLeft >= story.scrollWidth-story.clientWidth-1) return showMap();
  travel(dir*story.clientWidth*.75);
}
story.addEventListener('pointerdown',stopGlide);
story.addEventListener('focusin',stopGlide);
window.addEventListener('resize',stopGlide);
motion.addEventListener('change',stopGlide);
story.onscroll = update;
window.addEventListener('wheel',e=>{
  if(story.hidden || e.ctrlKey) return;
  e.preventDefault();
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  travel(delta*(e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerWidth : 1));
},{passive:false});
document.addEventListener('keydown', e=>{
  if (story.hidden || e.target.matches("input") || e.altKey || e.metaKey || e.ctrlKey) return;
  switch(e.key){
    case 'ArrowRight': step(1); break;
    case 'ArrowLeft': step(-1); break;
    case 'Home': travel(-story.scrollWidth); break;
    case 'End': travel(story.scrollWidth); break;
    case 'Escape': showMap(); break;
    default:return;
  }
  e.preventDefault();
});
// Local preview of the PHP example. No visitor data leaves this page.
$('#visitor').oninput = e=>{
  $('.preview output').textContent = 'Hello, '+(e.target.value.trim() || 'world')+'!';
};
const colors=['tomato','royalblue','seagreen','hotpink'];
$('#color').onclick = e=>{
  const color = colors[(colors.indexOf(e.target.textContent)+1)%colors.length];
  e.target.textContent = color;
  $('.window strong').style.color = color;
};
$('#push').onclick = e=>{
  const button = e.currentTarget;
  button.firstChild.data = button.firstChild.data === 'Click' ? 'Again' : 'Click';
  if (motion.matches) button.animate([{scale:'.78'},{scale:'1.12',rotate:'5deg'},{scale:'1'}],{duration:480,easing:'ease-out'});
};
function syncMotion(){
  const svg = $('.diagram svg');
  if(motion.matches) svg.unpauseAnimations();
  else svg.pauseAnimations();
  if(!story.hidden) update();
}
motion.onchange = syncMotion;
syncMotion();
window.addEventListener('resize',()=>story.hidden ? drawMap() : update());
drawMap();
