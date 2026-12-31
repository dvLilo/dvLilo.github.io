function setupScribble(section) {
  const ball = section.querySelector(".scribble");
  const loops = ball.querySelector("g");
  const thread = ball.querySelector(".thread");
  let x, y, pointerX, pointerY, last, frame;
  let angle = 0;

  function draw(now) {
    const bounds = section.getBoundingClientRect();
    const px = pointerX - bounds.left;
    const py = pointerY - bounds.top;
    if (px < 0 || py < 0 || px > bounds.width || py > bounds.height) {
      hide();
      return;
    }
    const dx = px + 46 - x;
    const dy = py + 32 - y;
    const settled = Math.hypot(dx, dy) < .2;
    const ease = settled ? 1 : 1 - Math.exp(-12 * Math.max(0, now-last)/1000);
    last = now;
    x += dx*ease;
    y += dy*ease;
    angle = (angle + (dx*.42 + dy*.18)*ease) % 360;

    // The loose end stretches toward the pointer as the tangled core rolls.
    const u = px-x, v = py-y;
    const slack = Math.min(25, Math.hypot(u, v)*.36);
    ball.style.transform = `translate(${x}px,${y}px)`;
    loops.setAttribute("transform", `rotate(${angle})`);
    thread.setAttribute("d", `M0 0 C${u*.35} ${v*.4-slack} ${u*.73} ${v+slack} ${u} ${v}`);
    frame = settled ? null : requestAnimationFrame(draw);
  }

  function follow(event) {
    if (event.pointerType === "touch" || paused || !motionAllowed.matches) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!ball.classList.contains("following")) {
      const bounds = section.getBoundingClientRect();
      x = pointerX - bounds.left;
      y = pointerY - bounds.top;
      ball.classList.add("following");
      window.addEventListener("scroll", schedule, {passive:true});
    }
    schedule();
  }

  function schedule() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }

  function hide() {
    cancelAnimationFrame(frame);
    frame = null;
    ball.classList.remove("following");
    window.removeEventListener("scroll", schedule);
  }

  section.addEventListener("pointerenter", follow);
  section.addEventListener("pointermove", follow);
  section.addEventListener("pointerleave", hide);
  section.addEventListener("pointercancel", hide);
  window.addEventListener("blur", hide);
  motionAllowed.addEventListener("change", hide);
  button.addEventListener("click", hide);
}

setupScribble(find(".info"));

// Seed the texture so the spread stays consistent when scrolling back.
function inkNoise() {
  const tile = new Float32Array(512 * 512);
  let seed = 37;
  const smooth = t => t*t*(3-2*t);
  for (let size = 128; size >= 4; size /= 2) {
    const count = 512 / size;
    const grid = Float32Array.from({length: count*count}, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return (seed / 2147483648 - 1) * size ** .75;
    });
    for (let y = 0; y < 512; y++) {
      const row = Math.floor(y/size)*count;
      const next = (row+count) % grid.length;
      const v = smooth(y%size/size);
      for (let x = 0; x < 512; x++) {
        const a = Math.floor(x/size), b = (a+1)%count;
        const u = smooth(x%size/size);
        tile[y*512+x] += (1-v)*((1-u)*grid[row+a]+u*grid[row+b])
                         + v*((1-u)*grid[next+a]+u*grid[next+b]);
      }
    }
  }
  return tile;
}

// Assign each pixel a fixed point in the scroll when ink reaches it.
// Nearby dips in the field fill independently, then join into larger pools.
function inkArrival(width, height) {
  const noise = inkNoise();
  const sample = (x,y) => noise[((y & 511) << 9) + (x & 511)];
  const arrival = new Float32Array(width*height);
  const scale = 860/height;
  let first = 0;
  for (let y = 0; y < height; y++) {
    const rise = 1-y/height;
    const v = y*scale;
    for (let x = 0; x < width; x++) {
      const u = x*scale;
      const warp = sample(u*.58+170, v*.58);
      const grain = sample(u+warp*.7, v+warp*.45);
      const pools = sample(u*.43, v*.43+210);
      const spread = .006*grain + .007*pools + .0016*sample(u*3,v*3);
      // Keep a solid black area behind the incoming footer.
      const time = Math.min(rise*.91 + .16 + spread, rise*.91+.39+.001*grain);
      arrival[y*width+x] = time;
      first = Math.min(first, time);
    }
  }
  // Ease the earliest pools in from a completely clean page.
  for (let i = 0; i < arrival.length; i++) {
    if (arrival[i] < .48) {
      const t = (.48-arrival[i])/(.48-first);
      const time = .01 + .47*(1-t)/(1-first*t/.47);
      // Let ink reach the lower-left end of the flight path a little later.
      const x = (i%width)/width, rise = 1-Math.floor(i/width)/height;
      const delay = Math.max(0, 1 - 6*x*x - 7*rise*rise);
      arrival[i] = time + .23*delay*(1-time/.48);
    }
  }
  // Record when each row starts and finishes changing, including its soft edges.
  const firstAt = new Float32Array(height);
  const lastAt = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    let min = Infinity, max = -Infinity;
    for (let i = y*width; i < (y+1)*width; i++) {
      min = Math.min(min, arrival[i]);
      max = Math.max(max, arrival[i]);
    }
    firstAt[y] = min - .006;
    lastAt[y] = max + .006;
  }
  return {arrival, firstAt, lastAt};
}

