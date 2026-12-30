const $ = selector => document.querySelector(selector);
const atlas = $('#atlas'), story = $('#story'), cover = $('#cover');
const chapters = [...story.children];
const menu = $('dialog');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const number = i => String(i+1).padStart(2,'0');
let active = 0;

const pins = chapters.map((section,i) => {
  const pin = document.createElement('button');
  pin.className = 'pin';
  pin.innerHTML = '<small>'+number(i)+'</small>'+section.dataset.title;
  pin.onclick = () => openStory(i);
  atlas.append(pin);
  const item = document.createElement('button');
  item.textContent = number(i)+' / '+section.dataset.title;
  item.append(Object.assign(document.createElement('span'),{textContent:'→'}));
  item.onclick = () => { menu.close(); jump(i); };
  $('#chapters').append(item);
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
    const [x,y] = point((portrait ? [.11,.43,.65,.93] : [.08,.31,.72,.96])[i]);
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

function jump(i, instant=false){
  const section = chapters[i];
  story.scrollTo({left:section.offsetLeft,behavior:instant || !motion.matches ? 'instant':'smooth'});
}
function openStory(i){
  cover.hidden = $('#home').hidden = true;
  $('#guide').hidden = story.hidden = $('nav').hidden = $('#map').hidden = false;
  story.focus({preventScroll:true});
  jump(i,true);
  update();
}
function showMap(){
  $('#guide').hidden = story.hidden = $('nav').hidden = $('#map').hidden = true;
  cover.hidden = $('#home').hidden = false;
  headerLinks.forEach(link=>link.classList.remove('light'));
  drawMap();
  $('#go').focus({preventScroll:true});
}
$('#go').onclick = () => openStory(0);
$('#map').onclick = showMap;
$('#index').onclick = () => menu.showModal();
$('#close').onclick = () => menu.close();
menu.onclick = e => { if(e.target === menu) menu.close(); };

// The plane follows one continuous line through all four chapters.
const guide = $('#guide path');
const traveler = $('#plane').cloneNode(true);
traveler.removeAttribute('id');
traveler.classList.add('traveler');
$('#guide').append(traveler);
const headerLinks = [$('.brand'), $('#map')];
const layers = [...story.querySelectorAll('figure,aside')];

function drawFlight(left, progress){
  const w = story.clientWidth, h = story.clientHeight;
  const x = w*(.07+.86*progress);
  const baseline = Math.min(.835*h, h*.96-104);
  const wave = u => baseline+h*(.032*Math.sin(5*u)+.018*Math.cos(9*u));
  const offset = motion.matches ? left/w : 0;
  const points = [];
  for(let i = -2; i<=64; i++){
    const u = i/64;
    points.push((u*w)+','+wave(offset+u));
  }
  guide.setAttribute('d','M'+points.join(' L'));
  guide.style.strokeDashoffset = -left%9;
  const u = offset+x/w;
  traveler.style.left = x+'px';
  traveler.style.top = wave(u)+'px';
  traveler.style.rotate = Math.atan2(wave(u+.01)-wave(u-.01),.02*w)+'rad';
  $('#guide span').hidden = left>40;
}

function update(){
  const left = story.scrollLeft, max = story.scrollWidth-story.clientWidth;
  active = chapters.findLastIndex(section => section.offsetLeft <= left + story.clientWidth*.45);
  const dark = $('.logic').getBoundingClientRect();
  for(const link of headerLinks){
    const box = link.getBoundingClientRect();
    const center = box.left + box.width/2;
    link.classList.toggle('light',center>=dark.left && center<dark.right);
  }
  drawFlight(left, left/max);
  for(const layer of layers){
    const distance = layer.parentElement.offsetLeft + layer.offsetLeft + layer.offsetWidth/2 - left - story.clientWidth/2;
    const shift = Math.min(1,Math.max(-1,distance/story.clientWidth));
    layer.style.translate = motion.matches ? (-shift*3)+'vw '+(shift*4)+'vh' : 'none';
  }
  const title = chapters[active].dataset.title;
  $('#index span').textContent = number(active)+' / '+title;
  $('#prev').disabled = left < 1;
  const end = left >= max - 1;
  $('#next').textContent = end ? '↺' : '→';
  $('#next').ariaLabel = end ? 'Return to journey map' : 'Scroll forward';
  $('.track i').style.transform = 'scaleX('+left/max+')';
  for (const [i,item] of [...$('#chapters').children].entries()) {
    if (i === active) item.setAttribute('aria-current','true');
    else item.removeAttribute('aria-current');
  }
}
function step(dir){
  const left = story.scrollLeft, max = story.scrollWidth-story.clientWidth;
  if (dir>0 && left >= max-1) return showMap();
  const stops = chapters.flatMap(c=>[c,...c.children]).map(el=>el.getBoundingClientRect().left+left);
  const stride = story.clientWidth*.85;
  const target = dir>0 ? stops.find(x=>x>left+stride*.8) : stops.reverse().find(x=>x<left-stride*.2);
  const next = target == null ? left+dir*stride : target - story.clientWidth*.07;
  story.scrollTo({left:Math.max(left-stride,Math.min(left+stride,next)),behavior:motion.matches?'smooth':'instant'});
}
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
story.onscroll = update;
story.addEventListener('wheel',e=>{
  if(e.ctrlKey) return;
  e.preventDefault();
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  story.scrollLeft += delta*(e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerWidth : 1);
},{passive:false});
document.addEventListener('keydown', e=>{
  if (menu.open || story.hidden || e.altKey || e.metaKey || e.ctrlKey) return;
  switch(e.key){
    case 'ArrowRight': step(1); break;
    case 'ArrowLeft': step(-1); break;
    case 'Home': jump(0); break;
    case 'End': story.scrollLeft=story.scrollWidth; break;
    case 'Escape': showMap(); break;
    default:return;
  }
  e.preventDefault();
});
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
}
motion.onchange = syncMotion;
syncMotion();
window.addEventListener('resize',()=>story.hidden ? drawMap() : update());
drawMap();