function setupTransition(surface) {
  const ctx = surface.getContext("2d");
  const footer = find("#contact");
  let image, field, lastProgress;
  return () => {
    const rect = surface.getBoundingClientRect();
    const progress = (rect.bottom-footer.getBoundingClientRect().top)/rect.height + .5;
    // Prepare the field during the last part of the flight.
    if (progress < -.45 && !image) return;
    const scale = Math.min(devicePixelRatio, 1120/rect.width, 760/rect.height);
    const width = Math.round(rect.width*scale), height = Math.round(rect.height*scale);
    if (!image || surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
      image = ctx.createImageData(width, height);
      field = inkArrival(width, height);
      lastProgress = 0;
    } else if (lastProgress === progress) return;
    if (progress <= 0) {
      if (lastProgress > 0) {
        ctx.clearRect(0,0,width,height);
        image.data.fill(0);
      }
      lastProgress = 0;
      return;
    }
    // Only repaint the band crossed since the previous frame, in either direction.
    const {arrival, firstAt, lastAt} = field;
    const from = Math.min(lastProgress, progress);
    const to = Math.max(lastProgress, progress);
    lastProgress = progress;
    let top = 0, bottom = height;
    while (top < bottom && firstAt[top] > to) top++;
    while (bottom > top && lastAt[bottom-1] < from) bottom--;
    if (top === bottom) return;
    for (let i = top*width; i < bottom*width; i++) {
      image.data[i*4+3] = 128 + (progress-arrival[i])*24000;
    }
    ctx.putImageData(image, 0, 0, 0, top, width, bottom-top);
  };
}

function setupBioLetters(paragraph) {
  for (const sentence of paragraph.children) {
    const walker = document.createTreeWalker(sentence, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const count = sentence.textContent.replace(/\s/g, "").length;
    let index = 0;

    // Split only the visible text. Keep the original labels and buttons
    // intact for screen readers and keyboard navigation.
    for (const node of nodes) {
      const original = document.createElement("span");
      original.className = "bio-original";
      original.textContent = node.data;
      const visual = document.createElement("span");
      visual.setAttribute("aria-hidden", "true");
      for (const part of node.data.split(/(\s+)/)) {
        if (!part.trim()) {
          visual.append(part);
          continue;
        }
        const word = document.createElement("span");
        word.className = "bio-word";
        for (const character of part) {
          const letter = document.createElement("span");
          letter.textContent = character;
          letter.style.setProperty("--delay", Math.round(index++ / count * 340) + "ms");
          word.append(letter);
        }
        visual.append(word);
      }
      node.replaceWith(original, visual);
    }
  }

  // Wait until the heading is near the middle. Only rearm once it's offscreen.
  function checkReveal() {
    const top = paragraph.getBoundingClientRect().top;
    if (top <= innerHeight * .6) paragraph.classList.remove("awaiting-rise");
    else if (top >= innerHeight) paragraph.classList.add("awaiting-rise");
  }
  paragraph.classList.add("awaiting-rise");
  checkReveal();
  window.addEventListener("scroll", checkReveal, {passive:true});
  window.addEventListener("resize", checkReveal);
}

setupBioLetters(find(".bio p"));

function setupSketch(section) {
  const main = section.parentElement;
  const introSection = section.previousElementSibling;
  const front = find(".ink-front");
  const drawTransition = setupTransition(front);
  const path = section.querySelector(".flight path");
  const plane = section.querySelector(".plane");
  const eyes = section.querySelector(".eyes");
  const pupils = eyes.querySelectorAll(".pupil");
  const length = path.getTotalLength();
  let pointer, frame, winkTimer;

  function paint() {
    frame = null;
    const moving = motionAllowed.matches && !paused;
    main.classList.toggle("pinned", moving);
    front.hidden = !moving;
    const rect = section.getBoundingClientRect();
    const box = eyes.getBoundingClientRect();
    // The introduction's bottom tracks the section's original position even while pinned.
    const flight = moving ? innerHeight/2 - introSection.getBoundingClientRect().bottom : .35*rect.height;
    if (moving) drawTransition();
    const distance = length * Math.max(0, Math.min(1, flight/rect.height));
    plane.style.opacity = Math.min(1, distance/40);
    const point = path.getPointAtLength(distance);
    const previous = path.getPointAtLength(Math.max(0, distance - 1));
    const heading = Math.atan2((point.y-previous.y)*rect.height, (point.x-previous.x)*rect.width);
    plane.style.left = point.x/10 + "%";
    plane.style.top = point.y/10 + "%";
    plane.style.rotate = heading + "rad";

    const look = pointer || {x:rect.left+rect.width*point.x/1000, y:rect.top+rect.height*point.y/1000};
    const dx = look.x - box.left - box.width/2;
    const dy = look.y - box.top - box.height/2;
    const factor = moving ? box.width*.068 / Math.max(65, Math.hypot(dx,dy)) : 0;
    for (const pupil of pupils) pupil.style.translate = dx*factor+"px "+dy*factor+"px";
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      window.addEventListener("scroll", schedule, {passive:true});
    } else {
      window.removeEventListener("scroll", schedule);
    }
    schedule();
  }).observe(section);
  window.addEventListener("resize", schedule);
  motionAllowed.addEventListener("change", schedule);
  button.addEventListener("click", schedule);
  section.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    pointer = {x:event.clientX, y:event.clientY};
    schedule();
  });
  section.addEventListener("pointerleave", () => {
    pointer = null;
    schedule();
  });
  eyes.addEventListener("click", () => {
    clearTimeout(winkTimer);
    eyes.classList.add("winking");
    winkTimer = setTimeout(() => eyes.classList.remove("winking"), 450);
  });
  paint();
}

setupSketch(find(".info"));
